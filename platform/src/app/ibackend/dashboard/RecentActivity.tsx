'use client'

import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  Eye,
  MousePointerClick,
  Copy,
  Globe,
  QrCode,
  Download,
  Type,
  Link as LinkIcon,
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
} from 'lucide-react'
import { getAnalyticsActionLabel } from '@/lib/analytics-labels'
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock'
import { useEscapeKey } from '@/hooks/useEscapeKey'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'

export interface ActivityItem {
  id: string
  actionType: string
  resourceType: string
  resourceName: string
  path: string
  actorLabel: string
  isSignedIn: boolean
  timeAgo: string
  exactTime: string
}

interface RecentActivityProps {
  activities: ActivityItem[]
  totalCount?: number
}

type IdentityFilter = 'all' | 'signed_in' | 'guest'
type ActionScope = 'all' | 'key' | 'page_view'

const CARD_PREVIEW_LIMIT = 20
const KEY_INTERACTION_RULE =
  '过滤纯页面访问（PAGE 浏览），仅保留复制提示词、点击工具/导航、浏览具体内容（提示词/博客/工具）、点赞收藏、工具内操作与推荐/许愿提交等关键行为。'

function isKeyInteraction(activity: ActivityItem): boolean {
  return !(activity.actionType === 'VIEW' && activity.resourceType === 'PAGE')
}

function getActionIcon(actionType: string) {
  switch (actionType) {
    case 'CLICK':
      return <MousePointerClick className="w-3 h-3 text-blue-500" />
    case 'COPY':
      return <Copy className="w-3 h-3 text-green-500" />
    case 'VIEW':
      return <Eye className="w-3 h-3 text-purple-500" />
    case 'LIKE':
      return <Heart className="w-3 h-3 text-rose-500" />
    case 'FAVORITE':
      return <Star className="w-3 h-3 text-amber-500" />
    // QR Code actions
    case 'QR_MODE_TEXT':
      return <Type className="w-3 h-3 text-indigo-500" />
    case 'QR_MODE_URL':
      return <LinkIcon className="w-3 h-3 text-indigo-500" />
    case 'QR_GENERATE_SUCCESS':
      return <QrCode className="w-3 h-3 text-emerald-500" />
    case 'QR_GENERATE_FAILURE':
      return <AlertCircle className="w-3 h-3 text-rose-500" />
    case 'QR_DOWNLOAD_SVG':
      return <Download className="w-3 h-3 text-amber-500" />
    case 'QR_DOWNLOAD_PNG':
      return <Download className="w-3 h-3 text-amber-500" />
    // Image compressor actions
    case 'IMAGE_COMPRESS_SUCCESS':
      return <FileImage className="w-3 h-3 text-emerald-500" />
    // Submission actions
    case 'SUBMIT_TOOL':
      return <Send className="w-3 h-3 text-emerald-600" />
    case 'SUBMIT_DEMAND':
      return <Send className="w-3 h-3 text-amber-600" />
    default:
      return <Globe className="w-3 h-3 text-slate-400" />
  }
}

