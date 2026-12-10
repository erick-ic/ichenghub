import crypto from 'crypto';
import { headers } from 'next/headers';
import prisma from '@/lib/prisma';

const SHORT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const DAILY_WINDOW_MS = 24 * 60 * 60 * 1000; // 24 hours
const MIN_FILL_TIME_MS = 2000; // 2 seconds

const GUEST_SHORT_LIMIT = 3;
const AUTH_SHORT_LIMIT = 5;
const GUEST_DAILY_LIMIT = 10;
const AUTH_DAILY_LIMIT = 20;

// 进程内滑动窗口缓存，防止极短时间内的并发突发请求打穿 DB
const recentHitsByIp = new Map<string, number[]>();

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

function isMemoryRateLimited(ipHash: string, limit: number): boolean {
  const now = Date.now();
  const hits = (recentHitsByIp.get(ipHash) ?? []).filter((ts) => now - ts < SHORT_WINDOW_MS);
  if (hits.length === 0) {
    recentHitsByIp.delete(ipHash);
  } else {
    recentHitsByIp.set(ipHash, hits);
  }
  return hits.length >= limit;
}

export function recordSubmissionMemoryHit(ipHash: string): void {
  const now = Date.now();
  const hits = (recentHitsByIp.get(ipHash) ?? []).filter((ts) => now - ts < SHORT_WINDOW_MS);
  hits.push(now);
  recentHitsByIp.set(ipHash, hits);

  // 防止内存 map 无限增长
  if (recentHitsByIp.size > 2000) {
    recentHitsByIp.forEach((timestamps, key) => {
      const active = timestamps.filter((ts) => now - ts < SHORT_WINDOW_MS);
      if (active.length === 0) {
        recentHitsByIp.delete(key);
      } else {
        recentHitsByIp.set(key, active);
      }
    });
  }
}

async function verifyTurnstileToken(token: string, clientIp: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) return true;
  if (!token.trim()) return false;

  try {
    const body = new URLSearchParams({
      secret,
      response: token.trim(),
      remoteip: clientIp,
    });
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
      cache: 'no-store',
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { success?: boolean };
    return Boolean(data.success);
  } catch (error) {
    console.error('[submit-guard] Turnstile verification failed:', error);
    return false;
  }
}

export interface SubmissionGuardParams {
  formData: FormData;
  userId: string | null;
  normalizedUrl?: string | null;
  locale?: 'zh' | 'en';
}

export interface SubmissionGuardResult {
  ok: boolean;
  error?: string;
  ipHash?: string;
}

export async function runSubmissionGuard({
  formData,
  userId,
  normalizedUrl,
  locale = 'zh',
}: SubmissionGuardParams): Promise<SubmissionGuardResult> {
  const isEn = locale === 'en';
  const msg = (zh: string, en: string) => (isEn ? en : zh);

  // 1. 蜜罐字段校验（正常用户不可见、不会填写；群发脚本通常会填充所有文本框）
  const honeypot = ((formData.get('websiteConfirm') as string | null) ?? '').trim();
  if (honeypot.length > 0) {
    return { ok: false, error: msg('提交校验未通过，请刷新页面后重试', 'Submission verification failed. Please refresh and try again.') };
  }

  // 2. 最小填写耗时校验（防止脚本瞬间 POST 提交）
  const loadedAtRaw = ((formData.get('formLoadedAt') as string | null) ?? '').trim();
  if (loadedAtRaw) {
    const loadedAt = Number(loadedAtRaw);
    const now = Date.now();
    if (Number.isNaN(loadedAt) || loadedAt > now + 60_000 || now - loadedAt < MIN_FILL_TIME_MS) {
      return { ok: false, error: msg('提交过快，请稍候再试', 'Submitted too quickly. Please wait a moment and try again.') };
    }
  }

  const headerList = headers();
  const clientIp = extractClientIP(headerList);
  const ipHash = hashIP(clientIp);

  // 3. 可选 Cloudflare Turnstile 校验（配置 TURNSTILE_SECRET_KEY 后自动启用）
  if (process.env.TURNSTILE_SECRET_KEY?.trim()) {
    const turnstileToken = ((formData.get('cf-turnstile-response') as string | null) ?? '').trim();
    const verified = await verifyTurnstileToken(turnstileToken, clientIp);
    if (!verified) {
      return { ok: false, error: msg('人机验证未通过，请完成验证后重试', 'Human verification failed. Please complete the challenge and try again.') };
    }
  }

  // 4. 频率限制（内存突发防护 + 数据库窗口统计）
  const shortLimit = userId ? AUTH_SHORT_LIMIT : GUEST_SHORT_LIMIT;
  const dailyLimit = userId ? AUTH_DAILY_LIMIT : GUEST_DAILY_LIMIT;

  if (isMemoryRateLimited(ipHash, shortLimit)) {
    return { ok: false, error: msg('提交过于频繁，请 10 分钟后再试', 'Too many submissions. Please try again in 10 minutes.') };
  }

  const now = Date.now();
  const shortSince = new Date(now - SHORT_WINDOW_MS);
  const dailySince = new Date(now - DAILY_WINDOW_MS);

  const [recentCount, dailyCount] = await Promise.all([
    prisma.analyticsLog.count({
      where: {
        ipHash,
        resourceType: 'SUBMISSION',
        timestamp: { gte: shortSince },
      },
    }),
    prisma.analyticsLog.count({
      where: {
        ipHash,
        resourceType: 'SUBMISSION',
        timestamp: { gte: dailySince },
      },
    }),
  ]);

  if (recentCount >= shortLimit) {
    return { ok: false, error: msg('提交过于频繁，请 10 分钟后再试', 'Too many submissions. Please try again in 10 minutes.') };
  }
  if (dailyCount >= dailyLimit) {
    return { ok: false, error: msg('今日提交次数已达上限，请明天再试', 'Daily submission limit reached. Please try again tomorrow.') };
  }

  // 5. 同官网链接 24 小时冷却（拦截分布式脚本重复轰炸同一站点）
  if (normalizedUrl) {
    const recentSameUrl = await prisma.toolSubmission.findFirst({
      where: {
        url: normalizedUrl,
        createdAt: { gte: dailySince },
      },
      select: { id: true },
    });
    if (recentSameUrl) {
      return { ok: false, error: msg('该官网链接在 24 小时内已提交过，请勿重复提交', 'This URL was already submitted within the last 24 hours.') };
    }
  }

  return { ok: true, ipHash };
}
