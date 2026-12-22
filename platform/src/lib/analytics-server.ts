import { headers } from 'next/headers';
import crypto from 'crypto';
import prisma from '@/lib/prisma';
import { getBeijingTodayStart } from '@/lib/time';
import {
  ensureLocaleAnalyticsPath,
  extractLocaleFromPath,
  normalizeAnalyticsPath,
} from '@/lib/analytics-path';
import {
  type ClientTrafficSignals,
  classifyIncomingTraffic,
  sanitizeClientSignals,
} from '@/lib/traffic-classifier';
import { auth } from '../../auth';

export interface RecordAnalyticsParams {
  resourceId: string | null;
  resourceType: string;
  actionType: string;
  path?: string;
  fallbackPath?: string;
  /** 若调用方已解析当前用户 ID，可直接传入以避免重复调用 auth() */
  userId?: string | null;
  /** 高价值业务事件（如推荐收录、需求提交）可跳过同日去重，确保每次提交都完整留痕 */
  skipDuplicateCheck?: boolean;
  /** 可选客户端轻信号（webdriver、可见性、窗口尺寸等），用于辅助识别无头浏览器 */
  clientSignals?: ClientTrafficSignals;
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

function hashIP(ip: string | null | undefined): string {
  if (!ip) return 'anonymous';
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

async function checkDuplicateLog(
  ipHash: string,
  userId: string | null,
  resourceId: string | null,
  actionType: string,
  resourceType: string,
  logPath: string,
): Promise<boolean> {
  // 去重窗口以北京自然日 00:00 为界（服务器为 UTC 时本地构造会偏到北京 08:00）
  const todayStart = getBeijingTodayStart();

  // 已登录用户按 userId 去重，避免被同 IP 的未登录历史记录吞掉或与同网段其他用户冲突；
  // 未登录游客继续按 { userId: null, ipHash } 去重。
  const query: {
    ipHash?: string;
    userId: string | null;
    actionType: string;
    resourceType: string;
    timestamp: { gte: Date };
    resourceId: string | null;
    path?: string;
  } = {
    ...(userId ? { userId } : { userId: null, ipHash }),
    actionType,
    resourceType,
    timestamp: { gte: todayStart },
    resourceId: resourceId ?? null,
  };

  if (!resourceId && logPath) {
    // 无 resourceId 时按 path 细分去重，避免不同页面或不同自研工具路由互相吞掉当天统计
    query.path = logPath;
  }

  const lastRecord = await prisma.analyticsLog.findFirst({
    where: query,
    select: { id: true },
  });

  return !!lastRecord;
}

export async function recordAnalyticsLog({
  resourceId,
  resourceType,
  actionType,
  path = '',
  fallbackPath = '',
  userId,
  skipDuplicateCheck = false,
  clientSignals,
}: RecordAnalyticsParams): Promise<{ success: boolean; skipped: boolean }> {
  const headerList = headers();
  const ipHash = hashIP(extractClientIP(headerList));
  const userAgent = headerList.get('user-agent') || null;

  // 用户身份只在服务端从会话获取；游客 userId 为 null（继续兼容匿名统计）。
  // 若调用方已解析并显式传入 userId（包括 null），直接复用以避免重复调用 auth()。
  let resolvedUserId: string | null = userId ?? null;
  if (userId === undefined) {
    try {
      const session = await auth();
      resolvedUserId = session?.user?.id ?? null;
    } catch (authError) {
      console.error('Analytics auth resolve failed:', authError);
    }
  }

  // 未显式传入 path 时，优先从 referer 提取路径部分，最后退回 fallbackPath
  // 统一去除非根路径尾斜杠（如 /zh/ -> /zh、/en/ -> /en），并在缺少语言前缀时从 referer 兜底补齐
  const refererPath = extractRefererPath(headerList);
  let logPath = normalizeAnalyticsPath(path);
  if (!logPath) {
    logPath = normalizeAnalyticsPath(refererPath || fallbackPath);
  }
  const refererLocale = extractLocaleFromPath(refererPath);
  if (logPath && refererLocale) {
    logPath = ensureLocaleAnalyticsPath(logPath, refererLocale);
  }

  if (!skipDuplicateCheck) {
    const isDuplicate = await checkDuplicateLog(
      ipHash,
      resolvedUserId,
      resourceId,
      actionType,
      resourceType,
      logPath,
    );
    if (isDuplicate) {
      return { success: true, skipped: true };
    }
  }

  const trafficType = classifyIncomingTraffic({
    userAgent,
    headers: headerList,
    userId: resolvedUserId,
    actionType,
    clientSignals: sanitizeClientSignals(clientSignals),
  });

  await prisma.analyticsLog.create({
    data: {
      actionType,
      resourceType,
      resourceId,
      path: logPath,
      ipHash,
      userAgent,
      trafficType,
      userId: resolvedUserId,
    },
  });

  return { success: true, skipped: false };
}
