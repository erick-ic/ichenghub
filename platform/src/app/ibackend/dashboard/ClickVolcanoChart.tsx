'use client'

import { useMemo, useState } from 'react'
import { Flame, Activity, LayoutGrid, BarChart2 } from 'lucide-react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Treemap,
} from 'recharts'
import { SafeResponsiveContainer } from './SafeResponsiveContainer'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { RuleHint } from './RuleHint'
import { scrollTabIntoCenter } from '@/lib/scroll-tab'

export type VolcanoCategory = '工具' | '导航' | '提示词' | '博客' | '页面'
export type VolcanoZone = 'surge' | 'steady' | 'cooling' | 'normal'

export interface VolcanoPoint {
  id: string
  name: string
  category: VolcanoCategory
  currentCount: number
  prevCount: number
  log2FC: number
  intensity: number
  zone: VolcanoZone
}

interface ClickVolcanoChartProps {
  data: VolcanoPoint[]
  rangeLabel: string
  prevLabel: string
}

type ViewMode = 'treemap' | 'compare'

const ZONE_STYLE: Record<
  VolcanoZone,
  { label: string; color: string; bg: string; text: string }
> = {
  surge: { label: '爆发热点', color: '#dc2626', bg: 'bg-red-50', text: 'text-[#dc2626]' },
  steady: { label: '稳定高频', color: '#f05252', bg: 'bg-red-50/70', text: 'text-red-700' },
  cooling: { label: '降温关注', color: '#3b82f6', bg: 'bg-blue-50', text: 'text-blue-600' },
  normal: { label: '常规区域', color: '#94a3b8', bg: 'bg-slate-100', text: 'text-slate-600' },
}

const HEAT_STEPS = [
  { min: 0.85, bg: '#dc2626', border: '#dc2626', text: '#ffffff', sub: 'rgba(255,255,255,0.85)' }, // 极热 · 沉稳品牌红
  { min: 0.6, bg: '#f05252', border: '#ef4444', text: '#ffffff', sub: 'rgba(255,255,255,0.88)' },  // 高热 · 柔绯红
  { min: 0.35, bg: '#fca5a5', border: '#f87171', text: '#7f1d1d', sub: '#991b1b' },                // 中热 · 浅珊瑚红
  { min: 0.2, bg: '#fee2e2', border: '#fecaca', text: '#991b1b', sub: '#b91c1c' },                 // 温热 · 极浅暖粉
  { min: 0, bg: '#f8fafc', border: '#e2e8f0', text: '#334155', sub: '#64748b' },                   // 常规 · 微灰白
]

function getHeatStyle(currentCount: number, maxCount: number, zone: VolcanoZone) {
  if (zone === 'cooling') {
    return { bg: '#eff6ff', border: '#bfdbfe', text: '#1e40af', sub: '#3b82f6' }
  }
  const ratio = maxCount > 0 ? currentCount / maxCount : 0
  return HEAT_STEPS.find((step) => ratio >= step.min) ?? HEAT_STEPS[HEAT_STEPS.length - 1]
}

const CATEGORIES: ('全部' | VolcanoCategory)[] = ['全部', '工具', '导航', '提示词', '博客', '页面']

