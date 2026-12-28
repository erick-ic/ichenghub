'use client';

import { useState, useCallback, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import {
  Download,
  Copy,
  Check,
  AlertCircle,
  Code2,
  ArrowRight,
  ImageDown,
  ZoomIn,
  X,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEscapeKey } from '@/hooks/useEscapeKey';
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock';
import type { CodeCardDimensions, ExportScale } from '@/lib/codecard/codecard-service';

interface CodeCardPreviewPanelProps {
  canvasRef: RefObject<HTMLCanvasElement>;
  dimensions: CodeCardDimensions | null;
  scale: ExportScale;
  isEmpty: boolean;
  isTransparentBg: boolean;
  isZeroPadding: boolean;
  exporting: boolean;
  exportError?: string | null;
  copied: boolean;
  copyError: boolean;
  handoffBusy: boolean;
  onScaleChange: (scale: ExportScale) => void;
  onDownloadPng: () => void;
  onDownloadWebp: () => void;
  onDownloadSvg: () => void;
  onCopyPng: () => void;
  onSendToCompress: () => void;
}

const SCALES: ExportScale[] = [1, 2, 3];

export default function CodeCardPreviewPanel({
  canvasRef,
  dimensions,
  scale,
  isEmpty,
  isTransparentBg,
  isZeroPadding,
  exporting,
  exportError,
  copied,
  copyError,
  handoffBusy,
  onScaleChange,
  onDownloadPng,
  onDownloadWebp,
  onDownloadSvg,
  onCopyPng,
  onSendToCompress,
}: CodeCardPreviewPanelProps) {
  const t = useTranslations('CodeCard');
  const canExport = !isEmpty && dimensions !== null && !exporting;
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);

  const closeLightbox = useCallback(() => setLightboxSrc(null), []);
  useEscapeKey(lightboxSrc !== null, closeLightbox);
  useBodyScrollLock(lightboxSrc !== null);

  const handleOpenLightbox = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || isEmpty) return;
    try {
      setLightboxSrc(canvas.toDataURL('image/png'));
    } catch {
      // Ignore canvas serialization error
    }
  }, [canvasRef, isEmpty]);

  return (
    <div className="flex h-full flex-col gap-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-zinc-900">{t('preview.title')}</h2>
          <p className="text-xs text-zinc-500 mt-0.5">{t('preview.subtitle')}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {dimensions && !isEmpty && (
            <span className="rounded-lg bg-zinc-100 px-2.5 py-1 text-[11px] font-mono text-zinc-600">
              {dimensions.exportWidth}×{dimensions.exportHeight}px
            </span>
          )}
          <div
            className="inline-flex items-center rounded-lg border border-gray-200 bg-white p-0.5"
            role="group"
            aria-label={t('preview.scaleLabel')}
          >
            {SCALES.map((s) => (
              <button
                key={s}
                type="button"
                title={t(`preview.scale${s}x` as 'preview.scale1x' | 'preview.scale2x' | 'preview.scale3x')}
                onClick={() => onScaleChange(s)}
                className={[
                  'rounded-md px-2 py-0.5 text-[11px] font-mono font-medium transition-colors cursor-pointer',
                  scale === s
                    ? 'bg-[#e52129] text-white'
                    : 'text-zinc-600 hover:text-zinc-900',
                ].join(' ')}
              >
                {s}x
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Canvas Stage */}
      <div
        className={[
          'group relative flex flex-1 items-center justify-center overflow-auto rounded-xl border transition-[padding,border-color,background-color] duration-200 ease-out',
          isZeroPadding && !isEmpty
            ? 'border-transparent p-0'
            : 'min-h-[340px] border-gray-200/80 p-4 sm:p-5',
        ].join(' ')}
        style={
          isZeroPadding && !isEmpty
            ? undefined
            : isTransparentBg
              ? {
                  backgroundImage:
                    'repeating-conic-gradient(#e4e4e7 0% 25%, #fafafa 0% 50%)',
                  backgroundSize: '16px 16px',
                }
              : {
                  backgroundColor: 'rgba(249, 250, 251, 0.85)',
                }
        }
      >
        <canvas
          ref={canvasRef}
          onClick={handleOpenLightbox}
          title={t('preview.clickToZoom')}
          style={dimensions ? { width: `${dimensions.logicalWidth}px` } : undefined}
          className={[
            'max-w-full h-auto cursor-zoom-in',
            isZeroPadding ? 'shadow-none' : 'shadow-sm',
            isEmpty ? 'hidden' : dimensions ? 'block opacity-100' : 'block opacity-0',
          ].join(' ')}
        />
        {!isEmpty && dimensions && (
          <button
            type="button"
            onClick={handleOpenLightbox}
            aria-label={t('preview.fullscreen')}
            className="pointer-events-none opacity-0 group-hover:opacity-100 group-hover:pointer-events-auto absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-black/65 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-md border border-white/15 shadow-sm transition-opacity duration-150 cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
            {t('preview.fullscreen')}
          </button>
        )}
        {isEmpty && (
          <div className="flex flex-col items-center gap-2.5 text-center px-4">
            <Code2 className="w-12 h-12 text-gray-300" strokeWidth={1.25} />
            <p className="text-[13px] text-gray-400">{t('preview.empty')}</p>
          </div>
        )}
      </div>

      {/* Export error feedback */}
      {exportError && (
        <div className="flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 p-3 text-xs text-red-600">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-500" />
          <span>{exportError}</span>
        </div>
      )}

      {/* Clipboard fallback hint */}
      {copyError && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200/80 bg-amber-50/80 p-3 text-xs text-amber-800">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-amber-600" />
          <span>{t('errors.copyFailed')}</span>
        </div>
      )}

      {/* Primary Action Buttons */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <button
          type="button"
          onClick={onDownloadPng}
          disabled={!canExport}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#e52129] px-3.5 py-2.5 text-[13px] font-medium text-white hover:bg-red-700 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Download className="w-4 h-4 shrink-0" />
          {t('actions.downloadPng')}
        </button>

        <button
          type="button"
          onClick={onDownloadWebp}
          disabled={!canExport}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-[13px] font-medium text-zinc-700 hover:bg-gray-50 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Download className="w-4 h-4 shrink-0" />
          {t('actions.downloadWebp')}
        </button>

        <button
          type="button"
          onClick={onDownloadSvg}
          disabled={!canExport}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-[13px] font-medium text-zinc-700 hover:bg-gray-50 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Download className="w-4 h-4 shrink-0" />
          {t('actions.downloadSvg')}
        </button>

        <button
          type="button"
          onClick={onCopyPng}
          disabled={!canExport}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-[13px] font-medium text-zinc-700 hover:bg-gray-50 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {copied ? (
            <>
              <Check className="w-4 h-4 shrink-0 text-emerald-600" />
              <span className="text-emerald-700">{t('actions.copied')}</span>
            </>
          ) : (
            <>
              <Copy className="w-4 h-4 shrink-0" />
              {t('actions.copyImage')}
            </>
          )}
        </button>
      </div>

      {/* Cross-tool Synergy: Send to Image Compressor */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-gray-200/80 bg-zinc-50/70 px-3.5 py-2.5">
        <div className="flex items-center gap-2.5 text-xs text-zinc-600 min-w-0">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-red-50 text-[#e52129]">
            <ImageDown className="w-4 h-4" />
          </span>
          <span className="leading-snug">{t('synergy.compressHint')}</span>
        </div>
        <button
          type="button"
          onClick={onSendToCompress}
          disabled={!canExport || handoffBusy}
          className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:border-[#e52129]/40 hover:bg-red-50/50 hover:text-[#e52129] transition-colors cursor-pointer shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {t('synergy.sendToCompress')}
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Fullscreen Lightbox Preview Modal (Portal to document.body, matching site-wide image tools) */}
      {typeof document !== 'undefined' &&
        lightboxSrc &&
        createPortal(
          <div
            className="fixed inset-0 bg-black/90 backdrop-blur-sm z-[120] flex items-center justify-center p-4 sm:p-8 touch-manipulation animate-fade-in"
            onClick={closeLightbox}
            role="dialog"
            aria-modal="true"
            aria-label={t('preview.fullscreen')}
          >
            <button
              type="button"
              aria-label={t('preview.closePreview')}
              onClick={(e) => {
                e.stopPropagation();
                closeLightbox();
              }}
              className="fixed top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] z-20 flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white border border-white/15 backdrop-blur-md active:scale-95 hover:bg-black/80 transition-all cursor-pointer touch-manipulation"
            >
              <X className="w-6 h-6" />
            </button>

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxSrc}
              alt={t('preview.fullscreen')}
              className="max-w-full max-h-[82vh] object-contain shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            />

            {dimensions && (
              <div
                className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] flex items-center gap-2 rounded-full bg-black/65 px-3.5 py-1.5 text-xs font-mono text-white/90 border border-white/15 backdrop-blur-md"
                onClick={(e) => e.stopPropagation()}
              >
                <span>
                  {dimensions.exportWidth}×{dimensions.exportHeight}px · {scale}x
                </span>
              </div>
            )}
          </div>,
          document.body
        )}
    </div>
  );
}
