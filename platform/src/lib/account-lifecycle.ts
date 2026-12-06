import { cookies } from 'next/headers';
import { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';

const encoder = new TextEncoder();

export const MERGE_INTENT_COOKIE = 'ichenghub_merge_intent';
export const MERGE_INTENT_MAX_AGE_SECONDS = 5 * 60;

export interface MergeIntentPayload {
  version: 1;
  targetUserId: string;
  sourceUserId: string;
  provider: string;
  issuedAt: number;
  expiresAt: number;
}

export interface AccountMergePreview {
  provider: string;
  targetName: string | null;
  targetEmailMasked: string | null;
  targetProviders: string[];
  sourceName: string | null;
  sourceEmailMasked: string | null;
  sourceProviders: string[];
  conflictingProviders: string[];
  favoriteCount: number;
  submissionCount: number;
  activityCount: number;
}

export type MergeAccountsResult =
  | { ok: true }
  | { ok: false; reason: 'invalid-target' | 'not-found' | 'provider-conflict'; conflictingProviders?: string[] };

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(value: string): Uint8Array {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(value.length / 4) * 4, '=');
  const binary = atob(base64);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function getSigningSecret(): string | null {
  const secret = process.env.AUTH_SECRET?.replace(/^["']|["']$/g, '').trim();
  return secret && secret.length >= 32 ? secret : null;
}

async function getHmacKey(secret: string) {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

export async function createMergeIntentToken(input: {
  targetUserId: string;
  sourceUserId: string;
  provider: string;
}): Promise<string> {
  const secret = getSigningSecret();
  if (!secret) throw new Error('AUTH_SECRET 必须至少包含 32 个字符');

  const now = Math.floor(Date.now() / 1000);
  const payload: MergeIntentPayload = {
    version: 1,
    targetUserId: input.targetUserId,
    sourceUserId: input.sourceUserId,
    provider: input.provider,
    issuedAt: now,
    expiresAt: now + MERGE_INTENT_MAX_AGE_SECONDS,
  };
  const encodedPayload = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const signature = await crypto.subtle.sign('HMAC', await getHmacKey(secret), encoder.encode(encodedPayload));
  return `${encodedPayload}.${toBase64Url(new Uint8Array(signature))}`;
}

export async function verifyMergeIntentToken(token: string | undefined): Promise<MergeIntentPayload | null> {
  const secret = getSigningSecret();
  if (!secret || !token) return null;

  const [encodedPayload, encodedSignature, extra] = token.split('.');
  if (!encodedPayload || !encodedSignature || extra) return null;

  try {
    const valid = await crypto.subtle.verify(
      'HMAC',
      await getHmacKey(secret),
      fromBase64Url(encodedSignature),
      encoder.encode(encodedPayload),
    );
    if (!valid) return null;

    const payload = JSON.parse(new TextDecoder().decode(fromBase64Url(encodedPayload))) as MergeIntentPayload;
    const now = Math.floor(Date.now() / 1000);
    if (
      payload.version !== 1
      || !payload.targetUserId
      || !payload.sourceUserId
      || payload.targetUserId === payload.sourceUserId
      || !payload.provider
      || !Number.isFinite(payload.expiresAt)
      || payload.expiresAt <= now
    ) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function maskEmail(email: string | null | undefined): string | null {
  if (!email || !email.includes('@')) return null;
  const [local, domain] = email.split('@');
  if (!local || !domain) return null;
  if (local.length <= 2) return `${local[0]}***@${domain}`;
  return `${local.slice(0, 2)}***@${domain}`;
}

// 从当前请求 Cookie 读取活跃的 Auth.js 数据库会话所属 userId（供 OAuth 回调判断是否处于“已登录绑定”状态）
export async function readActiveSessionUserId(): Promise<string | null> {
  try {
    const cookieStore = cookies();
    const sessionToken =
      cookieStore.get('__Secure-authjs.session-token')?.value
      ?? cookieStore.get('authjs.session-token')?.value;
    if (!sessionToken) return null;

    const session = await prisma.session.findUnique({
      where: { sessionToken },
      select: { userId: true, expires: true },
    });
    if (!session || session.expires <= new Date()) return null;
    return session.userId;
  } catch {
    return null;
  }
}

export async function getMergePreview(
  targetUserId: string,
  sourceUserId: string,
  provider: string,
): Promise<AccountMergePreview | null> {
  if (!targetUserId || !sourceUserId || targetUserId === sourceUserId) return null;

  const [targetUser, sourceUser] = await Promise.all([
    prisma.user.findUnique({
      where: { id: targetUserId },
      select: {
        name: true,
        email: true,
        accounts: { select: { provider: true } },
      },
    }),
    prisma.user.findUnique({
      where: { id: sourceUserId },
      select: {
        id: true,
        name: true,
        email: true,
        accounts: { select: { provider: true } },
        _count: {
          select: {
            promptFavorites: true,
            blogFavorites: true,
            toolSubmissions: true,
            toolDemands: true,
            analyticsLogs: true,
          },
        },
      },
    }),
  ]);

  if (!targetUser || !sourceUser) return null;

  const targetProviders = Array.from(new Set(targetUser.accounts.map((item) => item.provider)));
  const targetProviderSet = new Set(targetProviders);
  const sourceProviders = Array.from(new Set(sourceUser.accounts.map((item) => item.provider)));
  const conflictingProviders = sourceProviders.filter((item) => targetProviderSet.has(item));

  return {
    provider,
    targetName: targetUser.name,
    targetEmailMasked: maskEmail(targetUser.email),
    targetProviders,
    sourceName: sourceUser.name,
    sourceEmailMasked: maskEmail(sourceUser.email),
    sourceProviders,
    conflictingProviders,
    favoriteCount: sourceUser._count.promptFavorites + sourceUser._count.blogFavorites,
    submissionCount: sourceUser._count.toolSubmissions + sourceUser._count.toolDemands,
    activityCount: sourceUser._count.analyticsLogs,
  };
}

async function runSerializableWithRetry<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
      return await operation();
    }
    throw error;
  }
}

/**
 * 将副账号（sourceUserId）的所有登录方式与站内数据无损合并至主账号（targetUserId），并删除副账号。
 * 统一用于个人中心自助合并与未来后台管理员合并。
 */
export async function mergeUserAccounts(
  targetUserId: string,
  sourceUserId: string,
): Promise<MergeAccountsResult> {
  if (!targetUserId || !sourceUserId || targetUserId === sourceUserId) {
    return { ok: false, reason: 'invalid-target' };
  }

  return runSerializableWithRetry(() =>
    prisma.$transaction(async (tx) => {
      const [targetUser, sourceUser] = await Promise.all([
        tx.user.findUnique({
          where: { id: targetUserId },
          select: {
            id: true,
            name: true,
            email: true,
            emailVerified: true,
            image: true,
            accounts: { select: { id: true, provider: true } },
          },
        }),
        tx.user.findUnique({
          where: { id: sourceUserId },
          select: {
            id: true,
            name: true,
            email: true,
            emailVerified: true,
            image: true,
            createdAt: true,
            accounts: { select: { id: true, provider: true, providerAccountId: true, providerEmail: true } },
            _count: {
              select: {
                promptFavorites: true,
                blogFavorites: true,
                toolSubmissions: true,
                toolDemands: true,
                analyticsLogs: true,
              },
            },
          },
        }),
      ]);

      if (!targetUser || !sourceUser) {
        return { ok: false as const, reason: 'not-found' as const };
      }

      // 若两账号绑定了同一个平台（如各自绑了一个不同的 GitHub），阻断合并避免单账号出现重复平台
      const targetProviders = new Set(targetUser.accounts.map((a) => a.provider));
      const conflictingProviders = Array.from(
        new Set(sourceUser.accounts.map((a) => a.provider).filter((p) => targetProviders.has(p))),
      );
      if (conflictingProviders.length > 0) {
        return { ok: false as const, reason: 'provider-conflict' as const, conflictingProviders };
      }

      // 1. 迁移 OAuth 登录方式
      await tx.account.updateMany({
        where: { userId: sourceUserId },
        data: { userId: targetUserId },
      });

      // 2. 去重迁移提示词收藏，并扣减重复项导致的冗余计数
      const [targetPromptFavs, sourcePromptFavs] = await Promise.all([
        tx.userPromptFavorite.findMany({ where: { userId: targetUserId }, select: { promptId: true } }),
        tx.userPromptFavorite.findMany({ where: { userId: sourceUserId }, select: { promptId: true } }),
      ]);
      const targetPromptSet = new Set(targetPromptFavs.map((f) => f.promptId));
      const duplicatePromptIds = sourcePromptFavs
        .map((f) => f.promptId)
        .filter((id) => targetPromptSet.has(id));
      const uniquePromptIds = sourcePromptFavs
        .map((f) => f.promptId)
        .filter((id) => !targetPromptSet.has(id));

      if (uniquePromptIds.length > 0) {
        await tx.userPromptFavorite.updateMany({
          where: { userId: sourceUserId, promptId: { in: uniquePromptIds } },
          data: { userId: targetUserId },
        });
      }
      if (duplicatePromptIds.length > 0) {
        await tx.userPromptFavorite.deleteMany({
          where: { userId: sourceUserId, promptId: { in: duplicatePromptIds } },
        });
        await tx.prompt.updateMany({
          where: { id: { in: duplicatePromptIds }, favorites: { gt: 0 } },
          data: { favorites: { decrement: 1 } },
        });
      }

      // 3. 去重迁移博客收藏，并扣减重复项导致的冗余计数
      const [targetBlogFavs, sourceBlogFavs] = await Promise.all([
        tx.userBlogFavorite.findMany({ where: { userId: targetUserId }, select: { blogId: true } }),
        tx.userBlogFavorite.findMany({ where: { userId: sourceUserId }, select: { blogId: true } }),
      ]);
      const targetBlogSet = new Set(targetBlogFavs.map((f) => f.blogId));
      const duplicateBlogIds = sourceBlogFavs
        .map((f) => f.blogId)
        .filter((id) => targetBlogSet.has(id));
      const uniqueBlogIds = sourceBlogFavs
        .map((f) => f.blogId)
        .filter((id) => !targetBlogSet.has(id));

      if (uniqueBlogIds.length > 0) {
        await tx.userBlogFavorite.updateMany({
          where: { userId: sourceUserId, blogId: { in: uniqueBlogIds } },
          data: { userId: targetUserId },
        });
      }
      if (duplicateBlogIds.length > 0) {
        await tx.userBlogFavorite.deleteMany({
          where: { userId: sourceUserId, blogId: { in: duplicateBlogIds } },
        });
        await tx.blog.updateMany({
          where: { id: { in: duplicateBlogIds }, favorites: { gt: 0 } },
          data: { favorites: { decrement: 1 } },
        });
      }

      // 4. 迁移提交、需求、通知与使用足迹
      await Promise.all([
        tx.toolSubmission.updateMany({ where: { userId: sourceUserId }, data: { userId: targetUserId } }),
        tx.toolDemand.updateMany({ where: { userId: sourceUserId }, data: { userId: targetUserId } }),
        tx.notification.updateMany({ where: { userId: sourceUserId }, data: { userId: targetUserId } }),
        tx.analyticsLog.updateMany({ where: { userId: sourceUserId }, data: { userId: targetUserId } }),
      ]);

      // 5. 若主账号缺少基础资料，先释放副账号唯一邮箱索引再回填
      const backfillData: Prisma.UserUpdateInput = {};
      if (!targetUser.name && sourceUser.name) backfillData.name = sourceUser.name;
      if (!targetUser.image && sourceUser.image) backfillData.image = sourceUser.image;
      if (!targetUser.email && sourceUser.email) {
        await tx.user.update({ where: { id: sourceUserId }, data: { email: null } });
        backfillData.email = sourceUser.email;
        if (!targetUser.emailVerified && sourceUser.emailVerified) {
          backfillData.emailVerified = sourceUser.emailVerified;
        }
      }
      if (Object.keys(backfillData).length > 0) {
        await tx.user.update({ where: { id: targetUserId }, data: backfillData });
      }

      // 6. 先写入合并归档快照（不含任何 OAuth Token），再删除副账号（级联清理其残留 Session）
      await tx.deletedUserArchive.create({
        data: {
          originalUserId: sourceUser.id,
          name: sourceUser.name,
          email: sourceUser.email,
          image: sourceUser.image,
          providers: sourceUser.accounts.map((a) => ({
            provider: a.provider,
            providerAccountId: a.providerAccountId,
            email: a.providerEmail,
          })),
          favoriteCount: sourceUser._count.promptFavorites + sourceUser._count.blogFavorites,
          submissionCount: sourceUser._count.toolSubmissions + sourceUser._count.toolDemands,
          activityCount: sourceUser._count.analyticsLogs,
          reason: 'MERGED',
          mergedIntoUserId: targetUserId,
          userCreatedAt: sourceUser.createdAt,
        },
      });
      await tx.user.delete({ where: { id: sourceUserId } });

      return { ok: true as const };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }),
  );
}

/**
 * 永久注销指定用户账号：在事务中先写入 DeletedUserArchive 审计快照（不含任何 OAuth Token），
 * 再硬删除 User（级联清理登录方式/会话/通知/收藏记录，保留历史收藏计数，匿名保留提交与统计日志）。
 */
export async function deleteUserAccount(userId: string): Promise<boolean> {
  if (!userId) return false;

  return runSerializableWithRetry(() =>
    prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          name: true,
          email: true,
          image: true,
          createdAt: true,
          accounts: { select: { provider: true, providerAccountId: true, providerEmail: true } },
          _count: {
            select: {
              promptFavorites: true,
              blogFavorites: true,
              toolSubmissions: true,
              toolDemands: true,
              analyticsLogs: true,
            },
          },
        },
      });
      if (!user) return false;

      await tx.deletedUserArchive.create({
        data: {
          originalUserId: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
          providers: user.accounts.map((a) => ({
            provider: a.provider,
            providerAccountId: a.providerAccountId,
            email: a.providerEmail,
          })),
          favoriteCount: user._count.promptFavorites + user._count.blogFavorites,
          submissionCount: user._count.toolSubmissions + user._count.toolDemands,
          activityCount: user._count.analyticsLogs,
          reason: 'SELF_DELETE',
          userCreatedAt: user.createdAt,
        },
      });

      await tx.user.delete({ where: { id: userId } });
      return true;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }),
  );
}
