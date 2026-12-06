'use client'

import { useEffect, useState, useRef } from 'react'

interface AnimatedNumberProps {
  value: number
  duration?: number
  className?: string
}

export default function AnimatedNumber({ value, duration = 350, className = '' }: AnimatedNumberProps) {
  const safeValue = Math.max(0, Number.isFinite(value) ? value : 0)
  const [displayValue, setDisplayValue] = useState(safeValue)
  const currentValueRef = useRef(safeValue)

  useEffect(() => {
    const startValue = currentValueRef.current
    const endValue = safeValue
    if (startValue === endValue) {
      setDisplayValue(endValue)
      return
    }

    const startTime = performance.now()
    const effectiveDuration = Math.abs(endValue - startValue) <= 1 ? Math.min(duration, 220) : duration
    let rafId = 0

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime
      const progress = Math.min(elapsed / effectiveDuration, 1)

      // 使用缓动函数
      const easeOutExpo = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress)
      const nextValue = Math.max(0, Math.round(startValue + (endValue - startValue) * easeOutExpo))

      currentValueRef.current = nextValue
      setDisplayValue(nextValue)

      if (progress < 1) {
        rafId = requestAnimationFrame(animate)
      } else {
        currentValueRef.current = endValue
        setDisplayValue(endValue)
      }
    }

    rafId = requestAnimationFrame(animate)

    return () => {
      if (rafId) cancelAnimationFrame(rafId)
    }
  }, [safeValue, duration])

  return (
    <span className={`inline-block tabular-nums ${className}`}>
      {displayValue.toLocaleString()}
    </span>
  )
}