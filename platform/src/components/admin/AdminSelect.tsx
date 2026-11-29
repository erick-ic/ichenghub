'use client'

import * as React from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface AdminSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  wrapperClassName?: string
}

/**
 * 统一的后台下拉选择框：隐藏原生贴边箭头，改用右侧留白充足的自定义图标。
 */
export function AdminSelect({ className, wrapperClassName, children, ...props }: AdminSelectProps) {
  return (
    <div className={cn('relative inline-flex items-center', wrapperClassName)}>
      <select
        className={cn(
          'h-10 w-full appearance-none rounded-xl border border-slate-200/80 bg-white/80 pl-3.5 pr-9 text-sm text-slate-700 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] backdrop-blur-md transition-all hover:border-slate-300/90 hover:bg-white/95 focus:border-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-200/80 disabled:cursor-not-allowed disabled:opacity-50',
          className
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
        aria-hidden="true"
      />
    </div>
  )
}
