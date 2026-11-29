'use client'

import { useState } from 'react'
import { FolderOpen, Activity } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { TopPaths } from './TopPaths'
import { RecentActivity } from './RecentActivity'
import { RuleHint } from './RuleHint'

interface PathsActivityTabsProps {
  topPaths: { path: string; count: number; percent: number }[]
  recentActivity: {
    id: string
    actionType: string
    resourceType: string
    resourceName: string
    path: string
    ipMasked: string
    timeAgo: string
  }[]
}

export function PathsActivityTabs({ topPaths, recentActivity }: PathsActivityTabsProps) {
  const [activeTab, setActiveTab] = useState<'paths' | 'activity'>('paths')

  return (
    <Card className="flex h-full min-w-0 flex-col overflow-hidden border border-slate-100 bg-white shadow-sm">
      <CardHeader className="space-y-3 pb-3">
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
                  : '按时间倒序展示最新 5 条行为日志，访客身份经 SHA-256 哈希脱敏为「访客 #8位编码」。'
              }
            >
              {activeTab === 'paths' ? '热门路径 TOP5' : '最近动态'}
            </RuleHint>
          </CardTitle>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => setActiveTab('paths')}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                activeTab === 'paths'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              热门路径
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('activity')}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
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
            : '规则：展示最近 5 条脱敏后的用户行为记录'}
        </p>
      </CardHeader>

      <CardContent className={`min-h-[260px] flex-1 ${activeTab === 'activity' ? 'p-0 pb-2' : 'pt-0'}`}>
        {activeTab === 'paths' ? (
          <TopPaths data={topPaths.slice(0, 5)} />
        ) : (
          <RecentActivity activities={recentActivity} />
        )}
      </CardContent>
    </Card>
  )
}