function ActivityRow({ activity, detailed = false }: { activity: ActivityItem; detailed?: boolean }) {
  const actionLabel = getAnalyticsActionLabel(activity.actionType, activity.resourceType)

  return (
    <div
      className={`flex gap-3 transition-colors hover:bg-slate-50 ${
        detailed ? 'items-start px-4 py-3 sm:px-6' : 'h-[56px] items-center px-4'
      }`}
    >
      <div className={`w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center flex-shrink-0 ${detailed ? 'mt-0.5' : ''}`}>
        {getActionIcon(activity.actionType)}
      </div>
      <div className="min-w-0 flex-1 overflow-hidden">
        <div
          className={`flex min-w-0 items-center gap-x-2 ${
            detailed ? 'min-h-[18px] flex-wrap gap-y-0.5' : 'h-[18px]'
          }`}
        >
          <span
            className={`min-w-0 truncate text-xs leading-4 ${
              activity.isSignedIn ? 'font-semibold text-slate-800' : 'font-medium text-slate-600'
            }`}
          >
            {activity.actorLabel}
          </span>
          {activity.isSignedIn && (
            <span className="inline-flex h-[18px] shrink-0 items-center rounded bg-emerald-50 px-1.5 text-[10px] font-medium leading-none text-emerald-700 ring-1 ring-inset ring-emerald-200/70">
              已登录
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
        <div className="mt-0.5 flex h-[16px] items-center gap-2">
          <span className="shrink-0 text-xs leading-4 text-slate-500">{actionLabel}</span>
          <span className="shrink-0 text-xs leading-4 text-slate-300">→</span>
          <span className="min-w-0 truncate text-xs font-medium leading-4 text-slate-800" title={activity.resourceName}>
            {activity.resourceName}
          </span>
        </div>
        {detailed && (
          <p className="mt-1 truncate text-[11px] text-slate-400" title={activity.path || '/'}>
            路径：{activity.path || '/'}
          </p>
        )}
      </div>
      {!detailed && (
        <span
          className="hidden max-w-[28%] flex-shrink-0 truncate rounded bg-slate-100 px-2 py-1 text-[10px] text-slate-400 sm:block"
          title={activity.path || '/'}
        >
          {activity.path || '/'}
        </span>
      )}
    </div>
  )
}

function ActivityDrawer({
  activities,
  totalCount,
  initialIdentityFilter,
  initialActionScope,
  onClose,
}: {
  activities: ActivityItem[]
  totalCount?: number
  initialIdentityFilter: IdentityFilter
  initialActionScope: ActionScope
  onClose: () => void
}) {
  const [identityFilter, setIdentityFilter] = useState<IdentityFilter>(initialIdentityFilter)
  const [actionScope, setActionScope] = useState<ActionScope>(initialActionScope)
  const [query, setQuery] = useState('')

  const counts = useMemo(() => {
    let signedIn = 0
    let guest = 0
    let key = 0
    for (const item of activities) {
      if (item.isSignedIn) signedIn++
      else guest++
      if (isKeyInteraction(item)) key++
    }
    return { signedIn, guest, key, pageView: activities.length - key }
  }, [activities])

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    return activities.filter((item) => {
      if (identityFilter === 'signed_in' && !item.isSignedIn) return false
      if (identityFilter === 'guest' && item.isSignedIn) return false
      if (actionScope === 'key' && !isKeyInteraction(item)) return false
      if (actionScope === 'page_view' && isKeyInteraction(item)) return false
      if (!keyword) return true
      const actionLabel = getAnalyticsActionLabel(item.actionType, item.resourceType).toLowerCase()
      return (
        item.actorLabel.toLowerCase().includes(keyword) ||
        item.resourceName.toLowerCase().includes(keyword) ||
        (item.path || '').toLowerCase().includes(keyword) ||
        actionLabel.includes(keyword)
      )
    })
  }, [activities, identityFilter, actionScope, query])

  return createPortal(
    <div className="fixed inset-0 z-[200]" role="dialog" aria-modal="true" aria-labelledby="activity-drawer-title">
      <button
        type="button"
        className="absolute inset-0 bg-slate-950/35 backdrop-blur-md"
        onClick={onClose}
        aria-label="关闭动态明细"
      />
      <aside className="absolute inset-y-0 right-0 flex h-dvh w-full max-w-2xl flex-col overflow-hidden border-l border-white/80 bg-white/95 shadow-2xl backdrop-blur-2xl backdrop-saturate-150 animate-in slide-in-from-right duration-300">
        <div className="z-10 flex shrink-0 items-center justify-between gap-3 border-b border-slate-200/70 bg-white/60 px-4 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 id="activity-drawer-title" className="text-lg font-semibold text-slate-900">
              最近行为动态明细
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              当前已载入最近 {activities.length} 条记录
              {totalCount && totalCount > activities.length ? `（所选周期共 ${totalCount} 条）` : ''}
              ，命中 {filtered.length} 条
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="关闭">
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="shrink-0 space-y-2.5 border-b border-slate-100 bg-slate-50/70 px-4 py-3 sm:px-6">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索账号、访客编码、动作、资源名或路径..."
              className="h-9 bg-white pl-9 pr-8 text-xs"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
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
                  { key: 'all', label: `全部 ${activities.length}` },
                  { key: 'signed_in', label: `已登录 ${counts.signedIn}` },
                  { key: 'guest', label: `访客 ${counts.guest}` },
                ] as const
              ).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setIdentityFilter(item.key)}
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
                  onClick={() => setActionScope(item.key)}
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

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[max(1rem,env(safe-area-inset-bottom))]">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-400">
              <Globe className="mb-2 h-8 w-8 opacity-40" />
              <p className="text-sm">当前筛选条件下暂无行为记录</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filtered.map((activity) => (
                <ActivityRow key={activity.id} activity={activity} detailed />
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>,
    document.body
  )
}

export function RecentActivity({ activities, totalCount }: RecentActivityProps) {
  const [identityFilter, setIdentityFilter] = useState<IdentityFilter>('all')
  const [onlyKeyActions, setOnlyKeyActions] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)

  useBodyScrollLock(drawerOpen)
  useEscapeKey(drawerOpen, () => setDrawerOpen(false))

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
      <div className="flex flex-col items-center justify-center py-6 text-slate-400">
        <Globe className="w-8 h-8 mb-2 opacity-50" />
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
        <div className="flex h-[224px] flex-1 flex-col items-center justify-center py-6 text-slate-400 lg:h-auto">
          <Globe className="mb-2 h-7 w-7 opacity-40" />
          <p className="text-xs">当前筛选条件下暂无记录</p>
        </div>
      ) : (
        <div
          tabIndex={0}
          aria-label="滚动查看最近动态"
          className="no-scrollbar h-[224px] min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-slate-300 lg:h-auto"
        >
          {visibleActivities.map((activity) => (
            <ActivityRow key={activity.id} activity={activity} />
          ))}
        </div>
      )}

      <div className="mt-auto flex shrink-0 items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/40 px-4 py-2 text-[11px] text-slate-400">
        <span className="truncate">
          展示 {visibleActivities.length} / {filtered.length} 条
          {totalCount && totalCount > activities.length ? ` · 周期共 ${totalCount} 条` : ''}
        </span>
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 font-medium text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-slate-900"
        >
          <Maximize2 className="h-3 w-3" />
          查看明细
        </button>
      </div>

      {drawerOpen && (
        <ActivityDrawer
          activities={activities}
          totalCount={totalCount}
          initialIdentityFilter={identityFilter}
          initialActionScope={onlyKeyActions ? 'key' : 'all'}
          onClose={() => setDrawerOpen(false)}
        />
      )}
    </div>
  )
}
