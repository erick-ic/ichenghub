'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Eye,
  MousePointerClick,
  Copy,
  Check,
  ExternalLink,
  Globe,
  QrCode,
  Download,
  Type,
  Link as LinkIcon,
  Unlink,
  UserPlus,
  LogIn,
  GitMerge,
  UserX,
  AlertCircle,
  FileImage,
  Heart,
  Star,
  Send,
  Search,
  X,
  Maximize2,
  Sparkles,
  Clock3,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from 'lucide-react'
import { getAnalyticsActionLabel } from '@/lib/analytics-labels'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { DashboardRange } from './RangeSelector'
import type { TrafficFilter, TrafficType } from '@/lib/traffic-classifier'

export interface ActivityItem {
  id: string
  actionType: string
  resourceType: string
  resourceName: string
  path: string
  actorLabel: string
  actorImage?: string | null
  isSignedIn: boolean
  trafficType?: TrafficType
  timeAgo: string
  exactTime: string
}

interface RecentActivityProps {
  activities: ActivityItem[]
  totalCount?: number
  range?: DashboardRange
  traffic?: TrafficFilter
}

type IdentityFilter = 'all' | 'signed_in' | 'guest'
type ActionScope = 'all' | 'key' | 'page_view'
type PageSizeOption = 20 | 50 | 100

const CARD_PREVIEW_LIMIT = 10
const DEFAULT_DIALOG_PAGE_SIZE: PageSizeOption = 50
const KEY_INTERACTION_RULE =
  '过滤纯页面访问（PAGE 浏览），仅保留复制提示词、点击工具/导航、浏览具体内容（提示词/博客/工具）、点赞收藏、工具内操作与推荐/许愿提交等关键行为。'

function isKeyInteraction(activity: ActivityItem): boolean {
  return !(activity.actionType === 'VIEW' && activity.resourceType === 'PAGE')
}

function getActionIcon(actionType: string, sizeClass = 'w-3 h-3') {
  switch (actionType) {
    case 'CLICK':
      return <MousePointerClick className={`${sizeClass} text-zinc-600`} />
    case 'COPY':
      return <Copy className={`${sizeClass} text-green-500`} />
    case 'VIEW':
      return <Eye className={`${sizeClass} text-purple-500`} />
    case 'LIKE':
      return <Heart className={`${sizeClass} text-rose-500`} />
    case 'FAVORITE':
      return <Star className={`${sizeClass} text-amber-500`} />
    // QR Code actions
    case 'QR_MODE_TEXT':
      return <Type className={`${sizeClass} text-zinc-500`} />
    case 'QR_MODE_URL':
      return <LinkIcon className={`${sizeClass} text-zinc-500`} />
    case 'QR_GENERATE_SUCCESS':
      return <QrCode className={`${sizeClass} text-emerald-500`} />
    case 'QR_GENERATE_FAILURE':
      return <AlertCircle className={`${sizeClass} text-rose-500`} />
    case 'QR_DOWNLOAD_SVG':
      return <Download className={`${sizeClass} text-amber-500`} />
    case 'QR_DOWNLOAD_PNG':
      return <Download className={`${sizeClass} text-amber-500`} />
    // Barcode actions
    case 'BARCODE_DOWNLOAD_SVG':
    case 'BARCODE_DOWNLOAD_PNG':
      return <Download className={`${sizeClass} text-amber-500`} />
    case 'BARCODE_COPY_PNG':
      return <Copy className={`${sizeClass} text-green-500`} />
    // CodeCard actions
    case 'CODECARD_DOWNLOAD_PNG':
    case 'CODECARD_DOWNLOAD_WEBP':
    case 'CODECARD_DOWNLOAD_SVG':
      return <Download className={`${sizeClass} text-amber-500`} />
    case 'CODECARD_COPY_PNG':
      return <Copy className={`${sizeClass} text-green-500`} />
    case 'CODECARD_TO_COMPRESS':
    case 'MAKE_CARD':
      return <FileImage className={`${sizeClass} text-emerald-500`} />
    // Video to GIF actions
    case 'VIDEOGIF_GENERATE_SUCCESS':
    case 'VIDEOGIF_COMPRESS_SMALLER':
    case 'VIDEOGIF_TO_CONVERT':
      return <FileImage className={`${sizeClass} text-emerald-500`} />
    case 'VIDEOGIF_DOWNLOAD_GIF':
      return <Download className={`${sizeClass} text-amber-500`} />
    // Image compressor actions
    case 'IMAGE_COMPRESS_SUCCESS':
      return <FileImage className={`${sizeClass} text-emerald-500`} />
    // Submission actions
    case 'SUBMIT_TOOL':
      return <Send className={`${sizeClass} text-emerald-600`} />
    case 'SUBMIT_DEMAND':
      return <Send className={`${sizeClass} text-amber-600`} />
    // Account lifecycle actions
    case 'REGISTER':
      return <UserPlus className={`${sizeClass} text-emerald-600`} />
    case 'SIGN_IN':
      return <LogIn className={`${sizeClass} text-zinc-600`} />
    case 'LINK_PROVIDER':
      return <LinkIcon className={`${sizeClass} text-zinc-500`} />
    case 'UNLINK_PROVIDER':
      return <Unlink className={`${sizeClass} text-amber-600`} />
    case 'MERGE_ACCOUNT':
      return <GitMerge className={`${sizeClass} text-purple-600`} />
    case 'DELETE_ACCOUNT':
      return <UserX className={`${sizeClass} text-rose-500`} />
    default:
      return <Globe className={`${sizeClass} text-slate-400`} />
  }
}

