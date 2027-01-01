'use client';

import { useState, useRef, useEffect, type KeyboardEvent } from 'react';
import {
  RotateCcw,
  ChevronDown,
  SlidersHorizontal,
  Code2,
  Sparkles,
  Trash2,
  Copy,
  Check,
} from 'lucide-react';
import { useTranslations, useLocale } from 'next-intl';
import { copyToClipboard } from '@/lib/copyUtils';
import RangeSlider from '@/components/ui/RangeSlider';
import {
  BACKGROUND_PRESETS,
  CARD_TEMPLATES,
  CARD_THEMES,
  CODE_LANGUAGES,
  DEFAULT_CODECARD_OPTIONS,
  type AspectRatioPreset,
  type CardMode,
  type CardTemplate,
  type CodeCardOptions,
  type CodeLanguage,
  type WindowStyle,
} from '@/lib/codecard/codecard-service';

interface CodeCardConfigPanelProps {
  content: string;
  options: CodeCardOptions;
  onContentChange: (next: string) => void;
  onOptionsChange: (patch: Partial<CodeCardOptions>) => void;
  onModeChange: (mode: CardMode) => void;
  onApplyTemplate: (template: CardTemplate) => void;
  onReset: () => void;
}

const ASPECT_RATIOS: Array<{ id: AspectRatioPreset; labelZh: string; labelEn: string }> = [
  { id: 'auto', labelZh: '自适应', labelEn: 'Auto' },
  { id: '16:9', labelZh: '16:9 博客/X', labelEn: '16:9 Blog/X' },
  { id: '4:3', labelZh: '4:3 演示', labelEn: '4:3 Slide' },
  { id: '3:4', labelZh: '3:4 小红书', labelEn: '3:4 Portrait' },
  { id: '1:1', labelZh: '1:1 方形', labelEn: '1:1 Square' },
];

const WINDOW_STYLES: Array<{ id: WindowStyle; labelZh: string; labelEn: string }> = [
  { id: 'macos', labelZh: 'macOS 彩点', labelEn: 'macOS' },
  { id: 'macos-mono', labelZh: 'macOS 极简灰', labelEn: 'Mono' },
  { id: 'minimal', labelZh: '仅标题栏', labelEn: 'Minimal' },
  { id: 'none', labelZh: '无窗口框', labelEn: 'Frameless' },
];

