import prisma from '@/lib/prisma'
import { getBeijingDayKey, getBeijingHour } from '@/lib/time'
import { normalizeAnalyticsPath } from '@/lib/analytics-path'
import { formatAccountResourceName } from '@/lib/account-analytics'
import {
  type TrafficFilter,
  matchesTrafficFilter,
  normalizeTrafficFilter,
  resolveEffectiveTrafficType,
} from '@/lib/traffic-classifier'
import {
  Eye,
  Users,
  MousePointerClick,
  UserPlus,
  Activity,
  Globe,
  Clock,
  Smartphone,
  Wrench,
  Lightbulb,
  FileText,
  Link2,
  FolderOpen,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import RefreshButton from './RefreshButton'
import { TrendChart } from './TrendChart'
import { LanguagePieChart } from './LanguagePieChart'
import { DeviceDistribution } from './DeviceDistribution'
import { HourlyChart } from './HourlyChart'
import { RangeSelector, TrafficSelector, DashboardRange } from './RangeSelector'
import { RecentActivity } from './RecentActivity'
import { TopPaths } from './TopPaths'
import { ClickVolcanoChart, VolcanoPoint, VolcanoCategory, VolcanoZone } from './ClickVolcanoChart'
import { RuleHint } from './RuleHint'

export const dynamic = 'force-dynamic'

const LANGUAGE_COLORS = ['#e52129', '#3b82f6', '#94a3b8', '#cbd5e1', '#e2e8f0']

const RANGE_META: Record<
  DashboardRange,
  { label: string; prevLabel: string; days: number; chartTitle: string; chartTooltip: string }
> = {
  '1d': {
    label: '近 24 小时',
    prevLabel: '较前 24h',
    days: 1,
    chartTitle: '24 小时访问趋势',
    chartTooltip: '最近 24 小时按北京小时（UTC+8）聚合的趋势变化',
  },
  '7d': {
    label: '近 7 天',
    prevLabel: '较前 7 天',
    days: 7,
    chartTitle: '7日访问趋势',
    chartTooltip: '最近 7 个北京日历日（UTC+8）按天聚合的趋势变化',
  },
  '30d': {
    label: '近 30 天',
    prevLabel: '较前 30 天',
    days: 30,
    chartTitle: '30日访问趋势',
    chartTooltip: '最近 30 个北京日历日（UTC+8）按天聚合的趋势变化',
  },
}

type TrendTone = 'up' | 'down' | 'flat'

function formatPeriodDelta(current: number, previous: number, prevLabel: string): { text: string; tone: TrendTone } {
  if (previous === 0) {
    if (current === 0) return { text: `${prevLabel} 持平`, tone: 'flat' }
    return { text: `${prevLabel} +${current}`, tone: 'up' }
  }
  const pct = Math.round(((current - previous) / previous) * 100)
  if (pct > 0) return { text: `${prevLabel} +${pct}%`, tone: 'up' }
  if (pct < 0) return { text: `${prevLabel} ${pct}%`, tone: 'down' }
  return { text: `${prevLabel} 持平`, tone: 'flat' }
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

function resolveActivityActor(
  userId: string | null,
  ipHash: string | null,
  userMap: Map<string, { name: string | null; email: string | null; image: string | null }>
): { actorLabel: string; actorImage: string | null; isSignedIn: boolean } {
  if (userId) {
    const user = userMap.get(userId)
    const displayName = user?.name?.trim() || maskEmail(user?.email) || `用户 #${userId.slice(0, 6)}`
    return { actorLabel: displayName, actorImage: user?.image || null, isSignedIn: true }
  }
  return { actorLabel: maskIP(ipHash), actorImage: null, isSignedIn: false }
}

const RECENT_ACTIVITY_LIMIT = 100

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

function isMobile(userAgent: string | null): boolean {
  if (!userAgent) return false
  return /Mobile|Android|iPhone|iPad|iPod|BlackBerry|Windows Phone/i.test(userAgent)
}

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

async function getAnalyticsData(range: DashboardRange, traffic: TrafficFilter) {
  const { days } = RANGE_META[range]
  const nowMs = Date.now()
  const windowMs = days * 24 * 3600 * 1000
  const since = new Date(nowMs - windowMs)
  const prevSince = new Date(nowMs - windowMs * 2)

  const [rawLogs, rawPrevLogs, newUsers, prevNewUsers] = await Promise.all([
    prisma.analyticsLog.findMany({
      where: { timestamp: { gte: since } },
      orderBy: { timestamp: 'desc' },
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
    }),
    prisma.analyticsLog.findMany({
      where: { timestamp: { gte: prevSince, lt: since } },
      select: {
        actionType: true,
        resourceType: true,
        resourceId: true,
        path: true,
        ipHash: true,
        userId: true,
        userAgent: true,
        trafficType: true,
      },
    }),
    prisma.user.count({ where: { createdAt: { gte: since } } }),
    prisma.user.count({ where: { createdAt: { gte: prevSince, lt: since } } }),
  ])

  let humanCount = 0
  let botCount = 0

  const classifiedLogs = rawLogs.map((log) => {
    const effectiveTrafficType = resolveEffectiveTrafficType(log)
    if (effectiveTrafficType === 'HUMAN') humanCount++
    else botCount++
    return { ...log, effectiveTrafficType }
  })

  const logs = classifiedLogs.filter((log) => matchesTrafficFilter(log.effectiveTrafficType, traffic))
  const prevLogs = rawPrevLogs.filter((log) =>
    matchesTrafficFilter(resolveEffectiveTrafficType(log), traffic)
  )

  const trafficBreakdown = {
    all: rawLogs.length,
    human: humanCount,
    bot: botCount,
  }

  const totalPV = logs.length
  const uniqueUV = new Set(logs.map((l) => l.ipHash).filter(Boolean)).size
  const activeSignedInUsers = new Set(logs.map((l) => l.userId).filter(Boolean)).size
  const toolClicks = logs.filter((l) => l.actionType === 'CLICK' && l.resourceType === 'TOOL').length
  const promptCopies = logs.filter((l) => l.actionType === 'COPY' && l.resourceType === 'PROMPT').length
  const blogCopies = logs.filter((l) => l.actionType === 'COPY' && l.resourceType === 'BLOG').length
  const linkClicks = logs.filter((l) => l.actionType === 'CLICK' && l.resourceType === 'LINK').length
  const totalInteractions = toolClicks + promptCopies + blogCopies + linkClicks

  const prevPV = prevLogs.length
  const prevUV = new Set(prevLogs.map((l) => l.ipHash).filter(Boolean)).size
  const prevInteractions = prevLogs.filter(
    (l) =>
      (l.actionType === 'CLICK' && (l.resourceType === 'TOOL' || l.resourceType === 'LINK')) ||
      (l.actionType === 'COPY' && (l.resourceType === 'PROMPT' || l.resourceType === 'BLOG'))
  ).length

  let chartData: { date: string; pv: number; uv: number; clicks: number; copies: number }[]

  if (range === '1d') {
    const bucketKeys: { key: string; label: string }[] = []
    for (let i = 23; i >= 0; i--) {
      const t = new Date(nowMs - i * 3600 * 1000)
      const dayKey = getBeijingDayKey(t)
      const hour = getBeijingHour(t).toString().padStart(2, '0')
      bucketKeys.push({ key: `${dayKey}-${hour}`, label: `${hour}:00` })
    }
    const hourlyStats = new Map<string, { pv: number; uv: Set<string>; clicks: number; copies: number }>()
    for (const b of bucketKeys) {
      hourlyStats.set(b.key, { pv: 0, uv: new Set(), clicks: 0, copies: 0 })
    }
    logs.forEach((log) => {
      const key = `${getBeijingDayKey(log.timestamp)}-${getBeijingHour(log.timestamp).toString().padStart(2, '0')}`
      const stat = hourlyStats.get(key)
      if (!stat) return
      stat.pv++
      if (log.ipHash) stat.uv.add(log.ipHash)
      if (log.actionType === 'CLICK' && log.resourceType === 'TOOL') stat.clicks++
      if (log.actionType === 'COPY' && log.resourceType === 'PROMPT') stat.copies++
    })
    chartData = bucketKeys.map(({ key, label }) => {
      const stat = hourlyStats.get(key)!
      return {
        date: label,
        pv: stat.pv,
        uv: stat.uv.size,
        clicks: stat.clicks,
        copies: stat.copies,
      }
    })
  } else {
    const dayKeys: string[] = []
    for (let i = days - 1; i >= 0; i--) {
      dayKeys.push(getBeijingDayKey(new Date(nowMs - i * 24 * 3600 * 1000)))
    }
    const dailyStats = new Map<string, { pv: number; uv: Set<string>; clicks: number; copies: number }>()
    for (const key of dayKeys) {
      dailyStats.set(key, { pv: 0, uv: new Set(), clicks: 0, copies: 0 })
    }
    logs.forEach((log) => {
      const date = getBeijingDayKey(log.timestamp)
      const stat = dailyStats.get(date)
      if (!stat) return
      stat.pv++
      if (log.ipHash) stat.uv.add(log.ipHash)
      if (log.actionType === 'CLICK' && log.resourceType === 'TOOL') stat.clicks++
      if (log.actionType === 'COPY' && log.resourceType === 'PROMPT') stat.copies++
    })
    chartData = dayKeys.map((date) => {
      const stat = dailyStats.get(date)!
      return {
        date: date.substring(5),
        pv: stat.pv,
        uv: stat.uv.size,
        clicks: stat.clicks,
        copies: stat.copies,
      }
    })
  }

  const toolClickMap = new Map<string, number>()
  const toolViewMap = new Map<string, number>()
  const promptCopyMap = new Map<string, number>()
  const promptViewMap = new Map<string, number>()
  const linkClickMap = new Map<string, number>()
  const blogViewMap = new Map<string, number>()
  const blogCopyMap = new Map<string, number>()

  logs.forEach((log) => {
    if (!log.resourceId) return
    if (log.resourceType === 'TOOL') {
      if (log.actionType === 'CLICK') toolClickMap.set(log.resourceId, (toolClickMap.get(log.resourceId) || 0) + 1)
      if (log.actionType === 'VIEW') toolViewMap.set(log.resourceId, (toolViewMap.get(log.resourceId) || 0) + 1)
    }
    if (log.resourceType === 'PROMPT') {
      if (log.actionType === 'COPY') promptCopyMap.set(log.resourceId, (promptCopyMap.get(log.resourceId) || 0) + 1)
      if (log.actionType === 'VIEW') promptViewMap.set(log.resourceId, (promptViewMap.get(log.resourceId) || 0) + 1)
    }
    if (log.resourceType === 'LINK' && log.actionType === 'CLICK') {
      linkClickMap.set(log.resourceId, (linkClickMap.get(log.resourceId) || 0) + 1)
    }
    if (log.resourceType === 'BLOG') {
      if (log.actionType === 'VIEW') blogViewMap.set(log.resourceId, (blogViewMap.get(log.resourceId) || 0) + 1)
      if (log.actionType === 'COPY') blogCopyMap.set(log.resourceId, (blogCopyMap.get(log.resourceId) || 0) + 1)
    }
  })

  const [tools, prompts, blogs, links] = await Promise.all([
    prisma.toolCard.findMany({
      where: {
        id: {
          in: Array.from(
            new Set([
              ...toolClickMap.keys(),
              ...toolViewMap.keys(),
              ...prevLogs.filter((l) => l.resourceType === 'TOOL' && l.resourceId).map((l) => l.resourceId as string),
            ])
          ),
        },
      },
      select: { id: true, name: true },
    }),
    prisma.prompt.findMany({
      where: {
        id: {
          in: Array.from(
            new Set([
              ...promptCopyMap.keys(),
              ...promptViewMap.keys(),
              ...prevLogs.filter((l) => l.resourceType === 'PROMPT' && l.resourceId).map((l) => l.resourceId as string),
            ])
          ),
        },
      },
      select: { id: true, title: true },
    }),
    prisma.blog.findMany({
      where: {
        id: {
          in: Array.from(
            new Set([
              ...blogViewMap.keys(),
              ...blogCopyMap.keys(),
              ...prevLogs.filter((l) => l.resourceType === 'BLOG' && l.resourceId).map((l) => l.resourceId as string),
            ])
          ),
        },
      },
      select: { id: true, titleZh: true, titleEn: true },
    }),
    prisma.navLink.findMany({
      where: {
        id: {
          in: Array.from(
            new Set([
              ...linkClickMap.keys(),
              ...prevLogs.filter((l) => l.resourceType === 'LINK' && l.resourceId).map((l) => l.resourceId as string),
            ])
          ),
        },
      },
      select: { id: true, name: true },
    }),
  ])

  const toolMap = new Map(tools.map((t) => [t.id, t.name]))
  const promptMap = new Map(prompts.map((p) => [p.id, p.title]))
  const blogMap = new Map(blogs.map((b) => [b.id, b.titleZh || b.titleEn]))
  const linkMap = new Map(links.map((l) => [l.id, l.name]))

  const topTools = tools
    .map((t) => ({
      id: t.id,
      name: t.name,
      clicks: toolClickMap.get(t.id) || 0,
      views: toolViewMap.get(t.id) || 0,
    }))
    .sort((a, b) => b.clicks + b.views - (a.clicks + a.views))
    .slice(0, 5)

  const topPrompts = Array.from(promptCopyMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id, copies]) => ({
      id,
      title: promptMap.get(id) || 'Unknown Prompt',
      copies,
      views: promptViewMap.get(id) || 0,
    }))

  const topBlogs = blogs
    .map((b) => ({
      id: b.id,
      title: b.titleZh || b.titleEn,
      views: blogViewMap.get(b.id) || 0,
      copies: blogCopyMap.get(b.id) || 0,
    }))
    .sort((a, b) => b.views + b.copies - (a.views + a.copies))
    .slice(0, 5)

  const topLinks = Array.from(linkClickMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id, clicks]) => ({
      id,
      name: linkMap.get(id) || 'Unknown Link',
      clicks,
    }))

  const languageMap = new Map<string, number>()
  logs.forEach((log) => {
    const path = normalizeAnalyticsPath(log.path)
    let lang = '其他'
    if (path === '/' || path === '' || path === '/zh' || path.startsWith('/zh/') || path === '/cn' || path.startsWith('/cn/')) {
      lang = '中文 (zh)'
    } else if (path === '/en' || path.startsWith('/en/')) {
      lang = 'English (en)'
    }
    languageMap.set(lang, (languageMap.get(lang) || 0) + 1)
  })
  const totalLang = Array.from(languageMap.values()).reduce((a, b) => a + b, 0)
  const languageDistribution = Array.from(languageMap.entries())
    .map(([name, value]) => ({
      name,
      value,
      percent: totalLang > 0 ? Math.round((value / totalLang) * 10000) / 100 : 0,
    }))
    .sort((a, b) => b.value - a.value)

  const pathMap = new Map<string, number>()
  logs.forEach((log) => {
    const path = normalizeAnalyticsPath(log.path)
    if (path && path !== '/') {
      pathMap.set(path, (pathMap.get(path) || 0) + 1)
    }
  })
  const totalPaths = Array.from(pathMap.values()).reduce((a, b) => a + b, 0)
  const topPaths = Array.from(pathMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([path, count]) => ({
      path,
      count,
      percent: totalPaths > 0 ? Math.round((count / totalPaths) * 10000) / 100 : 0,
    }))

  const deviceMap = new Map<string, number>()
  logs.forEach((log) => {
    const device = isMobile(log.userAgent) ? 'mobile' : 'desktop'
    deviceMap.set(device, (deviceMap.get(device) || 0) + 1)
  })
  const totalDevices = Array.from(deviceMap.values()).reduce((a, b) => a + b, 0)
  const deviceDistribution = [
    {
      name: '移动端',
      value: deviceMap.get('mobile') || 0,
      percent: totalDevices > 0 ? Math.round(((deviceMap.get('mobile') || 0) / totalDevices) * 10000) / 100 : 0,
      type: 'mobile' as const,
    },
    {
      name: 'PC 端',
      value: deviceMap.get('desktop') || 0,
      percent: totalDevices > 0 ? Math.round(((deviceMap.get('desktop') || 0) / totalDevices) * 10000) / 100 : 0,
      type: 'desktop' as const,
    },
  ]

  const hourlyMap = new Map<number, number>()
  for (let i = 0; i < 24; i++) hourlyMap.set(i, 0)
  logs.forEach((log) => {
    const hour = getBeijingHour(log.timestamp)
    hourlyMap.set(hour, (hourlyMap.get(hour) || 0) + 1)
  })
  const hourlyData = Array.from(hourlyMap.entries()).map(([hour, count]) => ({
    hour: hour.toString().padStart(2, '0') + ':00',
    count,
  }))

  const recentLogs = logs.slice(0, RECENT_ACTIVITY_LIMIT)
  const recentToolSubmissionIds = recentLogs
    .filter((log) => log.resourceType === 'SUBMISSION' && log.actionType === 'SUBMIT_TOOL' && log.resourceId)
    .map((log) => log.resourceId as string)
  const recentDemandIds = recentLogs
    .filter((log) => log.resourceType === 'SUBMISSION' && log.actionType === 'SUBMIT_DEMAND' && log.resourceId)
    .map((log) => log.resourceId as string)
  const recentUserIds = Array.from(
    new Set(
      recentLogs
        .map((log) => log.userId)
        .filter((id): id is string => Boolean(id))
    )
  )

  const [recentToolSubmissions, recentDemands, recentUsers] = await Promise.all([
    recentToolSubmissionIds.length > 0
      ? prisma.toolSubmission.findMany({
          where: { id: { in: recentToolSubmissionIds } },
          select: { id: true, name: true },
        })
      : Promise.resolve([]),
    recentDemandIds.length > 0
      ? prisma.toolDemand.findMany({
          where: { id: { in: recentDemandIds } },
          select: { id: true, title: true },
        })
      : Promise.resolve([]),
    recentUserIds.length > 0
      ? prisma.user.findMany({
          where: { id: { in: recentUserIds } },
          select: { id: true, name: true, email: true, image: true },
        })
      : Promise.resolve([]),
  ])

  const recentUserMap = new Map(
    recentUsers.map((user) => [user.id, { name: user.name, email: user.email, image: user.image }])
  )

  const submissionNameMap = new Map<string, string>([
    ...recentToolSubmissions.map((item): [string, string] => [item.id, item.name]),
    ...recentDemands.map((item): [string, string] => [item.id, item.title]),
  ])

  const recentActivity = recentLogs.map((log) => {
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
        (log.resourceId && submissionNameMap.get(log.resourceId)) ||
        (log.actionType === 'SUBMIT_DEMAND' ? '功能许愿' : '工具推荐')
    } else if (log.resourceType === 'ACCOUNT') {
      resourceName = formatAccountResourceName(log.resourceId)
    } else if (log.resourceType === 'PAGE') {
      resourceName = normalizedPath || 'Unknown Page'
    }
    const { actorLabel, actorImage, isSignedIn } = resolveActivityActor(log.userId, log.ipHash, recentUserMap)
    return {
      id: log.id,
      actionType: log.actionType,
      resourceType: log.resourceType,
      resourceName,
      path: normalizedPath,
      actorLabel,
      actorImage,
      isSignedIn,
      trafficType: log.effectiveTrafficType,
      timeAgo: getTimeAgo(log.timestamp),
      exactTime: formatBeijingShortTime(log.timestamp),
    }
  })

  // 聚合高频点击/互动区域（用于火山图：横轴 log2FC 变化幅度，纵轴 log10 活跃强度）
  const zoneMeta = new Map<string, { name: string; category: VolcanoCategory; current: number; prev: number }>()

  const getZoneInfo = (log: { resourceType: string; resourceId: string | null; path: string | null }): { key: string; name: string; category: VolcanoCategory } | null => {
    const normalizedPath = normalizeAnalyticsPath(log.path)
    if (log.resourceType === 'TOOL') {
      if (log.resourceId && toolMap.has(log.resourceId)) {
        const name = toolMap.get(log.resourceId)!
        return { key: `TOOL:${name}`, name, category: '工具' }
      }
      if (normalizedPath) {
        const staticName = resolveStaticToolName(normalizedPath)
        return { key: `TOOL:${staticName}`, name: staticName, category: '工具' }
      }
      return null
    }
    if (log.resourceType === 'LINK' && log.resourceId && linkMap.has(log.resourceId)) {
      return { key: `LINK:${log.resourceId}`, name: linkMap.get(log.resourceId)!, category: '导航' }
    }
    if (log.resourceType === 'PROMPT' && log.resourceId && promptMap.has(log.resourceId)) {
      return { key: `PROMPT:${log.resourceId}`, name: promptMap.get(log.resourceId)!, category: '提示词' }
    }
    if (log.resourceType === 'BLOG' && log.resourceId && blogMap.has(log.resourceId)) {
      return { key: `BLOG:${log.resourceId}`, name: blogMap.get(log.resourceId)!, category: '博客' }
    }
    if (normalizedPath && normalizedPath !== '/') {
      return { key: `PAGE:${normalizedPath}`, name: normalizedPath, category: '页面' }
    }
    return null
  }

  logs.forEach((log) => {
    const info = getZoneInfo(log)
    if (!info) return
    const existing = zoneMeta.get(info.key)
    if (existing) existing.current++
    else zoneMeta.set(info.key, { name: info.name, category: info.category, current: 1, prev: 0 })
  })

  prevLogs.forEach((log) => {
    const info = getZoneInfo(log)
    if (!info) return
    const existing = zoneMeta.get(info.key)
    if (existing) existing.prev++
    else zoneMeta.set(info.key, { name: info.name, category: info.category, current: 0, prev: 1 })
  })

  const rawZones = Array.from(zoneMeta.entries())
    .map(([id, item]) => ({
      id,
      name: item.name,
      category: item.category,
      currentCount: item.current,
      prevCount: item.prev,
      log2FC: Math.round(Math.log2((item.current + 1) / (item.prev + 1)) * 100) / 100,
      intensity: Math.round(Math.log10(item.current + 1) * 100) / 100,
    }))
    .filter((item) => item.currentCount > 0 || item.prevCount >= 2)

  const sortedIntensities = rawZones.map((z) => z.intensity).sort((a, b) => a - b)
  const highIntensityCutoff =
    sortedIntensities.length >= 4
      ? Math.max(0.48, sortedIntensities[Math.floor(sortedIntensities.length * 0.65)])
      : 0.48

  const volcanoPoints: VolcanoPoint[] = rawZones
    .map((item) => {
      let zone: VolcanoZone = 'normal'
      if (item.intensity >= highIntensityCutoff) {
        if (item.log2FC >= 0.5) zone = 'surge'
        else if (item.log2FC <= -0.5) zone = 'cooling'
        else zone = 'steady'
      } else if (item.log2FC <= -0.8 && item.prevCount >= 3) {
        zone = 'cooling'
      }
      return { ...item, zone }
    })
    .sort((a, b) => b.currentCount - a.currentCount)
    .slice(0, 60)

  return {
    trafficBreakdown,
    totalPV,
    prevPV,
    uniqueUV,
    prevUV,
    totalInteractions,
    prevInteractions,
    toolClicks,
    promptCopies,
    blogCopies,
    newUsers,
    prevNewUsers,
    activeSignedInUsers,
    chartData,
    volcanoPoints,
    topTools,
    topPrompts,
    topBlogs,
    topLinks,
    languageDistribution,
    topPaths,
    deviceDistribution,
    hourlyData,
    recentActivity,
  }
}

