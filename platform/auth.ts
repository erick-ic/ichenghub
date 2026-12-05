import { cookies } from 'next/headers';
import NextAuth, { customFetch } from 'next-auth';
import GitHub from 'next-auth/providers/github';
import type { OAuthConfig, OAuthUserConfig } from 'next-auth/providers';
import { PrismaAdapter } from '@auth/prisma-adapter';
import prisma from '@/lib/prisma';
import { createGitHubOAuthFetch, createGoogleOAuthFetch } from '@/lib/oauth-fetch';
import {
  MERGE_INTENT_COOKIE,
  MERGE_INTENT_MAX_AGE_SECONDS,
  createMergeIntentToken,
  readActiveSessionUserId,
} from '@/lib/account-lifecycle';
import { recordApiError, recordFailed } from '@/app/actions/metricsActions';

// GitHub / Google 在国内服务器网络下无法直连或会间歇性超时；
// 服务端 OIDC/OAuth 请求统一走带重试与可选反代的 fetch，避免网络抖动直接导致登录失败。
const githubFetch = createGitHubOAuthFetch({ timeoutMs: 10_000, attempts: 2 });
const googleFetch = createGoogleOAuthFetch({ timeoutMs: 10_000, attempts: 2 });

interface GiteeProfile {
  id: number;
  login: string;
  name: string | null;
  email: string | null;
  avatar_url: string | null;
}

interface GiteeEmail {
  email?: unknown;
  state?: unknown;
  primary?: unknown;
}

function isEmail(value: unknown): value is string {
  return typeof value === 'string' && value.includes('@');
}

function Gitee(config: OAuthUserConfig<GiteeProfile>): OAuthConfig<GiteeProfile> {
  return {
    id: 'gitee',
    name: 'Gitee',
    type: 'oauth',
    authorization: {
      url: 'https://gitee.com/oauth/authorize',
      params: { scope: 'user_info emails' },
    },
    token: 'https://gitee.com/oauth/token',
    userinfo: {
      url: 'https://gitee.com/api/v5/user',
      async request({ tokens }: { tokens: { access_token?: string } }) {
        const accessToken = tokens.access_token;
        if (!accessToken) throw new Error('Gitee did not return an access token');
        const profileResponse = await fetch(
          `https://gitee.com/api/v5/user?access_token=${encodeURIComponent(accessToken)}`,
          { headers: { Accept: 'application/json' } }
        );
        if (!profileResponse.ok) throw new Error(`Gitee user profile request failed: ${profileResponse.status}`);
        // 公开资料中的邮箱不带验证状态，先清空，后续只使用邮箱列表中已确认的地址。
        const profile: GiteeProfile = { ...await profileResponse.json(), email: null };

        // 即使公开资料里有邮箱，也必须通过 emails 权限确认其验证状态。
        const emailResponse = await fetch(
          `https://gitee.com/api/v5/emails?access_token=${encodeURIComponent(accessToken)}`,
          { headers: { Accept: 'application/json' } }
        );
        if (!emailResponse.ok) return profile;
        const emailRecords = await emailResponse.json() as GiteeEmail[];
        if (!Array.isArray(emailRecords)) return profile;
        const confirmed = emailRecords.filter((item) =>
          item != null && isEmail(item.email) && item.state === 'confirmed'
        );
        const preferred = confirmed.find((item) => item.primary === true) ?? confirmed[0];
        return { ...profile, email: isEmail(preferred?.email) ? preferred.email : null };
      },
    },
    client: { token_endpoint_auth_method: 'client_secret_post' },
    checks: ['state'],
    profile(profile) {
      const email = typeof profile.email === 'string' && profile.email.includes('@')
        ? profile.email
        : null;
      return {
        id: String(profile.id),
        name: profile.name || profile.login,
        email,
        image: profile.avatar_url || null,
      };
    },
    style: { bg: '#c71d23', text: '#fff' },
    options: config,
  };
}

