'use client'

import { cloneElement, isValidElement, useEffect, useRef, useState, type ReactElement } from 'react'

interface SafeResponsiveContainerProps {
  width?: number | string
  height?: number | string
  children: ReactElement<{ width?: number; height?: number }>
}

/**
 * 基于 ResizeObserver 直接向 Recharts 图表注入实测像素宽高，
 * 避免 Recharts 内置 ResponsiveContainer 首帧初始化 width=-1 / height=-1 触发控制台警告。
 */
export function SafeResponsiveContainer({
  height = '100%',
  children,
}: SafeResponsiveContainerProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null)
  const [size, setSize] = useState<{ width: number; height: number } | null>(null)

  useEffect(() => {
    const el = wrapperRef.current
    if (!el) return

    const updateSize = () => {
      const nextWidth = Math.floor(el.clientWidth)
      const nextHeight = Math.floor(el.clientHeight)
      if (nextWidth > 0 && nextHeight > 0) {
        setSize((prev) =>
          prev && prev.width === nextWidth && prev.height === nextHeight
            ? prev
            : { width: nextWidth, height: nextHeight }
        )
      }
    }

    updateSize()
    if (typeof ResizeObserver === 'undefined') return

    const observer = new ResizeObserver(updateSize)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const styleHeight = typeof height === 'number' ? `${height}px` : height

  return (
    <div ref={wrapperRef} className="w-full min-w-0" style={{ height: styleHeight }}>
      {size && isValidElement(children)
        ? cloneElement(children, { width: size.width, height: size.height })
        : null}
    </div>
  )
}