function KpiCard({
  title,
  rule,
  ruleAlign = 'left',
  value,
  subtitle,
  delta,
  icon,
  iconBg,
}: {
  title: string
  rule: string
  ruleAlign?: 'left' | 'center' | 'right' | 'mobile-right'
  value: number
  subtitle: string
  delta: { text: string; tone: TrendTone }
  icon: React.ReactNode
  iconBg: string
}) {
  const deltaClass =
    delta.tone === 'up'
      ? 'bg-red-50 text-red-600'
      : delta.tone === 'down'
        ? 'bg-emerald-50 text-emerald-700'
        : 'bg-slate-100 text-slate-500'

  return (
    <Card className="h-full min-w-0 border border-slate-100 bg-white shadow-sm transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-[#e52129]/20 hover:shadow-xl">
      <CardContent className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <RuleHint text={rule} align={ruleAlign}>
            <span className="text-xs font-medium text-slate-500 sm:text-sm">{title}</span>
          </RuleHint>
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconBg}`}>
            {icon}
          </span>
        </div>
        <div className="mt-2 flex flex-wrap items-baseline gap-2">
          <p className="text-2xl font-bold tracking-tight tabular-nums text-slate-900 sm:text-[28px]">
            {value.toLocaleString('zh-CN')}
          </p>
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${deltaClass}`}>
            {delta.text}
          </span>
        </div>
        <p className="mt-2 truncate text-xs text-slate-400" title={subtitle}>
          {subtitle}
        </p>
      </CardContent>
    </Card>
  )
}

