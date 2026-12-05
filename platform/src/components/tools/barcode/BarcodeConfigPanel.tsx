'use client';

import { useState } from 'react';
import { RotateCcw, ChevronDown, SlidersHorizontal } from 'lucide-react';
import { useTranslations, useLocale } from 'next-intl';
import RangeSlider from '@/components/ui/RangeSlider';
import {
  BARCODE_FORMATS,
  DEFAULT_BARCODE_OPTIONS,
  getFormatMeta,
  type BarcodeFormat,
  type BarcodeOptions,
} from '@/lib/barcode/barcode-service';

interface BarcodeConfigPanelProps {
  value: string;
  options: BarcodeOptions;
  onValueChange: (next: string) => void;
  onOptionsChange: (patch: Partial<BarcodeOptions>) => void;
  onQuickExample: (format: BarcodeFormat, sample: string) => void;
  onReset: () => void;
}

export default function BarcodeConfigPanel({
  value,
  options,
  onValueChange,
  onOptionsChange,
  onQuickExample,
  onReset,
}: BarcodeConfigPanelProps) {
  const t = useTranslations('Barcode');
  const locale = useLocale();
  const isEn = locale === 'en';
  const [styleOpen, setStyleOpen] = useState(false);

  const currentMeta = getFormatMeta(options.format);
  const quickExamples = BARCODE_FORMATS.filter((item) => item.quickExample);

  const isModified =
    options.width !== DEFAULT_BARCODE_OPTIONS.width ||
    options.height !== DEFAULT_BARCODE_OPTIONS.height ||
    options.displayValue !== DEFAULT_BARCODE_OPTIONS.displayValue ||
    options.fontSize !== DEFAULT_BARCODE_OPTIONS.fontSize ||
    options.margin !== DEFAULT_BARCODE_OPTIONS.margin ||
    options.background !== DEFAULT_BARCODE_OPTIONS.background ||
    options.lineColor !== DEFAULT_BARCODE_OPTIONS.lineColor;

  return (
    <div className="flex h-full flex-col gap-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-zinc-900">{t('config.title')}</h2>
          <p className="text-xs text-zinc-500 mt-0.5">{t('config.subtitle')}</p>
        </div>
        {isModified && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:bg-gray-50 hover:text-zinc-900 transition-colors cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {t('config.resetStyle')}
          </button>
        )}
      </div>

      {/* Text input */}
      <div className="flex flex-1 flex-col space-y-1.5">
        <label htmlFor="barcode-input" className="block text-[13px] font-medium text-zinc-800">
          {t('config.textLabel')}
        </label>
        <textarea
          id="barcode-input"
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
          rows={3}
          spellCheck={false}
          placeholder={t('config.textPlaceholder')}
          className="w-full flex-1 min-h-[88px] resize-y rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm font-mono text-zinc-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#e52129]/25 focus:border-[#e52129] transition-all"
        />
        <p className="text-xs text-zinc-500">
          {isEn ? currentMeta.ruleEn : currentMeta.ruleZh}
        </p>
      </div>

      {/* Format select */}
      <div className="space-y-1.5">
        <label htmlFor="barcode-format" className="block text-[13px] font-medium text-zinc-800">
          {t('config.formatLabel')}
        </label>
        <div className="relative">
          <select
            id="barcode-format"
            value={options.format}
            onChange={(e) => onOptionsChange({ format: e.target.value as BarcodeFormat })}
            className="w-full h-10 appearance-none rounded-xl border border-gray-200 bg-white pl-3.5 pr-10 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-[#e52129]/25 focus:border-[#e52129] transition-all cursor-pointer"
          >
            {BARCODE_FORMATS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
          <ChevronDown
            aria-hidden="true"
            className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400"
          />
        </div>
      </div>

      {/* Quick examples */}
      <div className="space-y-1.5">
        <span className="block text-[13px] font-medium text-zinc-800">
          {t('config.quickExamples')}
        </span>
        <div className="flex flex-wrap gap-2">
          {quickExamples.map((item) => {
            const active = options.format === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onQuickExample(item.id, item.sample)}
                className={[
                  'rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                  active
                    ? 'border-[#e52129]/40 bg-red-50/80 text-[#e52129]'
                    : 'border-gray-200 bg-white text-zinc-700 hover:border-gray-300 hover:bg-gray-50',
                ].join(' ')}
              >
                {item.id}
              </button>
            );
          })}
        </div>
      </div>

      {/* Collapsible appearance & style settings */}
      <div className="rounded-xl border border-gray-200/80 bg-zinc-50/50 overflow-hidden">
        <button
          type="button"
          aria-expanded={styleOpen}
          onClick={() => setStyleOpen((prev) => !prev)}
          className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-zinc-100/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2 min-w-0">
            <SlidersHorizontal className="w-4 h-4 text-[#e52129] shrink-0" />
            <div className="min-w-0">
              <span className="text-[13px] font-medium text-zinc-800">
                {t('config.appearanceTitle')}
              </span>
              {!styleOpen && (
                <span className="ml-2 text-xs text-zinc-400 font-mono hidden sm:inline">
                  {options.width}px · {options.height}px · {options.margin}px
                </span>
              )}
            </div>
          </div>
          <ChevronDown
            className={[
              'w-4 h-4 text-zinc-400 shrink-0 transition-transform duration-200',
              styleOpen ? 'rotate-180' : '',
            ].join(' ')}
          />
        </button>

        {styleOpen && (
          <div className="border-t border-gray-200/70 bg-white px-3.5 py-4 space-y-4">
            {/* 2-column compact sliders */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3.5">
              <SliderField
                id="barcode-width"
                label={t('config.lineWidth')}
                valueText={`${options.width}px`}
                min={1}
                max={4}
                step={0.5}
                value={options.width}
                recommendedValue={DEFAULT_BARCODE_OPTIONS.width}
                recommendedTitle={isEn ? `Recommended: ${DEFAULT_BARCODE_OPTIONS.width}px (double-click to reset)` : `推荐值：${DEFAULT_BARCODE_OPTIONS.width}px（双击滑块快速恢复）`}
                onChange={(v) => onOptionsChange({ width: v })}
              />

              <SliderField
                id="barcode-height"
                label={t('config.height')}
                valueText={`${options.height}px`}
                min={40}
                max={200}
                step={5}
                value={options.height}
                recommendedValue={DEFAULT_BARCODE_OPTIONS.height}
                recommendedTitle={isEn ? `Recommended: ${DEFAULT_BARCODE_OPTIONS.height}px (double-click to reset)` : `推荐值：${DEFAULT_BARCODE_OPTIONS.height}px（双击滑块快速恢复）`}
                onChange={(v) => onOptionsChange({ height: v })}
              />

              <SliderField
                id="barcode-font-size"
                label={t('config.fontSize')}
                valueText={`${options.fontSize}px`}
                min={10}
                max={36}
                step={1}
                value={options.fontSize}
                recommendedValue={DEFAULT_BARCODE_OPTIONS.fontSize}
                recommendedTitle={isEn ? `Recommended: ${DEFAULT_BARCODE_OPTIONS.fontSize}px (double-click to reset)` : `推荐值：${DEFAULT_BARCODE_OPTIONS.fontSize}px（双击滑块快速恢复）`}
                disabled={!options.displayValue}
                onChange={(v) => onOptionsChange({ fontSize: v })}
              />

              <SliderField
                id="barcode-margin"
                label={t('config.margin')}
                valueText={`${options.margin}px`}
                min={0}
                max={40}
                step={2}
                value={options.margin}
                recommendedValue={DEFAULT_BARCODE_OPTIONS.margin}
                recommendedTitle={isEn ? `Recommended: ${DEFAULT_BARCODE_OPTIONS.margin}px (double-click to reset)` : `推荐值：${DEFAULT_BARCODE_OPTIONS.margin}px（双击滑块快速恢复）`}
                onChange={(v) => onOptionsChange({ margin: v })}
              />
            </div>

            {/* Display text toggle */}
            <div className="flex items-center justify-between pt-3 border-t border-gray-100">
              <label
                htmlFor="barcode-display-value"
                className="text-[13px] font-medium text-zinc-800 cursor-pointer"
              >
                {t('config.displayValue')}
              </label>
              <button
                id="barcode-display-value"
                type="button"
                role="switch"
                aria-checked={options.displayValue}
                onClick={() => onOptionsChange({ displayValue: !options.displayValue })}
                className={[
                  'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e52129]/30',
                  options.displayValue ? 'bg-[#e52129]' : 'bg-gray-200',
                ].join(' ')}
              >
                <span
                  className={[
                    'pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform',
                    options.displayValue ? 'translate-x-5' : 'translate-x-0',
                  ].join(' ')}
                />
              </button>
            </div>

            {/* Colors */}
            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-gray-100">
              <ColorField
                id="barcode-bg-color"
                label={t('config.backgroundColor')}
                value={options.background}
                onChange={(hex) => onOptionsChange({ background: hex })}
              />
              <ColorField
                id="barcode-line-color"
                label={t('config.lineColor')}
                value={options.lineColor}
                onChange={(hex) => onOptionsChange({ lineColor: hex })}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface SliderFieldProps {
  id: string;
  label: string;
  valueText: string;
  min: number;
  max: number;
  step: number;
  value: number;
  recommendedValue?: number;
  recommendedTitle?: string;
  disabled?: boolean;
  onChange: (value: number) => void;
}

function SliderField({
  id,
  label,
  valueText,
  min,
  max,
  step,
  value,
  recommendedValue,
  recommendedTitle,
  disabled = false,
  onChange,
}: SliderFieldProps) {
  return (
    <div className={disabled ? 'opacity-50' : ''}>
      <div className="flex items-center justify-between mb-1.5">
        <label htmlFor={id} className="text-[13px] font-medium text-zinc-800">
          {label}
        </label>
        <span className="rounded-md bg-gray-100 px-2 py-0.5 text-xs font-mono text-zinc-700">
          {valueText}
        </span>
      </div>
      <RangeSlider
        id={id}
        min={min}
        max={max}
        step={step}
        value={value}
        recommendedValue={recommendedValue}
        recommendedTitle={recommendedTitle}
        disabled={disabled}
        onChange={onChange}
      />
    </div>
  );
}

interface ColorFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (hex: string) => void;
}

function ColorField({ id, label, value, onChange }: ColorFieldProps) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-[13px] font-medium text-zinc-800">
        {label}
      </label>
      <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-2.5 py-1.5">
        <input
          id={id}
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-7 w-10 shrink-0 cursor-pointer rounded-md border border-gray-200 bg-transparent p-0.5"
        />
        <span className="text-xs font-mono uppercase text-zinc-600 select-all truncate">
          {value}
        </span>
      </div>
    </div>
  );
}
