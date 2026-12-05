'use client';

import { useState } from 'react';
import {
  Sparkles,
  SlidersHorizontal,
  AlertTriangle,
  ShieldCheck,
  Repeat,
  Wand2,
  X,
  ChevronDown,
  RefreshCw,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import RangeSlider from '@/components/ui/RangeSlider';
import {
  formatBytes,
  GIF_PRESETS,
  MAX_CLIP_DURATION_SEC,
  MAX_OUTPUT_FPS,
  MAX_OUTPUT_WIDTH,
  MAX_TOTAL_FRAMES,
  MIN_OUTPUT_FPS,
  MIN_OUTPUT_WIDTH,
  type GifColorDepth,
  type GifEstimate,
  type GifPlayMode,
  type GifPresetId,
  type VideoMetadata,
  type VideoToGifOptions,
  type VideoToGifProgress,
} from '@/lib/videogif/types';

interface VideoToGifConfigPanelProps {
  metadata: VideoMetadata | null;
  options: VideoToGifOptions;
  estimate: GifEstimate | null;
  isConverting: boolean;
  progress: VideoToGifProgress | null;
  onChangeOptions: (patch: Partial<VideoToGifOptions>) => void;
  onApplyPreset: (presetId: GifPresetId) => void;
  onConvert: () => void;
  onCancel: () => void;
}

const SPEED_OPTIONS = [0.5, 1, 1.5, 2] as const;
const COLOR_OPTIONS: GifColorDepth[] = [64, 128, 256];
const PLAY_MODES: GifPlayMode[] = ['normal', 'reverse', 'pingpong'];
const PRESET_IDS: GifPresetId[] = ['wechat', 'chat', 'social', 'blog', 'hd', 'screencast'];

export default function VideoToGifConfigPanel({
  metadata,
  options,
  estimate,
  isConverting,
  progress,
  onChangeOptions,
  onApplyPreset,
  onConvert,
  onCancel,
}: VideoToGifConfigPanelProps) {
  const t = useTranslations('VideoToGif');
  const [showAdvanced, setShowAdvanced] = useState(false);

  const disabled = !metadata || isConverting;
  const maxAllowedWidth = metadata
    ? Math.max(MIN_OUTPUT_WIDTH, Math.min(MAX_OUTPUT_WIDTH, metadata.width))
    : MAX_OUTPUT_WIDTH;
  const canGenerate =
    Boolean(metadata) &&
    !isConverting &&
    Boolean(estimate) &&
    !estimate?.exceedsMaxDuration &&
    !estimate?.exceedsMaxFrames;

  const advancedSummary = `${options.speed}x · ${t(`mode_${options.playMode}`)} · ${options.maxColors}${t('colorsUnit')}`;

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm flex flex-col justify-between gap-5 lg:min-h-[450px] lg:sticky lg:top-20">
      <div className="space-y-5">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-[#e52129]" />
          <h2 className="text-sm font-semibold text-zinc-900">{t('settingsTitle')}</h2>
        </div>

      {/* 3x2 Compact Scene Presets */}
      <div className="space-y-1.5">
        <div className="text-xs font-medium text-zinc-600">{t('presetsLabel')}</div>
        <div className="grid grid-cols-3 gap-1.5">
          {PRESET_IDS.map((presetId) => {
            const preset = GIF_PRESETS[presetId];
            const isActive =
              options.width === Math.min(maxAllowedWidth, preset.width) &&
              options.fps === preset.fps &&
              options.maxColors === preset.maxColors &&
              options.dither === preset.dither;
            return (
              <button
                key={presetId}
                type="button"
                disabled={disabled}
                onClick={() => onApplyPreset(presetId)}
                className={`text-left px-2.5 py-1.5 rounded-xl border text-xs transition-all disabled:opacity-50 ${
                  isActive
                    ? 'border-[#e52129] bg-red-50/70 text-zinc-900'
                    : 'border-zinc-200 bg-zinc-50/60 text-zinc-700 hover:border-zinc-300 hover:bg-zinc-100/70'
                }`}
              >
                <div className="font-semibold truncate">{t(`preset_${presetId}`)}</div>
                <div className="text-[10px] text-zinc-500 mt-0.5 tabular-nums">
                  {preset.width}p · {preset.fps}fps
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Core Sliders: Width & FPS */}
      <div className="space-y-3">
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-zinc-700">{t('widthLabel')}</span>
            <span className="font-mono font-semibold text-zinc-900">
              {estimate ? `${estimate.outputWidth} × ${estimate.outputHeight} px` : `${options.width} px`}
            </span>
          </div>
          <RangeSlider
            ariaLabel={t('widthLabel')}
            min={MIN_OUTPUT_WIDTH}
            max={maxAllowedWidth}
            step={16}
            value={Math.min(options.width, maxAllowedWidth)}
            recommendedValue={Math.min(480, maxAllowedWidth)}
            recommendedTitle={t('recommendedHint')}
            disabled={disabled}
            onChange={(val) => onChangeOptions({ width: val })}
          />
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-zinc-700">{t('fpsLabel')}</span>
            <span className="font-mono font-semibold text-zinc-900">{options.fps} fps</span>
          </div>
          <RangeSlider
            ariaLabel={t('fpsLabel')}
            min={MIN_OUTPUT_FPS}
            max={MAX_OUTPUT_FPS}
            step={1}
            value={options.fps}
            recommendedValue={12}
            recommendedTitle={t('recommendedHint')}
            disabled={disabled}
            onChange={(val) => onChangeOptions({ fps: val })}
          />
        </div>
      </div>

      {/* Collapsible Advanced Options */}
      <div className="rounded-xl border border-zinc-200/90 bg-zinc-50/50 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          aria-expanded={showAdvanced}
          className="w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100/70 transition-colors"
        >
          <span>{t('advancedOptions')}</span>
          <div className="flex items-center gap-1.5 min-w-0">
            {!showAdvanced && (
              <span className="text-[11px] text-zinc-400 truncate max-w-[165px]">
                {advancedSummary}
              </span>
            )}
            <ChevronDown
              className={`w-3.5 h-3.5 text-zinc-400 shrink-0 transition-transform duration-200 ${
                showAdvanced ? 'rotate-180' : ''
              }`}
            />
          </div>
        </button>

        {showAdvanced && (
          <div className="px-3 pb-3 pt-2 space-y-3 border-t border-zinc-200/70 bg-white">
            {/* Playback Speed */}
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-zinc-700">{t('speedLabel')}</div>
              <div className="grid grid-cols-4 gap-1.5">
                {SPEED_OPTIONS.map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    disabled={disabled}
                    onClick={() => onChangeOptions({ speed: spd })}
                    className={`py-1 rounded-lg text-xs font-medium border transition-colors disabled:opacity-50 ${
                      options.speed === spd
                        ? 'border-[#e52129] bg-[#e52129] text-white'
                        : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>
            </div>

            {/* Play Mode */}
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-zinc-700">{t('playModeLabel')}</div>
              <div className="grid grid-cols-3 gap-1.5">
                {PLAY_MODES.map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    disabled={disabled}
                    onClick={() => onChangeOptions({ playMode: mode })}
                    className={`py-1 px-2 rounded-lg text-xs font-medium border transition-colors disabled:opacity-50 ${
                      options.playMode === mode
                        ? 'border-[#e52129] bg-red-50 text-[#e52129]'
                        : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                    }`}
                  >
                    {t(`mode_${mode}`)}
                  </button>
                ))}
              </div>
            </div>

            {/* Color Depth */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-zinc-700">{t('colorsLabel')}</span>
                <span className="text-[11px] text-zinc-400">{t('colorsHint')}</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {COLOR_OPTIONS.map((colors) => (
                  <button
                    key={colors}
                    type="button"
                    disabled={disabled}
                    onClick={() => onChangeOptions({ maxColors: colors })}
                    className={`py-1 rounded-lg text-xs font-medium border transition-colors disabled:opacity-50 ${
                      options.maxColors === colors
                        ? 'border-[#e52129] bg-red-50 text-[#e52129]'
                        : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                    }`}
                  >
                    {colors} {t('colorsUnit')}
                  </button>
                ))}
              </div>
            </div>

            {/* Dithering & Loop Toggles */}
            <div className="grid grid-cols-2 gap-1.5 pt-0.5">
              <button
                type="button"
                disabled={disabled}
                onClick={() => onChangeOptions({ dither: !options.dither })}
                className={`flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors disabled:opacity-50 ${
                  options.dither
                    ? 'border-zinc-900 bg-zinc-900 text-white'
                    : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t('ditherLabel')}</span>
              </button>

              <button
                type="button"
                disabled={disabled}
                onClick={() => onChangeOptions({ repeat: options.repeat === 0 ? -1 : 0 })}
                className={`flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors disabled:opacity-50 ${
                  options.repeat === 0
                    ? 'border-zinc-900 bg-zinc-900 text-white'
                    : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                }`}
              >
                <Repeat className="w-3.5 h-3.5" />
                <span>{options.repeat === 0 ? t('loopForever') : t('loopOnce')}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      </div>

      {/* Bottom Estimation / Live Progress & Primary Action */}
      <div className="space-y-3 pt-1">
      {isConverting && progress ? (
        <div className="rounded-xl border border-red-200 bg-red-50/70 px-3 py-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-zinc-900">
              <RefreshCw className="w-3.5 h-3.5 text-[#e52129] animate-spin shrink-0" />
              <span>
                {progress.phase === 'finalizing'
                  ? t('phaseFinalizing')
                  : t('phaseEncoding', {
                      current: progress.currentFrame,
                      total: progress.totalFrames,
                    })}
              </span>
            </span>
            <span className="font-mono font-semibold text-[#e52129]">{progress.percent}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-white overflow-hidden">
            <div
              className="h-full rounded-full bg-[#e52129] transition-all duration-150"
              style={{ width: `${progress.percent}%` }}
            />
          </div>
        </div>
      ) : estimate ? (
        <div
          className={`rounded-xl border px-3 py-2 text-xs space-y-1 ${
            estimate.exceedsMaxDuration || estimate.exceedsMaxFrames
              ? 'border-red-200 bg-red-50/70 text-red-800'
              : estimate.riskLevel === 'high'
                ? 'border-amber-200 bg-amber-50/70 text-amber-900'
                : estimate.riskLevel === 'moderate'
                  ? 'border-amber-200/80 bg-amber-50/40 text-amber-900'
                  : 'border-emerald-200/80 bg-emerald-50/50 text-emerald-900'
          }`}
        >
          <div className="flex items-center justify-between font-medium">
            <span className="inline-flex items-center gap-1.5">
              {estimate.riskLevel === 'safe' && !estimate.exceedsMaxFrames ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
              )}
              {t('estimateTitle')}
            </span>
            <span className="font-mono">
              {estimate.frameCount} {t('framesUnit')} · ~{formatBytes(estimate.estimatedBytes)}
            </span>
          </div>
          {estimate.exceedsMaxDuration ? (
            <p className="text-[11px] leading-snug">
              {t('limitDurationError', { max: MAX_CLIP_DURATION_SEC })}
            </p>
          ) : estimate.exceedsMaxFrames ? (
            <p className="text-[11px] leading-snug">
              {t('limitFramesError', { max: MAX_TOTAL_FRAMES })}
            </p>
          ) : estimate.riskLevel !== 'safe' ? (
            <p className="text-[11px] leading-snug opacity-90">{t('estimateWarning')}</p>
          ) : null}
        </div>
      ) : null}

      {/* Primary Action Button */}
      {isConverting ? (
        <button
          type="button"
          onClick={onCancel}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-semibold transition-colors"
        >
          <X className="w-4 h-4" />
          {t('cancel')}
        </button>
      ) : (
        <button
          type="button"
          disabled={!canGenerate}
          onClick={onConvert}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#e52129] hover:bg-[#c81c23] disabled:bg-zinc-200 disabled:text-zinc-400 text-white text-sm font-semibold shadow-sm transition-colors"
        >
          <Wand2 className="w-4 h-4" />
          {t('generateButton')}
        </button>
      )}
      </div>
    </div>
  );
}
