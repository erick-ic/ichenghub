'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { Prisma } from '@prisma/client';
import { auth, signIn } from '../../../auth';
import prisma from '@/lib/prisma';
import {
  MERGE_INTENT_COOKIE,
  deleteUserAccount,
  mergeUserAccounts,
  verifyMergeIntentToken,
} from '@/lib/account-lifecycle';

const SUPPORTED_PROVIDERS = new Set(['github', 'gitee', 'google']);

function safeLocale(locale: string) {
  return locale === 'en' ? 'en' : 'zh';
}

function profilePath(locale: string, status?: string) {
  return `/${safeLocale(locale)}/profile${status ? `?account=${status}` : ''}`;
}

function clearMergeIntentCookie() {
  cookies().set(MERGE_INTENT_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
}

export async function linkOAuthAccount(provider: string, locale: string) {
  if (!SUPPORTED_PROVIDERS.has(provider)) redirect(profilePath(locale, 'unsupported'));

  const session = await auth();
  if (!session?.user?.id) redirect(profilePath(locale));

  const existing = await prisma.account.findFirst({
    where: { userId: session.user.id, provider },
    select: { id: true },
  });
  if (existing) redirect(profilePath(locale, 'already-linked'));

  // Auth.js 会读取当前数据库会话。只有已登录用户完成另一平台授权后，
  // 才会把新的 OAuth Account 关联到当前 User.id。
  // 绑定场景显式要求上游弹出账号选择/授权确认，避免解绑后换新号时被上游静默秒绑回旧号。
  const authorizationParams: Record<string, string> | undefined =
    provider === 'google'
      ? { prompt: 'select_account consent' }
      : provider === 'github'
        ? { prompt: 'select_account' }
        : undefined;

  await signIn(provider, { redirectTo: profilePath(locale, 'linked') }, authorizationParams);
}

export async function unlinkOAuthAccount(provider: string, locale: string) {
  if (!SUPPORTED_PROVIDERS.has(provider)) redirect(profilePath(locale, 'unsupported'));

  const session = await auth();
  if (!session?.user?.id) redirect(profilePath(locale));
  const userId = session.user.id;

  const unlinkOnce = () => prisma.$transaction(async (tx) => {
    const accounts = await tx.account.findMany({
      where: { userId },
      select: { id: true, provider: true },
    });
    const target = accounts.find((account) => account.provider === provider);
    if (!target) return 'not-linked';
    if (accounts.length <= 1) return 'last-account';

    await tx.account.delete({ where: { id: target.id } });
    return 'unlinked';
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

  let status: string;
  try {
    status = await unlinkOnce();
  } catch (error) {
    // 并发解绑发生序列化冲突时重试一次，确保“至少保留一种登录方式”的约束成立。
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
      status = await unlinkOnce();
    } else {
      throw error;
    }
  }

  if (status !== 'unlinked') redirect(profilePath(locale, status));

  revalidatePath(profilePath(locale));
  redirect(profilePath(locale, 'unlinked'));
}

export async function confirmAccountMerge(locale: string) {
  const session = await auth();
  if (!session?.user?.id) {
    clearMergeIntentCookie();
    redirect(profilePath(locale));
  }

  const token = cookies().get(MERGE_INTENT_COOKIE)?.value;
  const intent = await verifyMergeIntentToken(token);
  clearMergeIntentCookie();

  if (!intent || intent.targetUserId !== session.user.id) {
    redirect(profilePath(locale, 'merge-expired'));
  }

  const result = await mergeUserAccounts(intent.targetUserId, intent.sourceUserId);
  if (!result.ok) {
    if (result.reason === 'provider-conflict') {
      redirect(profilePath(locale, 'merge-conflict'));
    }
    redirect(profilePath(locale, 'merge-expired'));
  }

  revalidatePath(profilePath(locale));
  redirect(profilePath(locale, 'merged'));
}

export async function cancelAccountMerge(locale: string) {
  clearMergeIntentCookie();
  redirect(profilePath(locale));
}

export async function deleteCurrentAccount(locale: string) {
  const session = await auth();
  if (!session?.user?.id) redirect(profilePath(locale));

  await deleteUserAccount(session.user.id);

  // 清除会话与合并意图 Cookie（数据库中的 Session 已随 User 级联删除）
  const cookieStore = cookies();
  clearMergeIntentCookie();
  for (const name of ['authjs.session-token', '__Secure-authjs.session-token']) {
    cookieStore.set(name, '', {
      httpOnly: true,
      sameSite: 'lax',
      secure: name.startsWith('__Secure-') || process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 0,
    });
  }

  revalidatePath(profilePath(locale));
  redirect(`/${safeLocale(locale)}`);
}