function CustomTooltip({
  active,
  payload,
  prevLabel,
  totalClicks,
}: {
  active?: boolean
  payload?: Array<{ payload: VolcanoPoint }>
  prevLabel: string
  totalClicks: number
}) {
  if (!active || !payload?.length) return null
  const point = payload[0].payload
  if (!point || !point.zone) return null
  const style = ZONE_STYLE[point.zone]
  const diff = point.currentCount - point.prevCount
  const diffLabel = diff > 0 ? `+${diff}` : `${diff}`
  const share = totalClicks > 0 ? ((point.currentCount / totalClicks) * 100).toFixed(1) : '0.0'

  return (
    <div className="max-w-[260px] rounded-xl border border-slate-200 bg-white/95 p-3 text-xs shadow-lg backdrop-blur-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate font-semibold text-slate-900">{point.name}</span>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${style.bg} ${style.text}`}>
          {style.label}
        </span>
      </div>
      <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
        <span>模块：{point.category}</span>
        <span>占比 {share}%</span>
      </div>
      <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2">
        <div>
          <div className="text-[10px] text-slate-400">本期点击</div>
          <div className="mt-0.5 text-sm font-bold tabular-nums text-slate-900">{point.currentCount} 次</div>
        </div>
        <div>
          <div className="text-[10px] text-slate-400">{prevLabel}</div>
          <div className="mt-0.5 text-sm font-semibold tabular-nums text-slate-700">
            {point.prevCount} 次{' '}
            <span className={diff > 0 ? 'text-red-600' : diff < 0 ? 'text-emerald-600' : 'text-slate-400'}>
              ({diffLabel})
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

interface TreemapCellProps {
  x?: number
  y?: number
  width?: number
  height?: number
  name?: string
  currentCount?: number
  zone?: VolcanoZone
  totalClicks: number
  maxCount: number
}

function TreemapCell({
  x = 0,
  y = 0,
  width = 0,
  height = 0,
  name = '',
  currentCount = 0,
  zone = 'normal',
  totalClicks,
  maxCount,
}: TreemapCellProps) {
  if (width <= 2 || height <= 2) return null
  const style = getHeatStyle(currentCount, maxCount, zone)
  const share = totalClicks > 0 ? Math.round((currentCount / totalClicks) * 100) : 0
  const maxChars = Math.max(2, Math.floor((width - 20) / 12))
  const displayName = name.length > maxChars ? `${name.slice(0, maxChars - 1)}…` : name
  const showFull = width >= 82 && height >= 48
  const showCompact = !showFull && width >= 46 && height >= 26

  return (
    <g>
      <rect
        x={x + 2}
        y={y + 2}
        width={Math.max(0, width - 4)}
        height={Math.max(0, height - 4)}
        rx={9}
        ry={9}
        fill={style.bg}
        stroke={style.border}
        strokeWidth={1}
        className="transition-opacity hover:opacity-90"
      />
      {showFull && (
        <>
          <text
            x={x + 12}
            y={y + 24}
            fill={style.text}
            stroke="none"
            fontSize={12}
            fontWeight={600}
            style={{ pointerEvents: 'none' }}
          >
            {displayName}
          </text>
          <text
            x={x + 12}
            y={y + 42}
            fill={style.sub}
            stroke="none"
            fontSize={11}
            fontWeight={500}
            style={{ pointerEvents: 'none' }}
          >
            {currentCount} 次 · {share}%
          </text>
        </>
      )}
      {showCompact && (
        <text
          x={x + width / 2}
          y={y + height / 2 + 4}
          textAnchor="middle"
          fill={style.text}
          stroke="none"
          fontSize={11}
          fontWeight={600}
          style={{ pointerEvents: 'none' }}
        >
          {currentCount}次
        </text>
      )}
    </g>
  )
}

function truncateLabel(value: string, maxLen = 11): string {
  if (!value) return ''
  return value.length > maxLen ? `${value.slice(0, maxLen - 1)}…` : value
}

export function ClickVolcanoChart({ data, rangeLabel, prevLabel }: ClickVolcanoChartProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('treemap')
  const [categoryFilter, setCategoryFilter] = useState<'全部' | VolcanoCategory>('全部')

  const filteredData = useMemo(
    () => (categoryFilter === '全部' ? data : data.filter((d) => d.category === categoryFilter)),
    [data, categoryFilter]
  )

  const treemapData = useMemo(
    () => filteredData.filter((d) => d.currentCount > 0).slice(0, 24),
    [filteredData]
  )

  const compareData = useMemo(
    () =>
      [...filteredData]
        .sort((a, b) => b.currentCount - a.currentCount || b.prevCount - a.prevCount)
        .slice(0, 7)
        .map((item) => ({
          ...item,
          shortName: truncateLabel(item.name),
        })),
    [filteredData]
  )

  const totalClicks = useMemo(
    () => treemapData.reduce((sum, item) => sum + item.currentCount, 0),
    [treemapData]
  )

  const maxCount = useMemo(
    () => treemapData.reduce((max, item) => Math.max(max, item.currentCount), 1),
    [treemapData]
  )

  const surgeTop = useMemo(
    () =>
      filteredData
        .filter((d) => d.zone === 'surge' || d.zone === 'steady')
        .sort((a, b) => b.currentCount - a.currentCount)
        .slice(0, 4),
    [filteredData]
  )

  const hasChartData = viewMode === 'treemap' ? treemapData.length > 0 : compareData.length > 0

  return (
    <Card className="border border-slate-100 bg-white shadow-sm">
      <CardHeader className="space-y-3 pb-2">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Flame className="h-5 w-5 text-[#e52129]" />
              <RuleHint
                text={`汇总${rangeLabel}与${prevLabel}的工具、导航、提示词、博客与页面交互次数。矩形树图按本期占比分配面积、按相对最高频次分 5 阶热力色；对比排行展示 Top 7 双周期对比。`}
              >
                高频点击区域
              </RuleHint>
            </CardTitle>
            <p className="mt-1 text-xs text-slate-400">
              {viewMode === 'treemap'
                ? `矩形面积代表${rangeLabel}点击占比，颜色深浅标识热度层级，一目了然定位核心热区`
                : `横向对比 Top 7 热点区域的本期点击与${prevLabel}点击，直观查看增长与回落`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* 视图切换：矩形树图 / 对比排行 */}
            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('treemap')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  viewMode === 'treemap'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                矩形树图
              </button>
              <button
                type="button"
                onClick={() => setViewMode('compare')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  viewMode === 'compare'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <BarChart2 className="h-3.5 w-3.5" />
                对比排行
              </button>
            </div>

            {/* 模块筛选 */}
            <div className="admin-scroll-tabs gap-1 pb-0.5">
              {CATEGORIES.map((cat) => {
                const active = categoryFilter === cat
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={(e) => {
                      if (active) return
                      setCategoryFilter(cat)
                      scrollTabIntoCenter(e.currentTarget)
                    }}
                    className={`shrink-0 select-none whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium ${
                      active
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {cat}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        {/* 图例 */}
        {viewMode === 'treemap' ? (
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
            <span className="text-slate-400">热度色阶：</span>
            <span className="inline-flex items-center gap-1.5">
              <span>低</span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-4 rounded-sm bg-[#f8fafc] ring-1 ring-slate-200" />
                <span className="h-2.5 w-4 rounded-sm bg-[#fee2e2] ring-1 ring-red-200/70" />
                <span className="h-2.5 w-4 rounded-sm bg-[#fca5a5]" />
                <span className="h-2.5 w-4 rounded-sm bg-[#f05252]" />
                <span className="h-2.5 w-4 rounded-sm bg-[#dc2626]" />
              </span>
              <span>高</span>
            </span>
            <span className="text-slate-300">|</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#eff6ff] ring-1 ring-blue-300" />
              <span>降温关注</span>
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-4 rounded-sm bg-[#dc2626]" />
              <span>本期点击（{rangeLabel}）</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-4 rounded-sm bg-[#cbd5e1]" />
              <span>上周期点击（{prevLabel}）</span>
            </span>
          </div>
        )}
      </CardHeader>

      <CardContent className="pt-2">
        <div className="h-72 w-full">
          {!hasChartData ? (
            <div className="flex h-full flex-col items-center justify-center rounded-xl bg-slate-50/60 text-slate-400">
              <Activity className="mb-2.5 h-8 w-8 opacity-40" />
              <p className="text-sm">当前筛选范围内暂无点击区域数据</p>
            </div>
          ) : viewMode === 'treemap' ? (
            <SafeResponsiveContainer width="100%" height="100%">
              <Treemap
                data={treemapData as Array<VolcanoPoint & Record<string, unknown>>}
                dataKey="currentCount"
                aspectRatio={4 / 3}
                stroke="none"
                isAnimationActive={false}
                content={<TreemapCell totalClicks={totalClicks} maxCount={maxCount} />}
              >
                <Tooltip content={<CustomTooltip prevLabel={prevLabel} totalClicks={totalClicks} />} />
              </Treemap>
            </SafeResponsiveContainer>
          ) : (
            <SafeResponsiveContainer width="100%" height="100%">
              <BarChart
                data={compareData}
                layout="vertical"
                margin={{ top: 6, right: 20, bottom: 6, left: 8 }}
                barGap={3}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  stroke="#e2e8f0"
                />
                <YAxis
                  type="category"
                  dataKey="shortName"
                  width={96}
                  tick={{ fontSize: 11, fill: '#334155' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#f8fafc' }}
                  content={<CustomTooltip prevLabel={prevLabel} totalClicks={totalClicks} />}
                />
                <Bar
                  dataKey="currentCount"
                  name="本期点击"
                  fill="#dc2626"
                  radius={[0, 4, 4, 0]}
                  barSize={10}
                />
                <Bar
                  dataKey="prevCount"
                  name="上周期点击"
                  fill="#cbd5e1"
                  radius={[0, 4, 4, 0]}
                  barSize={10}
                />
              </BarChart>
            </SafeResponsiveContainer>
          )}
        </div>

        <div className="mt-3 flex min-h-[2.25rem] flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          <span className="text-xs font-medium text-slate-500">当前核心热点：</span>
          {surgeTop.length > 0 ? (
            surgeTop.map((item) => (
              <span
                key={item.id}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${ZONE_STYLE[item.zone].bg} ${ZONE_STYLE[item.zone].text}`}
              >
                <span className="max-w-[140px] truncate">{item.name}</span>
                <span className="tabular-nums opacity-80">{item.currentCount}次</span>
              </span>
            ))
          ) : (
            <span className="text-xs text-slate-400">暂无</span>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
