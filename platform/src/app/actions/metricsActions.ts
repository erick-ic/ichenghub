import prisma from '@/lib/prisma'
import { Prisma } from '@prisma/client'

let pendingSuccess = 0
let pendingFailed = 0
let pendingAi = 0
let flushTimer: NodeJS.Timeout | null = null
const MAX_ERRORS = 50
const METRICS_WINDOW_MS = 24 * 60 * 60 * 1000
const ERROR_LOG_RETENTION_MS = 7 * 24 * 60 * 60 * 1000
const ERROR_DEDUP_WINDOW_MS = 10 * 60 * 1000

export interface StoredErrorLog {
  ts: string
  firstTs?: string
  count?: number
  message: string
  status: number
  path: string
  method: string
  detail: string
  durationMs?: number
}

// 24 小时统计周期仅重置成功/失败计数器；errorLogs 独立按“最近 7 天 + 最多 50 条”滚动保留，
// 避免跨重置边界后把凌晨的线上报错一刀切清空。
async function ensureActiveMetricsWindow() {
  const now = new Date()
  const expiredBefore = new Date(now.getTime() - METRICS_WINDOW_MS)

  await prisma.systemMetrics.upsert({
    where: { id: 'current' },
    create: { id: 'current', resetAt: now, errorLogs: [] },
    update: {}
  })

  await prisma.systemMetrics.updateMany({
    where: { id: 'current', resetAt: { lte: expiredBefore } },
    data: {
      apiSuccess: 0,
      apiFailed: 0,
      aiErrors: 0,
      resetAt: now
    }
  })
}

function scheduleFlush() {
  if (flushTimer !== null) return
  flushTimer = setTimeout(async () => {
    flushTimer = null
    const success = pendingSuccess
    const failed = pendingFailed
    const ai = pendingAi
    pendingSuccess = 0
    pendingFailed = 0
    pendingAi = 0
    if (success === 0 && failed === 0 && ai === 0) return
    try {
      await ensureActiveMetricsWindow()
      await prisma.systemMetrics.update({
        where: { id: 'current' },
        data: {
          apiSuccess: { increment: success },
          apiFailed: { increment: failed },
          aiErrors: { increment: ai }
        }
      })
    } catch {}
  }, 1000)
}

export function recordSuccess() {
  pendingSuccess++
  scheduleFlush()
}

export function recordFailed() {
  pendingFailed++
  scheduleFlush()
}

export function recordAiError() {
  pendingAi++
  scheduleFlush()
}

export function recordDbLatency(ms: number) {
  try {
    ensureActiveMetricsWindow()
      .then(() => prisma.systemMetrics.update({
        where: { id: 'current' },
        data: { dbLatency: ms }
      }))
      .catch(() => {})
  } catch {}
}

function safeString(v: unknown, maxLen = 500): string {
  try {
    if (typeof v === 'string') return v.slice(0, maxLen)
    if (v instanceof Error) return v.message.slice(0, maxLen)
    return String(v).slice(0, maxLen)
  } catch {
    return ''
  }
}

function newestFirst(list: unknown[]): any[] {
  return [...list].sort((a: any, b: any) => {
    const aTime = typeof a?.ts === 'string' ? Date.parse(a.ts) : 0
    const bTime = typeof b?.ts === 'string' ? Date.parse(b.ts) : 0
    return (Number.isFinite(bTime) ? bTime : 0) - (Number.isFinite(aTime) ? aTime : 0)
  })
}

function pruneExpiredErrors(list: unknown[], nowMs: number): any[] {
  const cutoff = nowMs - ERROR_LOG_RETENTION_MS
  return list.filter((entry: any) => {
    const t = typeof entry?.ts === 'string' ? Date.parse(entry.ts) : NaN
    return Number.isFinite(t) ? t >= cutoff : true
  })
}

export function summarizeErrorLogs(rawLogs: unknown, nowMs: number = Date.now()): {
  total7d: number
  recent24h: number
} {
  const list = Array.isArray(rawLogs) ? rawLogs : []
  const active7d = pruneExpiredErrors(list, nowMs)
  const cutoff24h = nowMs - METRICS_WINDOW_MS
  let recent24h = 0
  for (const entry of active7d) {
    const t = typeof entry?.ts === 'string' ? Date.parse(entry.ts) : NaN
    if (Number.isFinite(t) && t >= cutoff24h) {
      recent24h++
    }
  }
  return { total7d: active7d.length, recent24h }
}

