'use client'

import { useState, useEffect, useMemo, useRef } from "react"
import { useRouter, usePathname, useSearchParams } from "next/navigation"
import Image from 'next/image'
import { useDebouncedCallback } from "use-debounce"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Plus, Search, Pencil, Trash2, ChevronUp, ChevronDown, ArrowUpToLine, Star, X } from "lucide-react"
import { ToolForm } from "./ToolForm"
import { AdminSelect } from "./AdminSelect"
import { AdminDeleteDialog } from "./AdminDeleteDialog"
import { AdminToast } from "./AdminToast"
import { AdminJsonIoActions } from "./AdminJsonIoActions"
import { formatBeijingDateTime } from "@/lib/time"
import { createTool, updateTool, deleteTool, toggleToolStatus, toggleToolFeatured, moveToolUp, moveToolDown, moveToolToTop } from "@/app/actions/toolActions"

interface Tool {
  id: string
  name: string
  nameEn: string | null
  desc: string
  descEn: string | null
  logoUrl: string
  url: string | null
  category: string
  categoryEn: string | null
  status: number
  isFeatured: boolean
  sortOrder: number
  createdAt: Date
}

interface ToolTableProps {
  tools: Tool[]
}

export function ToolTable({ tools }: ToolTableProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [editingTool, setEditingTool] = useState<Tool | null>(null)
  const [deletingTool, setDeletingTool] = useState<Tool | null>(null)
  const [prefillCreate, setPrefillCreate] = useState<{ name?: string; url?: string; desc?: string } | undefined>(undefined)
  const [statusFilter, setStatusFilter] = useState<'ALL' | '1' | '0'>('ALL')
  const [featuredFilter, setFeaturedFilter] = useState<'ALL' | '1' | '0'>('ALL')
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL')
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)
  const [loadingId, setLoadingId] = useState<string | null>(null)
  const [searchValue, setSearchValue] = useState(searchParams.get('q') || '')
  const [isLogoPreviewOpen, setIsLogoPreviewOpen] = useState(false)
  const [previewLogoUrl, setPreviewLogoUrl] = useState('')
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    setSearchValue(searchParams.get('q') || '')
  }, [searchParams])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    }
  }, [])

  const showToastMessage = (message: string, type: 'success' | 'error' = 'success') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    setToast({ message, type })
    toastTimerRef.current = setTimeout(() => setToast(null), 3000)
  }

  useEffect(() => {
    if (searchParams.get('create') === '1') {
      const name = searchParams.get('name') || undefined
      const url = searchParams.get('url') || undefined
      const desc = searchParams.get('desc') || undefined
      setPrefillCreate(name || url || desc ? { name, url, desc } : undefined)
      setIsDialogOpen(true)
      const params = new URLSearchParams(searchParams)
      params.delete('create')
      params.delete('name')
      params.delete('url')
      params.delete('desc')
      router.replace(`${pathname}${params.size ? `?${params.toString()}` : ''}`, { scroll: false })
    }
  }, [searchParams, pathname, router])

  // 支持通过 ?edit=<id> 直接打开对应工具的编辑对话框（图片体检页跳转过来时使用）
  useEffect(() => {
    const editId = searchParams.get('edit')
    if (!editId) return
    const target = tools.find((t) => t.id === editId)
    if (target) {
      setEditingTool(target)
      setIsEditDialogOpen(true)
    }
    const params = new URLSearchParams(searchParams)
    params.delete('edit')
    router.replace(`${pathname}${params.size ? `?${params.toString()}` : ''}`, { scroll: false })
  }, [searchParams, pathname, router, tools])

  const categories = useMemo(
    () => Array.from(new Set(tools.map((t) => t.category).filter(Boolean))),
    [tools]
  )

  useEffect(() => {
    if (categoryFilter !== 'ALL' && !categories.includes(categoryFilter)) {
      setCategoryFilter('ALL')
    }
  }, [categories, categoryFilter])

  const [submitting, setSubmitting] = useState(false)
  const [logoPreviewError, setLogoPreviewError] = useState(false)

  const isFiltered = Boolean(searchParams.get('q')) || statusFilter !== 'ALL' || featuredFilter !== 'ALL' || categoryFilter !== 'ALL'

  const filteredTools = useMemo(
    () =>
      tools.filter((tool) => {
        if (statusFilter !== 'ALL' && String(tool.status) !== statusFilter) return false
        if (featuredFilter === '1' && !tool.isFeatured) return false
        if (featuredFilter === '0' && tool.isFeatured) return false
        if (categoryFilter !== 'ALL' && tool.category !== categoryFilter) return false
        return true
      }),
    [tools, statusFilter, featuredFilter, categoryFilter]
  )

  const handleSearch = useDebouncedCallback((term: string) => {
    const params = new URLSearchParams(searchParams)
    if (term) {
      params.set('q', term)
    } else {
      params.delete('q')
    }
    router.replace(`${pathname}${params.size ? `?${params.toString()}` : ''}`, { scroll: false })
  }, 300)

  const handleCreateTool = async (prevState: any, formData: FormData) => {
    if (submitting) return { message: '正在提交中...', success: false }
    setSubmitting(true)
    try {
      await createTool(prevState, formData)
      router.refresh()
      setIsDialogOpen(false)
      setPrefillCreate(undefined)
      showToastMessage('工具添加成功！')
      return { message: '添加成功', success: true }
    } catch (error) {
      const msg = error instanceof Error ? error.message : '添加失败，请重试'
      showToastMessage(msg, 'error')
      return { message: msg, success: false }
    } finally {
      setSubmitting(false)
    }
  }

  const handleEditTool = async (prevState: any, formData: FormData) => {
    if (submitting) return { message: '正在提交中...', success: false }
    setSubmitting(true)
    try {
      await updateTool(prevState, formData)
      router.refresh()
      setIsEditDialogOpen(false)
      setEditingTool(null)
      showToastMessage('工具更新成功！')
      return { message: '更新成功', success: true }
    } catch (error) {
      const msg = error instanceof Error ? error.message : '更新失败，请重试'
      showToastMessage(msg, 'error')
      return { message: msg, success: false }
    } finally {
      setSubmitting(false)
    }
  }

  const openEditDialog = (tool: Tool) => {
    setEditingTool(tool)
    setIsEditDialogOpen(true)
  }

  const handleDeleteTool = async () => {
    if (!deletingTool || loadingId) return
    setLoadingId(deletingTool.id)
    try {
      await deleteTool(deletingTool.id)
      router.refresh()
      setIsDeleteDialogOpen(false)
      setDeletingTool(null)
      showToastMessage('工具删除成功！')
    } catch (error) {
      showToastMessage(error instanceof Error ? error.message : '删除失败，请重试', 'error')
    } finally {
      setLoadingId(null)
    }
  }

  const openDeleteDialog = (tool: Tool) => {
    setDeletingTool(tool)
    setIsDeleteDialogOpen(true)
  }

  const handleToggleStatus = async (tool: Tool) => {
    if (loadingId) return
    setLoadingId(tool.id)
    try {
      await toggleToolStatus(tool.id)
      router.refresh()
      showToastMessage(tool.status === 1 ? '工具已关闭' : '工具已开启')
    } catch (error) {
      showToastMessage(error instanceof Error ? error.message : '状态切换失败', 'error')
    } finally {
      setLoadingId(null)
    }
  }

  const handleToggleFeatured = async (tool: Tool) => {
    if (loadingId) return
    setLoadingId(tool.id)
    try {
      await toggleToolFeatured(tool.id)
      router.refresh()
      if (tool.isFeatured) {
        showToastMessage('已取消首页精选')
      } else {
        showToastMessage(
          tool.status === 1
            ? '已设为首页精选'
            : '已设为精选（开启状态后将在首页展示）'
        )
      }
    } catch (error) {
      showToastMessage(error instanceof Error ? error.message : '精选状态切换失败', 'error')
    } finally {
      setLoadingId(null)
    }
  }

  const handleMoveToTop = async (tool: Tool) => {
    if (loadingId) return
    setLoadingId(tool.id)
    try {
      await moveToolToTop(tool.id)
      router.refresh()
      showToastMessage('工具已置顶')
    } catch (error) {
      showToastMessage(error instanceof Error ? error.message : '置顶失败', 'error')
    } finally {
      setLoadingId(null)
    }
  }

  const handleMoveUp = async (tool: Tool) => {
    if (loadingId) return
    setLoadingId(tool.id)
    try {
      await moveToolUp(tool.id)
      router.refresh()
      showToastMessage('工具已上移')
    } catch (error) {
      showToastMessage(error instanceof Error ? error.message : '上移失败', 'error')
    } finally {
      setLoadingId(null)
    }
  }

  const handleMoveDown = async (tool: Tool) => {
    if (loadingId) return
    setLoadingId(tool.id)
    try {
      await moveToolDown(tool.id)
      router.refresh()
      showToastMessage('工具已下移')
    } catch (error) {
      showToastMessage(error instanceof Error ? error.message : '下移失败', 'error')
    } finally {
      setLoadingId(null)
    }
  }

  return (
    <div className="space-y-4">
      {/* 操作提示 Toast */}
      <AdminToast toast={toast} onClose={() => setToast(null)} />

      {/* 顶部操作栏 */}
      <div className="admin-sticky-toolbar flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="搜索工具..."
              value={searchValue}
              onChange={(e) => {
                setSearchValue(e.target.value)
                handleSearch(e.target.value)
              }}
              className="pl-10 pr-8"
            />
            {searchValue && (
              <button
                type="button"
                onClick={() => {
                  setSearchValue('')
                  handleSearch.cancel()
                  const params = new URLSearchParams(searchParams)
                  params.delete('q')
                  router.replace(`${pathname}${params.size ? `?${params.toString()}` : ''}`, { scroll: false })
                }}
                aria-label="清空搜索"
                className="absolute right-2.5 top-1/2 z-10 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <AdminSelect
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="按分类筛选"
            wrapperClassName="flex-1 sm:flex-none sm:w-36"
          >
            <option value="ALL">全部分类</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </AdminSelect>
          <AdminSelect
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | '1' | '0')}
            aria-label="按状态筛选"
            wrapperClassName="flex-1 sm:flex-none sm:w-32"
          >
            <option value="ALL">全部状态</option>
            <option value="1">已开启</option>
            <option value="0">已关闭</option>
          </AdminSelect>
          <AdminSelect
            value={featuredFilter}
            onChange={(e) => setFeaturedFilter(e.target.value as 'ALL' | '1' | '0')}
            aria-label="按展示位置筛选"
            wrapperClassName="flex-1 sm:flex-none sm:w-32"
          >
            <option value="ALL">全部位置</option>
            <option value="1">首页精选</option>
            <option value="0">仅分类页</option>
          </AdminSelect>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center">
          <AdminJsonIoActions module="tools" onNotify={showToastMessage} />
          <Dialog
            open={isDialogOpen}
            onOpenChange={(open) => {
              if (!open && submitting) return
              setIsDialogOpen(open)
              if (!open) setPrefillCreate(undefined)
            }}
          >
            <DialogTrigger asChild>
              <Button className="col-span-2 w-full sm:col-span-1 sm:w-auto">
                <Plus className="mr-2 h-4 w-4" />
                添加工具
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>添加新工具</DialogTitle>
                <DialogDescription>
                  填写工具信息，点击保存后将添加到数据库。
                </DialogDescription>
              </DialogHeader>
              <ToolForm
                key={prefillCreate ? `${prefillCreate.name || ''}-${prefillCreate.url || ''}` : 'new'}
                action={handleCreateTool}
                defaultValues={prefillCreate}
              />
            </DialogContent>
          </Dialog>
        </div>

        {/* 编辑工具对话框 */}
        <Dialog
          open={isEditDialogOpen}
          onOpenChange={(open) => {
            if (!open && submitting) return
            setIsEditDialogOpen(open)
            if (!open) setEditingTool(null)
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>编辑工具</DialogTitle>
              <DialogDescription>
                修改工具信息，点击保存后将更新到数据库。
              </DialogDescription>
            </DialogHeader>
            {editingTool && (
              <ToolForm
                key={editingTool.id}
                action={handleEditTool}
                defaultValues={{
                  id: editingTool.id,
                  name: editingTool.name,
                  nameEn: editingTool.nameEn || undefined,
                  desc: editingTool.desc,
                  descEn: editingTool.descEn || undefined,
                  url: editingTool.url || undefined,
                  logoUrl: editingTool.logoUrl,
                  category: editingTool.category,
                  categoryEn: editingTool.categoryEn || undefined,
                }}
              />
            )}
          </DialogContent>
        </Dialog>

        {/* 删除确认对话框 */}
        <AdminDeleteDialog
          open={isDeleteDialogOpen}
          onOpenChange={setIsDeleteDialogOpen}
          onConfirm={handleDeleteTool}
          loading={loadingId === deletingTool?.id}
          description={
            <>
              确定要删除工具 <span className="font-medium text-slate-700">「{deletingTool?.name}」</span> 吗？此操作无法撤销。
            </>
          }
        />

        {/* Logo预览对话框 */}
        <Dialog
          open={isLogoPreviewOpen}
          onOpenChange={(open) => {
            setIsLogoPreviewOpen(open)
            if (!open) setLogoPreviewError(false)
          }}
        >
          <DialogContent className="sm:max-w-lg p-4" aria-describedby={undefined}>
            <DialogTitle className="sr-only">Logo 预览</DialogTitle>
            <div className="flex min-h-[120px] items-center justify-center">
              {logoPreviewError || !previewLogoUrl ? (
                <p className="text-sm text-slate-400">图片加载失败或地址无效</p>
              ) : (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={previewLogoUrl}
                  alt="Logo预览"
                  onError={() => setLogoPreviewError(true)}
                  className="max-h-96 object-contain"
                />
              )}
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* 表格 */}
      <div className="overflow-x-auto max-sm:border-0 max-sm:bg-transparent sm:rounded-xl sm:border sm:bg-white">
        <Table className="admin-card-table admin-tools-table w-full sm:table-fixed">
          <colgroup>
            <col className="w-[24%]" />
            <col className="w-[104px]" />
            <col />
            <col className="w-[64px]" />
            <col className="w-[82px]" />
            <col className="w-[148px]" />
            <col className="w-[104px]" />
            <col className="w-[80px]" />
          </colgroup>
          <TableHeader>
            <TableRow>
              <TableHead className="whitespace-nowrap text-xs font-semibold text-slate-500">工具</TableHead>
              <TableHead className="whitespace-nowrap text-xs font-semibold text-slate-500">分类</TableHead>
              <TableHead className="whitespace-nowrap text-xs font-semibold text-slate-500">描述</TableHead>
              <TableHead className="whitespace-nowrap text-xs font-semibold text-slate-500">状态</TableHead>
              <TableHead className="whitespace-nowrap text-center text-xs font-semibold text-slate-500">首页精选</TableHead>
              <TableHead className="whitespace-nowrap text-xs font-semibold text-slate-500">创建时间</TableHead>
              <TableHead className="whitespace-nowrap text-center text-xs font-semibold text-slate-500">排序</TableHead>
              <TableHead className="whitespace-nowrap text-center text-xs font-semibold text-slate-500">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredTools.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="py-10 text-center text-slate-500">
                  暂无工具数据
                </TableCell>
              </TableRow>
            ) : (
              filteredTools.map((tool) => (
                <TableRow key={tool.id}>
                  <TableCell className="py-2.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <button
                        type="button"
                        className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-slate-100 ring-1 ring-slate-200/70 transition-transform hover:scale-105"
                        onClick={() => {
                          setPreviewLogoUrl(tool.logoUrl)
                          setIsLogoPreviewOpen(true)
                        }}
                        title="点击查看大图"
                      >
                        <Image
                          src={tool.logoUrl}
                          alt={tool.name}
                          fill
                          className="object-cover"
                          unoptimized={tool.logoUrl?.startsWith('http')}
                        />
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold text-slate-900" title={tool.name}>
                          {tool.name}
                        </div>
                        {tool.nameEn && (
                          <div className="mt-0.5 truncate text-xs text-slate-400" title={tool.nameEn}>
                            {tool.nameEn}
                          </div>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <span
                      className="inline-block max-w-[100px] truncate rounded-md bg-slate-100/90 px-2 py-0.5 text-xs font-medium text-slate-600"
                      title={tool.category}
                    >
                      {tool.category}
                    </span>
                  </TableCell>
                  <TableCell className="max-w-xs truncate text-sm text-slate-600" title={tool.desc}>
                    {tool.desc}
                  </TableCell>
                  <TableCell>
                    <button
                      onClick={() => handleToggleStatus(tool)}
                      disabled={loadingId === tool.id}
                      className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors duration-200 focus:outline-none ${
                        tool.status === 1 ? 'bg-green-500' : 'bg-slate-300'
                      } ${loadingId === tool.id ? 'opacity-50 cursor-not-allowed' : ''}`}
                      title={tool.status === 1 ? '点击关闭' : '点击开启'}
                    >
                      <span
                        className={`inline-block h-3 w-3 transform rounded-full bg-white shadow transition-transform duration-200 ${
                          tool.status === 1 ? 'translate-x-5' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-center">
                    <button
                      type="button"
                      onClick={() => handleToggleFeatured(tool)}
                      disabled={loadingId === tool.id}
                      aria-label={tool.isFeatured ? '取消首页精选' : '设为首页精选'}
                      aria-pressed={tool.isFeatured}
                      title={
                        tool.isFeatured
                          ? tool.status === 1
                            ? '当前为首页精选，点击取消'
                            : '已设为精选（开启状态后将在首页展示），点击取消'
                          : '设为首页精选'
                      }
                      className={`inline-flex items-center justify-center gap-1 rounded-full px-2 py-1 text-xs font-medium transition-colors ${
                        tool.isFeatured
                          ? tool.status === 1
                            ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/80 hover:bg-amber-100/80'
                            : 'bg-slate-100 text-slate-500 ring-1 ring-slate-200 hover:bg-slate-200/70'
                          : 'text-slate-400 hover:bg-amber-50/70 hover:text-amber-600'
                      } ${loadingId === tool.id ? 'cursor-not-allowed opacity-50' : ''}`}
                    >
                      <Star
                        className={`h-3.5 w-3.5 ${
                          tool.isFeatured
                            ? tool.status === 1
                              ? 'fill-amber-400 text-amber-500'
                              : 'fill-amber-300/70 text-amber-400'
                            : ''
                        }`}
                      />
                      <span className="sm:hidden">{tool.isFeatured ? '已精选' : '设为精选'}</span>
                    </button>
                  </TableCell>
                  <TableCell className="whitespace-nowrap font-mono text-xs tabular-nums text-slate-400">
                    {formatBeijingDateTime(tool.createdAt)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <div className="flex items-center justify-center gap-0.5">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleMoveToTop(tool)}
                        disabled={loadingId === tool.id}
                        className="h-7 w-7 p-0 text-slate-500 transition-colors hover:bg-orange-50 hover:text-orange-600"
                        title="置顶"
                      >
                        <ArrowUpToLine className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleMoveUp(tool)}
                        disabled={isFiltered || loadingId === tool.id || tools.indexOf(tool) === 0}
                        className={`h-7 w-7 p-0 text-slate-500 transition-colors ${isFiltered || tools.indexOf(tool) === 0 ? 'cursor-not-allowed opacity-30' : 'hover:bg-zinc-100 hover:text-zinc-900'}`}
                        title={isFiltered ? '清空筛选后可调整排序' : '上移'}
                      >
                        <ChevronUp className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleMoveDown(tool)}
                        disabled={isFiltered || loadingId === tool.id || tools.indexOf(tool) === tools.length - 1}
                        className={`h-7 w-7 p-0 text-slate-500 transition-colors ${isFiltered || tools.indexOf(tool) === tools.length - 1 ? 'cursor-not-allowed opacity-30' : 'hover:bg-zinc-100 hover:text-zinc-900'}`}
                        title={isFiltered ? '清空筛选后可调整排序' : '下移'}
                      >
                        <ChevronDown className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-center">
                    <div className="flex items-center justify-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openEditDialog(tool)}
                        className="h-7 w-7 p-0 text-slate-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
                        title="编辑"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openDeleteDialog(tool)}
                        className="h-7 w-7 p-0 text-red-600 transition-colors hover:bg-red-50"
                        title="删除"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
