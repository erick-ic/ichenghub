'use client'

import { useEffect, useRef, useState } from 'react'
import { FolderOpen, Copy, Check, ExternalLink } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

interface PathItem {
  path: string
  count: number
  percent: number
}

interface TopPathsProps {
  data: PathItem[]
}

function getSafePathHref(rawPath: string): string | null {
  const trimmed = rawPath.trim()
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed
  return null
}

function TopPathRow({ item, index }: { item: PathItem; index: number }) {
  const [copied, setCopied] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const href = getSafePathHref(item.path)

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [])

  const handleCopy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(item.path)
      } else {
        const textarea = document.createElement('textarea')
        textarea.value = item.path
        textarea.style.position = 'fixed'
        textarea.style.opacity = '0'
        document.body.appendChild(textarea)
        textarea.select()
        document.execCommand('copy')
        document.body.removeChild(textarea)
      }
      setCopied(true)
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => setCopied(false), 1500)
    } catch {
      // 忽略剪贴板权限拒绝
    }
  }

  return (
    <div className="ranked-list-row grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 overflow-hidden rounded-xl bg-slate-50 px-3 py-2.5">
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
        {href ? (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="group/path inline-flex min-w-0 items-center gap-1.5 text-sm font-medium text-slate-700 transition-colors hover:text-[#e52129]"
            title={`新标签页打开：${item.path}`}
          >
            <span className="min-w-0 truncate">{item.path}</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400 opacity-70 transition-colors group-hover/path:text-[#e52129] group-hover/path:opacity-100" />
          </a>
        ) : (
          <span className="block min-w-0 truncate text-sm font-medium text-slate-700" title={item.path}>
            {item.path}
          </span>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={handleCopy}
          className={`inline-flex h-6 w-6 items-center justify-center rounded-md transition-colors ${
            copied
              ? 'bg-emerald-50 text-emerald-600'
              : 'text-slate-400 hover:bg-slate-200/70 hover:text-slate-700'
          }`}
          title={copied ? '已复制' : `复制路径：${item.path}`}
          aria-label={`复制路径 ${item.path}`}
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
        </button>
        <Badge
          variant="secondary"
          className="ranked-list-badge min-w-0 max-w-[10rem] truncate bg-red-50 text-red-600 hover:bg-red-50"
        >
          {item.count} 次
        </Badge>
      </div>
    </div>
  )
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
        <TopPathRow key={item.path} item={item} index={index} />
      ))}
    </div>
  )
}
