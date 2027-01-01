'use client'

import { useTransition } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import type { TrafficFilter } from '@/lib/traffic-classifier'

export type DashboardRange = '1d' | '7d' | '30d'

const OPTIONS: { value: DashboardRange; label: string }[] = [
  { value: '1d', label: '近 24 小时' },
  { value: '7d', label: '近 7 天' },
  { value: '30d', label: '近 30 天' },
]

export function RangeSelector({ current }: { current: DashboardRange }) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()

  const handleSelect = (range: DashboardRange) => {
    if (range === current || isPending) return
    const params = new URLSearchParams(searchParams.toString())
    if (range === '7d') params.delete('range')
    else params.set('range', range)
    const qs = params.toString()
    startTransition(() => {
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
    })
  }

  return (
    <div className={`inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 shadow-sm transition-opacity ${isPending ? 'opacity-65' : ''}`}>
      {OPTIONS.map((opt) => {
        const active = opt.value === current
        return (
          <button
            key={opt.value}
            type="button"
            disabled={isPending}
            onClick={() => handleSelect(opt.value)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors disabled:cursor-wait ${
              active
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {opt.label}
          </button>
        )
      })}
    </div>
  )
}

export function TrafficSelector({
  current,
  counts,
}: {
  current: TrafficFilter
  counts: { human: number; all: number; bot: number }
}) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()

  const options: { value: TrafficFilter; label: string; count: number }[] = [
    { value: 'all', label: '全部流量', count: counts.all },
    { value: 'human', label: '真实用户', count: counts.human },
    { value: 'bot', label: '爬虫/疑似', count: counts.bot },
  ]

  const handleSelect = (traffic: TrafficFilter) => {
    if (traffic === current || isPending) return
    const params = new URLSearchParams(searchParams.toString())
    if (traffic === 'all') params.delete('traffic')
    else params.set('traffic', traffic)
    const qs = params.toString()
    startTransition(() => {
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
    })
  }

  return (
    <div className={`inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 shadow-sm transition-opacity ${isPending ? 'opacity-65' : ''}`}>
      {options.map((opt) => {
        const active = opt.value === current
        return (
          <button
            key={opt.value}
            type="button"
            disabled={isPending}
            onClick={() => handleSelect(opt.value)}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors disabled:cursor-wait ${
              active
                ? opt.value === 'bot'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <span>{opt.label}</span>
            <span
              className={`rounded px-1 py-0.2 text-[10px] tabular-nums ${
                active
                  ? 'bg-white/20 text-white'
                  : opt.value === 'bot' && opt.count > 0
                    ? 'bg-amber-50 text-amber-700'
                    : 'bg-slate-100 text-slate-500'
              }`}
            >
              {opt.count.toLocaleString('zh-CN')}
            </span>
          </button>
        )
      })}
    </div>
  )
}
