'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  AlertTriangle,
  FileOutput,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  X,
  Trash2,
  Search,
  ChevronsDownUp,
  ChevronsUpDown,
} from 'lucide-react';
import { createPortal } from 'react-dom';
import { copyToClipboard } from '@/lib/copyUtils';
import { formatBeijingDateTime } from '@/lib/time';
import { scrollTabIntoCenter } from '@/lib/scroll-tab';
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock';
import { useEscapeKey } from '@/hooks/useEscapeKey';

interface ErrorLog {
  ts: string;
  firstTs?: string;
  count?: number;
  message: string;
  status: number;
  path: string;
  method: string;
  detail: string;
  durationMs?: number;
}

type LogFilter = 'ALL' | '5XX' | '4XX' | 'AUTH';

function formatRelativeTime(ts: string): string {
  const diffMs = Date.now() - Date.parse(ts);
  if (!Number.isFinite(diffMs) || diffMs < 0) return '刚刚';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return '刚刚';
  if (mins < 60) return `${mins} 分钟前`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} 小时前`;
  return `${Math.floor(hours / 24)} 天前`;
}

function formatDetail(detail: string): string {
  const trimmed = detail.trim();
  if (!trimmed) return '';
  if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
    try {
      return JSON.stringify(JSON.parse(trimmed), null, 2);
    } catch {
      return detail;
    }
  }
  return detail;
}

function formatEntryForCopy(e: ErrorLog): string {
  const timeStr = formatBeijingDateTime(e.ts);
  const repeatTag = e.count && e.count > 1 ? ` (×${e.count})` : '';
  const latencyTag = typeof e.durationMs === 'number' ? ` [${e.durationMs}ms]` : '';
  const prettyDetail = e.detail ? formatDetail(e.detail) : '';
  return `[${timeStr} UTC+8] ${e.method || '-'} ${e.path || '-'} ${e.status || '-'}${latencyTag}${repeatTag} — ${e.message}${prettyDetail ? '\n' + prettyDetail : ''}`;
}

const RECENT_24H_MS = 24 * 60 * 60 * 1000;

function countRecent24hErrors(list: ErrorLog[]): number {
  const cutoff = Date.now() - RECENT_24H_MS;
  let count = 0;
  for (const item of list) {
    const t = typeof item?.ts === 'string' ? Date.parse(item.ts) : NaN;
    if (Number.isFinite(t) && t >= cutoff) count++;
  }
  return count;
}

export function SystemStatusCard({
  apiSuccess,
  apiFailed,
  aiErrors,
  rawErrorCount,
  recent24hErrorCount = 0,
}: {
  apiSuccess: number;
  apiFailed: number;
  aiErrors: number;
  rawErrorCount: number;
  recent24hErrorCount?: number;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [errors, setErrors] = useState<ErrorLog[]>([]);
  const [errorCount, setErrorCount] = useState(rawErrorCount);
  const [recent24hCount, setRecent24hCount] = useState(recent24hErrorCount);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [refreshSpinning, setRefreshSpinning] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});
  const [copiedAll, setCopiedAll] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [filter, setFilter] = useState<LogFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  useBodyScrollLock(modalOpen);
  useEscapeKey(modalOpen && !loading, () => setModalOpen(false));

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  const total = apiSuccess + apiFailed;
  const successRate = total === 0 ? 100 : Math.round((apiSuccess / total) * 10000) / 100;
  const hasRecent24hErrors = recent24hCount > 0;
  const hasRecent24hFailures = apiFailed > 0 || aiErrors > 0;
  const has7dErrorLogs = errorCount > 0;

  const counts = useMemo(() => {
    let c5xx = 0;
    let c4xx = 0;
    let cAuth = 0;
    for (const e of errors) {
      if (e.status >= 500) c5xx++;
      else if (e.status >= 400) c4xx++;
      if (e.method === 'AUTH' || e.path.startsWith('/api/auth')) cAuth++;
    }
    return { all: errors.length, c5xx, c4xx, cAuth };
  }, [errors]);

  const filteredErrors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return errors
      .map((item, originalIdx) => ({ item, originalIdx }))
      .filter(({ item }) => {
        if (filter === '5XX' && item.status < 500) return false;
        if (filter === '4XX' && (item.status < 400 || item.status >= 500)) return false;
        if (filter === 'AUTH' && item.method !== 'AUTH' && !item.path.startsWith('/api/auth')) return false;
        if (q) {
          const hay = `${item.message} ${item.path} ${item.method} ${item.status} ${item.detail}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [errors, filter, searchQuery]);

  const anyExpanded = filteredErrors.some(({ originalIdx }) => expanded[originalIdx]);

  async function openModal() {
    setModalOpen(true);
    setConfirmClear(false);
    setErrorMsg(null);
    await fetchErrors();
  }

  async function fetchErrors(withSpinFeedback = false) {
    setLoading(true);
    setErrorMsg(null);
    if (withSpinFeedback) setRefreshSpinning(true);
    const startedAt = Date.now();
    try {
      const res = await fetch('/api/system/errors', { cache: 'no-store' });
      if (!res.ok) throw new Error(`加载错误日志失败 (${res.status})`);
      const data = await res.json();
      const nextErrors = Array.isArray(data.errors) ? data.errors : [];
      setErrors(nextErrors);
      setErrorCount(nextErrors.length);
      setRecent24hCount(countRecent24hErrors(nextErrors));
    } catch (err) {
      setErrors([]);
      setErrorMsg(err instanceof Error ? err.message : '加载错误日志失败，请稍后重试');
    } finally {
      setHasLoaded(true);
      setLoading(false);
      if (withSpinFeedback) {
        const remaining = Math.max(0, 500 - (Date.now() - startedAt));
        setTimeout(() => setRefreshSpinning(false), remaining);
      }
    }
  }

  async function handleClear() {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/system/errors', { method: 'DELETE' });
      if (!res.ok) throw new Error(`清空错误日志失败 (${res.status})`);
      setErrors([]);
      setErrorCount(0);
      setRecent24hCount(0);
      setExpanded({});
      setConfirmClear(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '清空错误日志失败，请稍后重试');
      setConfirmClear(false);
    } finally {
      setLoading(false);
    }
  }

  function handleExport() {
    if (errors.length === 0) return;
    window.open('/api/system/errors/export', '_blank');
  }

  function toggle(idx: number) {
    setExpanded((s) => ({ ...s, [idx]: !s[idx] }));
  }

  function toggleAll() {
    if (anyExpanded) {
      setExpanded({});
    } else {
      const next: Record<number, boolean> = {};
      for (const { item, originalIdx } of filteredErrors) {
        if (item.detail) next[originalIdx] = true;
      }
      setExpanded(next);
    }
  }

  async function handleCopyAll() {
    const targetList = filteredErrors.map(({ item }) => item);
    if (targetList.length === 0) return;
    const text = targetList.map(formatEntryForCopy).join('\n\n');
    try {
      const success = await copyToClipboard(text);
      if (success) {
        setCopiedAll(true);
        setTimeout(() => setCopiedAll(false), 1500);
      }
    } catch {}
  }

  async function handleCopyOne(e: ErrorLog, idx: number) {
    try {
      const success = await copyToClipboard(formatEntryForCopy(e));
      if (success) {
        setCopiedIdx(idx);
        setTimeout(() => setCopiedIdx(null), 1500);
      }
    } catch {}
  }

  const filterButtons: { key: LogFilter; label: string; count: number }[] = [
    { key: 'ALL', label: '全部', count: counts.all },
    { key: '5XX', label: '5xx 服务端', count: counts.c5xx },
    { key: '4XX', label: '4xx 客户端', count: counts.c4xx },
    { key: 'AUTH', label: 'AUTH 认证', count: counts.cAuth },
  ];

  const modalNode = modalOpen ? (
    <div
      role="presentation"
      onClick={() => {
        if (!loading) setModalOpen(false);
      }}
      className="fixed inset-0 z-[99999] flex items-center justify-center bg-slate-950/35 p-4 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="错误日志"
        className="relative flex max-h-[86vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/80 bg-white/90 shadow-[0_24px_64px_-16px_rgba(15,23,42,0.28),inset_0_1px_0_rgba(255,255,255,0.95)] backdrop-blur-2xl backdrop-saturate-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 顶部固定栏 */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-[#e52129]" />
            <h3 className="text-lg font-bold text-slate-900">错误日志</h3>
            <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[#e52129]">
              {errors.length}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => fetchErrors(true)}
              disabled={loading || refreshSpinning}
              className="rounded-lg p-2 text-slate-600 transition-all duration-200 hover:bg-slate-100 hover:text-slate-900 active:scale-90 disabled:opacity-50"
              title="刷新日志"
            >
              <RefreshCw className={`h-4 w-4 ${loading || refreshSpinning ? 'animate-spin text-[#e52129]' : ''}`} />
            </button>
            <button
              type="button"
              onClick={handleCopyAll}
              disabled={filteredErrors.length === 0}
              className="rounded-lg p-2 text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-40"
              title="复制当前列表"
            >
              {copiedAll ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={handleExport}
              disabled={errors.length === 0}
              className="rounded-lg p-2 text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-40"
              title="导出 JSON"
            >
              <FileOutput className="h-4 w-4" />
            </button>
            {confirmClear ? (
              <div className="flex items-center gap-1.5 rounded-lg bg-red-50 px-2.5 py-1 text-xs">
                <span className="font-medium text-red-700">确认清空？</span>
                <button
                  type="button"
                  onClick={handleClear}
                  disabled={loading}
                  className="rounded bg-[#e52129] px-2 py-0.5 font-medium text-white hover:bg-[#c81c23] disabled:opacity-50"
                >
                  确定
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  disabled={loading}
                  className="rounded px-1.5 py-0.5 text-slate-600 hover:bg-slate-200"
                >
                  取消
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                disabled={errors.length === 0 || loading}
                className="rounded-lg p-2 text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-40"
                title="清空明细"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="ml-1 rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
              title="关闭"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* 筛选与搜索工具栏 */}
        {errors.length > 0 && (
          <div className="flex shrink-0 flex-col gap-2.5 border-b border-slate-100 bg-slate-50/70 px-5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="admin-scroll-tabs gap-1.5 pb-0.5">
              {filterButtons.map((btn) => {
                const active = filter === btn.key;
                return (
                  <button
                    key={btn.key}
                    type="button"
                    onClick={(e) => {
                      if (active) return;
                      setFilter(btn.key);
                      scrollTabIntoCenter(e.currentTarget);
                    }}
                    className={`inline-flex shrink-0 select-none whitespace-nowrap items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${
                      active
                        ? 'bg-slate-900 text-white ring-transparent shadow-sm'
                        : 'bg-white text-slate-600 ring-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span>{btn.label}</span>
                    <span className={`tabular-nums ${active ? 'text-slate-300' : 'text-slate-400'}`}>
                      {btn.count}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-52">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="搜索路径或报错..."
                  className="h-8 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-2.5 text-xs text-slate-700 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200"
                />
              </div>
              <button
                type="button"
                onClick={toggleAll}
                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100"
                title={anyExpanded ? '收起全部详情' : '展开全部详情'}
              >
                {anyExpanded ? (
                  <>
                    <ChevronsDownUp className="h-3.5 w-3.5" />
                    收起
                  </>
                ) : (
                  <>
                    <ChevronsUpDown className="h-3.5 w-3.5" />
                    展开
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* 错误提示条 */}
        {errorMsg && (
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-red-100 bg-red-50 px-5 py-2.5 text-xs text-red-700 sm:px-6">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#e52129]" />
              <span>{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => fetchErrors(true)}
              disabled={loading}
              className="shrink-0 rounded-md bg-white px-2 py-1 font-medium text-red-700 ring-1 ring-red-200 transition-colors hover:bg-red-100/60 disabled:opacity-50"
            >
              重试
            </button>
          </div>
        )}

        {/* 独立滚动日志区 */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-slate-50/50">
          {!hasLoaded && loading ? (
            <div className="flex min-h-[220px] items-center justify-center p-12 text-center text-sm text-slate-400">
              加载中…
            </div>
          ) : errors.length === 0 ? (
            errorMsg ? (
              <div className="flex min-h-[220px] flex-col items-center justify-center p-12 text-center text-slate-400">
                <AlertTriangle className="mb-3 h-8 w-8 text-[#e52129]" />
                <div className="font-medium text-slate-700">错误日志加载失败</div>
                <div className="mt-1 text-xs text-slate-400">请检查网络或点击上方「重试」按钮重新加载</div>
              </div>
            ) : (
              <div className="flex min-h-[220px] flex-col items-center justify-center p-12 text-center text-slate-400">
                <div className="mb-3 text-4xl">✨</div>
                <div className="font-medium text-slate-700">近 7 天暂无错误日志明细</div>
                <div className="mt-1 text-xs text-slate-400">错误明细保留近 7 天，状态计数每 24 小时重置</div>
              </div>
            )
          ) : filteredErrors.length === 0 ? (
            <div className="p-14 text-center text-sm text-slate-400">
              没有匹配当前筛选条件的日志记录
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredErrors.map(({ item: e, originalIdx }) => {
                const isExpanded = !!expanded[originalIdx];
                const isAuth = e.method === 'AUTH' || e.path.startsWith('/api/auth');
                return (
                  <div
                    key={originalIdx}
                    className="bg-white px-5 py-4 transition-colors hover:bg-slate-50 sm:px-6"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono text-slate-500" title="北京时间 (UTC+8)">
                          {formatBeijingDateTime(e.ts)}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {formatRelativeTime(e.ts)}
                        </span>
                        {e.method && (
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                              isAuth
                                ? 'bg-violet-50 text-violet-700'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {e.method}
                          </span>
                        )}
                        {e.status ? (
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                              e.status >= 500
                                ? 'bg-red-50 text-red-700'
                                : e.status >= 400
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {e.status}
                          </span>
                        ) : null}
                        {typeof e.durationMs === 'number' && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500 tabular-nums">
                            {e.durationMs}ms
                          </span>
                        )}
                        {e.count && e.count > 1 && (
                          <span
                            className="rounded-full bg-red-100/80 px-1.5 py-0.5 text-[10px] font-semibold text-[#e52129] tabular-nums"
                            title={e.firstTs ? `首次触发于 ${formatBeijingDateTime(e.firstTs)}` : `已连续触发 ${e.count} 次`}
                          >
                            ×{e.count}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopyOne(e, originalIdx)}
                          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                          title="复制此条日志"
                        >
                          {copiedIdx === originalIdx ? (
                            <Check className="h-3.5 w-3.5 text-green-600" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                        {e.detail && (
                          <button
                            type="button"
                            onClick={() => toggle(originalIdx)}
                            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                          >
                            {isExpanded ? (
                              <>
                                收起 <ChevronUp className="h-3.5 w-3.5" />
                              </>
                            ) : (
                              <>
                                详情 <ChevronDown className="h-3.5 w-3.5" />
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="mt-2">
                      <div className="break-words text-sm font-medium text-slate-900">{e.message}</div>
                      {e.path && (
                        <div className="mt-1 break-all font-mono text-xs text-slate-500">{e.path}</div>
                      )}
                    </div>

                    {isExpanded && e.detail && (
                      <pre className="mt-3 overflow-x-auto whitespace-pre-wrap break-all rounded-xl bg-slate-900 p-3.5 font-mono text-xs leading-relaxed text-slate-100">
                        {formatDetail(e.detail)}
                      </pre>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 底部固定说明 */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-white px-5 py-3 text-xs text-slate-400 sm:px-6">
          <span>
            保留近 7 天最多 50 条（10 分钟内相同报错自动聚合 · UTC+8）
            {errors.length > 0 && ` · 当前显示 ${filteredErrors.length} / ${errors.length} 条`}
          </span>
          <span>点击「详情」查看格式化诊断信息或堆栈</span>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      <div className="flex h-full flex-col justify-between gap-4">
        <div className="space-y-3">
          {/* 健康总览条（严格对应近 24 小时状态） */}
          <div
            className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-medium ${
              hasRecent24hErrors
                ? 'bg-red-50 text-red-700'
                : hasRecent24hFailures
                  ? 'bg-amber-50 text-amber-700'
                  : 'bg-emerald-50 text-emerald-700'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <span
                className={`h-2 w-2 rounded-full ${
                  hasRecent24hErrors
                    ? 'bg-[#e52129]'
                    : hasRecent24hFailures
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                }`}
              />
              {hasRecent24hErrors
                ? `发现 ${recent24hCount} 条错误明细`
                : hasRecent24hFailures
                  ? '存在接口或 AI 异常'
                  : '核心服务运行正常'}
            </span>
            <span className="tabular-nums opacity-75">近 24 小时</span>
          </div>

          {/* 指标明细列表 */}
          <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-100 bg-white">
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 transition-colors hover:bg-slate-50">
              <span className="text-sm text-slate-600">API 成功率</span>
              <div className="flex items-center gap-1.5">
                <span className="text-xs tabular-nums text-slate-400">
                  {total > 0 ? `${total.toLocaleString('zh-CN')} 次` : '暂无请求'}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
                    successRate >= 95
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-amber-50 text-amber-700'
                  }`}
                >
                  {successRate}%
                </span>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 transition-colors hover:bg-slate-50">
              <span className="text-sm text-slate-600">核心请求失败</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
                  apiFailed === 0
                    ? 'bg-slate-100 text-slate-500'
                    : 'bg-red-50 text-red-600'
                }`}
              >
                {apiFailed > 0 ? `${apiFailed} 次失败` : '无异常'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 transition-colors hover:bg-slate-50">
              <span className="text-sm text-slate-600">AI 服务异常</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
                  aiErrors === 0
                    ? 'bg-slate-100 text-slate-500'
                    : 'bg-red-50 text-red-600'
                }`}
              >
                {aiErrors > 0 ? `${aiErrors} 次异常` : '无异常'}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={openModal}
          className={`inline-flex w-full items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-300 ${
            hasRecent24hErrors
              ? 'border-red-100 bg-red-50 text-red-600 hover:bg-red-100'
              : has7dErrorLogs || hasRecent24hFailures
                ? 'border-amber-100 bg-amber-50 text-amber-700 hover:bg-amber-100'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <AlertTriangle
            className={`h-4 w-4 ${
              hasRecent24hErrors
                ? 'text-red-600'
                : has7dErrorLogs || hasRecent24hFailures
                  ? 'text-amber-600'
                  : 'text-slate-500'
            }`}
          />
          {has7dErrorLogs
            ? `查看近 7 天错误日志 · ${errorCount} 条`
            : hasRecent24hFailures
              ? '查看近 7 天错误日志 · 当前无明细'
              : '查看近 7 天错误日志'}
        </button>
      </div>

      {mounted && typeof document !== 'undefined' && createPortal(modalNode, document.body)}
    </>
  );
}
