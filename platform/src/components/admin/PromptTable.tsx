"use client"

import { useState, useEffect, useMemo, useRef } from 'react'
import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { Plus, Pencil, Trash2, ChevronUp, ChevronDown, ChevronLeft, ChevronRight, ArrowUpToLine, Eye, Heart, Star, ScanSearch } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { createPrompt, updatePrompt, deletePrompt, togglePromptStatus, movePromptToTop, movePromptUp, movePromptDown } from '@/app/actions/promptActions'
import { formatBeijingDateTime } from '@/lib/time'
import { normalizePromptImages } from '@/lib/prompt-images'
import { SearchBar } from './SearchBar'
import { AdminJsonIoActions } from './AdminJsonIoActions'
import { AdminSelect } from './AdminSelect'
import { AdminDeleteDialog } from './AdminDeleteDialog'
import { AdminToast } from './AdminToast'
import { PromptImageListEditor } from './PromptImageListEditor'

interface Prompt {
  id: string
  title: string
  titleEn: string | null
  category: string
  categoryEn: string | null
  platform: string
  platformEn: string | null
  platformUrl: string | null
  imageUrl: string
  imageUrls?: string[]
  promptText: string
  promptTextEn: string | null
  views: number
  likes: number
  favorites: number
  status: number
  sortOrder: number
  createdAt: Date
}

interface PromptTableProps {
  prompts: Prompt[]
  brokenPromptIds?: string[]
  pendingBrokenCount?: number
}