function RankedListCard({
  title,
  icon,
  rule,
  ruleSummary,
  emptyLabel,
  rows,
}: {
  title: string
  icon: React.ReactNode
  rule: string
  ruleSummary: string
  emptyLabel: string
  rows: { id: string; label: string; badge: string }[]
}) {
  return (
    <Card className="ranked-list-card flex h-full min-w-0 flex-col overflow-hidden border border-slate-100 bg-white shadow-sm">
      <CardHeader className="shrink-0 space-y-1.5 pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          {icon}
          <RuleHint text={rule}>{title}</RuleHint>
        </CardTitle>
        <p className="text-xs text-slate-400">规则：{ruleSummary}</p>
      </CardHeader>
      <CardContent className="min-h-0 flex-1 pt-0">
        {rows.length === 0 ? (
          <div className="flex min-h-[240px] flex-col items-center justify-center text-slate-400">
            <Activity className="mb-2.5 h-7 w-7 opacity-40" />
            <p className="text-sm">{emptyLabel}</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {rows.map((row, index) => (
              <div
                key={row.id}
                className="ranked-list-row grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 overflow-hidden rounded-xl bg-slate-50 px-3 py-2.5"
              >
                <div className="flex w-full min-w-0 items-center gap-3 overflow-hidden">
                  <span
                    className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                    style={{
                      backgroundColor:
                        index === 0 ? '#e52129' : index === 1 ? '#f97316' : index === 2 ? '#f59e0b' : '#94a3b8',
                    }}
                  >
                    {index + 1}
                  </span>
                  <span className="block min-w-0 truncate text-sm font-medium text-slate-700" title={row.label}>
                    {row.label}
                  </span>
                </div>
                <Badge
                  variant="secondary"
                  className="ranked-list-badge min-w-0 max-w-[10rem] truncate bg-red-50 text-red-600 hover:bg-red-50"
                >
                  {row.badge}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams?: { range?: string; traffic?: string }
}) {
  const range: DashboardRange =
    searchParams?.range === '1d' || searchParams?.range === '30d' ? searchParams.range : '7d'
  const traffic: TrafficFilter = normalizeTrafficFilter(searchParams?.traffic)
  const meta = RANGE_META[range]
  const data = await getAnalyticsData(range, traffic)

  const botRatio =
    data.trafficBreakdown.all > 0
      ? Math.round((data.trafficBreakdown.bot / data.trafficBreakdown.all) * 100)
      : 0

  const pvDelta = formatPeriodDelta(data.totalPV, data.prevPV, meta.prevLabel)
  const uvDelta = formatPeriodDelta(data.uniqueUV, data.prevUV, meta.prevLabel)
  const interactionDelta = formatPeriodDelta(data.totalInteractions, data.prevInteractions, meta.prevLabel)
  const userDelta = formatPeriodDelta(data.newUsers, data.prevNewUsers, meta.prevLabel)

  const pvPerUv = data.uniqueUV > 0 ? (data.totalPV / data.uniqueUV).toFixed(1) : '0.0'

  return (
    <div className="space-y-6">
      {/* 头部与时间范围切换 */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">数据看板</h1>
          <p className="mt-1 text-slate-500">
            基于{meta.label}行为日志与注册数据（北京时间 UTC+8）
            {data.trafficBreakdown.all > 0 && (
              <span className="ml-2 text-xs text-slate-400">
                · 识别爬虫/疑似 {data.trafficBreakdown.bot.toLocaleString('zh-CN')} 条（{botRatio}%）
              </span>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <TrafficSelector
            current={traffic}
            counts={{
              human: data.trafficBreakdown.human,
              all: data.trafficBreakdown.all,
              bot: data.trafficBreakdown.bot,
            }}
          />
          <RangeSelector current={range} />
          <RefreshButton />
        </div>
      </div>

      {/* 顶部 4 张核心 KPI（带周期环比与统计规则提示） */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <KpiCard
          title="总访问量 (PV)"
          rule={`统计${meta.label}内的全部行为日志记录总数；人均访问 = PV ÷ UV；环比对比上一等长周期。`}
          value={data.totalPV}
          subtitle={`人均访问 ${pvPerUv} 次`}
          delta={pvDelta}
          icon={<Eye className="h-4 w-4" />}
          iconBg="bg-red-50 text-[#e52129]"
        />
        <KpiCard
          title="独立访客 (UV)"
          rule={`统计${meta.label}内按访客 IP 的 SHA-256 哈希去重后的独立人数，同一访客多次操作只计 1 位。`}
          ruleAlign="mobile-right"
          value={data.uniqueUV}
          subtitle="按 IP 哈希去重统计"
          delta={uvDelta}
          icon={<Users className="h-4 w-4" />}
          iconBg="bg-blue-50 text-blue-600"
        />
        <KpiCard
          title="内容互动总次"
          rule={`汇总${meta.label}内工具点击、导航点击、提示词复制与博客代码复制事件总和（同一访客单日同资源同动作已去重）。`}
          value={data.totalInteractions}
          subtitle={`点击 ${data.toolClicks} · 提示词复制 ${data.promptCopies} · 代码复制 ${data.blogCopies}`}
          delta={interactionDelta}
          icon={<MousePointerClick className="h-4 w-4" />}
          iconBg="bg-emerald-50 text-emerald-600"
        />
        <KpiCard
          title="新增注册用户"
          rule={`统计${meta.label}内通过 GitHub / Google / Gitee 首次登录注册的新用户数；同期登录活跃按带登录态的行为日志 userId 去重统计。`}
          ruleAlign="right"
          value={data.newUsers}
          subtitle={`同期登录活跃 ${data.activeSignedInUsers} 位`}
          delta={userDelta}
          icon={<UserPlus className="h-4 w-4" />}
          iconBg="bg-violet-50 text-violet-600"
        />
      </div>

      {/* 重点关注：最近动态（100% 宽度，独立卡片） */}
      <Card className="flex min-w-0 flex-col overflow-hidden border border-slate-100 bg-white shadow-sm">
        <CardHeader className="shrink-0 space-y-1.5 pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Activity className="h-5 w-5 text-[#e52129]" />
            <RuleHint text="卡片默认展示所选周期内最新 10 条行为日志，点击路径可新标签页直达或一键复制；点击「查看明细」以弹窗分页查阅所选周期内的全部行为日志。已登录用户展示账号昵称（或脱敏邮箱），未登录访客按 IP 的 SHA-256 哈希脱敏为「访客 #8位编码」。">
              最近动态
            </RuleHint>
          </CardTitle>
          <p className="text-xs text-slate-400">
            规则：卡片展示最新 10 条，点击路径直达页面或一键复制，点击「查看明细」弹窗分页查阅全周期记录
          </p>
        </CardHeader>
        <CardContent className="min-h-0 flex-1 overflow-hidden p-0">
          <RecentActivity
            activities={data.recentActivity}
            totalCount={data.totalPV}
            range={range}
            traffic={traffic}
          />
        </CardContent>
      </Card>

      {/* 访问趋势图 */}
      {data.chartData.length === 0 ? (
        <Card className="border border-slate-100 bg-white shadow-sm">
          <CardContent className="flex h-64 flex-col items-center justify-center text-slate-400">
            <Activity className="mb-3 h-8 w-8 opacity-50" />
            <p className="text-sm">暂无访问数据</p>
          </CardContent>
        </Card>
      ) : (
        <TrendChart data={data.chartData} title={meta.chartTitle} tooltipTitle={meta.chartTooltip} />
      )}

      {/* 高频点击区域火山图 */}
      <ClickVolcanoChart
        data={data.volcanoPoints}
        rangeLabel={meta.label}
        prevLabel={meta.prevLabel}
      />

      {/* 访客画像与活跃时段 */}
      <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-4">
        <Card className="flex h-full min-w-0 flex-col border border-slate-100 bg-white shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Globe className="h-5 w-5 text-[#e52129]" />
              <RuleHint text="按访问路径前缀识别：/、/zh、/cn 归为中文，/en 归为英文，其余路径归为其他，按日志条数计算占比。">
                语种分布
              </RuleHint>
            </CardTitle>
            <p className="mt-1 text-xs text-slate-400">路径含 /zh 或根路径为中文，/en 为英文</p>
          </CardHeader>
          <CardContent className="p-3">
            {data.languageDistribution.length === 0 || data.languageDistribution.every((item) => item.value === 0) ? (
              <div className="flex h-24 items-center justify-center">
                <span className="text-sm text-slate-400">暂无语种数据</span>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <div className="h-20 w-20 flex-shrink-0">
                  <LanguagePieChart data={data.languageDistribution} />
                </div>
                <div className="flex-1 space-y-1.5">
                  {data.languageDistribution.map((item, index) => {
                    const color = LANGUAGE_COLORS[index % LANGUAGE_COLORS.length]
                    return (
                      <div key={item.name} className="admin-list-row flex items-center justify-between rounded-md px-1.5 py-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
                          <span className="text-xs text-slate-600">{item.name}</span>
                        </div>
                        <span className="text-xs font-medium tabular-nums" style={{ color }}>
                          {item.percent}%
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="flex h-full min-w-0 flex-col border border-slate-100 bg-white shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Smartphone className="h-5 w-5 text-[#e52129]" />
              <RuleHint text="解析请求头 User-Agent，匹配 Mobile / Android / iPhone / iPad 等关键词归为移动端，其余归为 PC 端。">
                设备分布
              </RuleHint>
            </CardTitle>
            <p className="mt-1 text-xs text-slate-400">通过 User-Agent 识别移动端 / PC 端</p>
          </CardHeader>
          <CardContent className="p-3">
            <DeviceDistribution data={data.deviceDistribution} />
          </CardContent>
        </Card>

        <Card className="flex h-full min-w-0 flex-col border border-slate-100 bg-white shadow-sm lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Clock className="h-5 w-5 text-[#e52129]" />
              <RuleHint text={`将${meta.label}内的全部行为日志按北京时间（UTC+8）的 00:00–23:00 小时分组累加，用于识别高频访问时段。`}>
                活跃时段
              </RuleHint>
            </CardTitle>
            <p className="mt-1 text-xs text-slate-400">按北京时间 24 小时分布统计</p>
          </CardHeader>
          <CardContent className="p-3">
            <HourlyChart data={data.hourlyData} />
          </CardContent>
        </Card>
      </div>

      {/* 独立指标榜单卡片（每张卡片 50% 宽度，一目了然） */}
      <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-2">
        <RankedListCard
          title="热门工具 TOP5"
          icon={<Wrench className="h-5 w-5 text-[#e52129]" />}
          rule="按所选周期内的行为日志聚合：统计工具点击与浏览总次数，同一访客单日对同一工具的相同动作仅计 1 次，取前 5。"
          ruleSummary="按工具点击 + 浏览去重计数排序（单日同访客去重）"
          emptyLabel="当前时间范围内暂无工具互动数据"
          rows={data.topTools.map((t) => ({
            id: t.id,
            label: t.name,
            badge: `${t.clicks + t.views} 次`,
          }))}
        />

        <RankedListCard
          title="热门提示词 TOP5"
          icon={<Lightbulb className="h-5 w-5 text-[#e52129]" />}
          rule="按所选周期内的行为日志聚合：统计提示词复制次数，同一访客单日对同一提示词的复制仅计 1 次，取前 5。"
          ruleSummary="按提示词复制次数排序（单日同访客去重）"
          emptyLabel="当前时间范围内暂无提示词互动数据"
          rows={data.topPrompts.map((p) => ({
            id: p.id,
            label: p.title,
            badge: `${p.copies} 次复制`,
          }))}
        />

        <RankedListCard
          title="热门博客 TOP5"
          icon={<FileText className="h-5 w-5 text-[#e52129]" />}
          rule="按所选周期内的行为日志聚合：统计博客浏览与代码复制总次数，同一访客单日对同一博客的相同动作仅计 1 次，取前 5。"
          ruleSummary="按博客浏览 + 代码复制排序（单日同访客去重）"
          emptyLabel="当前时间范围内暂无博客互动数据"
          rows={data.topBlogs.map((b) => ({
            id: b.id,
            label: b.title,
            badge: `浏览 ${b.views} · 复制 ${b.copies}`,
          }))}
        />

        <RankedListCard
          title="热门导航 TOP5"
          icon={<Link2 className="h-5 w-5 text-[#e52129]" />}
          rule="按所选周期内的行为日志聚合：统计导航链接点击次数，同一访客单日对同一导航链接的点击仅计 1 次，取前 5。"
          ruleSummary="按导航链接点击次数排序（单日同访客去重）"
          emptyLabel="当前时间范围内暂无导航互动数据"
          rows={data.topLinks.map((l) => ({
            id: l.id,
            label: l.name,
            badge: `${l.clicks} 次`,
          }))}
        />

        <Card className="ranked-list-card flex h-full min-w-0 flex-col overflow-hidden border border-slate-100 bg-white shadow-sm">
          <CardHeader className="shrink-0 space-y-1.5 pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <FolderOpen className="h-5 w-5 text-[#e52129]" />
              <RuleHint text="统计所选时间范围内访问次数最多的非根页面路径（排除纯 '/'），按日志记录条数降序取前 5。">
                热门路径 TOP5
              </RuleHint>
            </CardTitle>
            <p className="text-xs text-slate-400">规则：统计时间范围内访问次数最多的页面路径，支持点击直达或复制</p>
          </CardHeader>
          <CardContent className="min-h-0 flex-1 pt-0">
            <TopPaths data={data.topPaths.slice(0, 5)} />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
