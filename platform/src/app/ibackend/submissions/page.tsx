'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, X, Trash2, Clock, CheckCircle, XCircle, Search, RefreshCw, ExternalLink, Copy, RotateCcw, User, AlertTriangle, Plus, Link2, ShieldCheck, ShieldAlert, ShieldQuestion } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AdminSelect } from '@/components/admin/AdminSelect';
import { AdminDeleteDialog } from '@/components/admin/AdminDeleteDialog';
import { AdminToast } from '@/components/admin/AdminToast';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  getToolSubmissions,
  getToolDemands,
  updateSubmissionStatus,
  updateDemandStatus,
  updateSubmissionReviewNote,
  deleteSubmission,
  deleteDemand,
  checkSubmissionBacklink,
  batchCheckPendingBacklinks,
} from '@/app/actions/submissionActions';

interface ToolSubmission {
  id: string;
  name: string;
  url: string;
  description: string;
  contact: string | null;
  backlinkUrl: string | null;
  backlinkStatus: string;
  backlinkCheckedAt: Date | string | null;
  backlinkDetail: string | null;
  status: string;
  reviewNote: string | null;
  reviewedAt: Date | string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
  user: { name: string | null; email: string | null } | null;
  duplicateCheck: {
    matchingTool: { id: string; name: string; url: string | null } | null;
    matchingSubmissions: Array<{ id: string; name: string; status: string; createdAt: Date | string }>;
  };
}

interface ToolDemand {
  id: string;
  title: string;
  detail: string;
  referenceUrl: string | null;
  contact: string | null;
  status: string;
  reviewNote: string | null;
  reviewedAt: Date | string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
  user: { name: string | null; email: string | null } | null;
}

type SubmissionItem = ToolSubmission | ToolDemand;