export function PromptTable({
  prompts,
  brokenPromptIds = [],
  pendingBrokenCount = 0,
}: PromptTableProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)
  const [loadingId, setLoadingId] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [statusFilter, setStatusFilter] = useState<'ALL' | '1' | '0'>('ALL')
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL')
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingPrompt, setEditingPrompt] = useState<Prompt | null>(null)
  const [formImages, setFormImages] = useState<string[]>([''])
  const [previewGallery, setPreviewGallery] = useState<{ images: string[]; index: number; title?: string } | null>(null)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [deletingPrompt, setDeletingPrompt] = useState<Prompt | null>(null)
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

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

  const brokenSet = useMemo(() => new Set(brokenPromptIds), [brokenPromptIds])

  const isFiltered = Boolean(searchParams.get('q')) || statusFilter !== 'ALL' || categoryFilter !== 'ALL'

  useEffect(() => {
    if (searchParams.get('create') === '1') {
      setEditingPrompt(null)
      setFormImages([''])
      setIsFormOpen(true)
      const params = new URLSearchParams(searchParams)
      params.delete('create')
      router.replace(`${pathname}${params.size ? `?${params.toString()}` : ''}`, { scroll: false })
    }
  }, [searchParams, pathname, router])

  // 支持通过 ?edit=<id> 直接打开对应提示词的编辑对话框（图片体检页跳转过来时使用）
  useEffect(() => {
    const editId = searchParams.get('edit')
    if (!editId) return
    const target = prompts.find((p) => p.id === editId)
    if (target) {
      const normalized = normalizePromptImages(target.imageUrl, target.imageUrls)
      setEditingPrompt(target)
      setFormImages(normalized.length > 0 ? normalized : [''])
      setIsFormOpen(true)
    }
    const params = new URLSearchParams(searchParams)
    params.delete('edit')
    router.replace(`${pathname}${params.size ? `?${params.toString()}` : ''}`, { scroll: false })
  }, [searchParams, pathname, router, prompts])

  const categories = useMemo(
    () => Array.from(new Set(prompts.map((p) => p.category).filter(Boolean))),
    [prompts]
  )

  useEffect(() => {
    if (categoryFilter !== 'ALL' && !categories.includes(categoryFilter)) {
      setCategoryFilter('ALL')
    }
  }, [categories, categoryFilter])

  useEffect(() => {
    if (!previewGallery || previewGallery.images.length <= 1) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        setPreviewGallery((prev) =>
          prev ? { ...prev, index: (prev.index - 1 + prev.images.length) % prev.images.length } : null
        )
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        setPreviewGallery((prev) =>
          prev ? { ...prev, index: (prev.index + 1) % prev.images.length } : null
        )
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [previewGallery])

  const filteredPrompts = useMemo(
    () =>
      prompts.filter((prompt) => {
        if (statusFilter !== 'ALL' && String(prompt.status) !== statusFilter) return false
        if (categoryFilter !== 'ALL' && prompt.category !== categoryFilter) return false
        return true
      }),
    [prompts, statusFilter, categoryFilter]
  )

  const openCreateDialog = () => {
    setEditingPrompt(null)
    setFormImages([''])
    setIsFormOpen(true)
  }

  const openEditDialog = (prompt: Prompt) => {
    const normalized = normalizePromptImages(prompt.imageUrl, prompt.imageUrls)
    setEditingPrompt(prompt)
    setFormImages(normalized.length > 0 ? normalized : [''])
    setIsFormOpen(true)
  }

  const openDeleteDialog = (prompt: Prompt) => {
    setDeletingPrompt(prompt)
    setIsDeleteDialogOpen(true)
  }

  const handleDelete = async () => {
    if (!deletingPrompt || loadingId) return
    setLoadingId(deletingPrompt.id)
    try {
      await deletePrompt(deletingPrompt.id)
      router.refresh()
      setIsDeleteDialogOpen(false)
      setDeletingPrompt(null)
      showToastMessage('提示词已删除')
    } catch (error) {
      showToastMessage(error instanceof Error ? error.message : '删除失败，请重试', 'error')
    } finally {
      setLoadingId(null)
    }
  }

  const handleToggleStatus = async (prompt: Prompt) => {
    if (loadingId) return
    setLoadingId(prompt.id)
    try {
      await togglePromptStatus(prompt.id)
      router.refresh()
      showToastMessage(prompt.status === 1 ? '提示词已关闭' : '提示词已开启')
    } catch (error) {
      showToastMessage(error instanceof Error ? error.message : '状态切换失败', 'error')
    } finally {
      setLoadingId(null)
    }
  }

  const handleMoveToTop = async (prompt: Prompt) => {
    if (loadingId) return
    setLoadingId(prompt.id)
    try {
      await movePromptToTop(prompt.id)
      router.refresh()
      showToastMessage('提示词已置顶')
    } catch (error) {
      showToastMessage(error instanceof Error ? error.message : '置顶失败', 'error')
    } finally {
      setLoadingId(null)
    }
  }

  const handleMoveUp = async (prompt: Prompt) => {
    if (loadingId) return
    setLoadingId(prompt.id)
    try {
      await movePromptUp(prompt.id)
      router.refresh()
      showToastMessage('提示词已上移')
    } catch (error) {
      showToastMessage(error instanceof Error ? error.message : '上移失败', 'error')
    } finally {
      setLoadingId(null)
    }
  }

  const handleMoveDown = async (prompt: Prompt) => {
    if (loadingId) return
    setLoadingId(prompt.id)
    try {
      await movePromptDown(prompt.id)
      router.refresh()
      showToastMessage('提示词已下移')
    } catch (error) {
      showToastMessage(error instanceof Error ? error.message : '下移失败', 'error')
    } finally {
      setLoadingId(null)
    }
  }

  const handleFormSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (submitting) return
    const validImages = normalizePromptImages(null, formImages)
    if (validImages.length === 0) {
      showToastMessage('请至少填写一张有效的封面图链接', 'error')
      return
    }
    setSubmitting(true)
    const formData = new FormData(e.currentTarget)
    formData.set('imageUrl', validImages[0])
    formData.set('imageUrls', JSON.stringify(validImages))
    try {
      if (editingPrompt) {
        await updatePrompt(editingPrompt.id, formData)
      } else {
        await createPrompt(formData)
      }
      router.refresh()
      setIsFormOpen(false)
      setEditingPrompt(null)
      setFormImages([''])
      showToastMessage(editingPrompt ? '提示词已更新' : '提示词已添加')
    } catch (error) {
      showToastMessage(error instanceof Error ? error.message : '保存失败，请重试', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const formatDate = (date: Date) => formatBeijingDateTime(date)

  return (
    <div className="space-y-4">
      <AdminToast toast={toast} onClose={() => setToast(null)} />

      <div className="admin-sticky-toolbar flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <SearchBar />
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
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center">
          <AdminJsonIoActions module="prompts" onNotify={showToastMessage} />
          <Link
            href="/ibackend/images"
            className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:border-slate-300 hover:text-slate-900 sm:col-span-1"
          >
            <ScanSearch className="h-3.5 w-3.5" />
            图片体检
            {pendingBrokenCount > 0 && (
              <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold leading-none text-white">
                {pendingBrokenCount > 99 ? '99+' : pendingBrokenCount}
              </span>
            )}
          </Link>
        <Dialog
          open={isFormOpen}
          onOpenChange={(open) => {
            if (!open && submitting) return
            setIsFormOpen(open)
          }}
        >
          <DialogTrigger asChild>
            <Button
              className="col-span-2 w-full sm:col-span-1 sm:w-auto"
              onClick={openCreateDialog}
            >
              <Plus className="mr-2 h-4 w-4" />
              添加提示词
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[800px]">
            <DialogHeader>
              <DialogTitle>{editingPrompt ? '编辑提示词' : '添加提示词'}</DialogTitle>
              <DialogDescription>
                {editingPrompt ? '修改提示词信息，点击保存后将更新到数据库。' : '填写提示词信息，点击保存后将添加到数据库。'}
              </DialogDescription>
            </DialogHeader>
            <form key={editingPrompt?.id ?? 'new'} onSubmit={handleFormSubmit}>
              <input type="hidden" name="id" value={editingPrompt?.id || ''} />
              <div className="flex flex-col gap-4 pb-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="title">标题 (中文)</Label>
                    <Input id="title" name="title" defaultValue={editingPrompt?.title || ''} placeholder="请输入提示词标题" required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="titleEn">标题 (English)</Label>
                    <Input id="titleEn" name="titleEn" defaultValue={editingPrompt?.titleEn || ''} placeholder="Enter prompt title" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="category">分类标签 (中文)</Label>
                    <Input id="category" name="category" placeholder="例如: 人像摄影" defaultValue={editingPrompt?.category || ''} required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="categoryEn">分类标签 (English)</Label>
                    <Input id="categoryEn" name="categoryEn" placeholder="e.g.: Portrait Photography" defaultValue={editingPrompt?.categoryEn || ''} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="toolId">所属平台 (中文)</Label>
                    <Input id="toolId" name="toolId" placeholder="例如: Gemini" defaultValue={editingPrompt?.platform || ''} required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="platformEn">所属平台 (English)</Label>
                    <Input id="platformEn" name="platformEn" placeholder="e.g.: Gemini" defaultValue={editingPrompt?.platformEn || ''} />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="platformUrl">平台链接</Label>
                  <Input id="platformUrl" name="platformUrl" placeholder="例如: https://gemini.google.com 或 https://chat.openai.com" defaultValue={editingPrompt?.platformUrl || ''} />
                </div>
                <PromptImageListEditor
                  value={formImages}
                  onChange={setFormImages}
                  onPreview={(images, index) =>
                    setPreviewGallery({
                      images,
                      index,
                      title: editingPrompt?.title || '图片预览',
                    })
                  }
                />
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="promptText">提示词正文 (中文)</Label>
                    <Textarea id="promptText" name="promptText" rows={6} placeholder="输入完整的中文提示词..." defaultValue={editingPrompt?.promptText || ''} required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="promptTextEn">提示词正文 (English，选填)</Label>
                    <Textarea id="promptTextEn" name="promptTextEn" rows={6} placeholder="Enter English prompt text (optional)..." defaultValue={editingPrompt?.promptTextEn || ''} />
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button type="submit" disabled={submitting} className="w-full sm:w-auto">
                  {submitting ? '保存中...' : '保存提示词'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
        </div>

        <AdminDeleteDialog
          open={isDeleteDialogOpen}
          onOpenChange={setIsDeleteDialogOpen}
          onConfirm={handleDelete}
          loading={loadingId === deletingPrompt?.id}
          description={
            <>
              确定要删除提示词 <span className="font-medium text-slate-700">「{deletingPrompt?.title}」</span> 吗？此操作无法撤销。
            </>
          }
        />
      </div>

      <div className="overflow-x-auto max-sm:border-0 max-sm:bg-transparent sm:rounded-xl sm:border sm:bg-white">
        <Table className="admin-card-table admin-prompts-table w-full sm:table-fixed">
          <colgroup>
            <col className="w-[24%]" />
            <col className="w-[96px]" />
            <col />
            <col className="w-[74px]" />
            <col className="w-[68px]" />
            <col className="w-[148px]" />
            <col className="w-[104px]" />
            <col className="w-[80px]" />
          </colgroup>
          <TableHeader>
            <TableRow>
              <TableHead className="whitespace-nowrap text-xs font-semibold text-slate-500">提示词</TableHead>
              <TableHead className="whitespace-nowrap text-xs font-semibold text-slate-500">分类</TableHead>
              <TableHead className="whitespace-nowrap text-xs font-semibold text-slate-500">提示词内容</TableHead>
              <TableHead className="whitespace-nowrap text-xs font-semibold text-slate-500">统计</TableHead>
              <TableHead className="whitespace-nowrap text-xs font-semibold text-slate-500">状态</TableHead>
              <TableHead className="whitespace-nowrap text-xs font-semibold text-slate-500">创建时间</TableHead>
              <TableHead
                className="whitespace-nowrap text-center text-xs font-semibold text-slate-500"
                title="控制前台提示词库「推荐」模式及详情页相关推荐的展示顺序"
              >
                推荐排序
              </TableHead>
              <TableHead className="whitespace-nowrap text-center text-xs font-semibold text-slate-500">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredPrompts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="py-10 text-center text-slate-500">
                  暂无提示词数据
                </TableCell>
              </TableRow>
            ) : (
              filteredPrompts.map((prompt) => {
                const promptImages = normalizePromptImages(prompt.imageUrl, prompt.imageUrls)
                const coverUrl = promptImages[0] || prompt.imageUrl
                return (
                <TableRow key={prompt.id}>
                  <TableCell className="py-2.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <button
                        type="button"
                        className="relative h-11 w-8 shrink-0 overflow-hidden rounded-md bg-slate-100 ring-1 ring-slate-200/70 transition-transform hover:scale-105"
                        onClick={() =>
                          setPreviewGallery({
                            images: promptImages,
                            index: 0,
                            title: prompt.title,
                          })
                        }
                        title={promptImages.length > 1 ? `共 ${promptImages.length} 张图片，点击预览` : '点击查看大图'}
                      >
                        <Image
                          src={coverUrl}
                          alt={prompt.title}
                          fill
                          className="object-cover"
                          unoptimized={coverUrl?.startsWith('http')}
                        />
                        {promptImages.length > 1 && (
                          <span className="absolute bottom-0 right-0 rounded-tl bg-black/70 px-1 text-[9px] font-semibold leading-[14px] text-white tabular-nums">
                            {promptImages.length}
                          </span>
                        )}
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          {brokenSet.has(prompt.id) && (
                            <span
                              className="relative flex h-2 w-2 shrink-0"
                              title="该提示词存在失效图片"
                            >
                              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-60" />
                              <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
                            </span>
                          )}
                          <div className="truncate text-sm font-semibold text-slate-900" title={prompt.title}>
                            {prompt.title}
                          </div>
                        </div>
                        {prompt.titleEn && (
                          <div className="mt-0.5 truncate text-xs text-slate-400" title={prompt.titleEn}>
                            {prompt.titleEn}
                          </div>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <span
                      className="inline-block max-w-full truncate rounded-md bg-slate-100/90 px-2 py-0.5 text-xs font-medium text-slate-600"
                      title={prompt.category}
                    >
                      {prompt.category}
                    </span>
                  </TableCell>
                  <TableCell className="min-w-0" title={prompt.promptText}>
                    <div className="truncate text-sm text-slate-700">{prompt.promptText}</div>
                    {prompt.promptTextEn && (
                      <div className="mt-0.5 truncate text-xs text-slate-400" title={prompt.promptTextEn}>
                        EN: {prompt.promptTextEn}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="text-xs text-slate-500">
                    <div className="flex flex-col gap-0.5 tabular-nums">
                      <span className="flex items-center gap-1" title="浏览">
                        <Eye className="h-3 w-3 text-slate-400" />
                        {prompt.views}
                      </span>
                      <span className="flex items-center gap-1" title="点赞">
                        <Heart className="h-3 w-3 text-slate-400" />
                        {prompt.likes}
                      </span>
                      <span className="flex items-center gap-1" title="收藏">
                        <Star className="h-3 w-3 text-slate-400" />
                        {prompt.favorites}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <button
                      onClick={() => handleToggleStatus(prompt)}
                      disabled={loadingId === prompt.id}
                      className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors duration-200 focus:outline-none ${
                        prompt.status === 1 ? 'bg-green-500' : 'bg-slate-300'
                      } ${loadingId === prompt.id ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      <span
                        className={`inline-block h-3 w-3 transform rounded-full bg-white shadow transition-transform duration-200 ${
                          prompt.status === 1 ? 'translate-x-5' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </TableCell>
                  <TableCell className="whitespace-nowrap font-mono text-xs tabular-nums text-slate-400">
                    {formatDate(prompt.createdAt)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <div className="flex items-center justify-center gap-0.5">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleMoveToTop(prompt)}
                        disabled={loadingId === prompt.id}
                        className="h-7 w-7 p-0 text-slate-500 transition-colors hover:bg-orange-50 hover:text-orange-600"
                        title="置顶"
                      >
                        <ArrowUpToLine className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleMoveUp(prompt)}
                        disabled={isFiltered || loadingId === prompt.id || prompts.indexOf(prompt) === 0}
                        className={`h-7 w-7 p-0 text-slate-500 transition-colors ${isFiltered || prompts.indexOf(prompt) === 0 ? 'cursor-not-allowed opacity-30' : 'hover:bg-zinc-100 hover:text-zinc-900'}`}
                        title={isFiltered ? '清空筛选后可调整排序' : '上移'}
                      >
                        <ChevronUp className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleMoveDown(prompt)}
                        disabled={isFiltered || loadingId === prompt.id || prompts.indexOf(prompt) === prompts.length - 1}
                        className={`h-7 w-7 p-0 text-slate-500 transition-colors ${isFiltered || prompts.indexOf(prompt) === prompts.length - 1 ? 'cursor-not-allowed opacity-30' : 'hover:bg-zinc-100 hover:text-zinc-900'}`}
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
                        onClick={() => openEditDialog(prompt)}
                        className="h-7 w-7 p-0 text-slate-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
                        title="编辑"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openDeleteDialog(prompt)}
                        className="h-7 w-7 p-0 text-red-600 transition-colors hover:bg-red-50"
                        title="删除"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>

      {previewGallery && previewGallery.images.length > 0 && (
        <Dialog open={!!previewGallery} onOpenChange={() => setPreviewGallery(null)}>
          <DialogContent className="sm:max-w-4xl p-4" aria-describedby={undefined}>
            <DialogTitle className="sr-only">
              {previewGallery.title ? `${previewGallery.title} - 图片预览` : '封面图预览'}
            </DialogTitle>
            <div className="space-y-3">
              <div className="relative flex items-center justify-center rounded-xl bg-slate-950/5 p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewGallery.images[previewGallery.index]}
                  alt={previewGallery.title || 'Preview'}
                  className="max-h-[72vh] rounded-lg shadow-xl object-contain"
                />

                {previewGallery.images.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewGallery((prev) =>
                          prev
                            ? {
                                ...prev,
                                index:
                                  (prev.index - 1 + prev.images.length) % prev.images.length,
                              }
                            : null
                        )
                      }
                      className="absolute left-3 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full border border-white/70 bg-white/85 text-slate-700 shadow-md backdrop-blur-md transition-all hover:scale-105 hover:bg-white"
                      aria-label="上一张"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewGallery((prev) =>
                          prev
                            ? {
                                ...prev,
                                index: (prev.index + 1) % prev.images.length,
                              }
                            : null
                        )
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full border border-white/70 bg-white/85 text-slate-700 shadow-md backdrop-blur-md transition-all hover:scale-105 hover:bg-white"
                      aria-label="下一张"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </button>
                    <span className="absolute right-3 top-3 rounded-full bg-black/55 px-2.5 py-0.5 text-xs font-medium text-white backdrop-blur-md tabular-nums">
                      {previewGallery.index + 1} / {previewGallery.images.length}
                    </span>
                  </>
                )}
              </div>

              {previewGallery.images.length > 1 && (
                <div className="flex items-center justify-center gap-2 overflow-x-auto pb-1">
                  {previewGallery.images.map((url, idx) => (
                    <button
                      key={`${url}-${idx}`}
                      type="button"
                      onClick={() =>
                        setPreviewGallery((prev) => (prev ? { ...prev, index: idx } : null))
                      }
                      className={`relative h-14 w-11 shrink-0 overflow-hidden rounded-lg border transition-all ${
                        idx === previewGallery.index
                          ? 'border-slate-900 ring-2 ring-slate-900/20 opacity-100'
                          : 'border-slate-200 opacity-60 hover:opacity-100'
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url} alt={`缩略图 ${idx + 1}`} className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
