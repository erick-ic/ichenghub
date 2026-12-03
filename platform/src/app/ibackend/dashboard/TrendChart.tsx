'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { TrendingUp } from 'lucide-react'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts'
import { SafeResponsiveContainer } from './SafeResponsiveContainer'
import { RuleHint } from './RuleHint'
import { scrollTabIntoCenter } from '@/lib/scroll-tab'

interface ChartData {
  date: string
  pv: number
  uv: number
  clicks: number
  copies: number
}

interface TrendChartProps {
  data: ChartData[]
  title?: string
  tooltipTitle?: string
}

type MetricKey = 'pv' | 'uv' | 'clicks' | 'copies'

const METRICS: { key: MetricKey; label: string; color: string }[] = [
  { key: 'pv', label: '访问量 (PV)', color: '#e52129' },
  { key: 'uv', label: '独立访客 (UV)', color: '#2563eb' },
  { key: 'clicks', label: '工具点击', color: '#059669' },
  { key: 'copies', label: '提示词复制', color: '#d97706' },
]

export function TrendChart({
  data,
  title = '7日访问趋势',
  tooltipTitle = '最近 7 个北京日历日（UTC+8）按天聚合的趋势变化',
}: TrendChartProps) {
  const [activeMetric, setActiveMetric] = useState<MetricKey>('pv')
  const current = METRICS.find((m) => m.key === activeMetric) ?? METRICS[0]
  const gradientId = `trendGradient-${current.key}`

  return (
    <Card className="bg-white border border-slate-100 shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:-translate-y-0.5 hover:shadow-xl hover:border-[#e52129]/20 transition-all duration-300 ease-out">
      <CardHeader className="pb-2">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <TrendingUp className="w-5 h-5" style={{ color: current.color }} />
            <RuleHint text={`${tooltipTitle}；无访问的日期或时段自动补 0，可切换查看 PV、UV、工具点击与提示词复制趋势。`}>
              {title}
            </RuleHint>
          </CardTitle>
          <div className="admin-scroll-tabs gap-1.5 pb-0.5">
            {METRICS.map((metric) => {
              const isActive = metric.key === activeMetric
              return (
                <button
                  key={metric.key}
                  type="button"
                  onClick={(e) => {
                    if (isActive) return
                    setActiveMetric(metric.key)
                    scrollTabIntoCenter(e.currentTarget)
                  }}
                  className={`shrink-0 select-none whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium ${
                    isActive
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {metric.label}
                </button>
              )
            })}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-64">
          <SafeResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={current.color} stopOpacity={0.22} />
                  <stop offset="95%" stopColor={current.color} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="date" tick={{ fontSize: 12 }} stroke="#94a3b8" />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} stroke="#94a3b8" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#fff',
                  border: '1px solid #e5e7eb',
                  borderRadius: '8px',
                  fontSize: '12px'
                }}
              />
              <Area
                type="monotone"
                dataKey={current.key}
                stroke={current.color}
                strokeWidth={2}
                fillOpacity={1}
                fill={`url(#${gradientId})`}
                name={current.label}
              />
            </AreaChart>
          </SafeResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  )
}
