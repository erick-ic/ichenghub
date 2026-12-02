'use client'

import { useState } from 'react'
import { FolderOpen, Activity } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { TopPaths } from './TopPaths'
import { RecentActivity, type ActivityItem } from './RecentActivity'
import { RuleHint } from './RuleHint'

interface PathsActivityTabsProps {
  topPaths: { path: string; count: number; percent: number }[]
  recentActivity: ActivityItem[]
  totalActivityCount?: number
}

export function PathsActivityTabs({ topPaths, recentActivity, totalActivityCount }: PathsActivityTabsProps) {
  const [activeTab, setActiveTab] = useState<'paths' | 'activity'>('paths')

  return (
    <Card className="flex h-full min-w-0 flex-col overflow-hidden border border-slate-100 bg-white shadow-sm lg:h-[396px]">
      <CardHeader className="shrink-0 space-y-3 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            {activeTab === 'paths' ? (
              <FolderOpen className="h-5 w-5 text-[#e52129]" />
            ) : (
              <Activity className="h-5 w-5 text-[#e52129]" />
            )}
            <RuleHint
              text={
                activeTab === 'paths'
                  ? '统计所选时间范围内访问次数最多的非根页面路径（排除纯 "/"），按日志记录条数降序取前 5。'
                  : '按时间倒序载入所选周期内最新 100 条行为日志：卡片内可快速筛选并滚动浏览最近 20 条，点击「查看明细」可搜索完整列表；已登录用户展示账号昵称（或脱敏邮箱），未登录访客按 IP 的 SHA-256 哈希脱敏为「访客 #8位编码」。'
              }
            >
              {activeTab === 'paths' ? '热门路径 TOP5' : '最近动态'}
            </RuleHint>
          </CardTitle>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => {
                if (activeTab !== 'paths') setActiveTab('paths')
              }}
              className={`select-none rounded-lg px-2.5 py-1 text-xs font-medium ${
                activeTab === 'paths'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              热门路径
            </button>
            <button
              type="button"
              onClick={() => {
                if (activeTab !== 'activity') setActiveTab('activity')
              }}
              className={`select-none rounded-lg px-2.5 py-1 text-xs font-medium ${
                activeTab === 'activity'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              最近动态
            </button>
          </div>
        </div>
        <p className="text-xs text-slate-400">
          {activeTab === 'paths'
            ? '规则：统计时间范围内访问次数最多的页面路径'
            : '规则：支持按身份与关键互动筛选，卡片内滚动预览最近 20 条，可展开查看最近 100 条明细'}
        </p>
      </CardHeader>

      <CardContent className={`min-h-0 flex-1 overflow-hidden ${activeTab === 'activity' ? 'p-0' : 'pt-0'}`}>
        {activeTab === 'paths' ? (
          <TopPaths data={topPaths.slice(0, 5)} />
        ) : (
          <RecentActivity activities={recentActivity} totalCount={totalActivityCount} />
        )}
      </CardContent>
    </Card>
  )
}
