import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import {
  asImageRefs,
  isHandledReportStatus,
  isImageModuleKey,
  mergeRefs,
  type ImageRef,
} from '@/lib/image-health'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// 同 (url, module, recordId) 在该时间窗口内只计数 +1，防止前台反复刷新把计数刷爆
const COUNT_WINDOW_MS = 60 * 60 * 1000 // 1 小时

function isValidHttpUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const trimmed = value.trim()
  if (!trimmed || trimmed.length > 2048) return false
  return /^https?:\/\//i.test(trimmed)
}

/**
 * 前台图片失效上报入口（公开接口，访客浏览触发）。
 * 按 imageUrl 聚合写入 BrokenImageReport；1 小时内重复上报只更新活跃时间不重复计数。
 */
export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid body' }, { status: 400 })
  }

  const url = (body as { url?: unknown })?.url
  if (!isValidHttpUrl(url)) {
    return NextResponse.json({ ok: false, error: 'invalid url' }, { status: 400 })
  }
  const trimmedUrl = url.trim()

  const rawModule = (body as { module?: unknown })?.module
  const rawRecordId = (body as { recordId?: unknown })?.recordId
  const mod = isImageModuleKey(rawModule) ? rawModule : undefined
  const recordId = typeof rawRecordId === 'string' ? rawRecordId.trim() : undefined
  const newRefs: ImageRef[] = mod && recordId ? [{ module: mod, recordId }] : []

  const now = new Date()

  try {
    const existing = await prisma.brokenImageReport.findUnique({
      where: { imageUrl: trimmedUrl },
      select: { id: true, reportCount: true, lastSeenAt: true, status: true, refs: true },
    })

    if (existing) {
      const shouldCount = now.getTime() - existing.lastSeenAt.getTime() > COUNT_WINDOW_MS
      const merged = mergeRefs(asImageRefs(existing.refs), newRefs)
      const isHandled = isHandledReportStatus(existing.status)
      const shouldReopen = !isHandled && existing.status !== 'PENDING'

      await prisma.brokenImageReport.update({
        where: { id: existing.id },
        data: {
          reportCount: shouldCount ? existing.reportCount + 1 : existing.reportCount,
          lastSeenAt: now,
          refs: merged,
          // 此前已标记已修复/已忽略，保持原状态不再回到待处理；此前为正常（OK）则重置回待处理
          status: shouldReopen ? 'PENDING' : existing.status,
          resolvedAt: shouldReopen ? null : undefined,
        },
      })
    } else {
      await prisma.brokenImageReport.create({
        data: {
          imageUrl: trimmedUrl,
          refs: newRefs,
          source: 'FRONTEND',
          status: 'PENDING',
          reportCount: 1,
          firstSeenAt: now,
          lastSeenAt: now,
        },
      })
    }

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('[api/image-health/report] failed:', error)
    return NextResponse.json({ ok: false, error: 'internal error' }, { status: 500 })
  }
}