export async function recordApiError(
  info: {
    message?: string
    status?: number
    path?: string
    method?: string
    detail?: unknown
    durationMs?: number
  } = {}
) {
  try {
    await ensureActiveMetricsWindow()
    const nowMs = Date.now()
    const nowIso = new Date(nowMs).toISOString()
    const message = safeString(info.message) || 'Unknown API Error'
    const status = typeof info.status === 'number' ? info.status : 0
    const path = safeString(info.path) || ''
    const method = safeString(info.method) || ''
    const detail = safeString(
      typeof info.detail === 'string'
        ? info.detail
        : info.detail instanceof Error
        ? info.detail.stack || info.detail.message
        : info.detail === undefined
        ? ''
        : JSON.stringify(info.detail),
      2000
    )
    const durationMs =
      typeof info.durationMs === 'number' && Number.isFinite(info.durationMs) && info.durationMs >= 0
        ? Math.round(info.durationMs)
        : undefined

    const nextEntry: StoredErrorLog = {
      ts: nowIso,
      firstTs: nowIso,
      count: 1,
      message,
      status,
      path,
      method,
      detail,
      ...(durationMs !== undefined ? { durationMs } : {}),
    }

    await prisma.$transaction(async (tx) => {
      const metrics = await tx.systemMetrics.findUnique({
        where: { id: 'current' },
        select: { errorLogs: true }
      })
      const existing = pruneExpiredErrors(
        Array.isArray(metrics?.errorLogs) ? metrics.errorLogs : [],
        nowMs
      )

      // 10 分钟窗口内相同 method + path + status + message 自动聚合计数，防止刷屏冲爆 50 条槽位
      const dupIndex = existing.findIndex((item: any) => {
        if (!item || typeof item !== 'object') return false
        if (
          item.method !== method ||
          item.path !== path ||
          item.status !== status ||
          item.message !== message
        ) {
          return false
        }
        const itemMs = typeof item.ts === 'string' ? Date.parse(item.ts) : NaN
        return Number.isFinite(itemMs) && nowMs - itemMs <= ERROR_DEDUP_WINDOW_MS
      })

      let mergedList: any[]
      if (dupIndex >= 0) {
        const prev = existing[dupIndex] as StoredErrorLog
        const prevCount = typeof prev.count === 'number' && prev.count > 0 ? prev.count : 1
        const merged: StoredErrorLog = {
          ...prev,
          ts: nowIso,
          firstTs: prev.firstTs || prev.ts,
          count: prevCount + 1,
          detail: detail || prev.detail || '',
          ...(durationMs !== undefined ? { durationMs } : {}),
        }
        mergedList = [merged, ...existing.slice(0, dupIndex), ...existing.slice(dupIndex + 1)]
      } else {
        mergedList = [nextEntry, ...existing]
      }

      const nextLogs = newestFirst(mergedList).slice(0, MAX_ERRORS)

      await tx.systemMetrics.upsert({
        where: { id: 'current' },
        create: { id: 'current', errorLogs: nextLogs as Prisma.InputJsonValue },
        update: { errorLogs: nextLogs as Prisma.InputJsonValue }
      })
    })
  } catch {}
}

export async function getRecentErrors(limit = 20) {
  try {
    await ensureActiveMetricsWindow()
    const m = await prisma.systemMetrics.findUnique({
      where: { id: 'current' },
      select: { errorLogs: true }
    })
    const list: any[] = Array.isArray(m?.errorLogs) ? (m.errorLogs as any[]) : []
    const active = pruneExpiredErrors(list, Date.now())
    return newestFirst(active).slice(0, Math.max(0, Math.min(limit, MAX_ERRORS)))
  } catch {
    return []
  }
}

export async function trimErrorLogs() {
  try {
    await ensureActiveMetricsWindow()
    const m = await prisma.systemMetrics.findUnique({
      where: { id: 'current' },
      select: { errorLogs: true }
    })
    const list: any[] = Array.isArray(m?.errorLogs) ? (m.errorLogs as any[]) : []
    const trimmed = newestFirst(pruneExpiredErrors(list, Date.now())).slice(0, MAX_ERRORS)
    if (list.length !== trimmed.length || list.some((entry, index) => entry !== trimmed[index])) {
      await prisma.systemMetrics.update({
        where: { id: 'current' },
        data: { errorLogs: trimmed as Prisma.InputJsonValue }
      })
    }
  } catch {}
}

export async function clearErrorLogs() {
  try {
    await ensureActiveMetricsWindow()
    await prisma.systemMetrics.update({
      where: { id: 'current' },
      data: { errorLogs: [] }
    })
  } catch {}
}

export async function getSystemMetrics() {
  try {
    await ensureActiveMetricsWindow()
    return await prisma.systemMetrics.findUnique({ where: { id: 'current' } })
  } catch {
    return null
  }
}
