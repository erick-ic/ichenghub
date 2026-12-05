'use client';

import type { ChangeEvent } from 'react';
import { cn } from '@/lib/utils';

export interface RangeSliderProps {
  id?: string;
  ariaLabel?: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  recommendedValue?: number;
  recommendedTitle?: string;
  disabled?: boolean;
  className?: string;
  onChange: (value: number) => void;
}

export default function RangeSlider({
  id,
  ariaLabel,
  min,
  max,
  step = 1,
  value,
  recommendedValue,
  recommendedTitle,
  disabled = false,
  className,
  onChange,
}: RangeSliderProps) {
  const span = max - min;
  const clampRatio = (v: number) => (span > 0 ? Math.min(1, Math.max(0, (v - min) / span)) : 0);

  const valueRatio = clampRatio(value);
  const hasRecommended =
    typeof recommendedValue === 'number' &&
    recommendedValue >= min &&
    recommendedValue <= max;
  const recRatio = hasRecommended ? clampRatio(recommendedValue) : 0;
  const isNearRecommended =
    hasRecommended && Math.abs(valueRatio - recRatio) < 0.06;

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    onChange(Number(e.target.value));
  };

  return (
    <div className={cn('relative flex items-center h-5 select-none', className)}>
      {/* Custom Track Background & Filled Progress */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-1.5 rounded-full bg-zinc-200 overflow-hidden"
      >
        <div
          className={cn(
            'h-full rounded-full transition-[background-color] duration-150',
            disabled ? 'bg-zinc-300' : 'bg-[#e52129]'
          )}
          style={{ width: `calc(8px + (100% - 16px) * ${valueRatio})` }}
        />
      </div>

      {/* Recommended Value Tick Marker (unified vertical capsule tick across all sliders) */}
      {hasRecommended && (
        <span
          aria-hidden="true"
          style={{ left: `calc(8px + (100% - 16px) * ${recRatio})` }}
          className={cn(
            'pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 block w-[3px] h-2.5 rounded-full ring-1 ring-white transition-opacity duration-150',
            disabled ? 'bg-zinc-300' : 'bg-[#e52129]/75',
            isNearRecommended && 'opacity-0'
          )}
        />
      )}

      {/* Native Accessible Range Input (double-click snaps to recommended value) */}
      <input
        id={id}
        type="range"
        aria-label={ariaLabel}
        title={recommendedTitle}
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={handleChange}
        onDoubleClick={() => {
          if (!disabled && hasRecommended) {
            onChange(recommendedValue);
          }
        }}
        className="icheng-range relative z-20 w-full h-5 cursor-pointer disabled:cursor-not-allowed"
      />
    </div>
  );
}
