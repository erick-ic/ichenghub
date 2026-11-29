'use client'

import * as React from 'react'

interface RuleHintProps {
  text: string
  children: React.ReactNode
  align?: 'left' | 'center' | 'right' | 'mobile-right'
}

/**
 * 统计规则悬浮提示：直接包裹标题文字，鼠标经过或键盘聚焦时立即展示统计口径，不增加额外图标噪音。
 */
export function RuleHint({ text, children, align = 'left' }: RuleHintProps) {
  const alignClass =
    align === 'right'
      ? 'right-0'
      : align === 'mobile-right'
        ? 'right-0 lg:left-0 lg:right-auto'
        : align === 'center'
          ? 'left-1/2 -translate-x-1/2'
          : 'left-0'

  return (
    <span className="group/rule relative inline-flex items-center">
      <span
        tabIndex={0}
        className="cursor-help decoration-slate-300 decoration-dotted underline-offset-4 transition-colors hover:underline focus:outline-none"
      >
        {children}
      </span>
      <span
        role="tooltip"
        className={`pointer-events-none invisible absolute top-full z-50 mt-2 w-[min(15rem,calc(100vw-3rem))] rounded-xl bg-slate-900/95 px-3 py-2 text-left text-xs font-normal leading-relaxed text-slate-100 opacity-0 shadow-lg ring-1 ring-white/10 backdrop-blur-sm transition-all duration-150 group-hover/rule:visible group-hover/rule:opacity-100 group-focus-within/rule:visible group-focus-within/rule:opacity-100 ${alignClass}`}
      >
        {text}
      </span>
    </span>
  )
}