// 内置 GitHub Provider 的 userinfo 请求使用无超时的全局 fetch，
// 这里覆盖该实现，让它与 token 交换共用同一套超时与重试策略。
function GitHubResilient() {
  return GitHub({
    [customFetch]: githubFetch,
    userinfo: {
      url: 'https://api.github.com/user',
      async request({ tokens }: { tokens: { access_token?: string } }) {
        const headers = {
          Authorization: `Bearer ${tokens.access_token}`,
          'User-Agent': 'authjs',
          Accept: 'application/vnd.github+json',
        };
        const profileResponse = await githubFetch('https://api.github.com/user', { headers });
        if (!profileResponse.ok) {
          throw new Error(`GitHub user profile request failed: ${profileResponse.status}`);
        }
        const profile = await profileResponse.json();

        // 没有公开邮箱时再查一次已验证邮箱列表
        if (!profile.email) {
          const emailResponse = await githubFetch('https://api.github.com/user/emails', { headers });
          if (emailResponse.ok) {
            const emails = await emailResponse.json() as Array<{ email?: string; primary?: boolean }>;
            const preferred = Array.isArray(emails)
              ? emails.find((item) => item.primary) ?? emails[0]
              : null;
            if (preferred?.email) profile.email = preferred.email;
          }
        }

        return profile;
      },
    },
  });
}

interface GoogleProfile {
  sub: string;
  name?: string;
  given_name?: string;
  picture?: string;
  email?: string;
  email_verified?: boolean;
}

// 显式使用 Google OAuth 2.0 静态端点（不走 OIDC 动态发现和 JWKS 拉取），
// 发起登录时 0 次服务端出网请求，回调仅需 token + userinfo 两次请求，
// 与 GitHub 保持同等链路长度，大幅降低国内服务器/反代超时概率。
function GoogleResilient(): OAuthConfig<GoogleProfile> {
  return {
    id: 'google',
    name: 'Google',
    type: 'oauth',
    // Google 回调 URL 遵循 RFC 9207 附带 iss=https://accounts.google.com，必须显式声明 issuer 以通过校验；
    // 因已显式配置 token 与 userinfo 端点，Auth.js 不会额外发起 .well-known 发现请求。
    issuer: 'https://accounts.google.com',
    clientId: process.env.AUTH_GOOGLE_ID,
    clientSecret: process.env.AUTH_GOOGLE_SECRET,
    [customFetch]: googleFetch,
    authorization: {
      url: 'https://accounts.google.com/o/oauth2/v2/auth',
      params: {
        scope: 'openid email profile',
        prompt: 'select_account',
      },
    },
    token: 'https://oauth2.googleapis.com/token',
    userinfo: 'https://openidconnect.googleapis.com/v1/userinfo',
    checks: ['pkce', 'state'],
    profile(profile) {
      // 仅采纳 Google 已验证的邮箱，与 Gitee/GitHub 保持一致的安全基线。
      const email = profile.email_verified === true && isEmail(profile.email)
        ? profile.email
        : null;
      return {
        id: profile.sub,
        name: profile.name || profile.given_name || email?.split('@')[0] || null,
        email,
        image: profile.picture || null,
      };
    },
    style: { brandColor: '#1a73e8' },
  };
}

function sanitizeErrorText(text: string): string {
  return text
    // 移除 URL 中的敏感查询参数（token / secret / code / key）
    .replace(/([?&](?:access_token|refresh_token|id_token|client_secret|secret|token|code|key)=)[^&\s"'`]+/gi, '$1[REDACTED]')
    // 移除 Bearer / Authorization 凭据
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, '$1[REDACTED]')
    // 压缩连续空白并限制长度
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 400);
}

function resolveAuthErrorType(error: Error): string {
  const authType = (error as Error & { type?: unknown }).type;
  if (typeof authType === 'string' && authType.trim().length > 1) {
    return authType.trim();
  }
  // 生产环境 webpack 压缩会把子类 name 混淆为单字母（如 "J"），避免直接展示无意义单字母
  if (error.name && error.name.length > 2) {
    return error.name;
  }
  return 'AuthError';
}

