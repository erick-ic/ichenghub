'use client'

import { useState, useEffect, useMemo, useRef } from "react"
import { useRouter, usePathname, useSearchParams } from "next/navigation"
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
import { Label } from "@/components/ui/label"
import { ToolIcon } from "@/components/ui/ToolIcon"
import { Plus, Search, Pencil, Trash2, ChevronUp, ChevronDown, ArrowUpToLine, X } from "lucide-react"
import { AdminSelect } from "./AdminSelect"
import { AdminDeleteDialog } from "./AdminDeleteDialog"
import { AdminToast } from "./AdminToast"
import { AdminJsonIoActions } from "./AdminJsonIoActions"
import { formatBeijingDateTime } from "@/lib/time"
import { createLink, updateLink, deleteLink, toggleLinkStatus, moveLinkUp, moveLinkDown, moveLinkToTop } from "@/app/actions/linkActions"

interface Link {
  id: string
  name: string
  nameEn: string | null
  desc: string
  descEn: string | null
  url: string
  iconUrl: string | null
  category: string
  categoryEn: string | null
  status: number
  sortOrder: number
  createdAt: Date
}

interface LinkTableProps {
  links: Link[]
}

export function LinkTable({ links }: LinkTableProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [editingLink, setEditingLink] = useState<Link | null>(null)
  const [deletingLink, setDeletingLink] = useState<Link | null>(null)
  const [prefillCreate, setPrefillCreate] = useState<{ name?: string; url?: string; desc?: string } | undefined>(undefined)
  const [statusFilter, setStatusFilter] = useState<'ALL' | '1' | '0'>('ALL')
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL')
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)
  const [loadingId, setLoadingId] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [searchValue, setSearchValue] = useState(searchParams.get('q') || '')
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

  // 支持通过 ?edit=<id> 直接打开对应导航的编辑对话框（图片体检页跳转过来时使用）
  useEffect(() => {
    const editId = searchParams.get('edit')
    if (!editId) return
    const target = links.find((l) => l.id === editId)
    if (target) {
      setEditingLink(target)
      setIsEditDialogOpen(true)
    }
    const params = new URLSearchParams(searchParams)
    params.delete('edit')
    router.replace(`${pathname}${params.size ? `?${params.toString()}` : ''}`, { scroll: false })
  }, [searchParams, pathname, router, links])

  const categories = useMemo(
    () => Array.from(new Set(links.map((l) => l.category).filter(Boolean))),
    [links]
  )

  useEffect(() => {
    if (categoryFilter !== 'ALL' && !categories.includes(categoryFilter)) {
      setCategoryFilter('ALL')
    }
  }, [categories, categoryFilter])

  const isFiltered = Boolean(searchParams.get('q')) || statusFilter !== 'ALL' || categoryFilter !== 'ALL'

  const filteredLinks = useMemo(
    () =>
      links.filter((link) => {
        if (statusFilter !== 'ALL' && String(link.status) !== statusFilter) return false
        if (categoryFilter !== 'ALL' && link.category !== categoryFilter) return false
        return true
      }),
    [links, statusFilter, categoryFilter]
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

  const handleCreateLink = async (prevState: any, formData: FormData) => {
    if (submitting) return
    setSubmitting(true)
    try {
      await createLink(prevState, formData)
      router.refresh()
      setIsDialogOpen(false)
      setPrefillCreate(undefined)
      showToastMessage('链接添加成功！')
      return { message: '添加成功', success: true }
    } catch (error) {
      const msg = error instanceof Error ? error.message : '添加失败，请重试'
      showToastMessage(msg, 'error')
      return { message: msg, success: false }
    } finally {
      setSubmitting(false)
    }
  }

  const handleEditLink = async (prevState: any, formData: FormData) => {
    if (submitting) return
    setSubmitting(true)
    try {
      await updateLink(prevState, formData)
      router.refresh()
      setIsEditDialogOpen(false)
      setEditingLink(null)
      showToastMessage('链接更新成功！')
      return { message: '更新成功', success: true }
    } catch (error) {
      const msg = error instanceof Error ? error.message : '更新失败，请重试'
      showToastMessage(msg, 'error')
      return { message: msg, success: false }
    } finally {
      setSubmitting(false)
    }
  }

  const openEditDialog = (link: Link) => {
    setEditingLink(link)
    setIsEditDialogOpen(true)
  }

  const handleDeleteLink = async () => {
    if (!deletingLink || loadingId) return
    setLoadingId(deletingLink.id)
    try {
      await deleteLink(deletingLink.id)
      router.refresh()
      setIsDeleteDialogOpen(false)
      setDeletingLink(null)
      showToastMessage('链接删除成功！')
    } catch (error) {
      showToastMessage(error instanceof Error ? error.message : '删除失败，请重试', 'error')
    } finally {
      setLoadingId(null)
    }
  }

  const openDeleteDialog = (link: Link) => {
    setDeletingLink(link)
    setIsDeleteDialogOpen(true)
  }

  const handleToggleStatus = async (link: Link) => {
    if (loadingId) return
    setLoadingId(link.id)
    try {
      await toggleLinkStatus(link.id)
      router.refresh()
      showToastMessage(link.status === 1 ? '链接已关闭' : '链接已开启')
    } catch (error) {
      showToastMessage(error instanceof Error ? error.message : '状态切换失败', 'error')
    } finally {
      setLoadingId(null)
    }
  }

  const handleMoveToTop = async (link: Link) => {
    if (loadingId) return
    setLoadingId(link.id)
    try {
      await moveLinkToTop(link.id)
      router.refresh()
      showToastMessage('链接已置顶')
    } catch (error) {
      showToastMessage(error instanceof Error ? error.message : '置顶失败', 'error')
    } finally {
      setLoadingId(null)
    }
  }

  const handleMoveUp = async (link: Link) => {
    if (loadingId) return
    setLoadingId(link.id)
    try {
      await moveLinkUp(link.id)
      router.refresh()
      showToastMessage('链接已上移')
    } catch (error) {
      showToastMessage(error instanceof Error ? error.message : '上移失败', 'error')
    } finally {
      setLoadingId(null)
    }
  }

  const handleMoveDown = async (link: Link) => {
    if (loadingId) return
    setLoadingId(link.id)
    try {
      await moveLinkDown(link.id)
      router.refresh()
      showToastMessage('链接已下移')
    } catch (error) {
      showToastMessage(error instanceof Error ? error.message : '下移失败', 'error')
    } finally {
      setLoadingId(null)
    }
  }

  return (
    <div className="space-y-4">
      <AdminToast toast={toast} onClose={() => setToast(null)} />

      <div className="admin-sticky-toolbar flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="搜索链接..."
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
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center">
          <AdminJsonIoActions module="links" onNotify={showToastMessage} />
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
                添加链接
              </Button>
            </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>添加新链接</DialogTitle>
              <DialogDescription>
                填写链接信息，点击保存后将添加到数据库。
              </DialogDescription>
            </DialogHeader>
            <form
              key={prefillCreate ? `${prefillCreate.name || ''}-${prefillCreate.url || ''}` : 'new'}
              onSubmit={async (e) => {
                e.preventDefault()
                const formData = new FormData(e.currentTarget)
                await handleCreateLink(null, formData)
              }}
              className="space-y-4"
            >
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="name">名称 (中文)</Label>
                  <Input id="name" name="name" defaultValue={prefillCreate?.name || ''} placeholder="请输入链接名称" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="nameEn">名称 (English)</Label>
                  <Input id="nameEn" name="nameEn" placeholder="Enter link name" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="desc">描述 (中文)</Label>
                  <Input id="desc" name="desc" defaultValue={prefillCreate?.desc || ''} placeholder="请输入描述" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="descEn">描述 (English)</Label>
                  <Input id="descEn" name="descEn" placeholder="Enter description" />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="url">链接地址</Label>
                <Input id="url" name="url" defaultValue={prefillCreate?.url || ''} placeholder="https://" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="iconUrl">自定义图标 URL（可选）</Label>
                <Input id="iconUrl" name="iconUrl" placeholder="手动指定图标地址，用于修复无法自动获取图标的网站" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="category">分类 (中文)</Label>
                  <Input id="category" name="category" placeholder="例如: AI 对话" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="categoryEn">分类 (English)</Label>
                  <Input id="categoryEn" name="categoryEn" placeholder="e.g.: AI Chat" />
                </div>
              </div>
              <Button type="submit" disabled={submitting} className="w-full">
                {submitting ? '保存中...' : '保存链接'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
        </div>

        <Dialog
          open={isEditDialogOpen}
          onOpenChange={(open) => {
            if (!open && submitting) return
            setIsEditDialogOpen(open)
            if (!open) setEditingLink(null)
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>编辑链接</DialogTitle>
              <DialogDescription>
                修改链接信息，点击保存后将更新到数据库。
              </DialogDescription>
            </DialogHeader>
            {editingLink && (
              <form key={editingLink.id} onSubmit={async (e) => {
                e.preventDefault()
                const formData = new FormData(e.currentTarget)
                await handleEditLink(null, formData)
              }} className="space-y-4">
                <input type="hidden" name="id" value={editingLink.id} />
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="edit-name">名称 (中文)</Label>
                    <Input id="edit-name" name="name" defaultValue={editingLink.name} required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-nameEn">名称 (English)</Label>
                    <Input id="edit-nameEn" name="nameEn" defaultValue={editingLink.nameEn || ''} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="edit-desc">描述 (中文)</Label>
                    <Input id="edit-desc" name="desc" defaultValue={editingLink.desc} required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-descEn">描述 (English)</Label>
                    <Input id="edit-descEn" name="descEn" defaultValue={editingLink.descEn || ''} />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-url">链接地址</Label>
                  <Input id="edit-url" name="url" defaultValue={editingLink.url} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-iconUrl">自定义图标 URL（可选）</Label>
                  <Input id="edit-iconUrl" name="iconUrl" defaultValue={editingLink.iconUrl || ''} placeholder="手动指定图标地址" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="edit-category">分类 (中文)</Label>
                    <Input id="edit-category" name="category" defaultValue={editingLink.category} required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-categoryEn">分类 (English)</Label>
                    <Input id="edit-categoryEn" name="categoryEn" defaultValue={editingLink.categoryEn || ''} />
                  </div>
                </div>
                <Button type="submit" disabled={submitting} className="w-full">
                  {submitting ? '更新中...' : '更新链接'}
                </Button>
              </form>
            )}
          </DialogContent>
        </Dialog>

        <AdminDeleteDialog
          open={isDeleteDialogOpen}
          onOpenChange={setIsDeleteDialogOpen}
          onConfirm={handleDeleteLink}
          loading={loadingId === deletingLink?.id}
          description={
            <>
              确定要删除链接 <span className="font-medium text-slate-700">「{deletingLink?.name}」</span> 吗？此操作无法撤销。
            </>
          }
        />

      </div>

      <div className="overflow-x-auto max-sm:border-0 max-sm:bg-transparent sm:rounded-xl sm:border sm:bg-white">
        <Table className="admin-card-table admin-links-table w-full sm:table-fixed">
          <colgroup>
            <col className="w-[24%]" />
            <col className="w-[104px]" />
            <col />
            <col className="w-[68px]" />
            <col className="w-[148px]" />
            <col className="w-[104px]" />
            <col className="w-[80px]" />
          </colgroup>
          <TableHeader>
            <TableRow>
              <TableHead className="whitespace-nowrap text-xs font-semibold text-slate-500">导航站点</TableHead>
              <TableHead className="whitespace-nowrap text-xs font-semibold text-slate-500">分类</TableHead>
              <TableHead className="whitespace-nowrap text-xs font-semibold text-slate-500">描述</TableHead>
              <TableHead className="whitespace-nowrap text-xs font-semibold text-slate-500">状态</TableHead>
              <TableHead className="whitespace-nowrap text-xs font-semibold text-slate-500">创建时间</TableHead>
              <TableHead className="whitespace-nowrap text-center text-xs font-semibold text-slate-500">排序</TableHead>
              <TableHead className="whitespace-nowrap text-center text-xs font-semibold text-slate-500">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredLinks.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-slate-500">
                  暂无链接数据
                </TableCell>
              </TableRow>
            ) : (
              filteredLinks.map((link) => (
                <TableRow key={link.id}>
                  <TableCell className="py-2.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="shrink-0">
                        <ToolIcon url={link.url} title={link.name} iconUrl={link.iconUrl || undefined} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold text-slate-900" title={link.name}>
                          {link.name}
                        </div>
                        {link.nameEn && (
                          <div className="mt-0.5 truncate text-xs text-slate-400" title={link.nameEn}>
                            {link.nameEn}
                          </div>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <span
                      className="inline-block max-w-[100px] truncate rounded-md bg-slate-100/90 px-2 py-0.5 text-xs font-medium text-slate-600"
                      title={link.category}
                    >
                      {link.category}
                    </span>
                  </TableCell>
                  <TableCell className="max-w-xs truncate text-sm text-slate-600" title={link.desc}>
                    {link.desc}
                  </TableCell>
                  <TableCell>
                    <button
                      onClick={() => handleToggleStatus(link)}
                      disabled={loadingId === link.id}
                      className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors duration-200 focus:outline-none ${
                        link.status === 1 ? 'bg-green-500' : 'bg-slate-300'
                      } ${loadingId === link.id ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      <span
                        className={`inline-block h-3 w-3 transform rounded-full bg-white shadow transition-transform duration-200 ${
                          link.status === 1 ? 'translate-x-5' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </TableCell>
                  <TableCell className="whitespace-nowrap font-mono text-xs tabular-nums text-slate-400">
                    {formatBeijingDateTime(link.createdAt)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <div className="flex items-center justify-center gap-0.5">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleMoveToTop(link)}
                        disabled={loadingId === link.id}
                        className="h-7 w-7 p-0 text-slate-500 transition-colors hover:bg-orange-50 hover:text-orange-600"
                        title="置顶"
                      >
                        <ArrowUpToLine className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleMoveUp(link)}
                        disabled={isFiltered || loadingId === link.id || links.indexOf(link) === 0}
                        className={`h-7 w-7 p-0 text-slate-500 transition-colors ${isFiltered || links.indexOf(link) === 0 ? 'cursor-not-allowed opacity-30' : 'hover:bg-zinc-100 hover:text-zinc-900'}`}
                        title={isFiltered ? '清空筛选后可调整排序' : '上移'}
                      >
                        <ChevronUp className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleMoveDown(link)}
                        disabled={isFiltered || loadingId === link.id || links.indexOf(link) === links.length - 1}
                        className={`h-7 w-7 p-0 text-slate-500 transition-colors ${isFiltered || links.indexOf(link) === links.length - 1 ? 'cursor-not-allowed opacity-30' : 'hover:bg-zinc-100 hover:text-zinc-900'}`}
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
                        onClick={() => openEditDialog(link)}
                        className="h-7 w-7 p-0 text-slate-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
                        title="编辑"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openDeleteDialog(link)}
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
