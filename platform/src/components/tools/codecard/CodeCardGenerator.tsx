'use client';

import { useState, useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { useDebounce } from 'use-debounce';
import { useLocale } from 'next-intl';
import { useRouter } from '@/navigation';
import CodeCardConfigPanel from './CodeCardConfigPanel';
import CodeCardPreviewPanel from './CodeCardPreviewPanel';
import {
  CARD_TEMPLATES,
  CODECARD_HANDOFF_STORAGE_KEY,
  DEFAULT_CODECARD_OPTIONS,
  INITIAL_CODECARD_CONTENT,
  copyCardPngToClipboard,
  createCardFileForHandoff,
  downloadCardPng,
  downloadCardSvg,
  downloadCardWebp,
  renderCardToCanvas,
  type CardMode,
  type CardTemplate,
  type CodeCardDimensions,
  type CodeCardDraftHandoff,
  type CodeCardOptions,
} from '@/lib/codecard/codecard-service';
import { saveHandoffFile } from '@/lib/tool-file-handoff';
import { trackResourceAction } from '@/app/actions/statsActions';
import { ensureLocaleAnalyticsPath } from '@/lib/analytics-path';

const ANALYTICS_PATH = '/codecard';
const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

interface CodeCardGeneratorProps {
  toolId?: string | null;
}

export default function CodeCardGenerator({ toolId = null }: CodeCardGeneratorProps) {
  const router = useRouter();
  const locale = useLocale();
  const analyticsPath = ensureLocaleAnalyticsPath(ANALYTICS_PATH, locale);
  const isEn = locale === 'en';
  const [content, setContent] = useState<string>(INITIAL_CODECARD_CONTENT);
  const [options, setOptions] = useState<CodeCardOptions>(DEFAULT_CODECARD_OPTIONS);
  const [dimensions, setDimensions] = useState<CodeCardDimensions | null>(null);
  const [exporting, setExporting] = useState<boolean>(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [copyError, setCopyError] = useState<boolean>(false);
  const [handoffBusy, setHandoffBusy] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const modeDraftsRef = useRef<Partial<Record<CardMode, string>>>({});

  // Consume optional draft handoff from Prompt Detail page (sessionStorage)
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(CODECARD_HANDOFF_STORAGE_KEY);
      if (!raw) return;
      window.sessionStorage.removeItem(CODECARD_HANDOFF_STORAGE_KEY);
      const parsed = JSON.parse(raw) as CodeCardDraftHandoff;
      if (parsed && typeof parsed.content === 'string' && parsed.content.trim()) {
        setContent(parsed.content);
        setOptions((prev) => ({
          ...prev,
          mode: parsed.mode === 'prompt' ? 'prompt' : 'code',
          title: parsed.title || prev.title,
          promptTag: parsed.promptTag || 'System Prompt',
          showLineNumbers: parsed.mode !== 'prompt',
          highlightLines: '',
        }));
      }
    } catch {
      // Ignore malformed storage payload
    }
  }, []);

  const [debouncedContent] = useDebounce(content, 60);

  // 文本输入做 60ms 防抖；首帧使用 layoutEffect 在浏览器绘制前同步上屏，避免刷新时出现 300×150 空白 Canvas 闪烁
  useIsomorphicLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!debouncedContent.trim()) {
      setDimensions(null);
      return;
    }

    const previewDims = renderCardToCanvas(canvas, debouncedContent, options);
    if (previewDims) {
      setDimensions(previewDims);
    }
  }, [debouncedContent, options]);

  // 等待系统/Web 字体就绪后静默补绘一次，避免首屏字体未加载完成导致字符宽度微偏
  useEffect(() => {
    if (typeof document === 'undefined' || !('fonts' in document)) return;
    let active = true;
    document.fonts.ready.then(() => {
      if (!active || !canvasRef.current || !debouncedContent.trim()) return;
      const dims = renderCardToCanvas(canvasRef.current, debouncedContent, options);
      if (dims) setDimensions(dims);
    });
    return () => {
      active = false;
    };
  }, [debouncedContent, options]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleOptionsChange = useCallback((patch: Partial<CodeCardOptions>) => {
    setOptions((prev) => ({ ...prev, ...patch }));
    setCopyError(false);
    setExportError(null);
  }, []);

  const handleModeChange = useCallback(
    (mode: CardMode) => {
      if (options.mode === mode) return;

      // Preserve current mode's draft before switching
      modeDraftsRef.current[options.mode] = content;

      const defaultTpl = CARD_TEMPLATES.find((item) => item.mode === mode);
      const nextTitle = defaultTpl
        ? isEn && defaultTpl.titleEn
          ? defaultTpl.titleEn
          : defaultTpl.title
        : undefined;
      const defaultContent = defaultTpl
        ? isEn && defaultTpl.contentEn
          ? defaultTpl.contentEn
          : defaultTpl.content
        : undefined;

      setOptions((prev) => ({
        ...prev,
        mode,
        title: nextTitle ?? prev.title,
        promptTag: defaultTpl?.promptTag ?? prev.promptTag,
        language: defaultTpl?.language ?? prev.language,
        showLineNumbers: mode === 'code',
        highlightLines: defaultTpl?.highlightLines ?? '',
      }));

      const savedDraft = modeDraftsRef.current[mode];
      if (savedDraft !== undefined) {
        setContent(savedDraft);
      } else {
        const trimmed = content.trim();
        const isDefaultOrEmpty =
          trimmed === '' ||
          content === INITIAL_CODECARD_CONTENT ||
          CARD_TEMPLATES.some(
            (tpl) => content === tpl.content || (tpl.contentEn !== undefined && content === tpl.contentEn)
          );
        if (isDefaultOrEmpty && defaultContent !== undefined) {
          setContent(defaultContent);
        }
      }
      setCopyError(false);
      setExportError(null);
    },
    [options.mode, content, isEn]
  );

  const handleApplyTemplate = useCallback(
    (template: CardTemplate) => {
      const nextContent = isEn && template.contentEn ? template.contentEn : template.content;
      modeDraftsRef.current[template.mode] = nextContent;
      setContent(nextContent);
      setOptions((prev) => ({
        ...prev,
        mode: template.mode,
        language: template.language,
        promptTag: template.promptTag,
        title: isEn && template.titleEn ? template.titleEn : template.title,
        showLineNumbers: template.mode === 'code',
        highlightLines: template.highlightLines ?? '',
      }));
      setCopyError(false);
      setExportError(null);
    },
    [isEn]
  );

  const handleReset = useCallback(() => {
    setOptions((prev) => ({
      ...DEFAULT_CODECARD_OPTIONS,
      mode: prev.mode,
      language: prev.language,
      promptTag: prev.promptTag,
      title: prev.title,
      showLineNumbers: prev.mode === 'code',
    }));
    setCopyError(false);
    setExportError(null);
  }, []);

  const handleDownloadPng = useCallback(async () => {
    if (!content.trim() || exporting) return;
    setExportError(null);
    setExporting(true);
    try {
      await downloadCardPng(content, options);
      trackResourceAction(toolId, 'TOOL', 'CODECARD_DOWNLOAD_PNG', analyticsPath).catch(() => {});
    } catch {
      setExportError(
        isEn ? 'Failed to export PNG. Please try again.' : '导出 PNG 失败，请重试。'
      );
    } finally {
      setExporting(false);
    }
  }, [content, options, exporting, toolId, analyticsPath, isEn]);

  const handleDownloadWebp = useCallback(async () => {
    if (!content.trim() || exporting) return;
    setExportError(null);
    setExporting(true);
    try {
      await downloadCardWebp(content, options);
      trackResourceAction(toolId, 'TOOL', 'CODECARD_DOWNLOAD_WEBP', analyticsPath).catch(() => {});
    } catch {
      setExportError(
        isEn ? 'Failed to export WebP. Please try again.' : '导出 WebP 失败，请重试。'
      );
    } finally {
      setExporting(false);
    }
  }, [content, options, exporting, toolId, analyticsPath, isEn]);

  const handleDownloadSvg = useCallback(() => {
    if (!content.trim()) return;
    downloadCardSvg(content, options);
    trackResourceAction(toolId, 'TOOL', 'CODECARD_DOWNLOAD_SVG', analyticsPath).catch(() => {});
  }, [content, options, toolId, analyticsPath]);

  const handleCopyPng = useCallback(async () => {
    if (!content.trim() || exporting) return;
    setCopyError(false);
    setExporting(true);
    try {
      const ok = await copyCardPngToClipboard(content, options);
      if (!ok) {
        setCopyError(true);
        return;
      }
      setCopied(true);
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
      trackResourceAction(toolId, 'TOOL', 'CODECARD_COPY_PNG', analyticsPath).catch(() => {});
    } catch {
      setCopyError(true);
    } finally {
      setExporting(false);
    }
  }, [content, options, exporting, toolId, analyticsPath]);

  const handleSendToCompress = useCallback(async () => {
    if (!content.trim() || handoffBusy) return;
    setHandoffBusy(true);
    try {
      const file = await createCardFileForHandoff(content, options);
      const handoffId = await saveHandoffFile(file);
      trackResourceAction(toolId, 'TOOL', 'CODECARD_TO_COMPRESS', analyticsPath).catch(() => {});
      router.push(`/imgcompress?handoff=${encodeURIComponent(handoffId)}`);
    } catch {
      // Fallback: navigate without handoff
      router.push('/imgcompress');
    } finally {
      setHandoffBusy(false);
    }
  }, [content, options, handoffBusy, router, toolId, analyticsPath]);

  const isTransparentBg =
    options.showBackground && options.background === 'transparent' && options.padding > 0;
  const isZeroPadding = !options.showBackground || options.padding === 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
      {/* Left: Configuration */}
      <div className="lg:col-span-5">
        <div className="rounded-2xl border border-gray-100 bg-white p-5 sm:p-6 shadow-sm">
          <CodeCardConfigPanel
            content={content}
            options={options}
            onContentChange={(next) => {
              setContent(next);
              setCopyError(false);
              setExportError(null);
            }}
            onOptionsChange={handleOptionsChange}
            onModeChange={handleModeChange}
            onApplyTemplate={handleApplyTemplate}
            onReset={handleReset}
          />
        </div>
      </div>

      {/* Right: Live Preview & Export */}
      <div className="lg:col-span-7 lg:sticky lg:top-24">
        <div className="rounded-2xl border border-gray-100 bg-white/70 backdrop-blur-sm p-5 sm:p-6 shadow-sm">
          <CodeCardPreviewPanel
            canvasRef={canvasRef}
            dimensions={dimensions}
            scale={options.scale}
            isEmpty={content.trim() === ''}
            isTransparentBg={isTransparentBg}
            isZeroPadding={isZeroPadding}
            exporting={exporting}
            exportError={exportError}
            copied={copied}
            copyError={copyError}
            handoffBusy={handoffBusy}
            onScaleChange={(scale) => handleOptionsChange({ scale })}
            onDownloadPng={handleDownloadPng}
            onDownloadWebp={handleDownloadWebp}
            onDownloadSvg={handleDownloadSvg}
            onCopyPng={handleCopyPng}
            onSendToCompress={handleSendToCompress}
          />
        </div>
      </div>
    </div>
  );
}