function normalizeSafePath(rawPath: string | null | undefined): { display: string; href: string | null } {
  const trimmed = (rawPath || '').trim()
  if (!trimmed) return { display: '/', href: '/' }
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return { display: trimmed, href: trimmed }
  }
  return { display: trimmed, href: null }
}

function PathActions({ path, compact = false }: { path: string; compact?: boolean }) {
  const [copied, setCopied] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const { display, href } = normalizeSafePath(path)

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [])

  const handleCopy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(display)
      } else {
        const textarea = document.createElement('textarea')
        textarea.value = display
        textarea.style.position = 'fixed'
        textarea.style.opacity = '0'
        document.body.appendChild(textarea)
        textarea.select()
        document.execCommand('copy')
        document.body.removeChild(textarea)
      }
      setCopied(true)
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => setCopied(false), 1500)
    } catch {
      // 忽略剪贴板权限拒绝
    }
  }

  return (
    <div
      className={`inline-flex max-w-full items-center gap-1 rounded-lg border border-slate-200/80 bg-slate-50/90 px-2 py-1 text-[11px] text-slate-600 transition-colors duration-200 group-hover/row:border-red-200/80 group-hover/row:bg-white ${
        compact ? '' : 'mt-1.5'
      }`}
    >
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="group/link inline-flex min-w-0 items-center gap-1 font-mono text-[11px] text-slate-600 transition-colors hover:text-[#e52129]"
          title={`新标签页打开：${display}`}
        >
          <span className="min-w-0 truncate">{display}</span>
          <ExternalLink className="h-3 w-3 shrink-0 text-slate-400 transition-colors group-hover/link:text-[#e52129]" />
        </a>
      ) : (
        <span className="min-w-0 truncate font-mono text-[11px] text-slate-500" title={display}>
          {display}
        </span>
      )}
      <span className="mx-0.5 h-3 w-px shrink-0 bg-slate-200" aria-hidden="true" />
      <button
        type="button"
        onClick={handleCopy}
        className={`inline-flex shrink-0 items-center gap-1 rounded px-1 py-0.5 text-[10px] font-medium transition-colors ${
          copied
            ? 'bg-emerald-50 text-emerald-700'
            : 'text-slate-500 hover:bg-slate-200/70 hover:text-slate-800'
        }`}
        title={`复制路径：${display}`}
        aria-label={`复制路径 ${display}`}
      >
        {copied ? (
          <>
            <Check className="h-3 w-3" />
            <span>已复制</span>
          </>
        ) : (
          <>
            <Copy className="h-3 w-3" />
            <span className="hidden sm:inline">复制</span>
          </>
        )}
      </button>
    </div>
  )
}

