'use client'

import { usePathname, useRouter } from 'next/navigation'

export type DashboardRange = '1d' | '7d' | '30d'

const OPTIONS: { value: DashboardRange; label: string }[] = [
  { value: '1d', label: '近 24 小时' },
  { value: '7d', label: '近 7 天' },
  { value: '30d', label: '近 30 天' },
]

export function RangeSelector({ current }: { current: DashboardRange }) {
  const router = useRouter()
  const pathname = usePathname()

  const handleSelect = (range: DashboardRange) => {
    if (range === current) return
    const query = range === '7d' ? '' : `?range=${range}`
    router.replace(`${pathname}${query}`)
  }

  return (
    <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 shadow-sm">
      {OPTIONS.map((opt) => {
        const active = opt.value === current
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => handleSelect(opt.value)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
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
