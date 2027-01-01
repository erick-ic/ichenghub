'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Upload,
  Download,
  Loader2,
  Trash2,
  ArrowRight,
  ArrowLeftRight,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Image as ImageIcon,
  Plus,
  ChevronDown,
  Palette,
  ZoomIn,
  X,
  Archive,
  ArrowRightLeft,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ImageDown,
} from 'lucide-react';
import { usePathname, useRouter } from '@/navigation';
import { trackResourceAction } from '@/app/actions/statsActions';
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock';
import { useEscapeKey } from '@/hooks/useEscapeKey';
import RangeSlider from '@/components/ui/RangeSlider';
import {
  FORMAT_SPECS,
  findConversionPair,
  type SourceFormatId,
  type TargetFormatId,
} from '@/data/image-conversions';
import {
  convertImageFile,
  detectFileExtension,
  formatFileSize,
  ImageConversionError,
  isHeicFile,
  isSvgFile,
  type ConversionResult,
  type IcoSizeOption,
  type SvgColorCount,
  type SvgOutputMode,
} from '@/lib/image-converter';
import { createZipBlob } from '@/lib/zip-builder';
import { extractIccFromHeic, injectIccIntoJpeg } from '@/lib/heic-icc';
import { consumeHandoffFile, saveHandoffFile } from '@/lib/tool-file-handoff';

const SOURCE_OPTIONS: SourceFormatId[] = ['heic', 'webp', 'svg', 'png', 'jpg', 'avif', 'bmp', 'gif'];
const TARGET_OPTIONS: TargetFormatId[] = ['jpg', 'png', 'webp', 'svg', 'ico', 'avif', 'bmp'];
const DEFAULT_TARGET_FOR_SOURCE: Record<SourceFormatId, TargetFormatId> = {
  heic: 'jpg',
  jpg: 'webp',
  png: 'jpg',
  webp: 'png',
  svg: 'png',
  avif: 'jpg',
  bmp: 'jpg',
  gif: 'png',
};
const SUPPORTED_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'webp',
  'heic',
  'heif',
  'svg',
  'avif',
  'bmp',
  'gif',
]);
const MAX_FILE_SIZE = 30 * 1024 * 1024; // 30 MB
const MAX_BATCH_FILES = 30;

function yieldFrame(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && 'requestAnimationFrame' in window) {
      window.requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 0);
    }
  });
}

function isSupportedImageFile(file: File): boolean {
  if (file.type && file.type.startsWith('image/')) return true;
  const ext = detectFileExtension(file);
  return SUPPORTED_EXTENSIONS.has(ext);
}

function detectSourceFormat(file: File): SourceFormatId | null {
  const ext = detectFileExtension(file);
  if (ext === 'heic' || ext === 'heif' || file.type === 'image/heic' || file.type === 'image/heif') return 'heic';
  if (ext === 'jpg' || ext === 'jpeg' || file.type === 'image/jpeg') return 'jpg';
  if (ext === 'png' || file.type === 'image/png') return 'png';
  if (ext === 'webp' || file.type === 'image/webp') return 'webp';
  if (ext === 'svg' || file.type === 'image/svg+xml') return 'svg';
  if (ext === 'avif' || file.type === 'image/avif') return 'avif';
  if (ext === 'bmp' || file.type === 'image/bmp') return 'bmp';
  if (ext === 'gif' || file.type === 'image/gif') return 'gif';
  return null;
}

interface QueueItem {
  id: string;
  file: File;
  /** Detected original format of this file */
  detectedFormat: SourceFormatId | null;
  /** Target format used for the latest conversion result */
  convertedFormat?: TargetFormatId;
  /** True when source already matched target format and original file was preserved losslessly */
  isPassthrough?: boolean;
  /** Original image preview URL (auto-decoded in background for HEIC files) */
  previewUrl: string | null;
  /** Cached decoded JPEG/PNG File for HEIC inputs so clicking Convert reuses it without decoding twice */
  decodedFile?: File;
  previewLoading?: boolean;
  status: 'pending' | 'converting' | 'done' | 'error';
  result?: ConversionResult;
  error?: string;
  errorCode?: ImageConversionError['code'];
}

export interface ImageConverterProps {
  locale: string;
  initialFrom?: SourceFormatId;
  initialTo?: TargetFormatId;
  /** When true, changing format pair to a known pSEO pair navigates to its dedicated URL (only when queue is empty) */
  navigateOnPairChange?: boolean;
}