function ActivityAvatar({ activity, detailed = false }: { activity: ActivityItem; detailed?: boolean }) {
  const [imgError, setImgError] = useState(false)

  if (!activity.isSignedIn) {
    return (
      <div className={`flex w-7 flex-shrink-0 items-center justify-center ${detailed ? 'mt-0.5' : ''}`}>
        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-100">
          {getActionIcon(activity.actionType)}
        </div>
      </div>
    )
  }

  const initial = (activity.actorLabel || '?').trim().charAt(0).toUpperCase() || '?'

  return (
    <div className={`relative h-7 w-7 flex-shrink-0 ${detailed ? 'mt-0.5' : ''}`}>
      {activity.actorImage && !imgError ? (
        // OAuth 头像来源随登录渠道扩展，保留原始远程地址，避免限制到单一图片域名。
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={activity.actorImage}
          alt={activity.actorLabel}
          onError={() => setImgError(true)}
          className="h-7 w-7 rounded-full object-cover ring-1 ring-slate-200/90"
        />
      ) : (
        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-50 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200/80">
          {initial}
        </div>
      )}
      <span
        className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-slate-200/80"
        aria-hidden="true"
      >
        {getActionIcon(activity.actionType, 'h-2.5 w-2.5')}
      </span>
    </div>
  )
}

function ActivityRow({ activity, detailed = false }: { activity: ActivityItem; detailed?: boolean }) {
  const actionLabel = getAnalyticsActionLabel(activity.actionType, activity.resourceType)

  return (
    <div
      className={`admin-list-row group/row flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3 ${
        detailed ? 'px-3 py-3 sm:items-start sm:px-4' : 'min-h-[56px] px-4 py-2.5'
      }`}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
        <ActivityAvatar activity={activity} detailed={detailed} />
        <div className="min-w-0 flex-1 overflow-hidden">
          <div className="flex min-h-[18px] min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
            <span
              className={`min-w-0 truncate text-xs leading-4 ${
                activity.isSignedIn ? 'font-semibold text-slate-800' : 'font-medium text-slate-600'
              }`}
            >
              {activity.actorLabel}
            </span>
            {activity.trafficType === 'BOT' && (
              <span className="shrink-0 rounded bg-orange-50 px-1.5 py-0.5 text-[10px] font-medium leading-none text-orange-700 ring-1 ring-inset ring-orange-200/80">
                爬虫
              </span>
            )}
            {activity.trafficType === 'SUSPECTED_BOT' && (
              <span className="shrink-0 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium leading-none text-amber-700 ring-1 ring-inset ring-amber-200/80">
                疑似爬虫
              </span>
            )}
            <span className="shrink-0 text-[10px] leading-4 text-slate-400" title={activity.exactTime}>
              {activity.timeAgo}
            </span>
            {detailed && (
              <span className="ml-auto inline-flex shrink-0 items-center gap-1 text-[11px] tabular-nums text-slate-400">
                <Clock3 className="h-3 w-3" />
                {activity.exactTime}
              </span>
            )}
          </div>
          <div className="mt-0.5 flex min-h-[16px] items-center gap-2">
            <span className="shrink-0 text-xs leading-4 text-slate-500">{actionLabel}</span>
            <span className="shrink-0 text-xs leading-4 text-slate-300">→</span>
            <span className="min-w-0 truncate text-xs font-medium leading-4 text-slate-800" title={activity.resourceName}>
              {activity.resourceName}
            </span>
          </div>
          {detailed && <PathActions path={activity.path} />}
        </div>
      </div>
      {!detailed && (
        <div className="pl-10 sm:flex sm:max-w-[46%] sm:shrink-0 sm:justify-end sm:pl-0">
          <PathActions path={activity.path} compact />
        </div>
      )}
    </div>
  )
}

