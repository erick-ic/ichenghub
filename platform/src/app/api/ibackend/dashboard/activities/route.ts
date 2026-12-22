import { NextRequest, NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import prisma from '@/lib/prisma'
import { isAdminAuthenticated } from '@/lib/admin-auth'
import { normalizeAnalyticsPath } from '@/lib/analytics-path'
import { getAnalyticsActionLabel } from '@/lib/analytics-labels'
import { formatAccountResourceName } from '@/lib/account-analytics'
import {
  type TrafficType,
  matchesTrafficFilter,
  normalizeTrafficFilter,
  resolveEffectiveTrafficType,
} from '@/lib/traffic-classifier'

export const dynamic = 'force-dynamic'

const RANGE_DAYS: Record<string, number> = {
  '1d': 1,
  '7d': 7,
  '30d': 30,
}

const ALLOWED_PAGE_SIZES = new Set([20, 50, 100])
const SEARCH_SCAN_LIMIT = 2000

const STATIC_TOOL_NAME_MAP: Record<string, string> = {
  '/qrcode': '极简二维码生成器',
  '/barcode': '本地条形码生成器',
  '/codecard': '代码与提示词卡片生成器',
  '/videogif': '本地视频转 GIF 工具',
  '/imgcompress': '图片压缩器',
  '/imgcrop': '图片裁剪工坊',
  '/imgsplit': '本地图片分割器',
  '/aiquota': 'AI 额度追踪器',
  '/convert': '图片格式转换矩阵',
}

function resolveStaticToolName(path: string | null): string {
  if (!path) return '自研工具'
  if (STATIC_TOOL_NAME_MAP[path]) return STATIC_TOOL_NAME_MAP[path]
  for (const [key, name] of Object.entries(STATIC_TOOL_NAME_MAP)) {
    if (path.endsWith(key) || path.includes(key)) return name
  }
  const segments = path.split('/').filter(Boolean)
  if (segments.length > 0) {
    const last = segments[segments.length - 1]
    return last.charAt(0).toUpperCase() + last.slice(1)
  }
  return '自研工具'
}

function maskIP(ipHash: string | null): string {
  if (!ipHash) return '匿名用户'
  return `访客 #${ipHash.slice(0, 8)}`
}

function maskEmail(email: string | null | undefined): string | null {
  if (!email) return null
  const trimmed = email.trim()
  const atIndex = trimmed.indexOf('@')
  if (atIndex <= 0) return null
  const local = trimmed.slice(0, atIndex)
  const domain = trimmed.slice(atIndex)
  const visible = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2)
  return `${visible}***${domain}`
}

function formatBeijingShortTime(timestamp: Date): string {
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZone: 'Asia/Shanghai',
  }).format(timestamp)
}

function getTimeAgo(timestamp: Date): string {
  const diff = Date.now() - timestamp.getTime()
  const seconds = Math.floor(diff / 1000)
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)

  if (days > 0) return `${days}天前`
  if (hours > 0) return `${hours}小时前`
  if (minutes > 0) return `${minutes}分钟前`
  return '刚刚'
}

interface RawLogRow {
  id: string
  actionType: string
  resourceType: string
  resourceId: string | null
  path: string
  ipHash: string | null
  userId: string | null
  userAgent: string | null
  trafficType: string
  effectiveTrafficType?: TrafficType
  timestamp: Date
}

