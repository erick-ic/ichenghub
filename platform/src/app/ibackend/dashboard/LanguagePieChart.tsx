'use client'

import { PieChart, Pie, Cell, Tooltip } from 'recharts'
import { SafeResponsiveContainer } from './SafeResponsiveContainer'

interface LanguageData {
  name: string
  value: number
  percent: number
}

interface LanguagePieChartProps {
  data: LanguageData[]
}

const COLORS = ['#e52129', '#3b82f6', '#94a3b8', '#cbd5e1', '#e2e8f0']

export function LanguagePieChart({ data }: LanguagePieChartProps) {
  const hasData = data.length > 0 && data.some(item => item.value > 0)
  
  if (!hasData) {
    return (
      <div className="w-full h-full flex items-center justify-center">
        <span className="text-sm text-slate-400">暂无语种数据</span>
      </div>
    )
  }

  return (
    <SafeResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie
          data={data}
          cx="50%"
          cy="50%"
          innerRadius={28}
          outerRadius={40}
          paddingAngle={3}
          dataKey="value"
        >
          {data.map((_, index) => (
            <Cell 
              key={`cell-${index}`} 
              fill={COLORS[index % COLORS.length]} 
              stroke="#fff"
              strokeWidth={2}
            />
          ))}
        </Pie>
        <Tooltip
          formatter={(value, name) => [`${value}次`, name]}
          contentStyle={{
            backgroundColor: '#fff',
            border: '1px solid #e5e7eb',
            borderRadius: '8px',
            fontSize: '12px',
            boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
          }}
        />
      </PieChart>
    </SafeResponsiveContainer>
  )
}