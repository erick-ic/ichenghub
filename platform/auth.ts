import NextAuth, { customFetch } from 'next-auth';
import GitHub from 'next-auth/providers/github';
import type { OAuthConfig, OAuthUserConfig } from 'next-auth/providers';
import { PrismaAdapter } from '@auth/prisma-adapter';
import prisma from '@/lib/prisma';
import { createGitHubOAuthFetch } from '@/lib/oauth-fetch';
import { recordApiError, recordFailed } from '@/app/actions/metricsActions';

// GitHub 在国内网络下会间歇性超时；token 交换与用户资料请求统一走带重试与可选反代的 fetch，
// 避免单次网络抖动直接变成一次登录失败。
const githubFetch = createGitHubOAuthFetch({ timeoutMs: 10_000, attempts: 2 });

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

function getSafeAuthErrorDetail(error: Error) {
  const cause = error.cause && typeof error.cause === 'object'
    ? error.cause as { err?: unknown; provider?: unknown; code?: unknown }
    : null;
  const nestedError = cause?.err instanceof Error ? cause.err : null;
  const nestedCause = nestedError?.cause && typeof nestedError.cause === 'object'
    ? nestedError.cause as { code?: unknown; errno?: unknown; syscall?: unknown }
    : null;

  const type = resolveAuthErrorType(error);
  const message = error.message ? sanitizeErrorText(error.message) : undefined;
  const causeMessage = nestedError?.message ? sanitizeErrorText(nestedError.message) : undefined;
  const code =
    typeof nestedCause?.code === 'string'
      ? nestedCause.code
      : typeof cause?.code === 'string'
        ? cause.code
        : undefined;

  return JSON.stringify(
    {
      type,
      provider: typeof cause?.provider === 'string' ? cause.provider : undefined,
      code,
      message,
      causeMessage: causeMessage && causeMessage !== message ? causeMessage : undefined,
    },
    null,
    2
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  // 复用项目内 Prisma 单例，会话持久化到 PostgreSQL
  adapter: PrismaAdapter(prisma),
  providers: [
    GitHubResilient(),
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
      const authType = resolveAuthErrorType(error);
      const cause = error.cause && typeof error.cause === 'object'
        ? error.cause as { provider?: unknown }
        : null;
      const providerTag = typeof cause?.provider === 'string' ? ` (${cause.provider})` : '';
      void recordApiError({
        message: `Auth.js ${authType}${providerTag}`,
        status: 500,
        path: '/api/auth',
        method: 'AUTH',
        detail: getSafeAuthErrorDetail(error),
      });
    },
  },
  events: {
    async signIn({ user, account, profile }) {
      const email = profile && 'email' in profile && isEmail(profile.email)
        ? profile.email
        : null;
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