async function hydrateLogs(rows: RawLogRow[]) {
  if (rows.length === 0) return []

  const toolIds = new Set<string>()
  const promptIds = new Set<string>()
  const blogIds = new Set<string>()
  const linkIds = new Set<string>()
  const toolSubmissionIds = new Set<string>()
  const demandIds = new Set<string>()
  const userIds = new Set<string>()

  for (const log of rows) {
    if (log.userId) userIds.add(log.userId)
    if (!log.resourceId) continue
    if (log.resourceType === 'TOOL') toolIds.add(log.resourceId)
    else if (log.resourceType === 'PROMPT') promptIds.add(log.resourceId)
    else if (log.resourceType === 'BLOG') blogIds.add(log.resourceId)
    else if (log.resourceType === 'LINK') linkIds.add(log.resourceId)
    else if (log.resourceType === 'SUBMISSION') {
      if (log.actionType === 'SUBMIT_TOOL') toolSubmissionIds.add(log.resourceId)
      else if (log.actionType === 'SUBMIT_DEMAND') demandIds.add(log.resourceId)
    }
  }

  const [tools, prompts, blogs, links, toolSubmissions, demands, users] = await Promise.all([
    toolIds.size > 0
      ? prisma.toolCard.findMany({ where: { id: { in: Array.from(toolIds) } }, select: { id: true, name: true } })
      : Promise.resolve([]),
    promptIds.size > 0
      ? prisma.prompt.findMany({ where: { id: { in: Array.from(promptIds) } }, select: { id: true, title: true } })
      : Promise.resolve([]),
    blogIds.size > 0
      ? prisma.blog.findMany({ where: { id: { in: Array.from(blogIds) } }, select: { id: true, titleZh: true, titleEn: true } })
      : Promise.resolve([]),
    linkIds.size > 0
      ? prisma.navLink.findMany({ where: { id: { in: Array.from(linkIds) } }, select: { id: true, name: true } })
      : Promise.resolve([]),
    toolSubmissionIds.size > 0
      ? prisma.toolSubmission.findMany({
          where: { id: { in: Array.from(toolSubmissionIds) } },
          select: { id: true, name: true },
        })
      : Promise.resolve([]),
    demandIds.size > 0
      ? prisma.toolDemand.findMany({
          where: { id: { in: Array.from(demandIds) } },
          select: { id: true, title: true },
        })
      : Promise.resolve([]),
    userIds.size > 0
      ? prisma.user.findMany({
          where: { id: { in: Array.from(userIds) } },
          select: { id: true, name: true, email: true, image: true },
        })
      : Promise.resolve([]),
  ])

  const toolMap = new Map(tools.map((t) => [t.id, t.name]))
  const promptMap = new Map(prompts.map((p) => [p.id, p.title]))
  const blogMap = new Map(blogs.map((b) => [b.id, b.titleZh || b.titleEn]))
  const linkMap = new Map(links.map((l) => [l.id, l.name]))
  const submissionMap = new Map<string, string>([
    ...toolSubmissions.map((s): [string, string] => [s.id, s.name]),
    ...demands.map((d): [string, string] => [d.id, d.title]),
  ])
  const userMap = new Map(users.map((u) => [u.id, { name: u.name, email: u.email, image: u.image }]))

  return rows.map((log) => {
    const normalizedPath = normalizeAnalyticsPath(log.path)
    let resourceName = 'Unknown'
    if (log.resourceType === 'TOOL') {
      resourceName = (log.resourceId && toolMap.get(log.resourceId)) || resolveStaticToolName(normalizedPath)
    } else if (log.resourceType === 'PROMPT') {
      resourceName = promptMap.get(log.resourceId || '') || 'Unknown Prompt'
    } else if (log.resourceType === 'BLOG') {
      resourceName = blogMap.get(log.resourceId || '') || 'Unknown Blog'
    } else if (log.resourceType === 'LINK') {
      resourceName = linkMap.get(log.resourceId || '') || 'Unknown Link'
    } else if (log.resourceType === 'SUBMISSION') {
      resourceName =
        (log.resourceId && submissionMap.get(log.resourceId)) ||
        (log.actionType === 'SUBMIT_DEMAND' ? '功能许愿' : '工具推荐')
    } else if (log.resourceType === 'ACCOUNT') {
      resourceName = formatAccountResourceName(log.resourceId)
    } else if (log.resourceType === 'PAGE') {
      resourceName = normalizedPath || 'Unknown Page'
    }

    let actorLabel = maskIP(log.ipHash)
    let actorImage: string | null = null
    let isSignedIn = false
    if (log.userId) {
      const user = userMap.get(log.userId)
      actorLabel = user?.name?.trim() || maskEmail(user?.email) || `用户 #${log.userId.slice(0, 6)}`
      actorImage = user?.image || null
      isSignedIn = true
    }

    return {
      id: log.id,
      actionType: log.actionType,
      resourceType: log.resourceType,
      resourceName,
      path: normalizedPath,
      actorLabel,
      actorImage,
      isSignedIn,
      trafficType: log.effectiveTrafficType ?? resolveEffectiveTrafficType(log),
      timeAgo: getTimeAgo(log.timestamp),
      exactTime: formatBeijingShortTime(log.timestamp),
    }
  })
}

