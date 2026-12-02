'use client'

import { FolderOpen } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

interface PathItem {
  path: string
  count: number
  percent: number
}

interface TopPathsProps {
  data: PathItem[]
}

export function TopPaths({ data }: TopPathsProps) {
  if (data.length === 0) {
    return (
      <div className="flex min-h-[260px] flex-col items-center justify-center text-slate-400">
        <FolderOpen className="mb-2.5 h-7 w-7 opacity-40" />
        <p className="text-sm">暂无路径数据</p>
      </div>
    )
  }

  return (
    <div className="space-y-2.5">
      {data.map((item, index) => (
        <div
          key={item.path}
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
            <span className="block min-w-0 truncate text-sm font-medium text-slate-700" title={item.path}>
              {item.path}
            </span>
          </div>
          <Badge
            variant="secondary"
            className="ranked-list-badge min-w-0 max-w-[10rem] truncate bg-red-50 text-red-600 hover:bg-red-50"
          >
            {item.count} 次
          </Badge>
        </div>
      ))}
    </div>
  )
}
