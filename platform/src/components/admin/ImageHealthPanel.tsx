'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  ScanLine,
  ImageOff,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  Images,
  Copy,
  ExternalLink,
  Pencil,
  Trash2,
  EyeOff,
  HelpCircle,
  Loader2,
  ArrowLeftRight,
  Layers,
  ZoomIn,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { AdminToast } from './AdminToast'
import { AdminDeleteDialog } from './AdminDeleteDialog'
import { formatBeijingDateTime } from '@/lib/time'
import { copyToClipboard } from '@/lib/copyUtils'
import type { ImageModuleKey, AllImageCheckStatus, ReportStatus } from '@/lib/image-health'
import { BROKEN_IMAGE_PLACEHOLDER } from '@/lib/broken-image-reporter'
import {
  scanImagesAction,
  replaceImageUrlAction,
  markImageFixedAction,
  ignoreImageAction,
  deleteImageReportAction,
} from '@/app/actions/imageHealthActions'

export interface EnrichedRef {
  module: ImageModuleKey
  moduleLabel: string
  recordId: string
  title: string
  editHref: string
  viewHref: string
}

/** 统一的图片列表项结构（全部图片 / 待处理 / 已修复 / 已忽略 复用同一视图） */
export interface ImageRowItem {
  key: string
  url: string
  refs: EnrichedRef[]
  checkStatus: AllImageCheckStatus
  reportId: string | null
  reportStatus: ReportStatus | null
  source: string | null
  checkedAt: string | null
  lastSeenAt: string | null
  reportCount: number
}

export interface HealthStats {
  totalImages: number
  ok: number
  pending: number
  broken: number
  suspicious: number
  unconfirmed: number
  fixed: number
  ignored: number
}

type StatusTab = 'ALL' | 'PENDING' | 'FIXED' | 'IGNORED'
type ModuleFilter = ImageModuleKey | 'ALL'

interface ModuleFilterOption {
  key: ModuleFilter
  label: string
  count: number
}

interface Props {
  allImages: ImageRowItem[]
  reportItems: ImageRowItem[]
  stats: HealthStats
  initialStatusTab: StatusTab
  initialModuleFilter: ModuleFilter
}

const TAB_LABEL: Record<StatusTab, string> = {
  ALL: '全部图片',
  PENDING: '待处理',
  FIXED: '已修复',
  IGNORED: '已忽略',
}

const MODULE_ORDER: { key: ImageModuleKey; label: string }[] = [
  { key: 'prompt', label: '提示词' },
  { key: 'tool', label: '工具' },
  { key: 'link', label: '导航' },
]

const MODULE_BADGE_TONE: Record<ImageModuleKey, string> = {
  prompt: 'bg-violet-50 text-violet-600 ring-1 ring-violet-100',
  tool: 'bg-sky-50 text-sky-600 ring-1 ring-sky-100',
  link: 'bg-teal-50 text-teal-600 ring-1 ring-teal-100',
}