export async function GET(request: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { searchParams } = request.nextUrl
  const rangeParam = searchParams.get('range') || '7d'
  const days = RANGE_DAYS[rangeParam] ?? 7
  const traffic = normalizeTrafficFilter(searchParams.get('traffic'))
  const identity = searchParams.get('identity') || 'all'
  const scope = searchParams.get('scope') || 'all'
  const query = (searchParams.get('q') || '').trim().toLowerCase()

  const rawPage = Number.parseInt(searchParams.get('page') || '1', 10)
  const rawPageSize = Number.parseInt(searchParams.get('pageSize') || '50', 10)
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1
  const pageSize = ALLOWED_PAGE_SIZES.has(rawPageSize) ? rawPageSize : 50

  const since = new Date(Date.now() - days * 24 * 3600 * 1000)
  const baseWhere: Prisma.AnalyticsLogWhereInput = { timestamp: { gte: since } }

  const isPageView = (row: { actionType: string; resourceType: string }) =>
    row.actionType === 'VIEW' && row.resourceType === 'PAGE'

  try {
    // 统一在应用层按 resolveEffectiveTrafficType 过滤，确保历史未打标数据也能与看板保持完全一致口径
    const allWindowRows = await prisma.analyticsLog.findMany({
      where: baseWhere,
      orderBy: { timestamp: 'desc' },
      take: SEARCH_SCAN_LIMIT,
      select: {
        id: true,
        actionType: true,
        resourceType: true,
        resourceId: true,
        path: true,
        ipHash: true,
        userId: true,
        userAgent: true,
        trafficType: true,
        timestamp: true,
      },
    })

    const trafficMatchedRows: RawLogRow[] = []
    let signedInCount = 0
    let pageViewCount = 0

    for (const row of allWindowRows) {
      const effectiveTrafficType = resolveEffectiveTrafficType(row)
      if (!matchesTrafficFilter(effectiveTrafficType, traffic)) continue
      trafficMatchedRows.push({ ...row, effectiveTrafficType })
      if (row.userId) signedInCount++
      if (isPageView(row)) pageViewCount++
    }

    const allCount = trafficMatchedRows.length
    const counts = {
      all: allCount,
      signedIn: signedInCount,
      guest: Math.max(0, allCount - signedInCount),
      key: Math.max(0, allCount - pageViewCount),
      pageView: pageViewCount,
    }

    const filteredRows = trafficMatchedRows.filter((row) => {
      if (identity === 'signed_in' && !row.userId) return false
      if (identity === 'guest' && row.userId) return false
      if (scope === 'page_view' && !isPageView(row)) return false
      if (scope === 'key' && isPageView(row)) return false
      return true
    })

    if (!query) {
      const total = filteredRows.length
      const totalPages = Math.max(1, Math.ceil(total / pageSize))
      const safePage = Math.min(page, totalPages)
      const slice = filteredRows.slice((safePage - 1) * pageSize, safePage * pageSize)
      const items = await hydrateLogs(slice)
      return NextResponse.json({
        items,
        total,
        page: safePage,
        pageSize,
        totalPages,
        counts,
      })
    }

    // 有关键词搜索时：关联资源名称后做全字段模糊匹配
    const hydrated = await hydrateLogs(filteredRows)
    const matched = hydrated.filter((item) => {
      const actionLabel = getAnalyticsActionLabel(item.actionType, item.resourceType).toLowerCase()
      return (
        item.actorLabel.toLowerCase().includes(query) ||
        item.resourceName.toLowerCase().includes(query) ||
        (item.path || '').toLowerCase().includes(query) ||
        actionLabel.includes(query)
      )
    })

    const total = matched.length
    const totalPages = Math.max(1, Math.ceil(total / pageSize))
    const safePage = Math.min(page, totalPages)
    const items = matched.slice((safePage - 1) * pageSize, safePage * pageSize)

    return NextResponse.json({
      items,
      total,
      page: safePage,
      pageSize,
      totalPages,
      counts,
    })
  } catch (error) {
    console.error('[api/ibackend/dashboard/activities] query failed:', error)
    return NextResponse.json({ error: 'Failed to load activities' }, { status: 500 })
  }
}
