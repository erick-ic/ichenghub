'use client';

import {
  Download,
  Copy,
  Check,
  AlertCircle,
  AlertTriangle,
  Barcode as BarcodeIcon,
} from 'lucide-react';
import { useTranslations, useLocale } from 'next-intl';
import {
  getFormatMeta,
  type BarcodeFormat,
  type BarcodeRenderResult,
} from '@/lib/barcode/barcode-service';

interface BarcodePreviewPanelProps {
  result: BarcodeRenderResult | null;
  format: BarcodeFormat;
  isEmpty: boolean;
  isInvalid: boolean;
  lowContrast: boolean;
  downloading?: boolean;
  exportError?: string | null;
  copied: boolean;
  copyError: boolean;
  onDownloadPng: () => void;
  onDownloadSvg: () => void;
  onCopyPng: () => void;
}

export default function BarcodePreviewPanel({
  result,
  format,
  isEmpty,
  isInvalid,
  lowContrast,
  downloading = false,
  exportError,
  copied,
  copyError,
  onDownloadPng,
  onDownloadSvg,
  onCopyPng,
}: BarcodePreviewPanelProps) {
  const t = useTranslations('Barcode');
  const locale = useLocale();
  const isEn = locale === 'en';
  const formatMeta = getFormatMeta(format);
  const canExport = result !== null && !isInvalid && !isEmpty;

  const formatNotes = [
    { name: 'CODE128', desc: t('formatNotes.code128') },
    { name: 'CODE39', desc: t('formatNotes.code39') },
    { name: 'EAN-13', desc: t('formatNotes.ean13') },
    { name: 'UPC-A', desc: t('formatNotes.upc') },
    { name: 'ITF-14', desc: t('formatNotes.itf14') },
  ];

  return (
    <div className="flex h-full flex-col gap-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-zinc-900">{t('preview.title')}</h2>
          <p className="text-xs text-zinc-500 mt-0.5">{t('preview.subtitle')}</p>
        </div>
        {result && (
          <span className="rounded-lg bg-zinc-100 px-2.5 py-1 text-[11px] font-mono text-zinc-600 shrink-0">
            {formatMeta.label} · {result.width}×{result.height}px
          </span>
        )}
      </div>

      {/* Preview stage: compact height so actions & notes stay above the fold */}
      <div className="flex flex-1 min-h-[180px] items-center justify-center rounded-xl border border-gray-100 bg-gray-50/70 px-4 py-5 overflow-x-auto">
        {canExport ? (
          <div
            className="flex max-w-full items-center justify-center rounded-lg border border-gray-200/80 bg-white p-3 shadow-xs [&>svg]:max-w-full [&>svg]:h-auto [&>svg]:block"
            dangerouslySetInnerHTML={{ __html: result.svgString }}
          />
        ) : (
          <div className="flex flex-col items-center gap-2.5 text-center px-4">
            <BarcodeIcon className="w-12 h-12 text-gray-300" strokeWidth={1.25} />
            <p className="text-[13px] text-gray-400">
              {isEmpty ? t('preview.empty') : t('preview.invalidPlaceholder')}
            </p>
          </div>
        )}
      </div>

      {/* Validation error */}
      {isInvalid && !isEmpty && (
        <div className="flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 p-3 text-[13px] text-red-600">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <div className="space-y-0.5">
            <p className="font-medium">{t('errors.invalidFormat', { format: formatMeta.label })}</p>
            <p className="text-xs text-red-500">
              {isEn ? formatMeta.ruleEn : formatMeta.ruleZh}
            </p>
          </div>
        </div>
      )}

      {/* Low contrast warning */}
      {canExport && lowContrast && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200/80 bg-amber-50/80 p-3 text-xs text-amber-800">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-600" />
          <span>{t('warnings.lowContrast')}</span>
        </div>
      )}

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

      {/* Action buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={onDownloadPng}
          disabled={!canExport || downloading}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#e52129] px-4 py-2.5 text-[13px] font-medium text-white hover:bg-red-700 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Download className="w-4 h-4" />
          {t('actions.downloadPng')}
        </button>

        <button
          type="button"
          onClick={onDownloadSvg}
          disabled={!canExport}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-[13px] font-medium text-zinc-700 hover:bg-gray-50 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Download className="w-4 h-4" />
          {t('actions.downloadSvg')}
        </button>

        <button
          type="button"
          onClick={onCopyPng}
          disabled={!canExport}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-[13px] font-medium text-zinc-700 hover:bg-gray-50 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {copied ? (
            <>
              <Check className="w-4 h-4 text-emerald-600" />
              <span className="text-emerald-700">{t('actions.copied')}</span>
            </>
          ) : (
            <>
              <Copy className="w-4 h-4" />
              {t('actions.copyImage')}
            </>
          )}
        </button>
      </div>

      {/* Format quick reference */}
      <div className="rounded-xl border border-gray-100 bg-zinc-50/70 p-4 space-y-2">
        <h3 className="text-xs font-semibold text-zinc-800">{t('formatNotes.title')}</h3>
        <ul className="space-y-1.5 text-xs text-zinc-600 leading-relaxed">
          {formatNotes.map((item) => (
            <li key={item.name} className="flex items-start gap-2">
              <span className="w-1 h-1 rounded-full bg-[#e52129] shrink-0 mt-2" />
              <span>
                <strong className="font-semibold text-zinc-800">{item.name}</strong>：{item.desc}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