export function ImageHealthPanel({
  allImages,
  reportItems,
  stats,
  initialStatusTab,
  initialModuleFilter,
}: Props) {
  const router = useRouter()
  const [statusTab, setStatusTab] = useState<StatusTab>(initialStatusTab)
  const [moduleFilter, setModuleFilter] = useState<ModuleFilter>(initialModuleFilter)
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)
  const [scanning, setScanning] = useState(false)
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [replaceOpen, setReplaceOpen] = useState(false)
  const [oldUrl, setOldUrl] = useState('')
  const [newUrl, setNewUrl] = useState('')
  const [replacing, setReplacing] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<{ id: string; imageUrl: string } | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    }
  }, [])

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    setToast({ message, type })
    toastTimerRef.current = setTimeout(() => setToast(null), 3200)
  }

  const switchTab = (tab: StatusTab) => {
    if (tab === statusTab) return
    setStatusTab(tab)
  }

  const switchModule = (mod: ModuleFilter) => {
    if (mod === moduleFilter) return
    setModuleFilter(mod)
  }

  // 当前标签页的完整数据（未按模块过滤）
  const tabBaseList = useMemo(() => {
    if (statusTab === 'ALL') return allImages
    return reportItems.filter((item) => item.reportStatus === statusTab)
  }, [statusTab, allImages, reportItems])

  // 当前模块过滤后的展示列表
  const visibleItems = useMemo(() => {
    if (moduleFilter === 'ALL') return tabBaseList
    return tabBaseList.filter((item) => item.refs.some((ref) => ref.module === moduleFilter))
  }, [tabBaseList, moduleFilter])

  // 模块过滤选项及计数（随当前标签页动态计算）
  const moduleOptions: ModuleFilterOption[] = useMemo(
    () => [
      { key: 'ALL', label: '全部模块', count: tabBaseList.length },
      ...MODULE_ORDER.map((m) => ({
        key: m.key,
        label: m.label,
        count: tabBaseList.filter((item) => item.refs.some((ref) => ref.module === m.key)).length,
      })),
    ],
    [tabBaseList]
  )

  const handleScan = async () => {
    if (scanning) return
    setScanning(true)
    try {
      const result = await scanImagesAction()
      const skippedText = result.skipped > 0 ? ` · 已跳过已处理 ${result.skipped}` : ''
      showToast(
        `扫描完成：共 ${result.total} 张，失效 ${result.broken} · 疑似 ${result.suspicious} · 正常 ${result.ok}${skippedText}`
      )
      router.refresh()
    } catch (error) {
      showToast(error instanceof Error ? error.message : '扫描失败，请重试', 'error')
    } finally {
      setScanning(false)
    }
  }

  const handleReplace = async () => {
    if (replacing) return
    if (!oldUrl.trim() || !newUrl.trim()) {
      showToast('请填写旧链接与新链接', 'error')
      return
    }
    setReplacing(true)
    try {
      const { affected } = await replaceImageUrlAction(oldUrl, newUrl)
      showToast(`已替换 ${affected} 条记录中的该图片链接`)
      setReplaceOpen(false)
      setOldUrl('')
      setNewUrl('')
      router.refresh()
    } catch (error) {
      showToast(error instanceof Error ? error.message : '替换失败，请重试', 'error')
    } finally {
      setReplacing(false)
    }
  }

  const runItemAction = async (
    key: string,
    action: () => Promise<unknown>,
    successMsg: string
  ) => {
    if (actionLoading) return
    setActionLoading(key)
    try {
      await action()
      showToast(successMsg)
      router.refresh()
    } catch (error) {
      showToast(error instanceof Error ? error.message : '操作失败', 'error')
    } finally {
      setActionLoading(null)
    }
  }

  const handleCopy = async (url: string) => {
    const ok = await copyToClipboard(url)
    showToast(ok ? '链接已复制' : '复制失败', ok ? 'success' : 'error')
  }

  const handleDelete = async () => {
    if (!pendingDelete || deleting) return
    setDeleting(true)
    try {
      await deleteImageReportAction(pendingDelete.id)
      showToast('记录已删除')
      setPendingDelete(null)
      router.refresh()
    } catch (error) {
      showToast(error instanceof Error ? error.message : '删除失败', 'error')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div>
      <AdminToast toast={toast} onClose={() => setToast(null)} />

      {/* 统计卡片：不吸顶，滚动时让出垂直空间给长列表 */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard label="图片总数" value={stats.totalImages} icon={Images} tone="slate" />
        <StatCard label="正常" value={stats.ok} icon={ShieldCheck} tone="emerald" />
        <StatCard label="待处理" value={stats.pending} icon={AlertCircle} tone="amber" />
        <StatCard label="确定失效" value={stats.broken} icon={ImageOff} tone="red" />
        <StatCard label="疑似失效" value={stats.suspicious} icon={AlertTriangle} tone="orange" />
        <StatCard label="已修复" value={stats.fixed} icon={CheckCircle2} tone="emerald" />
      </div>

      {/* 吸顶操作栏：视图切换 + 操作按钮 + 模块过滤，列表很长时保持可见 */}
      <div className="sticky top-14 z-20 mt-5 rounded-xl border border-slate-200/80 bg-white/95 px-4 py-3 shadow-sm lg:top-0">
        <div className="flex flex-col gap-3">
          {/* 第一行：视图切换 + 操作按钮 */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            {/* 视图分段控件 */}
            <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1 select-none">
              {(['ALL', 'PENDING', 'FIXED', 'IGNORED'] as const).map((tab) => {
                const active = statusTab === tab
                const count =
                  tab === 'ALL'
                    ? stats.totalImages
                    : tab === 'PENDING'
                      ? stats.pending
                      : tab === 'FIXED'
                        ? stats.fixed
                        : stats.ignored
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => switchTab(tab)}
                    className={`select-none rounded-lg px-3 py-1.5 text-xs font-medium ${
                      active
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    {TAB_LABEL[tab]}
                    <span className="ml-1 tabular-nums text-slate-400">{count}</span>
                  </button>
                )
              })}
            </div>
            {/* 操作按钮 */}
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" onClick={() => setReplaceOpen(true)} className="gap-1.5">
                <ArrowLeftRight className="h-4 w-4" />
                全局替换
              </Button>
              <Button onClick={handleScan} disabled={scanning} className="gap-1.5">
                {scanning ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ScanLine className="h-4 w-4" />
                )}
                {scanning ? '扫描中…' : '一键全量扫描'}
              </Button>
            </div>
          </div>

          {/* 分隔线 */}
          <div className="h-px bg-slate-200/80" />

          {/* 第二行：模块过滤 */}
          <div className="flex flex-wrap items-center gap-2 select-none">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Layers className="h-3.5 w-3.5" />
              模块
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {moduleOptions.map((opt) => {
                const active = moduleFilter === opt.key
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => switchModule(opt.key)}
                    className={`select-none rounded-full px-2.5 py-1 text-xs font-medium ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {opt.label}
                    <span className={`ml-1 tabular-nums ${active ? 'text-slate-300' : 'text-slate-400'}`}>
                      {opt.count}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      {/* 清单：所有模式使用统一列表行（缩略图预览 + 状态 + 链接 + 引用 + 处理操作） */}
      <div className="mt-5 min-h-[320px]">
        {visibleItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-white py-16 text-center text-sm text-slate-400">
            {statusTab === 'ALL'
              ? '暂未采集到任何外链图片'
              : statusTab === 'PENDING'
                ? '暂无待处理的失效图片，点击「一键全量扫描」开始检测'
                : `暂无${TAB_LABEL[statusTab]}记录`}
          </div>
        ) : (
          <div className="space-y-3">
            {visibleItems.map((item) => {
              const rawRefs = item.refs.map((r) => ({ module: r.module, recordId: r.recordId }))
              return (
                <ImageRow
                  key={item.key}
                  item={item}
                  loading={actionLoading === item.key}
                  onPreview={() => setPreviewUrl(item.url)}
                  onCopy={() => handleCopy(item.url)}
                  onMarkFixed={() =>
                    runItemAction(
                      item.key,
                      () => markImageFixedAction(item.url, rawRefs),
                      '已标记为已修复'
                    )
                  }
                  onIgnore={() =>
                    runItemAction(
                      item.key,
                      () => ignoreImageAction(item.url, rawRefs),
                      '已忽略该记录'
                    )
                  }
                  onDelete={
                    item.reportId
                      ? () => setPendingDelete({ id: item.reportId!, imageUrl: item.url })
                      : undefined
                  }
                />
              )
            })}
          </div>
        )}
      </div>

      {/* 图片大图预览对话框 */}
      <ImagePreviewDialog
        url={previewUrl}
        onClose={() => setPreviewUrl(null)}
        onCopy={() => previewUrl && handleCopy(previewUrl)}
      />

      {/* 全局替换对话框 */}
      <Dialog
        open={replaceOpen}
        onOpenChange={(o) => {
          if (replacing) return
          setReplaceOpen(o)
          if (!o) {
            setOldUrl('')
            setNewUrl('')
          }
        }}
      >
        <DialogContent className="sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle>全局替换图片链接</DialogTitle>
            <DialogDescription>
              将所有引用「旧链接」的记录（提示词 / 工具 / 导航）批量替换为「新链接」，并自动同步封面字段。适合图床整体失效时一次性迁移。
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="replace-old">旧链接（失效）</Label>
              <Input
                id="replace-old"
                value={oldUrl}
                onChange={(e) => setOldUrl(e.target.value)}
                placeholder="https://old-bed.com/broken-image.webp"
                className="font-mono text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="replace-new">新链接</Label>
              <Input
                id="replace-new"
                value={newUrl}
                onChange={(e) => setNewUrl(e.target.value)}
                placeholder="https://new-cdn.com/replaced-image.webp"
                className="font-mono text-xs"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => {
                setReplaceOpen(false)
                setOldUrl('')
                setNewUrl('')
              }}
              disabled={replacing}
            >
              取消
            </Button>
            <Button onClick={handleReplace} disabled={replacing}>
              {replacing ? (
                <>
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  替换中…
                </>
              ) : (
                '确认替换'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AdminDeleteDialog
        open={!!pendingDelete}
        onOpenChange={(o) => !o && setPendingDelete(null)}
        onConfirm={handleDelete}
        loading={deleting}
        description={
          <>
            确定要删除这条失效记录吗？仅删除体检记录，不会影响各模块本身的图片链接。
            <br />
            <span className="mt-1 block break-all font-mono text-xs text-slate-500">
              {pendingDelete?.imageUrl}
            </span>
          </>
        }
      />
    </div>
  )
}

function StatCard({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string
  value: number
  icon: typeof Images
  tone: 'slate' | 'amber' | 'red' | 'orange' | 'emerald'
}) {
  const toneMap: Record<string, string> = {
    slate: 'bg-slate-100 text-slate-600',
    amber: 'bg-amber-50 text-amber-600',
    red: 'bg-red-50 text-red-600',
    orange: 'bg-orange-50 text-orange-600',
    emerald: 'bg-emerald-50 text-emerald-600',
  }
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3.5">
      <div className="flex items-center gap-2">
        <span className={`flex h-7 w-7 items-center justify-center rounded-lg ${toneMap[tone]}`}>
          <Icon className="h-4 w-4" />
        </span>
        <span className="text-xs font-medium text-slate-500">{label}</span>
      </div>
      <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900">{value}</div>
    </div>
  )
}

/** 统一状态徽章：优先反映人工处理状态（已修复/已忽略），其次反映检测状态 */
function imageStatusMeta(checkStatus: AllImageCheckStatus, reportStatus: ReportStatus | null) {
  if (reportStatus === 'FIXED') {
    return { label: '已修复', className: 'bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100' }
  }
  if (reportStatus === 'IGNORED') {
    return { label: '已忽略', className: 'bg-slate-100 text-slate-500 ring-1 ring-slate-200' }
  }
  switch (checkStatus) {
    case 'broken':
      return { label: '确定失效', className: 'bg-red-50 text-red-600 ring-1 ring-red-100' }
    case 'suspicious':
      return { label: '疑似失效', className: 'bg-orange-50 text-orange-600 ring-1 ring-orange-100' }
    case 'unchecked':
      return {
        label: reportStatus === 'PENDING' ? '待确认' : '未检测',
        className: 'bg-slate-100 text-slate-500 ring-1 ring-slate-200',
      }
    default:
      return { label: '正常', className: 'bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100' }
  }
}

/** 外链图片缩略图：加载失败回退到占位图，点击弹窗放大预览 */
function Thumbnail({ src, onPreview }: { src: string; onPreview: () => void }) {
  const [broken, setBroken] = useState(false)

  useEffect(() => {
    setBroken(false)
  }, [src])

  return (
    <button
      type="button"
      onClick={onPreview}
      className="group relative block h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-100 ring-1 ring-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-400"
      title="点击预览大图"
    >
      {!broken ? (
        // 外链图片用原生 img，避免 next/image 需配置 remotePatterns
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
          loading="lazy"
          onError={() => setBroken(true)}
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={BROKEN_IMAGE_PLACEHOLDER} alt="" className="h-full w-full object-cover" />
      )}
      <span className="absolute inset-0 flex items-center justify-center bg-slate-900/0 transition-colors group-hover:bg-slate-900/35">
        <ZoomIn className="h-4 w-4 text-white opacity-0 transition-opacity group-hover:opacity-100" />
      </span>
    </button>
  )
}

/** 图片大图预览弹窗 */
function ImagePreviewDialog({
  url,
  onClose,
  onCopy,
}: {
  url: string | null
  onClose: () => void
  onCopy: () => void
}) {
  const [broken, setBroken] = useState(false)

  useEffect(() => {
    setBroken(false)
  }, [url])

  return (
    <Dialog open={!!url} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[680px]">
        <DialogHeader>
          <DialogTitle>图片预览</DialogTitle>
          <DialogDescription className="sr-only">预览原始外链图片</DialogDescription>
        </DialogHeader>
        {url && (
          <div className="space-y-3">
            <div className="flex max-h-[60vh] min-h-[220px] items-center justify-center overflow-hidden rounded-lg bg-slate-100 p-3 ring-1 ring-slate-200">
              {!broken ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={url}
                  alt=""
                  className="max-h-[56vh] max-w-full rounded object-contain"
                  onError={() => setBroken(true)}
                />
              ) : (
                <div className="flex flex-col items-center gap-2 py-8 text-slate-400">
                  <ImageOff className="h-8 w-8" />
                  <span className="text-xs">图片加载失败，链接可能已失效或存在防盗链限制</span>
                </div>
              )}
            </div>
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 break-all rounded-lg bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-700 ring-1 ring-slate-100">
                {url}
              </code>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onCopy}
                className="shrink-0 gap-1.5 text-xs"
              >
                <Copy className="h-3.5 w-3.5" />
                复制
              </Button>
              <Button type="button" variant="outline" size="sm" asChild className="shrink-0 gap-1.5 text-xs">
                <a href={url} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-3.5 w-3.5" />
                  新标签打开
                </a>
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

/** 统一的图片列表单行：缩略图预览 + 状态 + 链接 + 引用记录 + 处理操作 */
function ImageRow({
  item,
  loading,
  onPreview,
  onCopy,
  onMarkFixed,
  onIgnore,
  onDelete,
}: {
  item: ImageRowItem
  loading: boolean
  onPreview: () => void
  onCopy: () => void
  onMarkFixed: () => void
  onIgnore: () => void
  onDelete?: () => void
}) {
  const meta = imageStatusMeta(item.checkStatus, item.reportStatus)
  const moduleBadges = Array.from(new Map(item.refs.map((r) => [r.module, r])).values())
  const showHelpIcon =
    item.checkStatus === 'unchecked' &&
    item.reportStatus !== 'FIXED' &&
    item.reportStatus !== 'IGNORED'

  return (
    <div className="rounded-xl border border-slate-200/90 bg-white/95 p-4 shadow-sm transition-colors hover:border-slate-300">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-1 gap-3">
          <Thumbnail src={item.url} onPreview={onPreview} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium ${meta.className}`}
              >
                {showHelpIcon && <HelpCircle className="h-3 w-3" />}
                {meta.label}
              </span>
              {moduleBadges.map((r) => (
                <span
                  key={r.module}
                  className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium ${MODULE_BADGE_TONE[r.module]}`}
                >
                  {r.moduleLabel}
                </span>
              ))}
              {item.source && (
                <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                  {item.source === 'SCAN' ? '主动扫描' : '前台上报'}
                </span>
              )}
              <span className="text-[11px] tabular-nums text-slate-400">
                引用 {item.refs.length} 处
                {item.reportCount > 0 ? ` · 上报 ${item.reportCount} 次` : ''}
                {item.checkedAt
                  ? ` · 检测于 ${formatBeijingDateTime(new Date(item.checkedAt))}`
                  : item.lastSeenAt
                    ? ` · 最近 ${formatBeijingDateTime(new Date(item.lastSeenAt))}`
                    : ''}
              </span>
            </div>
            <div className="mt-2 flex items-start gap-2">
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="min-w-0 flex-1 break-all rounded-lg bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-700 ring-1 ring-slate-100 hover:bg-slate-100"
                title={item.url}
              >
                {item.url}
              </a>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={onCopy}
                className="h-8 w-8 shrink-0 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                title="复制链接"
              >
                <Copy className="h-3.5 w-3.5" />
              </Button>
            </div>

            {item.refs.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {item.refs.map((ref, idx) => (
                  <span
                    key={`${ref.module}:${ref.recordId}:${idx}`}
                    className="inline-flex items-center gap-1 rounded-md bg-slate-50 px-2 py-1 text-xs text-slate-600 ring-1 ring-slate-100"
                  >
                    <span
                      className={`inline-flex items-center rounded px-1 py-px text-[10px] font-medium ${MODULE_BADGE_TONE[ref.module]}`}
                    >
                      {ref.moduleLabel}
                    </span>
                    <span className="max-w-[180px] truncate" title={ref.title}>
                      {ref.title}
                    </span>
                    <Link
                      href={ref.editHref}
                      className="ml-0.5 inline-flex h-5 w-5 items-center justify-center rounded text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                      title={`编辑该${ref.moduleLabel}`}
                    >
                      <Pencil className="h-3 w-3" />
                    </Link>
                    <Link
                      href={ref.viewHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-5 w-5 items-center justify-center rounded text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                      title="前台查看"
                    >
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </span>
                ))}
              </div>
            ) : (
              <div className="mt-2 text-xs text-slate-400">
                未关联到具体记录（前台上报时未带模块信息）
              </div>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:flex-col sm:items-stretch sm:gap-0.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onMarkFixed}
            disabled={loading || item.reportStatus === 'FIXED'}
            className="h-7 gap-1.5 px-2 text-xs leading-none text-emerald-600 hover:bg-emerald-50 sm:w-full sm:justify-start"
          >
            <CheckCircle2 className="!h-3.5 !w-3.5" />
            已修复
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onIgnore}
            disabled={loading || item.reportStatus === 'IGNORED'}
            className="h-7 gap-1.5 px-2 text-xs leading-none text-slate-500 hover:bg-slate-100 sm:w-full sm:justify-start"
          >
            <EyeOff className="!h-3.5 !w-3.5" />
            忽略
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onDelete}
            disabled={loading || !onDelete}
            title={!onDelete ? '暂无体检记录可删除' : undefined}
            className="h-7 gap-1.5 px-2 text-xs leading-none text-red-500 hover:bg-red-50 sm:w-full sm:justify-start"
          >
            {loading ? (
              <Loader2 className="!h-3.5 !w-3.5 animate-spin" />
            ) : (
              <Trash2 className="!h-3.5 !w-3.5" />
            )}
            删除
          </Button>
        </div>
      </div>
    </div>
  )
}