interface ActivitiesApiResponse {
  items: ActivityItem[]
  total: number
  page: number
  pageSize: number
  totalPages: number
  counts: {
    all: number
    signedIn: number
    guest: number
    key: number
    pageView: number
  }
}

function ActivityDetailDialog({
  open,
  onOpenChange,
  range,
  traffic,
  initialActivities,
  initialTotalCount,
  initialIdentityFilter,
  initialActionScope,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  range: DashboardRange
  traffic: TrafficFilter
  initialActivities: ActivityItem[]
  initialTotalCount?: number
  initialIdentityFilter: IdentityFilter
  initialActionScope: ActionScope
}) {
  const [identityFilter, setIdentityFilter] = useState<IdentityFilter>(initialIdentityFilter)
  const [actionScope, setActionScope] = useState<ActionScope>(initialActionScope)
  const [queryInput, setQueryInput] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState<PageSizeOption>(DEFAULT_DIALOG_PAGE_SIZE)

  const [items, setItems] = useState<ActivityItem[]>([])
  const [total, setTotal] = useState<number>(initialTotalCount ?? initialActivities.length)
  const [totalPages, setTotalPages] = useState<number>(
    Math.max(1, Math.ceil((initialTotalCount ?? initialActivities.length) / DEFAULT_DIALOG_PAGE_SIZE))
  )
  const [counts, setCounts] = useState(() => {
    let signedIn = 0
    let guest = 0
    let key = 0
    for (const item of initialActivities) {
      if (item.isSignedIn) signedIn++
      else guest++
      if (isKeyInteraction(item)) key++
    }
    return {
      all: initialTotalCount ?? initialActivities.length,
      signedIn,
      guest,
      key,
      pageView: initialActivities.length - key,
    }
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const listScrollRef = useRef<HTMLDivElement | null>(null)

  // 关闭弹窗时重置筛选状态与列表，确保下次打开直接以最新参数发一次干净请求、不闪烁旧数据
  useEffect(() => {
    if (open) return
    setIdentityFilter(initialIdentityFilter)
    setActionScope(initialActionScope)
    setQueryInput('')
    setDebouncedQuery('')
    setPage(1)
    setItems([])
    setError(null)
  }, [open, initialIdentityFilter, initialActionScope])

  // 搜索关键词防抖
  useEffect(() => {
    if (!open) return
    const trimmed = queryInput.trim()
    if (trimmed === debouncedQuery) return
    const timer = setTimeout(() => {
      setDebouncedQuery(trimmed)
      setPage(1)
    }, 250)
    return () => clearTimeout(timer)
  }, [open, queryInput, debouncedQuery])

  // 按需服务端分页拉取全周期明细
  useEffect(() => {
    if (!open) return

    const controller = new AbortController()
    const params = new URLSearchParams({
      range,
      traffic,
      page: String(page),
      pageSize: String(pageSize),
      identity: identityFilter,
      scope: actionScope,
    })
    if (debouncedQuery) {
      params.set('q', debouncedQuery)
    }

    setLoading(true)
    setError(null)

    fetch(`/api/ibackend/dashboard/activities?${params.toString()}`, {
      signal: controller.signal,
      cache: 'no-store',
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return (await res.json()) as ActivitiesApiResponse
      })
      .then((data) => {
        setItems(data.items)
        setTotal(data.total)
        setTotalPages(data.totalPages)
        setCounts(data.counts)
        listScrollRef.current?.scrollTo({ top: 0 })
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return
        setError('明细加载失败，请稍后重试')
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })

    return () => controller.abort()
  }, [open, range, traffic, page, pageSize, identityFilter, actionScope, debouncedQuery])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="h-[min(84dvh,760px)] max-w-4xl"
        bodyClassName="flex flex-col overflow-hidden p-0"
      >
        <DialogHeader className="text-left">
          <DialogTitle className="text-lg font-semibold text-slate-900">
            最近行为动态明细
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            所选周期共 {counts.all.toLocaleString('zh-CN')} 条行为记录，当前命中{' '}
            <span className="font-medium text-slate-700">{total.toLocaleString('zh-CN')}</span> 条（分页按需查询，支持查阅全周期数据）
          </DialogDescription>
        </DialogHeader>

        {/* 固定搜索与筛选区 */}
        <div className="shrink-0 space-y-2.5 border-b border-slate-100 bg-slate-50/70 px-4 py-3 sm:px-6">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="搜索账号、访客编码、动作、资源名或路径..."
              className="h-9 bg-white pl-9 pr-8 text-xs"
            />
            {queryInput && (
              <button
                type="button"
                onClick={() => setQueryInput('')}
                className="absolute right-2.5 top-1/2 z-10 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label="清空搜索"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  { key: 'all', label: `全部 ${counts.all}` },
                  { key: 'signed_in', label: `已登录 ${counts.signedIn}` },
                  { key: 'guest', label: `访客 ${counts.guest}` },
                ] as const
              ).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setIdentityFilter(item.key)
                    setPage(1)
                  }}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                    identityFilter === item.key
                      ? 'bg-slate-900 text-white'
                      : 'bg-white text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  { key: 'all', label: '全部行为' },
                  { key: 'key', label: `关键互动 ${counts.key}` },
                  { key: 'page_view', label: `页面浏览 ${counts.pageView}` },
                ] as const
              ).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setActionScope(item.key)
                    setPage(1)
                  }}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                    actionScope === item.key
                      ? 'bg-[#e52129] text-white'
                      : 'bg-white text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 独立滚动列表区（隐藏滚动条） */}
        <div
          ref={listScrollRef}
          tabIndex={0}
          aria-label="滚动查看行为动态明细列表"
          className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain bg-white focus-visible:outline-none"
        >
          {error ? (
            <div className="flex h-full min-h-[240px] flex-col items-center justify-center text-slate-400">
              <AlertCircle className="mb-2 h-7 w-7 text-rose-400" />
              <p className="text-sm text-slate-500">{error}</p>
            </div>
          ) : loading && items.length === 0 ? (
            <div className="flex h-full min-h-[240px] flex-col items-center justify-center text-slate-400">
              <Loader2 className="mb-2 h-6 w-6 animate-spin" />
              <p className="text-xs">正在加载明细数据...</p>
            </div>
          ) : items.length === 0 ? (
            <div className="flex h-full min-h-[240px] flex-col items-center justify-center text-slate-400">
              <Globe className="mb-2 h-8 w-8 opacity-40" />
              <p className="text-sm">当前筛选条件下暂无行为记录</p>
            </div>
          ) : (
            <div className={`divide-y divide-slate-100 px-1 transition-opacity sm:px-2 ${loading ? 'opacity-60' : 'opacity-100'}`}>
              {items.map((activity) => (
                <ActivityRow key={activity.id} activity={activity} detailed />
              ))}
            </div>
          )}
        </div>

        {/* 固定底部分页栏 */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-4 py-2.5 text-xs text-slate-500 sm:px-6">
          <div className="flex items-center gap-2">
            <span>每页显示</span>
            <div className="inline-flex items-center gap-1">
              {([20, 50, 100] as const).map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => {
                    setPageSize(size)
                    setPage(1)
                  }}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors ${
                    pageSize === size
                      ? 'bg-slate-900 text-white'
                      : 'bg-white text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
            <span>条</span>
          </div>

          <div className="flex items-center gap-2">
            {loading && <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />}
            <span className="tabular-nums">
              第 {page} / {totalPages} 页
            </span>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 px-2 text-xs"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                上一页
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 px-2 text-xs"
                disabled={page >= totalPages || loading}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                下一页
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function RecentActivity({ activities, totalCount, range = '7d', traffic = 'all' }: RecentActivityProps) {
  const [identityFilter, setIdentityFilter] = useState<IdentityFilter>('all')
  const [onlyKeyActions, setOnlyKeyActions] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)

  const counts = useMemo(() => {
    let signedIn = 0
    let guest = 0
    for (const item of activities) {
      if (item.isSignedIn) signedIn++
      else guest++
    }
    return { signedIn, guest }
  }, [activities])

  const filtered = useMemo(() => {
    return activities.filter((item) => {
      if (identityFilter === 'signed_in' && !item.isSignedIn) return false
      if (identityFilter === 'guest' && item.isSignedIn) return false
      if (onlyKeyActions && !isKeyInteraction(item)) return false
      return true
    })
  }, [activities, identityFilter, onlyKeyActions])

  const visibleActivities = filtered.slice(0, CARD_PREVIEW_LIMIT)

  if (activities.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-slate-400">
        <Globe className="mb-2 h-8 w-8 opacity-50" />
        <p className="text-sm">暂无最近动态</p>
      </div>
    )
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-y border-slate-100 bg-slate-50/60 px-4 py-2">
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              { key: 'all', label: `全部 ${activities.length}` },
              { key: 'signed_in', label: `已登录 ${counts.signedIn}` },
              { key: 'guest', label: `访客 ${counts.guest}` },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setIdentityFilter(item.key)}
              className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors ${
                identityFilter === item.key
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <span className="group/keyhint relative inline-flex">
          <button
            type="button"
            onClick={() => setOnlyKeyActions((prev) => !prev)}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors ${
              onlyKeyActions
                ? 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200'
                : 'bg-white text-slate-500 ring-1 ring-inset ring-slate-200 hover:bg-slate-100'
            }`}
            aria-describedby="key-interaction-rule-tooltip"
          >
            <Sparkles className="h-3 w-3" />
            仅关键互动
          </button>
          <span
            id="key-interaction-rule-tooltip"
            role="tooltip"
            className="pointer-events-none invisible absolute right-0 top-full z-50 mt-2 w-[min(17rem,calc(100vw-3rem))] rounded-xl bg-slate-900/95 px-3 py-2 text-left text-xs font-normal leading-relaxed text-slate-100 opacity-0 shadow-lg ring-1 ring-white/10 backdrop-blur-sm transition-all duration-150 group-hover/keyhint:visible group-hover/keyhint:opacity-100 group-focus-within/keyhint:visible group-focus-within/keyhint:opacity-100"
          >
            {KEY_INTERACTION_RULE}
          </span>
        </span>
      </div>

      {visibleActivities.length === 0 ? (
        <div className="flex h-[200px] flex-col items-center justify-center py-6 text-slate-400">
          <Globe className="mb-2 h-7 w-7 opacity-40" />
          <p className="text-xs">当前筛选条件下暂无记录</p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {visibleActivities.map((activity) => (
            <ActivityRow key={activity.id} activity={activity} />
          ))}
        </div>
      )}

      <div className="mt-auto flex shrink-0 items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/40 px-4 py-2 text-[11px] text-slate-400">
        <span className="truncate">
          展示最新 {visibleActivities.length} 条
          {totalCount && totalCount > visibleActivities.length
            ? ` · 周期共 ${totalCount.toLocaleString('zh-CN')} 条`
            : ''}
        </span>
        <button
          type="button"
          onClick={() => setDialogOpen(true)}
          className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 font-medium text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-slate-900"
        >
          <Maximize2 className="h-3 w-3" />
          查看明细
        </button>
      </div>

      <ActivityDetailDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        range={range}
        traffic={traffic}
        initialActivities={activities}
        initialTotalCount={totalCount}
        initialIdentityFilter={identityFilter}
        initialActionScope={onlyKeyActions ? 'key' : 'all'}
      />
    </div>
  )
}
