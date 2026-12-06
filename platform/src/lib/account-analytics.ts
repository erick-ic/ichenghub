import crypto from 'crypto';
import { headers } from 'next/headers';
import prisma from '@/lib/prisma';
import {
  ensureLocaleAnalyticsPath,
  extractLocaleFromPath,
  normalizeAnalyticsPath,
} from '@/lib/analytics-path';

export type AccountAnalyticsAction =
  | 'REGISTER'
  | 'SIGN_IN'
  | 'LINK_PROVIDER'
  | 'UNLINK_PROVIDER'
  | 'MERGE_ACCOUNT'
  | 'DELETE_ACCOUNT';

export const ACCOUNT_PROVIDER_DISPLAY_NAMES: Record<string, string> = {
  github: 'GitHub',
  gitee: 'Gitee',
  google: 'Google',
};

export function formatAccountResourceName(resourceId: string | null | undefined): string {
  if (!resourceId) return '站内账号';
  return ACCOUNT_PROVIDER_DISPLAY_NAMES[resourceId.toLowerCase()] || resourceId;
}

function extractClientIP(headerList: Headers): string {
  const forwardedFor = headerList.get('x-forwarded-for');
  if (forwardedFor) {
    const first = forwardedFor.split(',')[0]?.trim();
    if (first) return first;
  }
  const cfIp = headerList.get('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp;

  const realIp = headerList.get('x-real-ip')?.trim();
  if (realIp) return realIp;

  return '127.0.0.1';
}

function hashIP(ip: string): string {
  return crypto.createHash('sha256').update(ip).digest('hex');
}

function extractRefererPath(headerList: Headers): string {
  const referer = headerList.get('referer');
  if (!referer) return '';
  try {
    return new URL(referer).pathname || '';
  } catch {
    return '';
  }
}

/**
 * 在服务端记录账号关键生命周期事件（注册、登录、绑定、解绑、合并、注销）。
 * 仅记录 provider 标识，不记录邮箱、OAuth ID 或任何凭据；写入失败时静默降级，绝不阻断认证流程。
 */
export async function recordAccountAnalyticsEvent({
  actionType,
  provider = null,
  userId,
  path = '/profile',
}: {
  actionType: AccountAnalyticsAction;
  provider?: string | null;
  userId: string | null;
  path?: string;
}): Promise<void> {
  try {
    let ipHash = 'anonymous';
    let userAgent: string | null = null;
    let refererPath = '';

    try {
      const headerList = headers();
      ipHash = hashIP(extractClientIP(headerList));
      userAgent = headerList.get('user-agent') || null;
      refererPath = extractRefererPath(headerList);
    } catch {
      // 非请求上下文时退回默认值
    }

    let logPath = normalizeAnalyticsPath(path || '/profile');
    const refererLocale = extractLocaleFromPath(refererPath);
    if (logPath && refererLocale) {
      logPath = ensureLocaleAnalyticsPath(logPath, refererLocale);
    } else if (logPath === '/profile') {
      logPath = '/zh/profile';
    }

    await prisma.analyticsLog.create({
      data: {
        actionType,
        resourceType: 'ACCOUNT',
        resourceId: provider ? provider.toLowerCase() : null,
        path: logPath,
        ipHash,
        userAgent,
        userId,
      },
    });
  } catch (error) {
    console.warn(`[analytics] Failed to record account event (${actionType}):`, error);
  }
}