export default function ImageConverter({
  locale,
  initialFrom,
  initialTo = 'jpg',
  navigateOnPairChange = false,
}: ImageConverterProps) {
  const isEn = locale === 'en';
  const router = useRouter();
  const pathname = usePathname();
  const analyticsPath = `/${locale}${pathname.startsWith('/') ? pathname : '/' + pathname}`;

  const [sourceFormat, setSourceFormat] = useState<SourceFormatId | 'any'>(initialFrom ?? 'any');
  const [targetFormat, setTargetFormat] = useState<TargetFormatId>(initialTo);
  const [quality, setQuality] = useState<number>(88);
  const [backgroundColor, setBackgroundColor] = useState<string>('#ffffff');
  const [svgScale, setSvgScale] = useState<number>(2);
  const [icoSize, setIcoSize] = useState<IcoSizeOption>('multi');
  const [svgMode, setSvgMode] = useState<SvgOutputMode>('trace');
  const [svgColors, setSvgColors] = useState<SvgColorCount>(8);

  const [items, setItems] = useState<QueueItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [isZipping, setIsZipping] = useState(false);
  const [previewItemId, setPreviewItemId] = useState<string | null>(null);
  const [previewTab, setPreviewTab] = useState<'converted' | 'original'>('converted');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const itemsRef = useRef<QueueItem[]>(items);
  itemsRef.current = items;

  // Monotonically increasing run ID so stale in-flight conversions never overwrite newer runs
  const runVersionRef = useRef(0);
  const hasConvertedOnceRef = useRef(false);
  const mountedRef = useRef(true);

  const previewItem = previewItemId ? items.find((i) => i.id === previewItemId) ?? null : null;
  useBodyScrollLock(previewItem !== null);
  useEscapeKey(previewItem !== null, () => setPreviewItemId(null));

  // Sync props when navigating between /convert/[slug] pages
  useEffect(() => {
    setSourceFormat(initialFrom ?? 'any');
    setTargetFormat(initialTo);
  }, [initialFrom, initialTo]);

  // Clean up Object URLs on unmount
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      itemsRef.current.forEach((item) => {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
        if (item.result?.url) URL.revokeObjectURL(item.result.url);
      });
    };
  }, []);

  const getErrorMessage = useCallback(
    (err: unknown): { message: string; code?: ImageConversionError['code'] } => {
      if (err instanceof ImageConversionError) {
        switch (err.code) {
          case 'HEIC_DECODE_FAILED':
            return {
              code: err.code,
              message: isEn
                ? 'Failed to decode HEIC file. Please check that the file is not corrupted.'
                : 'HEIC 解码失败，请确认文件未损坏且为有效的 HEIC/HEIF 照片。',
            };
          case 'SVG_PARSE_FAILED':
            return {
              code: err.code,
              message: isEn
                ? 'Could not parse SVG file. Ensure it is a valid SVG document.'
                : 'SVG 解析失败，请确认文件为有效的矢量 SVG 代码。',
            };
          case 'AVIF_ENCODE_UNSUPPORTED':
            return {
              code: err.code,
              message: isEn
                ? 'Your current browser does not support local AVIF encoding. Try Chrome/Edge or switch target to WebP.'
                : '当前浏览器暂不支持本地 AVIF 编码，请改用 Chrome/Edge 或一键切换输出为 WebP。',
            };
          default:
            return {
              code: err.code,
              message: isEn
                ? 'Could not convert this image in your browser.'
                : '无法在当前浏览器中转换此图片，请检查文件格式。',
            };
        }
      }
      return {
        message: isEn ? 'Unexpected conversion error.' : '转换过程中出现未知错误。',
      };
    },
    [isEn],
  );

  const convertSingleItem = useCallback(
    async (
      id: string,
      file: File,
      opts: {
        targetFormat: TargetFormatId;
        quality: number;
        backgroundColor: string;
        svgScale: number;
        icoSize: IcoSizeOption;
        svgMode: SvgOutputMode;
        svgColors: SvgColorCount;
      },
      runVersion: number,
    ) => {
      if (runVersion !== runVersionRef.current) return;

      setItems((prev) =>
        prev.map((item) =>
          item.id === id
            ? { ...item, status: 'converting', error: undefined, errorCode: undefined }
            : item,
        ),
      );

      // Yield a frame so UI shows converting spinner smoothly before heavy CPU work
      await yieldFrame();
      if (runVersion !== runVersionRef.current) return;

      try {
        const sourceFmt = detectSourceFormat(file);
        const isSameFmt = sourceFmt !== null && (sourceFmt as string) === (opts.targetFormat as string);

        let result: ConversionResult;
        if (isSameFmt) {
          // Same-format passthrough: keep original file untouched (zero quality loss, instant)
          const url = URL.createObjectURL(file);
          const dims = await new Promise<{ width: number; height: number }>((resolve) => {
            const img = new Image();
            img.onload = () => resolve({ width: img.naturalWidth || img.width, height: img.naturalHeight || img.height });
            img.onerror = () => resolve({ width: 0, height: 0 });
            img.src = url;
          });
          result = {
            blob: file,
            url,
            fileName: file.name,
            width: dims.width,
            height: dims.height,
            size: file.size,
            mime: file.type || FORMAT_SPECS[opts.targetFormat].mime,
          };
        } else {
          result = await convertImageFile(file, {
            targetFormat: opts.targetFormat,
            quality: opts.quality / 100,
            backgroundColor: opts.backgroundColor,
            svgScale: opts.svgScale,
            icoSize: opts.icoSize,
            svgMode: opts.svgMode,
            svgColors: opts.svgColors,
          });
        }

        // If a newer setting change started while we were converting, discard stale output cleanly
        if (runVersion !== runVersionRef.current) {
          URL.revokeObjectURL(result.url);
          return;
        }

        setItems((prev) =>
          prev.map((item) => {
            if (item.id !== id) return item;
            if (item.result?.url) URL.revokeObjectURL(item.result.url);
            return {
              ...item,
              status: 'done',
              convertedFormat: opts.targetFormat,
              isPassthrough: isSameFmt,
              result,
            };
          }),
        );

        trackResourceAction(null, 'TOOL', 'IMAGE_CONVERT_SUCCESS', analyticsPath).catch(() => {});
      } catch (err) {
        if (runVersion !== runVersionRef.current) return;
        const { message, code } = getErrorMessage(err);
        setItems((prev) =>
          prev.map((item) =>
            item.id === id ? { ...item, status: 'error', error: message, errorCode: code } : item,
          ),
        );
      }
    },
    [getErrorMessage, analyticsPath],
  );

  // When settings change after conversion, mark existing results as pending so users
  // never accidentally download stale files and can click "Convert" once ready.
  const invalidateResultsForNewSettings = useCallback(() => {
    if (itemsRef.current.length === 0) return;
    runVersionRef.current += 1;
    setPreviewItemId(null);
    setItems((prev) =>
      prev.map((item) => {
        if (item.status === 'pending' && !item.result) return item;
        if (item.result?.url) URL.revokeObjectURL(item.result.url);
        return {
          ...item,
          status: 'pending',
          result: undefined,
          convertedFormat: undefined,
          error: undefined,
          errorCode: undefined,
        };
      }),
    );
  }, []);

  const handleStartConvert = useCallback(async () => {
    const targets = itemsRef.current.filter((i) => i.status === 'pending' || i.status === 'error');
    if (targets.length === 0) return;

    hasConvertedOnceRef.current = true;
    const currentVersion = ++runVersionRef.current;
    const opts = {
      targetFormat,
      quality,
      backgroundColor,
      svgScale,
      icoSize,
      svgMode,
      svgColors,
    };

    for (const item of targets) {
      if (currentVersion !== runVersionRef.current) break;
      const latest = itemsRef.current.find((i) => i.id === item.id) ?? item;
      const sourceForConvert = latest.decodedFile ?? latest.file;
      await convertSingleItem(latest.id, sourceForConvert, opts, currentVersion);
    }
  }, [targetFormat, quality, backgroundColor, svgScale, icoSize, svgMode, svgColors, convertSingleItem]);

  const handleConvertOne = useCallback(
    async (itemId: string) => {
      const target = itemsRef.current.find((i) => i.id === itemId);
      if (!target || target.status === 'converting') return;

      hasConvertedOnceRef.current = true;
      const currentVersion = runVersionRef.current;
      const opts = {
        targetFormat,
        quality,
        backgroundColor,
        svgScale,
        icoSize,
        svgMode,
        svgColors,
      };
      await convertSingleItem(target.id, target.decodedFile ?? target.file, opts, currentVersion);
    },
    [targetFormat, quality, backgroundColor, svgScale, icoSize, svgMode, svgColors, convertSingleItem],
  );

  const handleOpenPreview = useCallback((item: QueueItem) => {
    if (item.status === 'done' && item.result && item.result.mime !== 'image/x-icon') {
      setPreviewTab('converted');
      setPreviewItemId(item.id);
      return;
    }
    if (item.previewUrl) {
      setPreviewTab('original');
      setPreviewItemId(item.id);
    }
  }, []);

  const decodeHeicPreviews = useCallback(async (heicItems: Array<{ id: string; file: File }>) => {
    for (const entry of heicItems) {
      // Skip if unmounted or user already removed this item
      if (!mountedRef.current || !itemsRef.current.some((i) => i.id === entry.id)) continue;
      await yieldFrame();
      if (!mountedRef.current || !itemsRef.current.some((i) => i.id === entry.id)) continue;
      try {
        let previewBlob: Blob;
        try {
          const { heicTo } = await import('heic-to/next');
          previewBlob = await heicTo({
            blob: entry.file,
            type: 'image/jpeg',
            quality: 0.92,
          });
        } catch {
          const heic2any = (await import('heic2any')).default;
          const converted = await heic2any({
            blob: entry.file,
            toType: 'image/jpeg',
            quality: 0.92,
          });
          previewBlob = Array.isArray(converted) ? converted[0] : converted;
        }
        // Preserve Display P3 ICC profile on the decoded HEIC so preview & subsequent conversions stay vibrant
        try {
          const iccProfile = await extractIccFromHeic(entry.file);
          if (iccProfile) {
            previewBlob = await injectIccIntoJpeg(previewBlob, iccProfile);
          }
        } catch {
          // Non-fatal fallback
        }
        // Check again in case unmounted or removed while decoding
        if (!mountedRef.current || !itemsRef.current.some((i) => i.id === entry.id)) continue;
        const decodedFile = new File(
          [previewBlob],
          entry.file.name.replace(/\.[^/.]+$/, '.jpg'),
          { type: 'image/jpeg' },
        );
        const url = URL.createObjectURL(previewBlob);
        if (!mountedRef.current) {
          URL.revokeObjectURL(url);
          return;
        }
        setItems((prev) => {
          if (!prev.some((i) => i.id === entry.id)) {
            URL.revokeObjectURL(url);
            return prev;
          }
          return prev.map((item) =>
            item.id === entry.id
              ? { ...item, previewUrl: url, decodedFile, previewLoading: false }
              : item,
          );
        });
      } catch {
        if (!mountedRef.current) return;
        setItems((prev) =>
          prev.map((item) =>
            item.id === entry.id ? { ...item, previewLoading: false } : item,
          ),
        );
      }
    }
  }, []);

  const enqueueFiles = useCallback(
    (fileList: FileList | File[]) => {
      setGlobalError(null);
      const incoming = Array.from(fileList);
      if (incoming.length === 0) return;

      const remainingSlots = MAX_BATCH_FILES - itemsRef.current.length;
      if (remainingSlots <= 0) {
        setGlobalError(
          isEn
            ? `Up to ${MAX_BATCH_FILES} files per batch. Clear some items first.`
            : `单次最多批量处理 ${MAX_BATCH_FILES} 张图片，请先清空部分列表。`,
        );
        return;
      }

      const accepted: QueueItem[] = [];
      let skippedLarge = 0;
      let skippedUnsupported = 0;

      for (const file of incoming.slice(0, remainingSlots)) {
        if (!isSupportedImageFile(file)) {
          skippedUnsupported += 1;
          continue;
        }
        if (file.size > MAX_FILE_SIZE) {
          skippedLarge += 1;
          continue;
        }
        const isHeic = isHeicFile(file);
        const previewUrl = isHeic ? null : URL.createObjectURL(file);

        accepted.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          file,
          detectedFormat: detectSourceFormat(file),
          previewUrl,
          previewLoading: isHeic,
          status: 'pending',
        });
      }

      const warnings: string[] = [];
      if (skippedUnsupported > 0) {
        warnings.push(
          isEn
            ? `${skippedUnsupported} non-image or unsupported file(s) were skipped.`
            : `已过滤 ${skippedUnsupported} 个非图片或不支持的文件。`,
        );
      }
      if (skippedLarge > 0) {
        warnings.push(
          isEn
            ? `${skippedLarge} file(s) exceeded the 30 MB limit and were skipped.`
            : `有 ${skippedLarge} 个文件超过 30 MB 上限已跳过。`,
        );
      }
      if (warnings.length > 0) {
        setGlobalError(warnings.join(' '));
      }

      if (accepted.length === 0) return;

      // Smart same-format guard on upload:
      // If the queue was empty and every uploaded file is already in the current targetFormat,
      // auto-switch targetFormat to the recommended target before the user clicks Convert.
      if (itemsRef.current.length === 0) {
        const detectedList = accepted
          .map((item) => item.detectedFormat)
          .filter((fmt): fmt is SourceFormatId => fmt !== null);
        if (
          detectedList.length === accepted.length &&
          detectedList.every((fmt) => (fmt as string) === (targetFormat as string))
        ) {
          setTargetFormat(DEFAULT_TARGET_FOR_SOURCE[detectedList[0]]);
        }
      }

      setItems((prev) => [...prev, ...accepted]);

      // Automatically decode thumbnails for uploaded HEIC files so users can visually inspect them before converting
      const heicQueue = accepted
        .filter((item) => item.previewLoading)
        .map((item) => ({ id: item.id, file: item.file }));
      if (heicQueue.length > 0) {
        void decodeHeicPreviews(heicQueue);
      }
    },
    [isEn, targetFormat, decodeHeicPreviews],
  );

  // Paste from clipboard support
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const clipboardItems = e.clipboardData?.items;
      if (!clipboardItems) return;
      const pastedFiles: File[] = [];
      for (let i = 0; i < clipboardItems.length; i++) {
        const item = clipboardItems[i];
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) pastedFiles.push(file);
        }
      }
      if (pastedFiles.length > 0) {
        enqueueFiles(pastedFiles);
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [enqueueFiles]);

  const enqueueFilesRef = useRef(enqueueFiles);
  enqueueFilesRef.current = enqueueFiles;

  // Receive one-time handed-off image from other tools via local IndexedDB (?handoff=...)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const handoffId = params.get('handoff');
    if (!handoffId) return;

    params.delete('handoff');
    const cleanSearch = params.toString();
    const cleanUrl = `${window.location.pathname}${cleanSearch ? `?${cleanSearch}` : ''}${window.location.hash}`;
    window.history.replaceState({}, '', cleanUrl);

    void consumeHandoffFile(handoffId)
      .then((file) => {
        if (file) {
          enqueueFilesRef.current([file]);
        }
      })
      .catch(() => {
        // Ignore if handoff expired or already consumed
      });
  }, []);

  const handleFormatSelectionChange = (nextFrom: SourceFormatId | 'any', nextTo: TargetFormatId) => {
    const resolvedTo: TargetFormatId =
      nextFrom !== 'any' && (nextFrom as string) === (nextTo as string)
        ? DEFAULT_TARGET_FOR_SOURCE[nextFrom]
        : nextTo;

    setSourceFormat(nextFrom);
    setTargetFormat(resolvedTo);
    if (resolvedTo !== targetFormat) {
      invalidateResultsForNewSettings();
    }

    // Only navigate to dedicated pSEO route when queue is empty so uploaded files are never lost!
    if (
      navigateOnPairChange &&
      itemsRef.current.length === 0 &&
      nextFrom !== 'any' &&
      (nextFrom as string) !== (resolvedTo as string)
    ) {
      const matched = findConversionPair(nextFrom, resolvedTo);
      if (matched) {
        router.push(`/convert/${matched.slug}`);
      }
    }
  };

  const canSwap =
    sourceFormat !== 'any' &&
    Boolean(findConversionPair(targetFormat as SourceFormatId, sourceFormat as TargetFormatId));

  const handleSwap = () => {
    if (!canSwap) return;
    const nextFrom = targetFormat as SourceFormatId;
    const nextTo = sourceFormat as TargetFormatId;
    handleFormatSelectionChange(nextFrom, nextTo);
  };

  const handleDownloadOne = (result: ConversionResult) => {
    const a = document.createElement('a');
    a.href = result.url;
    a.download = result.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    trackResourceAction(null, 'TOOL', 'IMAGE_CONVERT_DOWNLOAD', analyticsPath).catch(() => {});
  };

  const handleSendToCompressor = async (item: QueueItem) => {
    trackResourceAction(null, 'TOOL', 'IMAGE_CONVERT_TO_COMPRESS', analyticsPath).catch(() => {});
    const fileToSend = item.result
      ? new File([item.result.blob], item.result.fileName, { type: item.result.mime })
      : (item.decodedFile ?? item.file);

    // Open blank tab synchronously inside click gesture to avoid Safari/Chrome popup blockers
    const popup = window.open('about:blank', '_blank');
    try {
      const handoffId = await saveHandoffFile(fileToSend);
      const targetUrl = `/${locale}/imgcompress?handoff=${encodeURIComponent(handoffId)}`;
      if (popup) {
        popup.location.href = targetUrl;
      } else {
        router.push(`/imgcompress?handoff=${encodeURIComponent(handoffId)}`);
      }
    } catch {
      const fallbackUrl = `/${locale}/imgcompress`;
      if (popup) {
        popup.location.href = fallbackUrl;
      } else {
        router.push('/imgcompress');
      }
    }
  };

  const handleDownloadZip = async () => {
    const doneItems = items.filter((item) => item.status === 'done' && item.result);
    if (doneItems.length === 0 || isZipping) return;

    setGlobalError(null);
    setIsZipping(true);
    try {
      const zipBlob = await createZipBlob(
        doneItems.map((item) => ({
          name: item.result!.fileName,
          blob: item.result!.blob,
        })),
      );
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ichenghub-${targetFormat}-${doneItems.length}files.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      trackResourceAction(null, 'TOOL', 'IMAGE_CONVERT_DOWNLOAD_ZIP', analyticsPath).catch(() => {});
    } catch (err) {
      console.error('ZIP export failed:', err);
      setGlobalError(
        isEn
          ? 'Failed to create ZIP archive. Please try again or download files individually.'
          : '打包 ZIP 失败，请稍后重试或逐张下载图片。',
      );
    } finally {
      setIsZipping(false);
    }
  };

  const handleRemoveItem = (id: string) => {
    if (previewItemId === id) setPreviewItemId(null);
    setItems((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      if (target?.result?.url) URL.revokeObjectURL(target.result.url);
      return prev.filter((i) => i.id !== id);
    });
  };

  const handleClearAll = () => {
    runVersionRef.current += 1;
    hasConvertedOnceRef.current = false;
    setPreviewItemId(null);
    items.forEach((item) => {
      if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      if (item.result?.url) URL.revokeObjectURL(item.result.url);
    });
    setItems([]);
    setGlobalError(null);
  };

  const showQuality = targetFormat === 'jpg' || targetFormat === 'webp' || targetFormat === 'avif';
  const sourceMayHaveAlpha =
    sourceFormat === 'any' ||
    (FORMAT_SPECS[sourceFormat].supportsTransparency && sourceFormat !== 'heic');
  const showBgColor = (targetFormat === 'jpg' || targetFormat === 'bmp') && sourceMayHaveAlpha;
  const hasSvgInput = sourceFormat === 'svg' || items.some((i) => isSvgFile(i.file));
  const showSvgScale = hasSvgInput && targetFormat !== 'ico' && targetFormat !== 'svg';
  const showIcoSize = targetFormat === 'ico';
  const showSvgOutputOptions = targetFormat === 'svg';

  const acceptAttr =
    sourceFormat === 'any'
      ? 'image/*,.heic,.heif,.svg,.avif,.webp,.bmp,.gif'
      : `${FORMAT_SPECS[sourceFormat].accept.join(',')},image/*`;

  const doneCount = items.filter((i) => i.status === 'done').length;
  const convertingCount = items.filter((i) => i.status === 'converting').length;
  const pendingCount = items.filter((i) => i.status === 'pending' || i.status === 'error').length;

  return (
    <div className="space-y-6">
      {/* Format Selector & Options Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-zinc-200/70">
        {/* Source -> Target Picker (single full-width row on mobile, inline on sm+) */}
        <div className="grid grid-cols-[1fr_auto_1fr] sm:flex sm:flex-wrap items-end sm:items-center gap-2 sm:gap-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2 min-w-0">
            <label htmlFor="conv-from" className="text-xs font-medium text-zinc-500 whitespace-nowrap">
              {isEn ? 'From' : '原格式'}
            </label>
            <div className="relative inline-flex items-center w-full sm:w-auto">
              <select
                id="conv-from"
                value={sourceFormat}
                onChange={(e) =>
                  handleFormatSelectionChange(e.target.value as SourceFormatId | 'any', targetFormat)
                }
                className="h-9 w-full sm:w-auto appearance-none rounded-lg border border-zinc-200/90 bg-white pl-3 pr-8 text-[13px] sm:text-sm font-medium text-zinc-900 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors hover:border-zinc-300 focus:border-[#e52129] focus:outline-none focus:ring-2 focus:ring-[#e52129]/15 cursor-pointer"
              >
                <option value="any">{isEn ? 'Auto / Any' : '自动识别'}</option>
                {SOURCE_OPTIONS.map((fmt) => (
                  <option key={fmt} value={fmt}>
                    {FORMAT_SPECS[fmt].label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400"
                aria-hidden="true"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={handleSwap}
            disabled={!canSwap}
            title={isEn ? 'Swap formats' : '互换格式'}
            className={`inline-flex h-8 w-8 mb-0.5 sm:mb-0 items-center justify-center rounded-full border transition-colors shrink-0 ${
              canSwap
                ? 'border-zinc-200 bg-white text-zinc-600 shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:border-[#e52129] hover:text-[#e52129] cursor-pointer'
                : 'border-zinc-200/70 bg-zinc-50/80 text-zinc-400 cursor-default'
            }`}
          >
            {canSwap ? <ArrowLeftRight className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
          </button>

          <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2 min-w-0">
            <label htmlFor="conv-to" className="text-xs font-medium text-zinc-500 whitespace-nowrap">
              {isEn ? 'To' : '目标格式'}
            </label>
            <div className="relative inline-flex items-center w-full sm:w-auto">
              <select
                id="conv-to"
                value={targetFormat}
                onChange={(e) =>
                  handleFormatSelectionChange(sourceFormat, e.target.value as TargetFormatId)
                }
                className="h-9 w-full sm:w-auto appearance-none rounded-lg border border-zinc-200/90 bg-white pl-3 pr-8 text-[13px] sm:text-sm font-semibold text-[#e52129] shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors hover:border-[#e52129]/40 focus:border-[#e52129] focus:outline-none focus:ring-2 focus:ring-[#e52129]/15 cursor-pointer"
              >
                {TARGET_OPTIONS.filter((fmt) => sourceFormat === 'any' || (fmt as string) !== (sourceFormat as string)).map((fmt) => (
                  <option key={fmt} value={fmt}>
                    {FORMAT_SPECS[fmt].label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#e52129]/70"
                aria-hidden="true"
              />
            </div>
          </div>
        </div>

        {/* Contextual Format Options */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-4 text-sm">
          {showQuality && (
            <div className="flex items-center justify-between sm:justify-start gap-3 sm:gap-2.5">
              <span className="text-xs font-medium text-zinc-500 whitespace-nowrap">
                {isEn ? 'Quality' : '输出画质'}
              </span>
              <div className="flex items-center gap-2.5 flex-1 sm:flex-none max-w-[200px] sm:max-w-none">
                <RangeSlider
                  min={50}
                  max={100}
                  step={1}
                  value={quality}
                  recommendedValue={88}
                  recommendedTitle={isEn ? 'Recommended: 88% (double-click to reset)' : '推荐值：88%（双击滑块快速恢复）'}
                  onChange={(nextQuality) => {
                    setQuality(nextQuality);
                    invalidateResultsForNewSettings();
                  }}
                  className="flex-1 sm:flex-none sm:w-28"
                />
                <span className="text-xs font-semibold tabular-nums text-zinc-800 w-9 text-right sm:text-left">
                  {quality}%
                </span>
              </div>
            </div>
          )}

          {showBgColor && (
            <div className="flex items-center justify-between sm:justify-start gap-2">
              <span className="text-xs font-medium text-zinc-500 whitespace-nowrap">
                {isEn ? 'Bg Fill' : '透明底色'}
              </span>
              <div className="flex items-center gap-2 sm:gap-1.5">
                {['#ffffff', '#000000'].map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => {
                      setBackgroundColor(hex);
                      invalidateResultsForNewSettings();
                    }}
                    aria-label={hex}
                    className={`w-5 h-5 rounded-full border transition-all ${
                      backgroundColor.toLowerCase() === hex
                        ? 'ring-[1.5px] ring-[#e52129] ring-offset-1 border-zinc-300'
                        : 'border-zinc-300 hover:border-zinc-400'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
                <label
                  title={isEn ? 'Custom background color' : '自定义背景色'}
                  className={`relative inline-flex w-5 h-5 items-center justify-center rounded-full border cursor-pointer transition-all ${
                    !['#ffffff', '#000000'].includes(backgroundColor.toLowerCase())
                      ? 'ring-[1.5px] ring-[#e52129] ring-offset-1 border-zinc-300'
                      : 'border-zinc-300 bg-zinc-50 text-zinc-500 hover:border-zinc-400'
                  }`}
                  style={
                    !['#ffffff', '#000000'].includes(backgroundColor.toLowerCase())
                      ? { backgroundColor }
                      : undefined
                  }
                >
                  {['#ffffff', '#000000'].includes(backgroundColor.toLowerCase()) && (
                    <Palette className="w-3 h-3" aria-hidden="true" />
                  )}
                  <input
                    type="color"
                    value={backgroundColor}
                    onChange={(e) => {
                      setBackgroundColor(e.target.value);
                      invalidateResultsForNewSettings();
                    }}
                    aria-label={isEn ? 'Custom background color' : '自定义背景色'}
                    className="absolute inset-0 h-full w-full opacity-0 cursor-pointer"
                  />
                </label>
              </div>
            </div>
          )}

          {showSvgScale && (
            <div className="flex items-center justify-between sm:justify-start gap-2">
              <span className="text-xs font-medium text-zinc-500 whitespace-nowrap">
                {isEn ? 'SVG Scale' : '矢量倍率'}
              </span>
              <div className="inline-flex rounded-xl border border-zinc-200/90 bg-white/90 p-0.5 shadow-sm">
                {[1, 2, 3, 4].map((scale) => (
                  <button
                    key={scale}
                    type="button"
                    onClick={() => {
                      setSvgScale(scale);
                      invalidateResultsForNewSettings();
                    }}
                    className={`px-2 py-1 text-xs font-semibold rounded-lg transition-colors ${
                      svgScale === scale
                        ? 'bg-zinc-900 text-white'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    {scale}x
                  </button>
                ))}
              </div>
            </div>
          )}

          {showSvgOutputOptions && (
            <>
              <div className="flex items-center justify-between sm:justify-start gap-2">
                <span className="text-xs font-medium text-zinc-500 whitespace-nowrap">
                  {isEn ? 'SVG Mode' : '转换模式'}
                </span>
                <div className="inline-flex rounded-xl border border-zinc-200/90 bg-white/90 p-0.5 shadow-sm">
                  {(
                    [
                      { id: 'trace', zh: '真实矢量化', en: 'Vector Trace' },
                      { id: 'embedded', zh: '内嵌封装', en: 'Embedded' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setSvgMode(opt.id);
                        invalidateResultsForNewSettings();
                      }}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                        svgMode === opt.id
                          ? 'bg-zinc-900 text-white'
                          : 'text-zinc-600 hover:text-zinc-900'
                      }`}
                    >
                      {isEn ? opt.en : opt.zh}
                    </button>
                  ))}
                </div>
              </div>

              {svgMode === 'trace' && (
                <div className="flex items-center justify-between sm:justify-start gap-2">
                  <span className="text-xs font-medium text-zinc-500 whitespace-nowrap">
                    {isEn ? 'Colors' : '色彩数'}
                  </span>
                  <div className="inline-flex rounded-xl border border-zinc-200/90 bg-white/90 p-0.5 shadow-sm">
                    {([2, 8, 16] as const).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => {
                          setSvgColors(cnt);
                          invalidateResultsForNewSettings();
                        }}
                        className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                          svgColors === cnt
                            ? 'bg-[#e52129] text-white'
                            : 'text-zinc-600 hover:text-zinc-900'
                        }`}
                      >
                        {isEn ? `${cnt}` : `${cnt}色`}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {showIcoSize && (
            <div className="flex items-center justify-between sm:justify-start gap-2">
              <label htmlFor="ico-size" className="text-xs font-medium text-zinc-500 whitespace-nowrap">
                {isEn ? 'ICO Size' : '图标尺寸'}
              </label>
              <div className="relative inline-flex items-center">
                <select
                  id="ico-size"
                  value={String(icoSize)}
                  onChange={(e) => {
                    const val = e.target.value;
                    setIcoSize(val === 'multi' ? 'multi' : (Number(val) as IcoSizeOption));
                    invalidateResultsForNewSettings();
                  }}
                  className="h-9 appearance-none rounded-xl border border-zinc-200/90 bg-white/90 pl-3 pr-8 text-xs font-semibold text-zinc-800 shadow-sm transition-colors hover:border-zinc-300 focus:border-[#e52129] focus:outline-none focus:ring-2 focus:ring-[#e52129]/15 cursor-pointer"
                >
                  <option value="multi">
                    {isEn ? 'Multi-Size (16–256px)' : '多尺寸合集 (16–256px)'}
                  </option>
                  <option value="16">16 × 16 px</option>
                  <option value="32">32 × 32 px</option>
                  <option value="48">48 × 48 px</option>
                  <option value="64">64 × 64 px</option>
                  <option value="128">128 × 128 px</option>
                  <option value="256">256 × 256 px</option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400"
                  aria-hidden="true"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept={acceptAttr}
        multiple
        onChange={(e) => {
          if (e.target.files) {
            enqueueFiles(e.target.files);
            e.target.value = '';
          }
        }}
        className="hidden"
      />

      {/* Upload Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          if (e.currentTarget.contains(e.relatedTarget as Node)) return;
          setIsDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (e.dataTransfer.files) {
            enqueueFiles(e.dataTransfer.files);
          }
        }}
        onClick={() => fileInputRef.current?.click()}
        className={`relative rounded-2xl border-2 border-dashed transition-all cursor-pointer text-center ${
          items.length === 0 ? 'py-7 px-4 sm:py-9 sm:px-6' : 'py-5 px-4 sm:px-5'
        } ${
          isDragging
            ? 'border-[#e52129] bg-[#e52129]/5 ring-4 ring-[#e52129]/10'
            : 'border-zinc-300/80 bg-zinc-50/60 hover:border-zinc-400 hover:bg-white/70'
        }`}
      >
        <div className="flex flex-col items-center justify-center gap-2.5">
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-white shadow-sm border border-zinc-200/70 flex items-center justify-center text-[#e52129]">
            {items.length === 0 ? <Upload className="w-5 h-5 sm:w-6 sm:h-6" /> : <Plus className="w-5 h-5" />}
          </div>
          <div className="space-y-1">
            <p className="text-sm sm:text-base font-semibold text-zinc-900">
              {items.length === 0 ? (
                <>
                  <span className="sm:hidden">
                    {isEn
                      ? `Tap to select ${sourceFormat === 'any' ? 'photos or files' : FORMAT_SPECS[sourceFormat].label + ' files'}`
                      : `点击选择${sourceFormat === 'any' ? '相册图片或文件' : ' ' + FORMAT_SPECS[sourceFormat].label + ' 文件'}`}
                  </span>
                  <span className="hidden sm:inline">
                    {isEn
                      ? `Drop ${sourceFormat === 'any' ? 'images' : FORMAT_SPECS[sourceFormat].label + ' files'} here, click to browse, or paste (Ctrl+V)`
                      : `拖拽 ${sourceFormat === 'any' ? '图片' : FORMAT_SPECS[sourceFormat].label + ' 文件'} 到此处、点击选择，或 Ctrl/Cmd + V 粘贴`}
                  </span>
                </>
              ) : isEn ? (
                'Add more images to this batch'
              ) : (
                '继续添加更多图片批量转换'
              )}
            </p>
            <p className="text-xs text-zinc-500">
              {isEn
                ? `Up to ${MAX_BATCH_FILES} files · Max 30 MB · Output ${FORMAT_SPECS[targetFormat].label}`
                : `最多 ${MAX_BATCH_FILES} 张 · 单张上限 30 MB · 输出 ${FORMAT_SPECS[targetFormat].label}`}
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200/80 px-3 py-1 text-[11px] font-medium text-emerald-700 mt-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>
              {isEn
                ? '100% Browser-Local · Zero Uploads'
                : '纯浏览器本地转换 · 原图不上传服务器'}
            </span>
          </div>
        </div>
      </div>

      {/* Global Error */}
      {globalError && (
        <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{globalError}</span>
        </div>
      )}

      {/* Batch Queue & Results */}
      {items.length > 0 && (
        <div className="space-y-4">
          {/* Batch Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-zinc-50/80 border border-zinc-200/70 px-4 py-3">
            <div className="text-sm text-zinc-700 font-medium">
              {convertingCount > 0 ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#e52129]" />
                  {isEn
                    ? `Converting... (${doneCount}/${items.length})`
                    : `正在本地转换... (${doneCount}/${items.length})`}
                </span>
              ) : pendingCount > 0 ? (
                <span className="inline-flex items-center gap-2 text-zinc-700">
                  <span className="w-2 h-2 rounded-full bg-[#e52129]" />
                  {isEn
                    ? `${pendingCount} file${pendingCount > 1 ? 's' : ''} ready to convert to ${FORMAT_SPECS[targetFormat].label}`
                    : `${pendingCount} 张图片待转为 ${FORMAT_SPECS[targetFormat].label}`}
                </span>
              ) : (
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  {isEn
                    ? `${doneCount} of ${items.length} ready as ${FORMAT_SPECS[targetFormat].label}`
                    : `已完成 ${doneCount} / ${items.length} 张（${FORMAT_SPECS[targetFormat].label}）`}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {pendingCount > 0 && convertingCount === 0 && (
                <button
                  type="button"
                  onClick={handleStartConvert}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#e52129] px-4 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-[#c81b22] transition-colors"
                >
                  {hasConvertedOnceRef.current ? (
                    <RefreshCw className="w-3.5 h-3.5" />
                  ) : (
                    <ArrowRightLeft className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {hasConvertedOnceRef.current
                      ? isEn
                        ? `Re-convert (${pendingCount})`
                        : `重新转换 (${pendingCount})`
                      : isEn
                        ? `Convert (${pendingCount})`
                        : `开始转换 (${pendingCount})`}
                  </span>
                </button>
              )}

              {doneCount > 1 && pendingCount === 0 && (
                <button
                  type="button"
                  onClick={handleDownloadZip}
                  disabled={isZipping || convertingCount > 0}
                  className="inline-flex items-center gap-1.5 rounded-full bg-zinc-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#e52129] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {isZipping ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Archive className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isZipping
                      ? isEn
                        ? 'Packing ZIP...'
                        : '正在打包...'
                      : isEn
                        ? `Download ZIP (${doneCount})`
                        : `打包下载 ZIP (${doneCount})`}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={handleClearAll}
                className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-600 hover:border-red-200 hover:text-red-600 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isEn ? 'Clear' : '清空'}</span>
              </button>
            </div>
          </div>

          {/* Item Rows */}
          <div className="divide-y divide-zinc-200/70 rounded-2xl border border-zinc-200/80 bg-white/80 overflow-hidden">
            {items.map((item) => {
              const sizeDelta =
                item.result && item.file.size > 0
                  ? Math.round(((item.result.size - item.file.size) / item.file.size) * 100)
                  : null;
              // Prefer converted result preview once done so user sees actual output (SVG trace, bg fill, quality)
              const resultThumb =
                item.status === 'done' && item.result && item.result.mime !== 'image/x-icon'
                  ? item.result.url
                  : null;
              const thumbSrc = resultThumb ?? item.previewUrl;
              const canPreview = item.status !== 'converting' && Boolean(thumbSrc);
              const isPreviewLoading = Boolean(item.previewLoading);

              const toFmt = item.convertedFormat ?? targetFormat;
              const isSameFormat =
                item.detectedFormat !== null && (item.detectedFormat as string) === (toFmt as string);

              return (
                <div
                  key={item.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 sm:px-4 hover:bg-zinc-50/70 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      disabled={!canPreview || isPreviewLoading}
                      onClick={() => {
                        if (!canPreview || isPreviewLoading) return;
                        handleOpenPreview(item);
                      }}
                      title={canPreview ? (isEn ? 'Preview image' : '点击预览图片') : undefined}
                      className={`group relative w-12 h-12 rounded-xl bg-zinc-100 border border-zinc-200/80 overflow-hidden flex items-center justify-center shrink-0 ${
                        canPreview ? 'cursor-pointer' : 'cursor-default'
                      }`}
                    >
                      {isPreviewLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin text-[#e52129]" />
                      ) : thumbSrc ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={thumbSrc}
                          alt={item.result ? item.result.fileName : item.file.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ImageIcon className="w-5 h-5 text-zinc-400" />
                      )}
                      {canPreview && !isPreviewLoading && (
                        <span className="absolute inset-0 bg-black/0 group-hover:bg-black/35 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                          <ZoomIn className="w-4 h-4 text-white" />
                        </span>
                      )}
                    </button>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-zinc-900 truncate max-w-full">
                          {item.result ? item.result.fileName : item.file.name}
                        </span>
                        {(() => {
                          const fromLabel = item.detectedFormat
                            ? FORMAT_SPECS[item.detectedFormat].label
                            : detectFileExtension(item.file).toUpperCase() || 'IMG';
                          const toLabel = FORMAT_SPECS[toFmt].label;
                          return (
                            <span
                              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold shrink-0 ${
                                isSameFormat
                                  ? 'bg-amber-50 text-amber-700 border border-amber-200/80'
                                  : 'bg-zinc-100 text-zinc-700 border border-zinc-200/70'
                              }`}
                            >
                              <span>{fromLabel}</span>
                              <ArrowRight className="w-2.5 h-2.5 text-zinc-400" />
                              <span className={isSameFormat ? 'text-amber-700' : 'text-[#e52129]'}>
                                {toLabel}
                              </span>
                            </span>
                          );
                        })()}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-500 mt-0.5">
                        <span>{formatFileSize(item.file.size)}</span>
                        {item.result && (
                          <>
                            <ArrowRight className="w-3 h-3 text-zinc-400" />
                            <span className="font-semibold text-zinc-800">
                              {formatFileSize(item.result.size)}
                            </span>
                            {item.isPassthrough ? (
                              <span className="rounded-full bg-amber-50 text-amber-700 px-1.5 py-0.5 text-[10px] font-semibold">
                                {isEn ? 'Original kept' : '原图直出'}
                              </span>
                            ) : sizeDelta !== null ? (
                              <span
                                className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                                  sizeDelta <= 0
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-zinc-100 text-zinc-600'
                                }`}
                              >
                                {sizeDelta > 0 ? `+${sizeDelta}%` : `${sizeDelta}%`}
                              </span>
                            ) : null}
                            {item.result.width > 0 && item.result.height > 0 && (
                              <span className="text-zinc-400">
                                {item.result.width}×{item.result.height}
                              </span>
                            )}
                          </>
                        )}
                      </div>
                      {item.status === 'error' && item.error && (
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-red-600">
                          <span>{item.error}</span>
                          {item.errorCode === 'AVIF_ENCODE_UNSUPPORTED' && (
                            <button
                              type="button"
                              onClick={() => {
                                setTargetFormat('webp');
                                invalidateResultsForNewSettings();
                              }}
                              className="underline font-semibold text-[#e52129]"
                            >
                              {isEn ? 'Switch to WebP' : '改转为 WebP'}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 shrink-0">
                    {isSameFormat && toFmt !== 'ico' && (
                      <button
                        type="button"
                        onClick={() => handleSendToCompressor(item)}
                        title={isEn ? 'Open this image directly in Local Image Compressor' : '携带此图片直接打开本地图片压缩器'}
                        className="inline-flex items-center gap-1 rounded-full border border-amber-200/90 bg-amber-50/80 px-3 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-100/80 transition-colors cursor-pointer"
                      >
                        <ImageDown className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Compress' : '去压缩'}</span>
                      </button>
                    )}

                    {(item.status === 'pending' || item.status === 'error') && (
                      <button
                        type="button"
                        onClick={() => handleConvertOne(item.id)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200/90 bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-800 shadow-sm hover:border-[#e52129] hover:text-[#e52129] transition-colors"
                      >
                        {item.status === 'error' ? (
                          <RefreshCw className="w-3.5 h-3.5" />
                        ) : (
                          <ArrowRightLeft className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {item.status === 'error'
                            ? isEn
                              ? 'Retry'
                              : '重试'
                            : isEn
                              ? 'Convert'
                              : '转换'}
                        </span>
                      </button>
                    )}

                    {item.status === 'converting' && (
                      <span className="inline-flex items-center gap-1.5 text-xs text-zinc-500 px-3 py-1.5">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#e52129]" />
                        {isEn ? 'Converting...' : '转换中...'}
                      </span>
                    )}

                    {item.status === 'done' && item.result && (
                      <>
                        {canPreview && (
                          <button
                            type="button"
                            onClick={() => handleOpenPreview(item)}
                            className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:border-zinc-300 hover:text-zinc-900 transition-colors"
                          >
                            <ZoomIn className="w-3.5 h-3.5" />
                            <span>{isEn ? 'Preview' : '预览'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDownloadOne(item.result!)}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#e52129] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#c81b22] transition-colors"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Download' : '下载'}</span>
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => handleRemoveItem(item.id)}
                      aria-label={isEn ? 'Remove file' : '移除文件'}
                      className="p-1.5 rounded-full text-zinc-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Lightbox Preview Modal — rendered via Portal to document.body so parent backdrop-filter never traps fixed positioning */}
      {typeof document !== 'undefined' && previewItem && (previewItem.result || previewItem.previewUrl) && (() => {
        const hasBoth = Boolean(previewItem.result && previewItem.previewUrl);
        const showingOriginal = previewTab === 'original' || !previewItem.result;
        const activeSrc = showingOriginal
          ? (previewItem.previewUrl ?? previewItem.result?.url ?? '')
          : previewItem.result!.url;

        return createPortal(
          <div
            className="fixed inset-0 bg-black/90 backdrop-blur-sm z-[120] flex items-center justify-center p-4 touch-manipulation animate-fade-in"
            onClick={() => setPreviewItemId(null)}
            role="dialog"
            aria-modal="true"
          >
            <button
              type="button"
              aria-label={isEn ? 'Close preview' : '关闭预览'}
              onClick={(e) => {
                e.stopPropagation();
                setPreviewItemId(null);
              }}
              className="fixed top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] z-20 flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white border border-white/15 backdrop-blur-md active:scale-95 hover:bg-black/80 transition-all touch-manipulation"
            >
              <X className="w-6 h-6" />
            </button>

            {hasBoth && (
              <>
                <button
                  type="button"
                  aria-label={isEn ? 'Switch preview' : '切换预览'}
                  onClick={(e) => {
                    e.stopPropagation();
                    setPreviewTab(showingOriginal ? 'converted' : 'original');
                  }}
                  className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 z-20 w-11 h-11 sm:w-12 sm:h-12 bg-black/50 backdrop-blur-md border border-white/15 rounded-full flex items-center justify-center text-white hover:bg-black/75 active:scale-95 transition-all touch-manipulation"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>

                <button
                  type="button"
                  aria-label={isEn ? 'Switch preview' : '切换预览'}
                  onClick={(e) => {
                    e.stopPropagation();
                    setPreviewTab(showingOriginal ? 'converted' : 'original');
                  }}
                  className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 z-20 w-11 h-11 sm:w-12 sm:h-12 bg-black/50 backdrop-blur-md border border-white/15 rounded-full flex items-center justify-center text-white hover:bg-black/75 active:scale-95 transition-all touch-manipulation"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              </>
            )}

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activeSrc}
              alt={previewItem.result ? previewItem.result.fileName : previewItem.file.name}
              className="max-w-full max-h-[82vh] object-contain"
              onClick={(e) => e.stopPropagation()}
            />

            <div className="absolute bottom-4 flex items-center gap-4">
              <span
                className={`px-3 py-1 rounded-full text-sm ${
                  showingOriginal ? 'bg-white text-black' : 'bg-[#e52129] text-white'
                }`}
              >
                {showingOriginal
                  ? isEn
                    ? 'Original'
                    : '原始图片'
                  : isEn
                    ? 'Converted'
                    : '转换后图片'}
              </span>
              <span className="text-white/70 text-sm">
                {showingOriginal
                  ? formatFileSize(previewItem.file.size)
                  : formatFileSize(previewItem.result?.size || 0)}
              </span>
            </div>

            {hasBoth && (
              <div className="absolute bottom-16 flex items-center gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPreviewTab('original');
                  }}
                  className={`px-4 py-2 rounded-full text-sm transition-colors ${
                    showingOriginal
                      ? 'bg-white text-black'
                      : 'bg-white/20 text-white hover:bg-white/30'
                  }`}
                >
                  {isEn ? 'Original' : '原始图片'}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPreviewTab('converted');
                  }}
                  className={`px-4 py-2 rounded-full text-sm transition-colors ${
                    !showingOriginal
                      ? 'bg-[#e52129] text-white'
                      : 'bg-white/20 text-white hover:bg-white/30'
                  }`}
                >
                  {isEn ? 'Converted' : '转换后图片'}
                </button>
              </div>
            )}
          </div>,
          document.body,
        );
      })()}
    </div>
  );
}