export default function AdminSubmissionsPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'TOOL' | 'DEMAND'>('TOOL');
  const [submissions, setSubmissions] = useState<ToolSubmission[]>([]);
  const [demands, setDemands] = useState<ToolDemand[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [backlinkFilter, setBacklinkFilter] = useState('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [checkingBacklinkId, setCheckingBacklinkId] = useState<string | null>(null);
  const [isBatchChecking, setIsBatchChecking] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; type: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [selectedItem, setSelectedItem] = useState<SubmissionItem | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [operationStatus, setOperationStatus] = useState<{ success: boolean; message: string } | null>(null);
  const statusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    };
  }, []);

  const showOperationStatus = (status: { success: boolean; message: string }) => {
    if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    setOperationStatus(status);
    statusTimerRef.current = setTimeout(() => setOperationStatus(null), 3000);
  };

  useEffect(() => {
    loadData();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setSelectedItem(null);
  }, [mode]);

  const loadData = async (manualRefresh = false) => {
    const startedAt = Date.now();
    if (manualRefresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    try {
      const [toolData, demandData] = await Promise.all([
        getToolSubmissions(),
        getToolDemands(),
      ]);
      setSubmissions(Array.isArray(toolData) ? toolData : []);
      setDemands(Array.isArray(demandData) ? demandData : []);
    } catch (error) {
      console.error('Failed to load data:', error);
      showOperationStatus({ success: false, message: '加载失败，请重试' });
    } finally {
      setIsLoading(false);
      if (manualRefresh) {
        const remaining = Math.max(0, 500 - (Date.now() - startedAt));
        setTimeout(() => setIsRefreshing(false), remaining);
      }
    }
  };

  const openDetails = (item: SubmissionItem) => {
    setSelectedItem(item);
    setReviewNote(item.reviewNote || '');
  };

  const handleStatusChange = async (id: string, status: string) => {
    if (updatingId === id) return;
    setUpdatingId(id);
    try {
      const noteToSubmit = selectedItem?.id === id ? reviewNote : undefined;
      if (mode === 'TOOL') {
        await updateSubmissionStatus(id, status, noteToSubmit);
      } else {
        await updateDemandStatus(id, status, noteToSubmit);
      }
      const trimmedNote = noteToSubmit?.trim();
      setSelectedItem((current) =>
        current?.id === id
          ? {
              ...current,
              status,
              reviewedAt: new Date().toISOString(),
              ...(trimmedNote ? { reviewNote: trimmedNote } : {}),
            }
          : current
      );
      showOperationStatus({ success: true, message: '状态更新成功' });
      loadData(true);
      router.refresh();
    } catch (error) {
      showOperationStatus({ success: false, message: '操作失败' });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleSaveNote = async () => {
    if (!selectedItem || savingNote) return;
    const trimmed = reviewNote.trim();
    if (!trimmed) {
      showOperationStatus({ success: false, message: '请先填写处理说明' });
      return;
    }
    setSavingNote(true);
    try {
      await updateSubmissionReviewNote(selectedItem.id, mode, trimmed);
      setSelectedItem({ ...selectedItem, reviewNote: trimmed });
      setReviewNote(trimmed);
      showOperationStatus({ success: true, message: '处理说明已保存' });
      loadData(true);
    } catch (error) {
      showOperationStatus({ success: false, message: error instanceof Error ? error.message : '保存失败' });
    } finally {
      setSavingNote(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirm || deleting) return;
    setDeleting(true);
    try {
      if (mode === 'TOOL') {
        await deleteSubmission(deleteConfirm.id);
      } else {
        await deleteDemand(deleteConfirm.id);
      }
      showOperationStatus({ success: true, message: '删除成功' });
      if (selectedItem?.id === deleteConfirm.id) {
        setSelectedItem(null);
      }
      setDeleteConfirm(null);
      loadData(true);
      router.refresh();
    } catch (error) {
      showOperationStatus({ success: false, message: '删除失败' });
    } finally {
      setDeleting(false);
    }
  };

  const handleCheckBacklink = async (id: string) => {
    if (checkingBacklinkId === id) return;
    setCheckingBacklinkId(id);
    try {
      const updated = await checkSubmissionBacklink(id);
      setSubmissions((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                backlinkStatus: updated.backlinkStatus,
                backlinkCheckedAt: updated.backlinkCheckedAt,
                backlinkDetail: updated.backlinkDetail,
              }
            : item,
        ),
      );
      setSelectedItem((current) =>
        current && current.id === id
          ? {
              ...current,
              backlinkStatus: updated.backlinkStatus,
              backlinkCheckedAt: updated.backlinkCheckedAt,
              backlinkDetail: updated.backlinkDetail,
            }
          : current,
      );
      showOperationStatus({
        success: updated.backlinkStatus === 'VERIFIED',
        message:
          updated.backlinkStatus === 'VERIFIED'
            ? `已检测到反链：${updated.backlinkDetail || ''}`
            : updated.backlinkDetail || '未检测到 iChengHub 反链',
      });
    } catch (error) {
      showOperationStatus({
        success: false,
        message: error instanceof Error ? error.message : '反链检测失败',
      });
    } finally {
      setCheckingBacklinkId(null);
    }
  };

  const handleBatchCheckPending = async () => {
    if (isBatchChecking) return;
    setIsBatchChecking(true);
    try {
      const result = await batchCheckPendingBacklinks();
      showOperationStatus({
        success: true,
        message: `已检测 ${result.checked} 条待审记录，其中 ${result.verified} 条已挂反链`,
      });
      await loadData(true);
    } catch (error) {
      showOperationStatus({
        success: false,
        message: error instanceof Error ? error.message : '批量检测失败',
      });
    } finally {
      setIsBatchChecking(false);
    }
  };

  const getBacklinkBadge = (status: string, detail?: string | null) => {
    if (status === 'VERIFIED') {
      const isNofollow = detail?.toLowerCase().includes('nofollow');
      return (
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
            isNofollow ? 'bg-zinc-100 text-zinc-700' : 'bg-emerald-50 text-emerald-700'
          }`}
          title={detail || '已检测到 iChengHub 反链'}
        >
          <ShieldCheck className="h-3 w-3 shrink-0" />
          {isNofollow ? '已挂反链 · Nofollow' : '已挂反链'}
        </span>
      );
    }
    if (status === 'NOT_FOUND') {
      return (
        <span
          className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500"
          title={detail || '未检测到 iChengHub 反链'}
        >
          <ShieldQuestion className="h-3 w-3 shrink-0" />
          无反链
        </span>
      );
    }
    if (status === 'FETCH_FAILED') {
      return (
        <span
          className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700"
          title={detail || '反链抓取失败'}
        >
          <ShieldAlert className="h-3 w-3 shrink-0" />
          检测失败
        </span>
      );
    }
    return null;
  };

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      'PENDING': { label: '待审核', color: 'bg-yellow-100 text-yellow-700', icon: Clock },
      'APPROVED': { label: '已通过', color: 'bg-green-100 text-green-700', icon: CheckCircle },
      'REJECTED': { label: '已拒绝', color: 'bg-red-100 text-red-700', icon: XCircle },
    };
    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig['PENDING'];
    const Icon = config.icon;
    return (
      <span className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${config.color}`}>
        <Icon className="h-3 w-3 shrink-0" />
        {config.label}
      </span>
    );
  };

  const formatDate = (date: Date | string) => {
    return new Date(date).toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Shanghai',
    });
  };

  const formatDisplayUrl = (value: string) => {
    try {
      const url = new URL(value);
      const host = url.hostname.replace(/^www\./, '');
      const path = url.pathname === '/' ? '' : url.pathname.replace(/\/$/, '');
      return `${host}${path}`;
    } catch {
      return value;
    }
  };

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showOperationStatus({ success: true, message: '已复制到剪贴板' });
    } catch {
      showOperationStatus({ success: false, message: '复制失败，请手动复制' });
    }
  };

  const toolPendingCount = (submissions || []).filter((item) => item.status === 'PENDING').length;
  const demandPendingCount = (demands || []).filter((item) => item.status === 'PENDING').length;

  const baseData = mode === 'TOOL' ? (submissions || []) : (demands || []);
  const totalCount = baseData.length;
  const pendingCount = baseData.filter((item) => item.status === 'PENDING').length;
  const approvedCount = baseData.filter((item) => item.status === 'APPROVED').length;
  const rejectedCount = baseData.filter((item) => item.status === 'REJECTED').length;

  const filteredData = mode === 'TOOL'
    ? (submissions || []).filter(item => {
        const matchesSearch = searchQuery === '' ||
          item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          item.description.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
        const matchesBacklink = backlinkFilter === 'ALL' || item.backlinkStatus === backlinkFilter;
        return matchesSearch && matchesStatus && matchesBacklink;
      })
    : (demands || []).filter(item => {
        const matchesSearch = searchQuery === '' ||
          item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          item.detail.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
        return matchesSearch && matchesStatus;
      });

  return (
    <div className="space-y-6">
      {/* 操作状态提示 */}
      <AdminToast
        toast={operationStatus ? { message: operationStatus.message, type: operationStatus.success ? 'success' : 'error' } : null}
        onClose={() => setOperationStatus(null)}
      />

      {/* 标题区域 + 右侧紧凑 Tab 切换器 */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">提交管理</h1>
          <p className="mt-1 text-slate-500">查看和管理用户提交的推荐和心愿</p>
        </div>
        <div className="inline-flex w-full items-center rounded-xl border border-white/80 bg-white/80 p-1 shadow-sm backdrop-blur-md sm:w-auto">
          <button
            type="button"
            onClick={() => setMode('TOOL')}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition-all sm:flex-none ${
              mode === 'TOOL'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
            }`}
          >
            <span>推荐收录</span>
            {toolPendingCount > 0 && (
              <span className="text-xs font-normal tabular-nums opacity-75">
                {toolPendingCount > 99 ? '99+' : toolPendingCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setMode('DEMAND')}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition-all sm:flex-none ${
              mode === 'DEMAND'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
            }`}
          >
            <span>定制许愿</span>
            {demandPendingCount > 0 && (
              <span className="text-xs font-normal tabular-nums opacity-75">
                {demandPendingCount > 99 ? '99+' : demandPendingCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* 数据统计（点击卡片可快速切换状态筛选） */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setStatusFilter('ALL')}
          className={`relative rounded-xl border border-slate-100 bg-white p-4 text-left shadow-sm ${
            statusFilter === 'ALL' ? 'ring-2 ring-slate-900/15' : ''
          }`}
        >
          <div className="text-2xl font-bold tabular-nums text-slate-900">{totalCount}</div>
          <div className="mt-1 text-xs font-medium text-slate-500 sm:text-sm">总记录数</div>
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('PENDING')}
          className={`relative rounded-xl border border-slate-100 bg-white p-4 text-left shadow-sm ${
            statusFilter === 'PENDING' ? 'ring-2 ring-amber-500/25' : ''
          }`}
        >
          <div className="text-2xl font-bold tabular-nums text-amber-600">{pendingCount}</div>
          <div className="mt-1 text-xs font-medium text-slate-500 sm:text-sm">待审核</div>
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('APPROVED')}
          className={`relative rounded-xl border border-slate-100 bg-white p-4 text-left shadow-sm ${
            statusFilter === 'APPROVED' ? 'ring-2 ring-emerald-500/25' : ''
          }`}
        >
          <div className="text-2xl font-bold tabular-nums text-emerald-600">{approvedCount}</div>
          <div className="mt-1 text-xs font-medium text-slate-500 sm:text-sm">已通过</div>
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('REJECTED')}
          className={`relative rounded-xl border border-slate-100 bg-white p-4 text-left shadow-sm ${
            statusFilter === 'REJECTED' ? 'ring-2 ring-red-500/25' : ''
          }`}
        >
          <div className="text-2xl font-bold tabular-nums text-red-600">{rejectedCount}</div>
          <div className="mt-1 text-xs font-medium text-slate-500 sm:text-sm">已拒绝</div>
        </button>
      </div>

      {/* 吸顶搜索和筛选栏（与四大管理页风格统一） */}
      <div className="admin-sticky-toolbar flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              type="text"
              placeholder={`搜索${mode === 'TOOL' ? '工具名称' : '需求标题'}...`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 pr-8"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="清空搜索"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <XCircle className="h-4 w-4" />
              </button>
            )}
          </div>
          <AdminSelect
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="按状态筛选"
            wrapperClassName="flex-1 sm:flex-none sm:w-32"
          >
            <option value="ALL">全部状态</option>
            <option value="PENDING">待审核</option>
            <option value="APPROVED">已通过</option>
            <option value="REJECTED">已拒绝</option>
          </AdminSelect>
          {mode === 'TOOL' && (
            <AdminSelect
              value={backlinkFilter}
              onChange={(e) => setBacklinkFilter(e.target.value)}
              aria-label="按反链状态筛选"
              wrapperClassName="flex-1 sm:flex-none sm:w-36"
            >
              <option value="ALL">全部反链</option>
              <option value="VERIFIED">已挂反链</option>
              <option value="NOT_FOUND">未检测到反链</option>
              <option value="FETCH_FAILED">检测失败</option>
              <option value="UNCHECKED">未检测</option>
            </AdminSelect>
          )}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {mode === 'TOOL' && pendingCount > 0 && (
            <Button
              variant="outline"
              onClick={handleBatchCheckPending}
              disabled={isBatchChecking}
              className="flex w-full items-center justify-center gap-1.5 transition-all active:scale-95 sm:w-auto"
            >
              <ShieldCheck className={`h-4 w-4 ${isBatchChecking ? 'animate-pulse text-[#e52129]' : 'text-emerald-600'}`} />
              {isBatchChecking ? '检测中...' : '批量检测待审反链'}
            </Button>
          )}
          <Button
            variant="outline"
            onClick={() => loadData(true)}
            disabled={isRefreshing}
            className="flex w-full items-center justify-center gap-1.5 transition-all active:scale-95 sm:w-auto"
          >
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin text-[#e52129]' : ''}`} />
            刷新
          </Button>
        </div>
      </div>

      {/* 数据表格 */}
      <div className="overflow-hidden rounded-xl border border-slate-100 bg-white shadow-sm max-sm:overflow-visible max-sm:border-0 max-sm:bg-transparent max-sm:shadow-none">
        <div className="overflow-x-auto">
          <table className="admin-card-table admin-submissions-table w-full table-fixed md:min-w-[900px]">
            <colgroup>
              <col className="w-[18%]" />
              <col className="w-[23%]" />
              <col />
              <col className="w-[7rem]" />
              <col className="w-[10rem]" />
              <col className="w-[10rem]" />
            </colgroup>
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {mode === 'TOOL' ? '工具名称' : '需求标题'}
                </th>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {mode === 'TOOL' ? '链接' : '详情描述'}
                </th>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {mode === 'TOOL' ? '推荐理由' : '参考链接'}
                </th>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  状态
                </th>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  创建时间
                </th>
                <th className="px-3 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-500">
                  操作
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="text-center py-12">
                    <RefreshCw className="h-8 w-8 text-gray-400 animate-spin mx-auto mb-2" />
                    <p className="text-gray-500">加载中...</p>
                  </td>
                </tr>
              ) : filteredData.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-12">
                    <p className="text-gray-500">暂无数据</p>
                  </td>
                </tr>
              ) : (
                filteredData.map((item) => (
                  <tr key={item.id} className="cursor-pointer" onClick={() => openDetails(item)}>
                    <td className="px-6 py-4 align-middle">
                      <div className="min-w-0">
                        <span
                          className="line-clamp-2 break-words font-semibold leading-5 text-gray-900"
                          title={mode === 'TOOL' ? (item as ToolSubmission).name : (item as ToolDemand).title}
                        >
                          {mode === 'TOOL' ? (item as ToolSubmission).name : (item as ToolDemand).title}
                        </span>
                        {mode === 'TOOL' && (() => {
                          const toolItem = item as ToolSubmission;
                          const backlinkBadge = getBacklinkBadge(toolItem.backlinkStatus, toolItem.backlinkDetail);
                          const isDuplicate = Boolean(toolItem.duplicateCheck.matchingTool || toolItem.duplicateCheck.matchingSubmissions.length > 0);
                          if (!backlinkBadge && !isDuplicate) return null;
                          return (
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              {backlinkBadge}
                              {isDuplicate && (
                                <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600">
                                  <AlertTriangle className="h-3 w-3" />可能重复
                                </span>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    </td>
                    <td className="min-w-0 px-6 py-4">
                      {mode === 'TOOL' ? (
                        <a
                          href={(item as ToolSubmission).url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(event) => event.stopPropagation()}
                          className="group flex min-w-0 items-center gap-1.5 text-sm text-[#e52129] hover:underline"
                          title={(item as ToolSubmission).url}
                        >
                          <span className="truncate">{formatDisplayUrl((item as ToolSubmission).url)}</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-60 transition-opacity group-hover:opacity-100" />
                        </a>
                      ) : (
                        <p className="line-clamp-2 break-words border-l-2 border-slate-200 pl-3 text-sm leading-5 text-gray-600" title={(item as ToolDemand).detail}>
                          {(item as ToolDemand).detail}
                        </p>
                      )}
                    </td>
                    <td className="min-w-0 px-6 py-4">
                      {mode === 'TOOL' ? (
                        <p className="line-clamp-2 break-words border-l-2 border-slate-200 pl-3 text-sm leading-5 text-gray-600" title={(item as ToolSubmission).description}>
                          {(item as ToolSubmission).description}
                        </p>
                      ) : (item as ToolDemand).referenceUrl ? (
                        <a
                          href={(item as ToolDemand).referenceUrl ?? undefined}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(event) => event.stopPropagation()}
                          className="group flex min-w-0 items-center gap-1.5 text-sm text-[#e52129] hover:underline"
                          title={(item as ToolDemand).referenceUrl ?? undefined}
                        >
                          <span className="truncate">{formatDisplayUrl((item as ToolDemand).referenceUrl!)}</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-60 transition-opacity group-hover:opacity-100" />
                        </a>
                      ) : (
                        <span className="text-sm text-gray-400">-</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {getStatusBadge(item.status)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm text-gray-500">
                        {formatDate(item.createdAt)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {item.status === 'PENDING' && (
                          <>
                            <Button
                              size="sm"
                              disabled={updatingId === item.id}
                              className="bg-green-500 hover:bg-green-600 text-white shadow-md hover:shadow-lg"
                              onClick={(event) => { event.stopPropagation(); handleStatusChange(item.id, 'APPROVED'); }}
                              title="通过"
                            >
                              <Check className="h-3 w-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={updatingId === item.id}
                              className="text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200"
                              onClick={(event) => { event.stopPropagation(); handleStatusChange(item.id, 'REJECTED'); }}
                              title="拒绝"
                            >
                              <X className="h-3 w-3" />
                            </Button>
                          </>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-red-500 hover:text-red-700 hover:bg-red-50"
                          onClick={(event) => { event.stopPropagation(); setDeleteConfirm({ id: item.id, type: mode }); }}
                          title="删除"
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 提交详情 */}
      <Dialog
        open={!!selectedItem}
        onOpenChange={(open) => {
          if (!open) {
            if (
              savingNote ||
              (selectedItem && (updatingId === selectedItem.id || checkingBacklinkId === selectedItem.id))
            ) {
              return;
            }
            setSelectedItem(null);
          }
        }}
      >
        <DialogContent
          className="sm:max-w-[700px]"
          onOpenAutoFocus={(event) => event.preventDefault()}
        >
          {selectedItem && (
            <>
              <DialogHeader className="text-left">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                  <div className="min-w-0">
                    <DialogTitle className="break-words text-lg leading-snug sm:text-xl">
                      {mode === 'TOOL' ? (selectedItem as ToolSubmission).name : (selectedItem as ToolDemand).title}
                    </DialogTitle>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <DialogDescription>提交于 {formatDate(selectedItem.createdAt)}</DialogDescription>
                      <span className="sm:hidden">{getStatusBadge(selectedItem.status)}</span>
                    </div>
                  </div>
                  <div className="hidden shrink-0 sm:block">
                    {getStatusBadge(selectedItem.status)}
                  </div>
                </div>
              </DialogHeader>

              <div className="space-y-5 py-2">
                {mode === 'TOOL' ? (
                  <>
                    {((selectedItem as ToolSubmission).duplicateCheck.matchingTool || (selectedItem as ToolSubmission).duplicateCheck.matchingSubmissions.length > 0) && (
                      <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                        <div className="flex items-center gap-2 font-semibold">
                          <AlertTriangle className="h-4 w-4" />检测到相同官网链接
                        </div>
                        {(selectedItem as ToolSubmission).duplicateCheck.matchingTool && (
                          <p className="mt-2">
                            已收录工具：{(selectedItem as ToolSubmission).duplicateCheck.matchingTool!.name}
                          </p>
                        )}
                        {(selectedItem as ToolSubmission).duplicateCheck.matchingSubmissions.length > 0 && (
                          <div className="mt-2 space-y-1">
                            <p>其他提交：</p>
                            {(selectedItem as ToolSubmission).duplicateCheck.matchingSubmissions.map((duplicate) => (
                              <p key={duplicate.id} className="pl-3 text-amber-800">
                                {duplicate.name} · {formatDate(duplicate.createdAt)} · {duplicate.status === 'APPROVED' ? '已通过' : duplicate.status === 'REJECTED' ? '已拒绝' : '待审核'}
                              </p>
                            ))}
                          </div>
                        )}
                        <p className="mt-2 text-xs text-amber-700">仅作审核参考，不影响用户提交。</p>
                      </div>
                    )}
                    <DetailField label="官网链接">
                      <div className="flex items-center gap-2">
                        <a href={(selectedItem as ToolSubmission).url} target="_blank" rel="noopener noreferrer" className="break-all text-[#e52129] hover:underline">{(selectedItem as ToolSubmission).url}</a>
                        <button onClick={() => copyText((selectedItem as ToolSubmission).url)} className="shrink-0 text-slate-400 hover:text-slate-700" title="复制链接"><Copy className="h-4 w-4" /></button>
                      </div>
                    </DetailField>
                    <DetailField label="反链检测（iChengHub）">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            {getBacklinkBadge((selectedItem as ToolSubmission).backlinkStatus, (selectedItem as ToolSubmission).backlinkDetail) || (
                              <span className="text-xs text-slate-400">尚未检测</span>
                            )}
                            {(selectedItem as ToolSubmission).backlinkCheckedAt && (
                              <span className="text-xs text-slate-400">
                                检测于 {formatDate((selectedItem as ToolSubmission).backlinkCheckedAt!)}
                              </span>
                            )}
                          </div>
                          {(selectedItem as ToolSubmission).backlinkUrl && (
                            <p className="text-xs text-slate-500 break-all">
                              指定检测页：{(selectedItem as ToolSubmission).backlinkUrl}
                            </p>
                          )}
                          {(selectedItem as ToolSubmission).backlinkDetail && (
                            <p className="text-xs text-slate-600 break-all">
                              {(selectedItem as ToolSubmission).backlinkDetail}
                            </p>
                          )}
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={checkingBacklinkId === selectedItem.id}
                          onClick={() => handleCheckBacklink(selectedItem.id)}
                          className="shrink-0 self-start sm:self-center"
                        >
                          <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${checkingBacklinkId === selectedItem.id ? 'animate-spin text-[#e52129]' : ''}`} />
                          {checkingBacklinkId === selectedItem.id ? '检测中...' : '检测反链'}
                        </Button>
                      </div>
                    </DetailField>
                    <DetailField label="完整推荐理由">
                      <p className="whitespace-pre-wrap break-words leading-7 text-slate-700">{(selectedItem as ToolSubmission).description}</p>
                    </DetailField>
                  </>
                ) : (
                  <>
                    <DetailField label="完整需求描述">
                      <p className="whitespace-pre-wrap break-words leading-7 text-slate-700">{(selectedItem as ToolDemand).detail}</p>
                    </DetailField>
                    <DetailField label="参考链接">
                      {(selectedItem as ToolDemand).referenceUrl ? <a href={(selectedItem as ToolDemand).referenceUrl!} target="_blank" rel="noopener noreferrer" className="break-all text-[#e52129] hover:underline">{(selectedItem as ToolDemand).referenceUrl}</a> : <span className="text-slate-400">未提供</span>}
                    </DetailField>
                  </>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <DetailField label="联系方式">
                    <div className="flex items-center gap-2">
                      <span className="break-all">{selectedItem.contact || '未提供'}</span>
                      {selectedItem.contact && <button onClick={() => copyText(selectedItem.contact!)} className="text-slate-400 hover:text-slate-700" title="复制联系方式"><Copy className="h-4 w-4" /></button>}
                    </div>
                  </DetailField>
                  <DetailField label="提交用户">
                    <div className="flex items-center gap-2"><User className="h-4 w-4 text-slate-400" /><span className="break-all">{selectedItem.user?.name || selectedItem.user?.email || '匿名提交'}</span></div>
                  </DetailField>
                </div>
                <DetailField label="处理说明（提交用户可见）">
                  <textarea
                    value={reviewNote}
                    onChange={(event) => setReviewNote(event.target.value)}
                    maxLength={1000}
                    rows={3}
                    placeholder="例如：已收录；或说明拒绝原因、需要补充的信息……"
                    className="w-full resize-y rounded-md border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#e52129] focus:ring-2 focus:ring-[#e52129]/10"
                  />
                  <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
                    <span>{selectedItem.reviewedAt ? `最近审核：${formatDate(selectedItem.reviewedAt)}` : '尚未审核'}</span>
                    <Button size="sm" variant="outline" onClick={handleSaveNote} disabled={savingNote}>
                      {savingNote ? '保存中...' : '保存说明'}
                    </Button>
                  </div>
                </DetailField>
              </div>

              <div className="grid grid-cols-2 gap-2 border-t pt-4 sm:flex sm:flex-nowrap sm:items-center sm:justify-end">
                {mode === 'TOOL' && (
                  <>
                    <Button size="sm" variant="outline" asChild className="whitespace-nowrap px-3">
                      <Link
                        href={`/ibackend/tools?create=1&name=${encodeURIComponent((selectedItem as ToolSubmission).name)}&url=${encodeURIComponent((selectedItem as ToolSubmission).url)}&desc=${encodeURIComponent((selectedItem as ToolSubmission).description.slice(0, 120))}`}
                      >
                        <Plus className="mr-1.5 h-3.5 w-3.5 shrink-0" />
                        一键转为工具
                      </Link>
                    </Button>
                    <Button size="sm" variant="outline" asChild className="whitespace-nowrap px-3">
                      <Link
                        href={`/ibackend/links?create=1&name=${encodeURIComponent((selectedItem as ToolSubmission).name)}&url=${encodeURIComponent((selectedItem as ToolSubmission).url)}&desc=${encodeURIComponent((selectedItem as ToolSubmission).description.slice(0, 120))}`}
                      >
                        <Link2 className="mr-1.5 h-3.5 w-3.5 shrink-0" />
                        一键转为导航
                      </Link>
                    </Button>
                    <Button size="sm" variant="outline" asChild className="whitespace-nowrap px-3">
                      <a href={(selectedItem as ToolSubmission).url} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="mr-1.5 h-3.5 w-3.5 shrink-0" />
                        访问官网
                      </a>
                    </Button>
                  </>
                )}
                {selectedItem.status !== 'PENDING' && (
                  <Button size="sm" variant="outline" disabled={updatingId === selectedItem.id} className="whitespace-nowrap px-3" onClick={() => handleStatusChange(selectedItem.id, 'PENDING')}>
                    <RotateCcw className="mr-1.5 h-3.5 w-3.5 shrink-0" />
                    恢复待审核
                  </Button>
                )}
                {selectedItem.status !== 'REJECTED' && (
                  <Button size="sm" variant="outline" disabled={updatingId === selectedItem.id} className="whitespace-nowrap border-red-200 px-3 text-red-600 hover:bg-red-50" onClick={() => handleStatusChange(selectedItem.id, 'REJECTED')}>
                    <X className="mr-1.5 h-3.5 w-3.5 shrink-0" />
                    拒绝
                  </Button>
                )}
                {selectedItem.status !== 'APPROVED' && (
                  <Button size="sm" disabled={updatingId === selectedItem.id} className="whitespace-nowrap bg-green-600 px-3 text-white hover:bg-green-700" onClick={() => handleStatusChange(selectedItem.id, 'APPROVED')}>
                    <Check className="mr-1.5 h-3.5 w-3.5 shrink-0" />
                    通过
                  </Button>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* 删除确认对话框 */}
      <AdminDeleteDialog
        open={!!deleteConfirm}
        onOpenChange={(open) => { if (!open) setDeleteConfirm(null); }}
        onConfirm={handleDelete}
        loading={deleting}
        description={`确定要删除这条${mode === 'TOOL' ? '推荐' : '心愿'}记录吗？此操作无法撤销。`}
      />
    </div>
  );
}

function DetailField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-slate-400">{label}</p>
      <div className="rounded-lg border border-slate-100 bg-slate-50 px-4 py-3 text-sm text-slate-700">{children}</div>
    </div>
  );
}