function extractCauseNode(input: unknown): {
  name?: string;
  code?: string;
  syscall?: string;
  message?: string;
  provider?: string;
  next?: unknown;
} | null {
  if (!input || typeof input !== 'object') return null;
  const obj = input as Record<string, unknown>;
  const provider = typeof obj.provider === 'string' ? obj.provider : undefined;
  const code =
    typeof obj.code === 'string'
      ? obj.code
      : typeof obj.errno === 'string'
        ? obj.errno
        : undefined;
  const syscall = typeof obj.syscall === 'string' ? obj.syscall : undefined;

  if (input instanceof Error) {
    const cleanName = input.name && input.name.length > 2 ? input.name : undefined;
    const message = input.message ? sanitizeErrorText(input.message) : undefined;
    return {
      name: cleanName,
      code,
      syscall,
      message,
      provider,
      next: (input as Error & { cause?: unknown }).cause,
    };
  }

  // Auth.js 常把真实错误包在 cause.err 中
  if (obj.err) {
    const inner = extractCauseNode(obj.err);
    if (inner) {
      return {
        ...inner,
        provider: provider ?? inner.provider,
        code: code ?? inner.code,
        syscall: syscall ?? inner.syscall,
      };
    }
  }

  const message = typeof obj.message === 'string' ? sanitizeErrorText(obj.message) : undefined;
  if (!code && !syscall && !message && !provider) return null;
  return { code, syscall, message, provider, next: obj.cause };
}

