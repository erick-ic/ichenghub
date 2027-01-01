'use client';

import { useState, useEffect, memo, Suspense, useRef } from 'react';
import { useDebouncedCallback } from 'use-debounce';
import { useSearchParams, usePathname, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Plus, Edit, Trash2, Save, Search, RefreshCw, GripVertical, ArrowLeft, ArrowRight, FileOutput, X } from 'lucide-react';
import { createBlog, updateBlog, deleteBlog, getBlogs, updateBlogsSortOrder } from '@/app/actions/blogActions';
import BlogContent from '@/components/blog/BlogContent';
import CodeCopyHandler from '@/components/blog/CodeCopyHandler';
import { extractHeadings } from '@/lib/headingUtils';
import { exportBlogAsJson, parseBlogJsonFile } from '@/lib/blog-io';
import { AdminDeleteDialog } from '@/components/admin/AdminDeleteDialog';
import { AdminToast, AdminToastState } from '@/components/admin/AdminToast';
import { AdminJsonIoActions } from '@/components/admin/AdminJsonIoActions';
import { AdminSelect } from '@/components/admin/AdminSelect';

interface BlogPost {
  id: string;
  titleZh: string;
  titleEn: string;
  excerptZh: string;
  excerptEn: string;
  categoryZh: string;
  categoryEn: string;
  contentZh: string;
  contentEn: string;
  status: number;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

interface BlogPostCardProps {
  blog: BlogPost;
  index: number;
  canDrag: boolean;
  isDragOver: boolean;
  onDragStart: () => void;
  onDragOver: (e: React.DragEvent) => void;
  onDragEnd: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onExport: () => void;
}

const BlogPostCard = memo(({ blog, index, canDrag, isDragOver, onDragStart, onDragOver, onDragEnd, onEdit, onDelete, onExport }: BlogPostCardProps) => {
  const rank = blog.sortOrder > 0 ? blog.sortOrder : index + 1;
  const isPublished = blog.status === 1;
  return (
    <Card
      key={blog.id}
      className={`${canDrag ? 'sm:cursor-move' : ''} rounded-2xl border-white/90 bg-white/90 shadow-sm transition-all ${isDragOver ? 'ring-2 ring-primary' : ''}`}
      draggable={canDrag}
      onDragStart={canDrag ? onDragStart : undefined}
      onDragOver={canDrag ? onDragOver : undefined}
      onDragEnd={canDrag ? onDragEnd : undefined}
    >
      <CardHeader className="p-4 pb-2.5 sm:p-6 sm:pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            {canDrag && (
              <GripVertical className="mt-1 hidden h-5 w-5 shrink-0 cursor-grab text-slate-300 transition-colors hover:text-slate-500 sm:block" />
            )}
            <div className="min-w-0 flex-1">
              <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600 tabular-nums">
                  #{rank}
                </span>
                {blog.categoryZh && (
                  <span className="inline-flex items-center rounded-full bg-slate-100/90 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                    {blog.categoryZh}
                    {blog.categoryEn && blog.categoryEn !== blog.categoryZh ? ` · ${blog.categoryEn}` : ''}
                  </span>
                )}
              </div>
              <CardTitle className="break-words text-[15px] font-semibold leading-snug text-slate-900 sm:text-lg">
                {blog.titleZh}
              </CardTitle>
            </div>
          </div>
          <span
            className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${
              isPublished
                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'
                : 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/70'
            }`}
          >
            {isPublished ? '已发布' : '草稿'}
          </span>
        </div>
      </CardHeader>
      <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
        <div className="flex flex-col gap-3.5 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0 space-y-2 sm:pl-7">
            {blog.excerptZh && (
              <p className="line-clamp-2 text-xs leading-relaxed text-slate-500 sm:text-sm">
                {blog.excerptZh}
              </p>
            )}
            <p className="text-[11px] text-slate-400 tabular-nums">
              创建于 {new Date(blog.createdAt).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })}
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 sm:flex sm:shrink-0 sm:border-0 sm:pt-0">
            <Button
              variant="outline"
              size="sm"
              onClick={onExport}
              className="h-9 justify-center gap-1.5 text-xs sm:h-8"
            >
              <FileOutput className="h-3.5 w-3.5" />
              导出
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={onEdit}
              className="h-9 justify-center gap-1.5 text-xs sm:h-8"
            >
              <Edit className="h-3.5 w-3.5" />
              编辑
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={onDelete}
              className="h-9 justify-center gap-1.5 border-red-200 text-xs text-red-600 hover:bg-red-50 hover:text-red-700 sm:h-8"
            >
              <Trash2 className="h-3.5 w-3.5" />
              删除
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
});

BlogPostCard.displayName = 'BlogPostCard';

function BlogsPageContent() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [blogs, setBlogs] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingBlog, setEditingBlog] = useState<BlogPost | null>(null);
  const [deletingBlog, setDeletingBlog] = useState<BlogPost | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '');
  const [formData, setFormData] = useState({
    titleZh: '',
    titleEn: '',
    excerptZh: '',
    excerptEn: '',
    categoryZh: '',
    categoryEn: '',
    contentZh: '',
    contentEn: '',
    status: '0',
    sortOrder: '1',
  });
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<AdminToastState | null>(null);
  const [previewZh, setPreviewZh] = useState(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToastMessage = (message: string, type: 'success' | 'error' = 'success', duration = 3000) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, type });
    toastTimerRef.current = setTimeout(() => setToast(null), duration);
  };
  const [previewEn, setPreviewEn] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | '1' | '0'>('ALL');
  const [categories, setCategories] = useState<string[]>([]);
  const [pagination, setPagination] = useState({
    total: 0,
    totalPages: 1,
    currentPage: 1,
    pageSize: 20,
  });
  // 右上角列表状态统计（基于当前筛选条件，与工具管理保持一致）
  const [stats, setStats] = useState({ total: 0, publishedCount: 0, draftCount: 0 });

  const [reordering, setReordering] = useState(false);

  const currentPage = Math.max(1, Number.parseInt(searchParams.get('page') || '1', 10) || 1);

  const handleSearch = useDebouncedCallback((term: string) => {
    const params = new URLSearchParams(searchParams);
    if (term) {
      params.set('q', term);
    } else {
      params.delete('q');
    }
    params.set('page', '1');
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }, 300);

  const handlePageChange = (page: number) => {
    const params = new URLSearchParams(searchParams);
    params.set('page', page.toString());
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  useEffect(() => {
    setSearchQuery(searchParams.get('q') || '');
  }, [searchParams]);

  useEffect(() => {
    loadBlogs(searchParams.get('q') || '', currentPage, categoryFilter, statusFilter);
  }, [searchParams, currentPage, categoryFilter, statusFilter]);

  useEffect(() => {
    if (searchParams.get('create') === '1') {
      handleCreate();
      const params = new URLSearchParams(searchParams);
      params.delete('create');
      router.replace(`${pathname}${params.size ? `?${params.toString()}` : ''}`, { scroll: false });
    }
  }, [searchParams, pathname, router]);

  const loadBlogs = async (
    query: string = '',
    page: number = 1,
    category: string = categoryFilter,
    status: 'ALL' | '1' | '0' = statusFilter
  ) => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    try {
      const result = await getBlogs(query, page, 20, category, status);
      if (requestId !== requestIdRef.current) return;
      if (result.success) {
        setBlogs(result.blogs);
        if (result.categories) {
          setCategories(result.categories);
        }
        setPagination({
          total: result.total || 0,
          totalPages: result.totalPages || 1,
          currentPage: result.currentPage || 1,
          pageSize: result.pageSize || 20,
        });
        setStats({
          total: result.total || 0,
          publishedCount: result.publishedCount || 0,
          draftCount: result.draftCount || 0,
        });
      } else {
        showToastMessage(result.error || '加载文章列表失败', 'error');
      }
    } catch (error) {
      if (requestId !== requestIdRef.current) return;
      showToastMessage(error instanceof Error ? error.message : '加载文章列表失败', 'error');
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  };

  const handleCreate = () => {
    setEditingBlog(null);
    setPreviewZh(false);
    setPreviewEn(false);
    setFormData({
      titleZh: '',
      titleEn: '',
      excerptZh: '',
      excerptEn: '',
      categoryZh: '',
      categoryEn: '',
      contentZh: '',
      contentEn: '',
      status: '0',
      sortOrder: '1',
    });
    setIsDialogOpen(true);
  };

  const handleEdit = (blog: BlogPost) => {
    setEditingBlog(blog);
    setPreviewZh(false);
    setPreviewEn(false);
    setFormData({
      titleZh: blog.titleZh,
      titleEn: blog.titleEn,
      excerptZh: blog.excerptZh,
      excerptEn: blog.excerptEn,
      categoryZh: blog.categoryZh,
      categoryEn: blog.categoryEn,
      contentZh: blog.contentZh,
      contentEn: blog.contentEn,
      status: blog.status.toString(),
      sortOrder: blog.sortOrder.toString(),
    });
    setIsDialogOpen(true);
  };

  const handleDelete = async () => {
    if (!deletingBlog || deleting) return;
    setDeleting(true);
    try {
      const result = await deleteBlog(deletingBlog.id);
      if (result.success) {
        showToastMessage('删除成功', 'success');
        setDeletingBlog(null);
        if (blogs.length === 1 && currentPage > 1) {
          handlePageChange(currentPage - 1);
        } else {
          loadBlogs(searchParams.get('q') || '', currentPage);
        }
      } else {
        showToastMessage(result.error || '删除失败', 'error');
      }
    } catch (error) {
      showToastMessage(error instanceof Error ? error.message : '删除失败', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (saving) return;
    if (!formData.titleZh.trim() || !formData.titleEn.trim() || !formData.contentZh.trim() || !formData.contentEn.trim()) {
      showToastMessage('请填写完整的中英文标题与正文内容', 'error');
      return;
    }
    setSaving(true);
    try {
      const data = new FormData(e.currentTarget);
      data.set('status', formData.status);

      if (editingBlog) {
        data.set('id', editingBlog.id);
      }

      const result = editingBlog ? await updateBlog(data) : await createBlog(data);

      if (result.success) {
        showToastMessage(editingBlog ? '更新成功' : '创建成功', 'success');
        setIsDialogOpen(false);
        loadBlogs(searchParams.get('q') || '', currentPage);
      } else {
        showToastMessage(result.error || '操作失败', 'error');
      }
    } catch (error) {
      showToastMessage(error instanceof Error ? error.message : '操作失败，请重试', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleFileImport = async (file: File) => {
    try {
      const data = await parseBlogJsonFile(file);
      setFormData({
        titleZh: data.titleZh || '',
        titleEn: data.titleEn || '',
        excerptZh: data.summaryZh || '',
        excerptEn: data.summaryEn || '',
        categoryZh: data.categoryZh || '',
        categoryEn: data.categoryEn || '',
        contentZh: data.contentZh || '',
        contentEn: data.contentEn || '',
        status: '0',
        sortOrder: '1',
      });
      showToastMessage(`已成功导入文章：${data.titleZh || '无标题'}`, 'success');
    } catch (error) {
      showToastMessage((error as Error).message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <AdminToast toast={toast} onClose={() => setToast(null)} />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">博客文章管理</h1>
          <p className="text-slate-500 mt-1">管理所有博客文章</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
          <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium">
            共 {stats.total} 篇
          </span>
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700">
            已发布 {stats.publishedCount}
          </span>
          <span className="rounded-full bg-amber-50 px-2.5 py-1 font-medium text-amber-700">
            草稿 {stats.draftCount}
          </span>
        </div>
      </div>

      <div className="admin-sticky-toolbar flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              type="text"
              placeholder="搜索博客文章..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                handleSearch(e.target.value);
              }}
              className="pl-10 pr-8"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  handleSearch.cancel();
                  setSearchQuery('');
                  const params = new URLSearchParams(searchParams);
                  params.delete('q');
                  params.set('page', '1');
                  router.replace(`${pathname}?${params.toString()}`, { scroll: false });
                }}
                aria-label="清空搜索"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <AdminSelect
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              if (currentPage !== 1) handlePageChange(1);
            }}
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
            onChange={(e) => {
              setStatusFilter(e.target.value as 'ALL' | '1' | '0');
              if (currentPage !== 1) handlePageChange(1);
            }}
            aria-label="按状态筛选"
            wrapperClassName="flex-1 sm:flex-none sm:w-32"
          >
            <option value="ALL">全部状态</option>
            <option value="1">已发布</option>
            <option value="0">草稿</option>
          </AdminSelect>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center">
          <AdminJsonIoActions
            module="blogs"
            onNotify={showToastMessage}
            onImported={() => {
              if (currentPage !== 1) {
                handlePageChange(1);
              } else {
                loadBlogs(searchParams.get('q') || '', 1);
              }
            }}
          />
          <Button onClick={handleCreate} className="col-span-2 w-full sm:col-span-1 sm:w-auto">
            <Plus className="mr-2 h-4 w-4" />
            新建文章
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 hover:-translate-y-0.5 hover:shadow-xl hover:border-[#e52129]/20 transition-all duration-300 ease-out overflow-hidden">
          <div className="text-center py-12">
            <RefreshCw className="h-8 w-8 text-gray-400 animate-spin mx-auto mb-2" />
            <p className="text-gray-500">加载中...</p>
          </div>
        </div>
      ) : blogs.length === 0 ? (
        <Card className="bg-white border border-slate-100 shadow-sm hover:-translate-y-0.5 hover:shadow-xl hover:border-[#e52129]/20 transition-all duration-300 ease-out">
          <CardContent className="py-12 text-center">
            <p className="text-gray-600 dark:text-gray-400 mb-4">还没有发布任何文章</p>
            <Button onClick={handleCreate}>创建第一篇文章</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {blogs.map((blog, index) => {
            const canDrag =
              !reordering &&
              !searchQuery.trim() &&
              !(searchParams.get('q') || '').trim() &&
              categoryFilter === 'ALL' &&
              statusFilter === 'ALL';
            const pageOffset = (pagination.currentPage - 1) * pagination.pageSize;
            return (
            <BlogPostCard
              key={blog.id}
              blog={blog}
              index={pageOffset + index}
              canDrag={canDrag}
              isDragOver={dragOverIndex === index}
              onDragStart={() => setDraggedIndex(index)}
              onDragOver={(e: React.DragEvent) => {
                e.preventDefault();
                setDragOverIndex(index);
              }}
              onDragEnd={async () => {
                const fromIdx = draggedIndex;
                const toIdx = dragOverIndex;
                setDraggedIndex(null);
                setDragOverIndex(null);

                if (canDrag && fromIdx !== null && toIdx !== null && fromIdx !== toIdx) {
                  const prevBlogs = blogs;
                  const newBlogs = [...blogs];
                  const [movedItem] = newBlogs.splice(fromIdx, 1);
                  newBlogs.splice(toIdx, 0, movedItem);
                  setBlogs(newBlogs);
                  setReordering(true);

                  try {
                    const updates = newBlogs.map((b, i) => ({ id: b.id, sortOrder: pageOffset + i + 1 }));
                    const res = await updateBlogsSortOrder(updates);
                    if (!res.success) {
                      setBlogs(prevBlogs);
                    }
                    showToastMessage(
                      res.success ? '拖拽成功，排序已更新' : (res.error || '排序更新失败'),
                      res.success ? 'success' : 'error',
                      2000
                    );
                    loadBlogs(searchParams.get('q') || '', currentPage);
                  } catch {
                    setBlogs(prevBlogs);
                    showToastMessage('排序更新失败，请重试', 'error', 2500);
                  } finally {
                    setReordering(false);
                  }
                }
              }}
              onEdit={() => handleEdit(blog)}
              onDelete={() => setDeletingBlog(blog)}
              onExport={() => exportBlogAsJson(blog)}
            />
            );
          })}

          {pagination.totalPages > 1 && (
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-gray-500">
                共 {pagination.total} 篇文章 · 第 {pagination.currentPage}/{pagination.totalPages} 页
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(pagination.currentPage - 1)}
                  disabled={pagination.currentPage === 1}
                >
                  <ArrowLeft className="h-4 w-4" />
                  上一页
                </Button>
                {Array.from({ length: Math.min(5, pagination.totalPages) }, (_, i) => {
                  let pageNum;
                  if (pagination.totalPages <= 5) {
                    pageNum = i + 1;
                  } else if (pagination.currentPage <= 3) {
                    pageNum = i + 1;
                  } else if (pagination.currentPage >= pagination.totalPages - 2) {
                    pageNum = pagination.totalPages - 4 + i;
                  } else {
                    pageNum = pagination.currentPage - 2 + i;
                  }
                  return (
                    <Button
                      key={pageNum}
                      variant={pageNum === pagination.currentPage ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => handlePageChange(pageNum)}
                    >
                      {pageNum}
                    </Button>
                  );
                })}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(pagination.currentPage + 1)}
                  disabled={pagination.currentPage === pagination.totalPages}
                >
                  下一页
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      <Dialog
        open={isDialogOpen}
        onOpenChange={(open) => {
          if (!open && saving) return;
          setIsDialogOpen(open);
        }}
      >
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>{editingBlog ? '编辑文章' : '新建文章'}</DialogTitle>
            <DialogDescription>
              填写文章信息，支持中英文双语内容。正文内容使用 Markdown 格式。
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={async (e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file) handleFileImport(file);
              }}
              onClick={() => fileInputRef.current?.click()}
              className="mb-6 p-6 rounded-2xl bg-[#f5f5f7] border-2 border-dashed border-[#e52129]/40 hover:border-[#e52129] transition-all cursor-pointer text-center"
            >
              <input
                type="file"
                ref={fileInputRef}
                className="hidden"
                accept=".json"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileImport(file);
                  e.target.value = '';
                }}
              />
              <p className="text-sm font-medium text-gray-700">
                将博客 JSON 备份文件拖拽至此，或{' '}
                <span className="text-[#e52129] underline">点击上传</span> 智能回填
              </p>
              <p className="text-xs text-gray-400 mt-1">仅用于表单快捷填充，发布前仍需人工确认</p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="titleZh">中文标题 *</Label>
                <Input
                  id="titleZh"
                  name="titleZh"
                  value={formData.titleZh}
                  onChange={(e) => setFormData({ ...formData, titleZh: e.target.value })}
                  placeholder="请输入中文标题"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="titleEn">英文标题 *</Label>
                <Input
                  id="titleEn"
                  name="titleEn"
                  value={formData.titleEn}
                  onChange={(e) => setFormData({ ...formData, titleEn: e.target.value })}
                  placeholder="Please enter English title"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="categoryZh">中文分类</Label>
                <Input
                  id="categoryZh"
                  name="categoryZh"
                  value={formData.categoryZh}
                  onChange={(e) => setFormData({ ...formData, categoryZh: e.target.value })}
                  placeholder="如：前端架构"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="categoryEn">英文分类</Label>
                <Input
                  id="categoryEn"
                  name="categoryEn"
                  value={formData.categoryEn}
                  onChange={(e) => setFormData({ ...formData, categoryEn: e.target.value })}
                  placeholder="e.g., Frontend Architecture"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="excerptZh">中文摘要</Label>
                <Textarea
                  id="excerptZh"
                  name="excerptZh"
                  value={formData.excerptZh}
                  onChange={(e) => setFormData({ ...formData, excerptZh: e.target.value })}
                  placeholder="请输入中文摘要"
                  rows={3}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="excerptEn">英文摘要</Label>
                <Textarea
                  id="excerptEn"
                  name="excerptEn"
                  value={formData.excerptEn}
                  onChange={(e) => setFormData({ ...formData, excerptEn: e.target.value })}
                  placeholder="Please enter English excerpt"
                  rows={3}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="contentZh">中文正文 (Markdown) *</Label>
              <div className="border border-gray-200 dark:border-gray-700 rounded-md overflow-hidden bg-white dark:bg-gray-900 shadow-sm">
                <div className="flex items-center bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-700 px-3 py-2 space-x-4">
                  <button
                    type="button"
                    onClick={() => setPreviewZh(false)}
                    className={`text-sm font-medium px-2 py-1 rounded transition-colors ${
                      !previewZh
                        ? 'bg-white dark:bg-gray-700 text-[#e52129] shadow-sm ring-1 ring-gray-200 dark:ring-gray-600'
                        : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
                    }`}
                  >
                    编写
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewZh(true)}
                    className={`text-sm font-medium px-2 py-1 rounded transition-colors ${
                      previewZh
                        ? 'bg-white dark:bg-gray-700 text-[#e52129] shadow-sm ring-1 ring-gray-200 dark:ring-gray-600'
                        : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
                    }`}
                  >
                    预览
                  </button>
                </div>
                <div className="p-0">
                  <Textarea
                    id="contentZh"
                    name="contentZh"
                    value={formData.contentZh}
                    onChange={(e) => setFormData({ ...formData, contentZh: e.target.value })}
                    placeholder="请输入中文正文，支持 Markdown 格式"
                    rows={15}
                    className={`font-mono text-sm border-0 focus:ring-0 resize-y ${previewZh ? 'hidden' : ''}`}
                  />
                  {previewZh && (
                    <div className="min-h-[320px] bg-[#f5f5f7] px-4 py-4 sm:min-h-[480px] sm:px-6 dark:bg-gray-900/50">
                      <CodeCopyHandler blogId="" locale="zh" />
                      <div className="prose prose-slate dark:prose-invert max-w-3xl prose-pre:bg-transparent prose-pre:p-0 prose-code:before:hidden prose-code:after:hidden">
                        {formData.contentZh ? (
                          <BlogContent content={formData.contentZh} headings={extractHeadings(formData.contentZh)} />
                        ) : (
                          <p className="text-gray-400 italic">暂无内容预览</p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="contentEn">英文正文 (Markdown) *</Label>
              <div className="border border-gray-200 dark:border-gray-700 rounded-md overflow-hidden bg-white dark:bg-gray-900 shadow-sm">
                <div className="flex items-center bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-700 px-3 py-2 space-x-4">
                  <button
                    type="button"
                    onClick={() => setPreviewEn(false)}
                    className={`text-sm font-medium px-2 py-1 rounded transition-colors ${
                      !previewEn
                        ? 'bg-white dark:bg-gray-700 text-[#e52129] shadow-sm ring-1 ring-gray-200 dark:ring-gray-600'
                        : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
                    }`}
                  >
                    Write
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewEn(true)}
                    className={`text-sm font-medium px-2 py-1 rounded transition-colors ${
                      previewEn
                        ? 'bg-white dark:bg-gray-700 text-[#e52129] shadow-sm ring-1 ring-gray-200 dark:ring-gray-600'
                        : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
                    }`}
                  >
                    Preview
                  </button>
                </div>
                <div className="p-0">
                  <Textarea
                    id="contentEn"
                    name="contentEn"
                    value={formData.contentEn}
                    onChange={(e) => setFormData({ ...formData, contentEn: e.target.value })}
                    placeholder="Please enter English content, Markdown format supported"
                    rows={15}
                    className={`font-mono text-sm border-0 focus:ring-0 resize-y ${previewEn ? 'hidden' : ''}`}
                  />
                  {previewEn && (
                    <div className="min-h-[320px] bg-[#f5f5f7] px-4 py-4 sm:min-h-[480px] sm:px-6 dark:bg-gray-900/50">
                      <CodeCopyHandler blogId="" locale="en" />
                      <div className="prose prose-slate dark:prose-invert max-w-3xl prose-pre:bg-transparent prose-pre:p-0 prose-code:before:hidden prose-code:after:hidden">
                        {formData.contentEn ? (
                          <BlogContent content={formData.contentEn} headings={extractHeadings(formData.contentEn)} />
                        ) : (
                          <p className="text-gray-400 italic">Nothing to preview</p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>状态</Label>
                <RadioGroup
                  value={formData.status}
                  onValueChange={(value) => setFormData({ ...formData, status: value })}
                >
                  <RadioGroupItem value="0" label="草稿" />
                  <RadioGroupItem value="1" label="已发布" />
                </RadioGroup>
              </div>
              <div className="space-y-2">
                <Label htmlFor="sortOrder">排序序号</Label>
                <Input
                  id="sortOrder"
                  name="sortOrder"
                  type="number"
                  min="1"
                  value={formData.sortOrder}
                  onChange={(e) => setFormData({ ...formData, sortOrder: e.target.value })}
                  placeholder="数字越小越靠前"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsDialogOpen(false)}
                disabled={saving}
              >
                取消
              </Button>
              <Button type="submit" disabled={saving} className="flex items-center gap-2">
                {saving ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    保存中...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    {editingBlog ? '更新' : '创建'}
                  </>
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <AdminDeleteDialog
        open={!!deletingBlog}
        onOpenChange={(open) => { if (!open) setDeletingBlog(null); }}
        onConfirm={handleDelete}
        loading={deleting}
        title="确认删除文章"
        description={
          <>
            确定要删除文章 <span className="font-medium text-slate-700">「{deletingBlog?.titleZh}」</span> 吗？此操作无法撤销。
          </>
        }
      />
    </div>
  );
}

export default function BlogsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-lg bg-slate-100 animate-pulse" />
          ))}
        </div>
      }
    >
      <BlogsPageContent />
    </Suspense>
  );
}
