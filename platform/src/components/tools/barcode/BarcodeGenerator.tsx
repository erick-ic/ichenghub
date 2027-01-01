'use client';

import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { useLocale } from 'next-intl';
import { useDebounce } from 'use-debounce';
import BarcodeConfigPanel from './BarcodeConfigPanel';
import BarcodePreviewPanel from './BarcodePreviewPanel';
import {
  DEFAULT_BARCODE_OPTIONS,
  renderBarcodeSvg,
  downloadBarcodePng,
  downloadBarcodeSvg,
  copyBarcodePngToClipboard,
  getContrastRatio,
  type BarcodeFormat,
  type BarcodeOptions,
  type BarcodeRenderResult,
} from '@/lib/barcode/barcode-service';
import { trackResourceAction } from '@/app/actions/statsActions';
import { ensureLocaleAnalyticsPath } from '@/lib/analytics-path';

const ANALYTICS_PATH = '/barcode';
const INITIAL_VALUE = '123456789012';

interface BarcodeGeneratorProps {
  toolId?: string | null;
}

export default function BarcodeGenerator({ toolId = null }: BarcodeGeneratorProps) {
  const locale = useLocale();
  const isEn = locale === 'en';
  const analyticsPath = ensureLocaleAnalyticsPath(ANALYTICS_PATH, locale);
  const [value, setValue] = useState<string>(INITIAL_VALUE);
  const [options, setOptions] = useState<BarcodeOptions>(DEFAULT_BARCODE_OPTIONS);
  const [result, setResult] = useState<BarcodeRenderResult | null>(null);
  const [isInvalid, setIsInvalid] = useState<boolean>(false);
  const [downloading, setDownloading] = useState<boolean>(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [copyError, setCopyError] = useState<boolean>(false);

  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyingRef = useRef(false);

  // 对文本和滑块输入做轻量防抖，保证拖动滑块流畅且避免多余重绘
  const [debouncedValue] = useDebounce(value, 80);
  const [debouncedOptions] = useDebounce(options, 50);

  useEffect(() => {
    const trimmed = debouncedValue.trim();
    if (!trimmed) {
      setResult(null);
      setIsInvalid(false);
      return;
    }

    const rendered = renderBarcodeSvg(trimmed, debouncedOptions);
    if (rendered) {
      setResult(rendered);
      setIsInvalid(false);
    } else {
      setResult(null);
      setIsInvalid(true);
    }
  }, [debouncedValue, debouncedOptions]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const lowContrast = useMemo(
    () => getContrastRatio(options.background, options.lineColor) < 3,
    [options.background, options.lineColor]
  );

  const handleOptionsChange = useCallback((patch: Partial<BarcodeOptions>) => {
    setOptions((prev) => ({ ...prev, ...patch }));
    setCopyError(false);
    setExportError(null);
  }, []);

  const handleQuickExample = useCallback((format: BarcodeFormat, sample: string) => {
    setOptions((prev) => ({ ...prev, format }));
    setValue(sample);
    setCopyError(false);
    setExportError(null);
  }, []);

  const handleReset = useCallback(() => {
    setOptions((prev) => ({
      ...DEFAULT_BARCODE_OPTIONS,
      format: prev.format,
    }));
    setCopyError(false);
    setExportError(null);
  }, []);

  // 仅在显式导出/复制动作时上报埋点，不在输入或滑块拖动时触发服务端请求
  const handleDownloadPng = useCallback(async () => {
    if (!result || downloading) return;
    setDownloading(true);
    setExportError(null);
    try {
      await downloadBarcodePng(result, options.background, options.format);
      trackResourceAction(toolId, 'TOOL', 'BARCODE_DOWNLOAD_PNG', analyticsPath).catch(() => {});
    } catch {
      setExportError(
        isEn ? 'Failed to export PNG. Please try again.' : '导出 PNG 失败，请重试。'
      );
    } finally {
      setDownloading(false);
    }
  }, [result, downloading, options.background, options.format, toolId, analyticsPath, isEn]);

  const handleDownloadSvg = useCallback(() => {
    if (!result) return;
    downloadBarcodeSvg(result.svgString, options.format);
    trackResourceAction(toolId, 'TOOL', 'BARCODE_DOWNLOAD_SVG', analyticsPath).catch(() => {});
  }, [result, options.format, toolId, analyticsPath]);

  const handleCopyPng = useCallback(async () => {
    if (!result || copyingRef.current) return;
    copyingRef.current = true;
    setCopyError(false);
    try {
      const ok = await copyBarcodePngToClipboard(result, options.background);
      if (!ok) {
        setCopyError(true);
        return;
      }
      setCopied(true);
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
      trackResourceAction(toolId, 'TOOL', 'BARCODE_COPY_PNG', analyticsPath).catch(() => {});
    } catch {
      setCopyError(true);
    } finally {
      copyingRef.current = false;
    }
  }, [result, options.background, toolId, analyticsPath]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
      {/* Left: Configuration */}
      <div className="lg:col-span-6">
        <div className="rounded-2xl border border-gray-100 bg-white p-5 sm:p-6 shadow-sm h-full">
          <BarcodeConfigPanel
            value={value}
            options={options}
            onValueChange={(next) => {
              setValue(next);
              setCopyError(false);
              setExportError(null);
            }}
            onOptionsChange={handleOptionsChange}
            onQuickExample={handleQuickExample}
            onReset={handleReset}
          />
        </div>
      </div>

      {/* Right: Preview & Export */}
      <div className="lg:col-span-6">
        <div className="rounded-2xl border border-gray-100 bg-white/70 backdrop-blur-sm p-5 sm:p-6 shadow-sm h-full">
          <BarcodePreviewPanel
            result={result}
            format={options.format}
            isEmpty={value.trim() === ''}
            isInvalid={isInvalid}
            lowContrast={lowContrast}
            downloading={downloading}
            exportError={exportError}
            copied={copied}
            copyError={copyError}
            onDownloadPng={handleDownloadPng}
            onDownloadSvg={handleDownloadSvg}
            onCopyPng={handleCopyPng}
          />
        </div>
      </div>
    </div>
  );
}