function getSafeAuthErrorDetail(error: Error) {
  const type = resolveAuthErrorType(error);
  const message = error.message ? sanitizeErrorText(error.message) : undefined;

  const causeChain: Array<{ name?: string; code?: string; syscall?: string; message?: string }> = [];
  let provider: string | undefined;
  let primaryCode: string | undefined =
    typeof (error as Error & { code?: unknown }).code === 'string'
      ? ((error as Error & { code?: string }).code)
      : undefined;

  let cursor: unknown = (error as Error & { cause?: unknown }).cause;
  const seen = new Set<unknown>();
  for (let depth = 0; depth < 3 && cursor && !seen.has(cursor); depth++) {
    seen.add(cursor);
    const node = extractCauseNode(cursor);
    if (!node) break;
    if (!provider && node.provider) provider = node.provider;
    if (!primaryCode && node.code) primaryCode = node.code;
    if (node.message || node.code || node.name) {
      causeChain.push({
        ...(node.name ? { name: node.name } : {}),
        ...(node.code ? { code: node.code } : {}),
        ...(node.syscall ? { syscall: node.syscall } : {}),
        ...(node.message && node.message !== message ? { message: node.message } : {}),
      });
    }
    cursor = node.next;
  }

  // 兜底从消息文本中推断 provider（例如 GitHub/Gitee 自定义 fetch 报错）
  if (!provider) {
    const combined = `${message || ''} ${causeChain.map((c) => c.message || '').join(' ')}`.toLowerCase();
    if (combined.includes('github')) provider = 'github';
    else if (combined.includes('gitee')) provider = 'gitee';
    else if (combined.includes('google')) provider = 'google';
  }

  return {
    type,
    provider,
    detail: JSON.stringify(
      {
        type,
        ...(provider ? { provider } : {}),
        ...(primaryCode ? { code: primaryCode } : {}),
        ...(message ? { message } : {}),
        ...(causeChain.length > 0 ? { causeChain } : {}),
      },
      null,
      2
    ),
  };
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  // 复用项目内 Prisma 单例，会话持久化到 PostgreSQL
  adapter: PrismaAdapter(prisma),
  providers: [
    GitHubResilient(),
    GoogleResilient(),
    Gitee({
      clientId: process.env.AUTH_GITEE_ID,
      clientSecret: process.env.AUTH_GITEE_SECRET,
    }),
  ],
  // OAuth 回调失败时回到站内登录页，由 next-intl 中间件补全当前语言前缀。
  // 避免网络波动时向用户展示 Auth.js 默认错误页，并允许直接再次尝试登录。
  pages: {
    signIn: '/profile',
    error: '/profile',
  },
  // 生产环境经 Nginx 反向代理，信任 X-Forwarded-* 头，避免 UntrustedHost
  trustHost: true,
  logger: {
    error(error) {
      // PM2 保留完整服务端错误，后台面板仅记录脱敏后的诊断字段。
      console.error('[auth][error]', error);
      recordFailed();
      const { type, provider, detail } = getSafeAuthErrorDetail(error);
      const providerTag = provider ? ` (${provider})` : '';
      void recordApiError({
        message: `Auth.js ${type}${providerTag}`,
        status: 500,
        path: provider ? `/api/auth/${provider}` : '/api/auth',
        method: 'AUTH',
        detail,
      });
    },
  },
  events: {
    async linkAccount({ account, profile }) {
      const email = profile && 'email' in profile && isEmail(profile.email)
        && (account.provider !== 'google' || ('email_verified' in profile && profile.email_verified === true))
        ? profile.email
        : null;
      if (!email || !account.provider || !account.providerAccountId) return;
      try {
        await prisma.account.update({
          where: {
            provider_providerAccountId: {
              provider: account.provider,
              providerAccountId: account.providerAccountId,
            },
          },
          data: { providerEmail: email },
        });
      } catch (error) {
        console.warn('[auth] Could not persist providerEmail on linkAccount:', error);
      }
    },
    async signIn({ user, account, profile }) {
      const email = profile && 'email' in profile && isEmail(profile.email)
        && (account?.provider !== 'google' || ('email_verified' in profile && profile.email_verified === true))
        ? profile.email
        : null;

      // 同步当前登录平台对应的真实邮箱到 Account.providerEmail，供后台按平台展示
      if (email && account?.provider && account?.providerAccountId) {
        try {
          await prisma.account.update({
            where: {
              provider_providerAccountId: {
                provider: account.provider,
                providerAccountId: account.providerAccountId,
              },
            },
            data: { providerEmail: email },
          });
        } catch (error) {
          console.warn('[auth] Could not persist providerEmail on signIn:', error);
        }
      }

      if (account?.provider !== 'gitee' || user.email || !email) return;
      try {
        // 已有关联 Gitee 账号不会由 Adapter 自动刷新资料，下次登录时主动回填邮箱。
        await prisma.user.update({ where: { id: user.id }, data: { email } });
      } catch (error) {
        // 邮箱可能已属于另一个 GitHub 账号；保持安全默认，不自动合并账户或阻断登录。
        console.warn('[auth] Could not backfill Gitee email:', error);
      }
    },
  },
  callbacks: {
    // 已登录用户在个人中心绑定新平台时的两道硬防线：
    // 1. 每个站内用户在同一平台最多只能绑定 1 个账号（防止绕过前端按钮或并发换号绑定第二个同平台账号）；
    // 2. 若该外部账号已属于另一个站内用户，说明用户完成了双边身份证明（当前 Session + 本次 OAuth 回调），
    //    签发短时效合并确认令牌并引导至个人中心二次确认弹窗，而非直接报 OAuthAccountNotLinked。
    async signIn({ account }) {
      if (account?.provider && account?.providerAccountId) {
        try {
          const currentUserId = await readActiveSessionUserId();
          if (currentUserId) {
            const [currentUserSameProvider, existingAccount] = await Promise.all([
              prisma.account.findFirst({
                where: { userId: currentUserId, provider: account.provider },
                select: { providerAccountId: true },
              }),
              prisma.account.findUnique({
                where: {
                  provider_providerAccountId: {
                    provider: account.provider,
                    providerAccountId: account.providerAccountId,
                  },
                },
                select: { userId: true },
              }),
            ]);

            // 当前用户已绑定同平台下的另一个账号：无论外部账号是否归属他人，一律禁止重复绑定同平台
            if (
              currentUserSameProvider
              && currentUserSameProvider.providerAccountId !== account.providerAccountId
            ) {
              return '/profile?account=already-linked';
            }

            if (existingAccount && existingAccount.userId !== currentUserId) {
              const token = await createMergeIntentToken({
                targetUserId: currentUserId,
                sourceUserId: existingAccount.userId,
                provider: account.provider,
              });
              cookies().set(MERGE_INTENT_COOKIE, token, {
                httpOnly: true,
                sameSite: 'lax',
                secure: process.env.NODE_ENV === 'production',
                path: '/',
                maxAge: MERGE_INTENT_MAX_AGE_SECONDS,
              });
              return '/profile?account=merge-confirm';
            }
          }
        } catch (error) {
          console.error('[auth] Failed to evaluate account link/merge rules:', error);
        }
      }
      return true;
    },
    // 数据库策略下 user 为 AdapterUser（含真实 id），显式注入 session.user.id，
    // 服务端业务一律以 session.user.id 作为用户身份，禁止客户端传入 userId。
    session({ session, user }) {
      if (session.user) {
        session.user.id = user.id;
      }
      return session;
    },
  },
});