export default function CodeCardConfigPanel({
  content,
  options,
  onContentChange,
  onOptionsChange,
  onModeChange,
  onApplyTemplate,
  onReset,
}: CodeCardConfigPanelProps) {
  const t = useTranslations('CodeCard');
  const locale = useLocale();
  const isEn = locale === 'en';
  const [styleOpen, setStyleOpen] = useState(false);
  const [textCopied, setTextCopied] = useState(false);
  const [resetPhase, setResetPhase] = useState<'idle' | 'done' | 'fading'>('idle');
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resetFadeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resetDoneTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (resetFadeTimerRef.current) clearTimeout(resetFadeTimerRef.current);
      if (resetDoneTimerRef.current) clearTimeout(resetDoneTimerRef.current);
    };
  }, []);

  const clearResetTimers = () => {
    if (resetFadeTimerRef.current) {
      clearTimeout(resetFadeTimerRef.current);
      resetFadeTimerRef.current = null;
    }
    if (resetDoneTimerRef.current) {
      clearTimeout(resetDoneTimerRef.current);
      resetDoneTimerRef.current = null;
    }
  };

  const handleResetClick = () => {
    onReset();
    clearResetTimers();
    setResetPhase('done');
    resetFadeTimerRef.current = setTimeout(() => {
      setResetPhase('fading');
      resetDoneTimerRef.current = setTimeout(() => {
        setResetPhase('idle');
      }, 300);
    }, 700);
  };

  const handleCopyContent = async () => {
    if (!content) return;
    const ok = await copyToClipboard(content);
    if (ok) {
      setTextCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setTextCopied(false), 2000);
    }
  };

  const modeTemplates = CARD_TEMPLATES.filter((item) => item.mode === options.mode);
  const lineCount = content ? content.split('\n').length : 0;

  const isModified =
    options.theme !== DEFAULT_CODECARD_OPTIONS.theme ||
    options.background !== DEFAULT_CODECARD_OPTIONS.background ||
    options.windowStyle !== DEFAULT_CODECARD_OPTIONS.windowStyle ||
    options.aspectRatio !== DEFAULT_CODECARD_OPTIONS.aspectRatio ||
    options.padding !== DEFAULT_CODECARD_OPTIONS.padding ||
    options.contentPadding !== DEFAULT_CODECARD_OPTIONS.contentPadding ||
    options.cardWidth !== DEFAULT_CODECARD_OPTIONS.cardWidth ||
    options.fontSize !== DEFAULT_CODECARD_OPTIONS.fontSize ||
    options.borderRadius !== DEFAULT_CODECARD_OPTIONS.borderRadius ||
    options.canvasBorderRadius !== DEFAULT_CODECARD_OPTIONS.canvasBorderRadius ||
    (options.mode === 'code' &&
      options.showLineNumbers !== DEFAULT_CODECARD_OPTIONS.showLineNumbers) ||
    options.showBackground !== DEFAULT_CODECARD_OPTIONS.showBackground ||
    options.showWatermark !== DEFAULT_CODECARD_OPTIONS.showWatermark ||
    options.watermarkText !== DEFAULT_CODECARD_OPTIONS.watermarkText ||
    options.highlightLines !== DEFAULT_CODECARD_OPTIONS.highlightLines;

  const showResetDone = resetPhase !== 'idle' && !isModified;
  const resetVisible = resetPhase === 'done' || isModified;

  useEffect(() => {
    if (isModified && resetPhase !== 'idle') {
      clearResetTimers();
      setResetPhase('idle');
    }
  }, [isModified, resetPhase]);

  const handleTextareaKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const next = `${content.slice(0, start)}  ${content.slice(end)}`;
      onContentChange(next);
      requestAnimationFrame(() => {
        target.selectionStart = start + 2;
        target.selectionEnd = start + 2;
      });
    }
  };

  return (
    <div className="flex h-full flex-col gap-4">
      {/* Header */}
      <div>
        <div className="flex items-center justify-between gap-2 min-h-[28px]">
          <h2 className="text-base font-semibold text-zinc-900">{t('config.title')}</h2>
          <button
            type="button"
            onClick={handleResetClick}
            tabIndex={isModified ? 0 : -1}
            aria-hidden={!resetVisible}
            className={[
              'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium active:scale-95 transition-all duration-300 ease-out cursor-pointer shrink-0',
              showResetDone
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 pointer-events-none'
                : 'border-gray-200 bg-white text-zinc-600 hover:border-gray-300 hover:bg-gray-50 hover:text-zinc-900',
              resetVisible
                ? 'opacity-100 translate-x-0 scale-100'
                : 'opacity-0 translate-x-1.5 scale-95 pointer-events-none',
            ].join(' ')}
          >
            {showResetDone ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                {t('config.resetDone')}
              </>
            ) : (
              <>
                <RotateCcw className="w-3.5 h-3.5" />
                {t('config.resetStyle')}
              </>
            )}
          </button>
        </div>
        <p className="text-xs text-zinc-500 mt-0.5">{t('config.subtitle')}</p>
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-zinc-100/90 p-1">
        <button
          type="button"
          onClick={() => onModeChange('code')}
          className={[
            'inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all cursor-pointer',
            options.mode === 'code'
              ? 'bg-white text-[#e52129] shadow-xs'
              : 'text-zinc-600 hover:text-zinc-900',
          ].join(' ')}
        >
          <Code2 className="w-3.5 h-3.5" />
          {t('config.modeCode')}
        </button>
        <button
          type="button"
          onClick={() => onModeChange('prompt')}
          className={[
            'inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all cursor-pointer',
            options.mode === 'prompt'
              ? 'bg-white text-[#e52129] shadow-xs'
              : 'text-zinc-600 hover:text-zinc-900',
          ].join(' ')}
        >
          <Sparkles className="w-3.5 h-3.5" />
          {t('config.modePrompt')}
        </button>
      </div>

      {/* Quick Templates */}
      <div className="space-y-1.5">
        <span className="block text-[13px] font-medium text-zinc-800">
          {t('config.quickTemplates')}
        </span>
        <div className="flex flex-wrap gap-1.5">
          {modeTemplates.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => onApplyTemplate(tpl)}
              className="rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:border-[#e52129]/40 hover:bg-red-50/60 hover:text-[#e52129] transition-colors cursor-pointer"
            >
              {isEn ? tpl.labelEn : tpl.labelZh}
            </button>
          ))}
        </div>
      </div>

      {/* Content Editor */}
      <div className="flex flex-col space-y-1.5">
        <div className="flex items-center justify-between">
          <label htmlFor="codecard-content" className="block text-[13px] font-medium text-zinc-800">
            {options.mode === 'code' ? t('config.codeLabel') : t('config.promptLabel')}
          </label>
          <div className="flex items-center gap-2.5">
            <span className="text-[11px] font-mono text-zinc-400">
              {t('config.linesCount', { count: lineCount })}
            </span>
            {content.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleCopyContent}
                  className={[
                    'inline-flex items-center gap-1 text-[11px] transition-colors cursor-pointer',
                    textCopied ? 'text-emerald-600' : 'text-zinc-400 hover:text-zinc-800',
                  ].join(' ')}
                >
                  {textCopied ? (
                    <>
                      <Check className="w-3 h-3" />
                      {t('config.copied')}
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      {t('config.copy')}
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onContentChange('')}
                  className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-[#e52129] transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  {t('config.clear')}
                </button>
              </>
            )}
          </div>
        </div>
        <textarea
          id="codecard-content"
          value={content}
          onChange={(e) => onContentChange(e.target.value)}
          onKeyDown={handleTextareaKeyDown}
          rows={9}
          spellCheck={false}
          placeholder={
            options.mode === 'code' ? t('config.codePlaceholder') : t('config.promptPlaceholder')
          }
          className="code-editor-input w-full min-h-[180px] resize-y rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-[13px] leading-relaxed font-mono text-zinc-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#e52129]/25 focus:border-[#e52129] transition-all"
        />
      </div>

      {/* Language / Tag & Title */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {options.mode === 'code' ? (
          <div className="space-y-1.5">
            <label htmlFor="codecard-language" className="block text-[13px] font-medium text-zinc-800">
              {t('config.languageLabel')}
            </label>
            <div className="relative">
              <select
                id="codecard-language"
                value={options.language}
                onChange={(e) => onOptionsChange({ language: e.target.value as CodeLanguage })}
                className="w-full h-10 appearance-none rounded-xl border border-gray-200 bg-white pl-3.5 pr-9 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-[#e52129]/25 focus:border-[#e52129] transition-all cursor-pointer"
              >
                {CODE_LANGUAGES.map((lang) => (
                  <option key={lang.id} value={lang.id}>
                    {lang.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400"
              />
            </div>
          </div>
        ) : (
          <div className="space-y-1.5">
            <label htmlFor="codecard-tag" className="block text-[13px] font-medium text-zinc-800">
              {t('config.promptTagLabel')}
            </label>
            <input
              id="codecard-tag"
              type="text"
              value={options.promptTag}
              onChange={(e) => onOptionsChange({ promptTag: e.target.value })}
              placeholder="System Prompt"
              maxLength={24}
              className="w-full h-10 rounded-xl border border-gray-200 bg-white px-3.5 text-sm text-zinc-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#e52129]/25 focus:border-[#e52129] transition-all"
            />
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="codecard-title" className="block text-[13px] font-medium text-zinc-800">
            {t('config.windowTitleLabel')}
          </label>
          <input
            id="codecard-title"
            type="text"
            value={options.title}
            onChange={(e) => onOptionsChange({ title: e.target.value })}
            placeholder={options.mode === 'code' ? 'index.ts' : 'my-prompt.md'}
            maxLength={48}
            className="w-full h-10 rounded-xl border border-gray-200 bg-white px-3.5 text-sm text-zinc-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#e52129]/25 focus:border-[#e52129] transition-all"
          />
        </div>
      </div>

      {/* Background Gradients */}
      <div className="space-y-2">
        <span className="block text-[13px] font-medium text-zinc-800">
          {t('config.backgroundLabel')}
        </span>
        <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
          {BACKGROUND_PRESETS.map((bg) => {
            const active = options.background === bg.id;
            const label = isEn ? bg.labelEn : bg.labelZh;
            return (
              <button
                key={bg.id}
                type="button"
                title={label}
                aria-label={label}
                onClick={() =>
                  onOptionsChange({
                    background: bg.id,
                    ...(bg.id !== 'transparent' ? { showBackground: true } : {}),
                  })
                }
                className={[
                  'group relative h-9 w-full rounded-xl border transition-[border-color,box-shadow] duration-150 cursor-pointer overflow-hidden',
                  active
                    ? 'border-[#e52129] ring-2 ring-[#e52129]/30'
                    : 'border-gray-200 hover:border-gray-400',
                ].join(' ')}
                style={{ background: bg.cssPreview }}
              />
            );
          })}
        </div>
      </div>

      {/* Card Theme */}
      <div className="space-y-2">
        <span className="block text-[13px] font-medium text-zinc-800">
          {t('config.themeLabel')}
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {CARD_THEMES.map((theme) => {
            const active = options.theme === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => onOptionsChange({ theme: theme.id })}
                className={[
                  'flex items-center justify-center rounded-xl border px-3 py-2 text-center transition-all cursor-pointer',
                  active
                    ? 'border-[#e52129]/50 bg-red-50/70 text-[#e52129] ring-1 ring-[#e52129]/20'
                    : 'border-gray-200 bg-white text-zinc-700 hover:border-gray-300 hover:bg-gray-50/80',
                ].join(' ')}
              >
                <span className="text-xs font-medium truncate">{theme.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Collapsible Appearance & Layout */}
      <div className="rounded-xl border border-gray-200/80 bg-zinc-50/50 overflow-hidden">
        <button
          type="button"
          aria-expanded={styleOpen}
          onClick={() => setStyleOpen((prev) => !prev)}
          className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-zinc-100/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2 min-w-0">
            <SlidersHorizontal className="w-4 h-4 text-[#e52129] shrink-0" />
            <span className="text-[13px] font-medium text-zinc-800 truncate">
              {t('config.appearanceTitle')}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {!styleOpen && (
              <span className="text-xs text-zinc-400 font-mono whitespace-nowrap hidden sm:inline">
                {options.aspectRatio} · {options.fontSize}px · {options.padding}px
              </span>
            )}
            <ChevronDown
              className={[
                'w-4 h-4 text-zinc-400 shrink-0 transition-transform duration-200',
                styleOpen ? 'rotate-180' : '',
              ].join(' ')}
            />
          </div>
        </button>

        <div
          aria-hidden={!styleOpen}
          className={[
            'grid transition-[grid-template-rows,opacity] duration-200 ease-out',
            styleOpen ? 'grid-rows-[1fr] opacity-100 visible' : 'grid-rows-[0fr] opacity-0 invisible',
          ].join(' ')}
        >
          <div className="overflow-hidden">
          <div className="border-t border-gray-200/70 bg-white px-3.5 py-4 space-y-4">
            {/* Aspect Ratio */}
            <div className="space-y-1.5">
              <span className="block text-[13px] font-medium text-zinc-800">
                {t('config.aspectRatio')}
              </span>
              <div className="flex flex-wrap sm:flex-nowrap w-full gap-1.5">
                {ASPECT_RATIOS.map((ar) => {
                  const active = options.aspectRatio === ar.id;
                  return (
                    <button
                      key={ar.id}
                      type="button"
                      onClick={() => onOptionsChange({ aspectRatio: ar.id })}
                      className={[
                        'flex-auto rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors cursor-pointer text-center whitespace-nowrap',
                        active
                          ? 'border-[#e52129]/40 bg-red-50/80 text-[#e52129]'
                          : 'border-gray-200 bg-white text-zinc-700 hover:bg-gray-50',
                      ].join(' ')}
                    >
                      {isEn ? ar.labelEn : ar.labelZh}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Window Style */}
            <div className="space-y-1.5">
              <span className="block text-[13px] font-medium text-zinc-800">
                {t('config.windowStyle')}
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {WINDOW_STYLES.map((ws) => {
                  const active = options.windowStyle === ws.id;
                  return (
                    <button
                      key={ws.id}
                      type="button"
                      onClick={() => onOptionsChange({ windowStyle: ws.id })}
                      className={[
                        'rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors cursor-pointer text-center',
                        active
                          ? 'border-[#e52129]/40 bg-red-50/80 text-[#e52129]'
                          : 'border-gray-200 bg-white text-zinc-700 hover:bg-gray-50',
                      ].join(' ')}
                    >
                      {isEn ? ws.labelEn : ws.labelZh}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sliders */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3.5 pt-2 border-t border-gray-100">
              <SliderField
                id="codecard-padding"
                label={t('config.padding')}
                valueText={`${options.padding}px`}
                min={0}
                max={96}
                step={4}
                value={options.padding}
                recommendedValue={DEFAULT_CODECARD_OPTIONS.padding}
                recommendedTitle={isEn ? `Recommended: ${DEFAULT_CODECARD_OPTIONS.padding}px (double-click to reset)` : `推荐值：${DEFAULT_CODECARD_OPTIONS.padding}px（双击滑块快速恢复）`}
                disabled={!options.showBackground}
                onChange={(v) => onOptionsChange({ padding: v })}
              />
              <SliderField
                id="codecard-canvas-radius"
                label={t('config.canvasBorderRadius')}
                valueText={`${options.canvasBorderRadius}px`}
                min={0}
                max={32}
                step={2}
                value={options.canvasBorderRadius}
                recommendedValue={DEFAULT_CODECARD_OPTIONS.canvasBorderRadius}
                recommendedTitle={isEn ? `Recommended: ${DEFAULT_CODECARD_OPTIONS.canvasBorderRadius}px (double-click to reset)` : `推荐值：${DEFAULT_CODECARD_OPTIONS.canvasBorderRadius}px（双击滑块快速恢复）`}
                disabled={!options.showBackground || options.background === 'transparent'}
                onChange={(v) => onOptionsChange({ canvasBorderRadius: v })}
              />
              <SliderField
                id="codecard-width"
                label={t('config.cardWidth')}
                valueText={`${options.cardWidth}px`}
                min={360}
                max={960}
                step={20}
                value={options.cardWidth}
                recommendedValue={DEFAULT_CODECARD_OPTIONS.cardWidth}
                recommendedTitle={isEn ? `Recommended: ${DEFAULT_CODECARD_OPTIONS.cardWidth}px (double-click to reset)` : `推荐值：${DEFAULT_CODECARD_OPTIONS.cardWidth}px（双击滑块快速恢复）`}
                onChange={(v) => onOptionsChange({ cardWidth: v })}
              />
              <SliderField
                id="codecard-radius"
                label={t('config.borderRadius')}
                valueText={`${options.borderRadius}px`}
                min={0}
                max={28}
                step={2}
                value={options.borderRadius}
                recommendedValue={DEFAULT_CODECARD_OPTIONS.borderRadius}
                recommendedTitle={isEn ? `Recommended: ${DEFAULT_CODECARD_OPTIONS.borderRadius}px (double-click to reset)` : `推荐值：${DEFAULT_CODECARD_OPTIONS.borderRadius}px（双击滑块快速恢复）`}
                onChange={(v) => onOptionsChange({ borderRadius: v })}
              />
              <SliderField
                id="codecard-content-padding"
                label={t('config.contentPadding')}
                valueText={`${options.contentPadding}px`}
                min={8}
                max={48}
                step={2}
                value={options.contentPadding}
                recommendedValue={DEFAULT_CODECARD_OPTIONS.contentPadding}
                recommendedTitle={isEn ? `Recommended: ${DEFAULT_CODECARD_OPTIONS.contentPadding}px (double-click to reset)` : `推荐值：${DEFAULT_CODECARD_OPTIONS.contentPadding}px（双击滑块快速恢复）`}
                onChange={(v) => onOptionsChange({ contentPadding: v })}
              />
              <SliderField
                id="codecard-fontsize"
                label={t('config.fontSize')}
                valueText={`${options.fontSize}px`}
                min={12}
                max={22}
                step={1}
                value={options.fontSize}
                recommendedValue={DEFAULT_CODECARD_OPTIONS.fontSize}
                recommendedTitle={isEn ? `Recommended: ${DEFAULT_CODECARD_OPTIONS.fontSize}px (double-click to reset)` : `推荐值：${DEFAULT_CODECARD_OPTIONS.fontSize}px（双击滑块快速恢复）`}
                onChange={(v) => onOptionsChange({ fontSize: v })}
              />
            </div>

            {/* Highlight Lines */}
            <div className="space-y-1.5 pt-2 border-t border-gray-100">
              <label htmlFor="codecard-highlight" className="block text-[13px] font-medium text-zinc-800">
                {t('config.highlightLines')}
              </label>
              <input
                id="codecard-highlight"
                type="text"
                value={options.highlightLines}
                onChange={(e) => onOptionsChange({ highlightLines: e.target.value })}
                placeholder={t('config.highlightPlaceholder')}
                className="w-full h-9 rounded-xl border border-gray-200 bg-white px-3 text-xs font-mono text-zinc-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#e52129]/25 focus:border-[#e52129] transition-all"
              />
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                {t('config.highlightHint')}
              </p>
            </div>

            {/* Toggles */}
            <div className="space-y-3 pt-2 border-t border-gray-100">
              {options.mode === 'code' && (
                <ToggleRow
                  id="codecard-line-numbers"
                  label={t('config.showLineNumbers')}
                  checked={options.showLineNumbers}
                  onChange={(v) => onOptionsChange({ showLineNumbers: v })}
                />
              )}
              <ToggleRow
                id="codecard-show-bg"
                label={t('config.showBackground')}
                checked={options.showBackground}
                onChange={(v) => onOptionsChange({ showBackground: v })}
              />
              <ToggleRow
                id="codecard-show-watermark"
                label={t('config.showWatermark')}
                checked={options.showWatermark}
                onChange={(v) => onOptionsChange({ showWatermark: v })}
              />
              {options.showWatermark && (
                <input
                  id="codecard-watermark-text"
                  type="text"
                  value={options.watermarkText}
                  onChange={(e) => onOptionsChange({ watermarkText: e.target.value })}
                  placeholder="ichenghub.cn / @yourhandle"
                  maxLength={40}
                  className="w-full h-9 rounded-xl border border-gray-200 bg-white px-3 text-xs text-zinc-800 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#e52129]/25 focus:border-[#e52129] transition-all"
                />
              )}
            </div>
          </div>
          </div>
        </div>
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

interface ToggleRowProps {
  id: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function ToggleRow({ id, label, checked, onChange }: ToggleRowProps) {
  return (
    <div className="flex items-center justify-between">
      <label htmlFor={id} className="text-[13px] font-medium text-zinc-800 cursor-pointer">
        {label}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={[
          'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e52129]/30',
          checked ? 'bg-[#e52129]' : 'bg-gray-200',
        ].join(' ')}
      >
        <span
          className={[
            'pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ease-out',
            checked ? 'translate-x-5' : 'translate-x-0',
          ].join(' ')}
        />
      </button>
    </div>
  );
}
