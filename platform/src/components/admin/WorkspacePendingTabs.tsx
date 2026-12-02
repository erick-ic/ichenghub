'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowUpRight, CheckCircle2, Clock, FileText, Link2, MessageSquare, Star, Wrench } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { scrollTabIntoCenter } from '@/lib/scroll-tab'

export interface PendingSubmissionItem {
  id: string
  kind: 'TOOL' | 'DEMAND'
  title: string
  subtitle: string
  createdAtLabel: string
}

export interface DraftBlogItem {
  id: string
  title: string
  category: string
  updatedAtLabel: string
}

export interface InactiveAssetItem {
  id: string
  kind: 'TOOL' | 'LINK' | 'PROMPT'
  title: string
  category: string
  createdAtLabel: string
}

interface WorkspacePendingTabsProps {
  pendingSubmissions: PendingSubmissionItem[]
  draftBlogs: DraftBlogItem[]
  inactiveAssets: InactiveAssetItem[]
  totalPendingSubmissions: number
  totalDraftBlogs: number
  totalInactiveAssets: number
}

type TabKey = 'submissions' | 'drafts' | 'inactive'

export function WorkspacePendingTabs({
  pendingSubmissions,
  draftBlogs,
  inactiveAssets,
  totalPendingSubmissions,
  totalDraftBlogs,
  totalInactiveAssets,
}: WorkspacePendingTabsProps) {
  const defaultTab: TabKey =
    totalPendingSubmissions > 0
      ? 'submissions'
      : totalDraftBlogs > 0
        ? 'drafts'
        : totalInactiveAssets > 0
          ? 'inactive'
          : 'submissions'

  const [activeTab, setActiveTab] = useState<TabKey>(defaultTab)

  const tabs: { key: TabKey; label: string; count: number; href: string }[] = [
    { key: 'submissions', label: '待审核提交', count: totalPendingSubmissions, href: '/ibackend/submissions' },
    { key: 'drafts', label: '博客草稿', count: totalDraftBlogs, href: '/ibackend/blogs' },
    { key: 'inactive', label: '未启用内容', count: totalInactiveAssets, href: '/ibackend/tools' },
  ]

  const currentTabMeta = tabs.find((t) => t.key === activeTab) ?? tabs[0]

  return (
    <Card className="flex h-full min-w-0 flex-col overflow-hidden border border-slate-100 bg-white shadow-sm">
      <CardHeader className="space-y-4 pb-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <CardTitle className="text-lg">待处理工作台</CardTitle>
            <CardDescription className="mt-1">
              优先处理用户提交、未发布草稿与未上架条目
            </CardDescription>
          </div>
          <Button variant="ghost" size="icon" asChild className="h-8 w-8 shrink-0 text-slate-400 hover:text-slate-700">
            <Link href={currentTabMeta.href} aria-label="前往管理" title="前往管理">
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>

        <div className="admin-scroll-tabs gap-1.5 pb-0.5">
          {tabs.map((tab) => {
            const isActive = tab.key === activeTab
            return (
              <button
                key={tab.key}
                type="button"
                onClick={(e) => {
                  if (isActive) return
                  setActiveTab(tab.key)
                  scrollTabIntoCenter(e.currentTarget)
                }}
                className={`inline-flex shrink-0 select-none whitespace-nowrap items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none tabular-nums ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : tab.count > 0 && tab.key === 'submissions'
                        ? 'bg-red-100 text-[#e52129]'
                        : 'bg-slate-200/80 text-slate-500'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            )
          })}
        </div>
      </CardHeader>

      <CardContent className="min-w-0 flex-1 pt-0">
        <div className="no-scrollbar -mx-2 h-[204px] overflow-y-auto overflow-x-hidden">
          {activeTab === 'submissions' && (
            pendingSubmissions.length === 0 ? (
              <EmptyTodo text="所有用户推荐与心愿均已审核完毕" />
            ) : (
              <div className="divide-y divide-slate-100">
                {pendingSubmissions.map((item) => (
                  <Link
                    key={`${item.kind}-${item.id}`}
                    href="/ibackend/submissions"
                    className="flex items-center justify-between gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-slate-50/80"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <span
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          item.kind === 'TOOL'
                            ? 'bg-amber-50 text-amber-600'
                            : 'bg-blue-50 text-blue-600'
                        }`}
                      >
                        {item.kind === 'TOOL' ? (
                          <Star className="h-4 w-4" />
                        ) : (
                          <MessageSquare className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium text-slate-900">
                            {item.title}
                          </span>
                          <Badge variant="secondary" className="shrink-0 text-[10px] font-normal">
                            {item.kind === 'TOOL' ? '工具推荐' : '定制许愿'}
                          </Badge>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-slate-500">{item.subtitle}</p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5 text-[11px] text-slate-400 sm:text-xs">
                      <Clock className="hidden h-3.5 w-3.5 sm:block" />
                      <span className="whitespace-nowrap">{item.createdAtLabel}</span>
                    </div>
                  </Link>
                ))}
              </div>
            )
          )}

          {activeTab === 'drafts' && (
            draftBlogs.length === 0 ? (
              <EmptyTodo text="暂无未发布的博客草稿" />
            ) : (
              <div className="divide-y divide-slate-100">
                {draftBlogs.map((blog) => (
                  <Link
                    key={blog.id}
                    href={`/ibackend/blogs?q=${encodeURIComponent(blog.title)}`}
                    className="flex items-center justify-between gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-slate-50/80"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                        <FileText className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">{blog.title}</p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {blog.category || '未分类'}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 whitespace-nowrap text-xs text-slate-400">
                      更新于 {blog.updatedAtLabel}
                    </span>
                  </Link>
                ))}
              </div>
            )
          )}

          {activeTab === 'inactive' && (
            inactiveAssets.length === 0 ? (
              <EmptyTodo text="所有工具、导航与提示词均处于启用状态" />
            ) : (
              <div className="divide-y divide-slate-100">
                {inactiveAssets.map((item) => {
                  const href =
                    item.kind === 'TOOL'
                      ? `/ibackend/tools?q=${encodeURIComponent(item.title)}`
                      : item.kind === 'LINK'
                        ? `/ibackend/links?q=${encodeURIComponent(item.title)}`
                        : `/ibackend/prompts?q=${encodeURIComponent(item.title)}`
                  return (
                    <Link
                      key={`${item.kind}-${item.id}`}
                      href={href}
                      className="flex items-center justify-between gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-slate-50/80"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                          {item.kind === 'TOOL' ? (
                            <Wrench className="h-4 w-4" />
                          ) : item.kind === 'LINK' ? (
                            <Link2 className="h-4 w-4" />
                          ) : (
                            <FileText className="h-4 w-4" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-medium text-slate-900">
                              {item.title}
                            </span>
                            <Badge variant="outline" className="shrink-0 text-[10px] font-normal">
                              {item.kind === 'TOOL' ? '工具' : item.kind === 'LINK' ? '导航' : '提示词'}
                            </Badge>
                          </div>
                          <p className="mt-0.5 truncate text-xs text-slate-500">{item.category}</p>
                        </div>
                      </div>
                      <span className="shrink-0 whitespace-nowrap text-xs text-slate-400">
                        {item.createdAtLabel}
                      </span>
                    </Link>
                  )
                })}
              </div>
            )
          )}
        </div>
      </CardContent>
    </Card>
  )
}

function EmptyTodo({ text }: { text: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center px-2 text-center text-slate-400">
      <CheckCircle2 className="mb-2 h-7 w-7 text-emerald-500/80" />
      <p className="text-sm font-medium text-slate-600">{text}</p>
      <p className="mt-0.5 text-xs text-slate-400">当前无需额外处理</p>
    </div>
  )
}
