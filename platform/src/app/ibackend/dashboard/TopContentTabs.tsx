'use client'

import { useState } from 'react'
import { Flame, Wrench, Lightbulb, FileText, Link2, Activity } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { RuleHint } from './RuleHint'
import { scrollTabIntoCenter } from '@/lib/scroll-tab'

export interface TopContentTabsProps {
  topTools: { id: string; name: string; clicks: number; views: number }[]
  topPrompts: { id: string; title: string; copies: number; views: number }[]
  topBlogs: { id: string; title: string; views: number; copies: number }[]
  topLinks: { id: string; name: string; clicks: number }[]
}

type ContentTab = 'tools' | 'prompts' | 'blogs' | 'links'

const TABS: { key: ContentTab; label: string; rule: string; icon: typeof Wrench }[] = [
  { key: 'tools', label: '工具', rule: '按工具点击 + 浏览去重计数排序', icon: Wrench },
  { key: 'prompts', label: '提示词', rule: '按提示词复制次数排序', icon: Lightbulb },
  { key: 'blogs', label: '博客', rule: '按博客浏览 + 代码复制排序', icon: FileText },
  { key: 'links', label: '导航', rule: '按导航链接点击次数排序', icon: Link2 },
]

export function TopContentTabs({ topTools, topPrompts, topBlogs, topLinks }: TopContentTabsProps) {
  const defaultTab: ContentTab =
    topTools.length > 0
      ? 'tools'
      : topPrompts.length > 0
        ? 'prompts'
        : topBlogs.length > 0
          ? 'blogs'
          : topLinks.length > 0
            ? 'links'
            : 'tools'

  const [activeTab, setActiveTab] = useState<ContentTab>(defaultTab)
  const currentMeta = TABS.find((t) => t.key === activeTab) ?? TABS[0]

  const rows: { id: string; label: string; badge: string }[] =
    activeTab === 'tools'
      ? topTools.map((t) => ({ id: t.id, label: t.name, badge: `${t.clicks + t.views} 次` }))
      : activeTab === 'prompts'
        ? topPrompts.map((p) => ({ id: p.id, label: p.title, badge: `${p.copies} 次复制` }))
        : activeTab === 'blogs'
          ? topBlogs.map((b) => ({ id: b.id, label: b.title, badge: `浏览 ${b.views} · 复制 ${b.copies}` }))
          : topLinks.map((l) => ({ id: l.id, label: l.name, badge: `${l.clicks} 次` }))

  return (
    <Card className="ranked-list-card flex h-full min-w-0 flex-col overflow-hidden border border-slate-100 bg-white shadow-sm lg:h-[396px]">
      <CardHeader className="shrink-0 space-y-3 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Flame className="h-5 w-5 text-[#e52129]" />
            <RuleHint text="按所选周期内的行为日志聚合：工具按点击+浏览，提示词按复制次数，博客按浏览+代码复制，导航按点击次数排序；同一访客单日对同一资源的相同动作仅计 1 次。">
              热门内容 TOP5
            </RuleHint>
          </CardTitle>
          <div className="admin-scroll-tabs gap-1 pb-0.5">
            {TABS.map((tab) => {
              const Icon = tab.icon
              const active = tab.key === activeTab
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={(e) => {
                    if (active) return
                    setActiveTab(tab.key)
                    scrollTabIntoCenter(e.currentTarget)
                  }}
                  className={`inline-flex shrink-0 select-none whitespace-nowrap items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium ${
                    active
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              )
            })}
          </div>
        </div>
        <p className="text-xs text-slate-400">规则：{currentMeta.rule}（单日同访客去重）</p>
      </CardHeader>

      <CardContent className="min-h-0 flex-1 pt-0">
        {rows.length === 0 ? (
          <div className="flex min-h-[260px] flex-col items-center justify-center text-slate-400">
            <Activity className="mb-2.5 h-7 w-7 opacity-40" />
            <p className="text-sm">当前时间范围内暂无{currentMeta.label}互动数据</p>
          </div>
        ) : (
          <div className="min-h-[260px] space-y-2.5">
            {rows.map((row, index) => (
              <div
                key={row.id}
                className="ranked-list-row grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 overflow-hidden rounded-xl bg-slate-50 px-3 py-2.5 transition-colors hover:bg-slate-100"
              >
                <div className="flex w-full min-w-0 items-center gap-3 overflow-hidden">
                  <span
                    className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                    style={{
                      backgroundColor:
                        index === 0 ? '#e52129' : index === 1 ? '#f97316' : index === 2 ? '#f59e0b' : '#94a3b8',
                    }}
                  >
                    {index + 1}
                  </span>
                  <span className="block min-w-0 truncate text-sm font-medium text-slate-700" title={row.label}>
                    {row.label}
                  </span>
                </div>
                <Badge
                  variant="secondary"
                  className="ranked-list-badge min-w-0 max-w-[10rem] truncate bg-red-50 text-red-600 hover:bg-red-50"
                >
                  {row.badge}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
