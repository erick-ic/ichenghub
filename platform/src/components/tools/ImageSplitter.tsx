'use client';

import { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Upload,
  Download,
  Loader2,
  Trash2,
  ImagePlus,
  Archive,
  Grid3X3,
  Minus,
  Plus,
  AlertCircle,
  Check,
  ZoomIn,
  X,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { trackResourceAction } from '@/app/actions/statsActions';
import { ensureLocaleAnalyticsPath } from '@/lib/analytics-path';
import { createZipBlob, type ZipEntryInput } from '@/lib/zip-builder';
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock';
import { useEscapeKey } from '@/hooks/useEscapeKey';
import RangeSlider from '@/components/ui/RangeSlider';

const ANALYTICS_PATH = '/imgsplit';
const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20MB
const MAX_SOURCE_EDGE = 8192; // 防极端超大位图导致移动端 OOM
const MIN_GRID = 1;
const MAX_GRID = 12;

type ExportFormat = 'png' | 'webp' | 'jpeg';

const FORMATS: ExportFormat[] = ['png', 'webp', 'jpeg'];
const MIME_MAP: Record<ExportFormat, string> = {
  png: 'image/png',
  webp: 'image/webp',
  jpeg: 'image/jpeg',
};
const EXT_MAP: Record<ExportFormat, string> = {
  png: 'png',
  webp: 'webp',
  jpeg: 'jpg',
};

interface GridPreset {
  id: string;
  rows: number;
  cols: number;
}

const GRID_PRESETS: GridPreset[] = [
  { id: '2x2', rows: 2, cols: 2 },
  { id: '3x3', rows: 3, cols: 3 },
  { id: '4x4', rows: 4, cols: 4 },
  { id: '1x3', rows: 1, cols: 3 },
  { id: '3x1', rows: 3, cols: 1 },
];

interface SourceImage {
  image: HTMLImageElement;
  width: number;
  height: number;
  url: string;
  name: string;
  fileSize: number;
  isGif: boolean;
}

interface TileRect {
  index: number;
  row: number;
  col: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface ImageSplitterProps {
  toolId?: string | null;
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function buildEqualSplits(count: number): number[] {
  if (count <= 1) return [];
  return Array.from({ length: count - 1 }, (_, i) => (i + 1) / count);
}

function isUnequalSplits(splits: number[], count: number): boolean {
  if (splits.length !== Math.max(0, count - 1)) return false;
  return splits.some((v, i) => Math.abs(v - (i + 1) / count) > 0.001);
}

function yieldFrame(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && 'requestAnimationFrame' in window) {
      window.requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 0);
    }
  });
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function stripFileExtension(filename: string): string {
  const idx = filename.lastIndexOf('.');
  const base = idx > 0 ? filename.slice(0, idx) : filename;
  return base.replace(/[^\w\u4e00-\u9fa5-]+/g, '_').slice(0, 48) || 'image';
}

function isHeicFile(file: File): boolean {
  const lower = file.name.toLowerCase();
  return (
    file.type === 'image/heic' ||
    file.type === 'image/heif' ||
    lower.endsWith('.heic') ||
    lower.endsWith('.heif')
  );
}

function isGifFile(file: File): boolean {
  return file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif');
}

function isSupportedImage(file: File): boolean {
  if (file.type && file.type.startsWith('image/')) return true;
  const lower = file.name.toLowerCase();
  return /\.(jpe?g|png|webp|gif|bmp|heic|heif|avif)$/.test(lower);
}

function loadHtmlImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image decode failed'));
    img.src = url;
  });
}

export default function ImageSplitter({ toolId = null }: ImageSplitterProps) {
  const t = useTranslations('ImageSplitter');
  const locale = useLocale();
  const analyticsPath = ensureLocaleAnalyticsPath(ANALYTICS_PATH, locale);

  const [img, setImg] = useState<SourceImage | null>(null);
  const [rows, setRows] = useState(3);
  const [cols, setCols] = useState(3);
  const [rowSplits, setRowSplits] = useState<number[]>(() => buildEqualSplits(3));
  const [colSplits, setColSplits] = useState<number[]>(() => buildEqualSplits(3));
  const [isCustomMode, setIsCustomMode] = useState(false);
  const [draggingLine, setDraggingLine] = useState<{ axis: 'row' | 'col'; index: number } | null>(null);
  const [format, setFormat] = useState<ExportFormat>('png');
  const [quality, setQuality] = useState(92);

  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isExportingAll, setIsExportingAll] = useState(false);
  const [exportProgress, setExportProgress] = useState<{ current: number; total: number } | null>(null);
  const [downloadingIndex, setDownloadingIndex] = useState<number | null>(null);
  const [downloadedAllFeedback, setDownloadedAllFeedback] = useState(false);
  const [previewTileIndex, setPreviewTileIndex] = useState<number | null>(null);
  const [previewTileUrl, setPreviewTileUrl] = useState<string | null>(null);
  const [isSourcePreviewOpen, setIsSourcePreviewOpen] = useState(false);
  const [showSourceGridInPreview, setShowSourceGridInPreview] = useState(true);
  const [previewTargetHeight, setPreviewTargetHeight] = useState(360);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const sourceBoxRef = useRef<HTMLDivElement>(null);
  const justDraggedUntilRef = useRef(0);
  const imgUrlRef = useRef<string | null>(null);
  const loadIdRef = useRef(0);
  const mountedRef = useRef(true);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isAnyPreviewOpen = previewTileIndex !== null || isSourcePreviewOpen;
  useBodyScrollLock(isAnyPreviewOpen);
  useEscapeKey(isAnyPreviewOpen, () => {
    setPreviewTileIndex(null);
    setIsSourcePreviewOpen(false);
  });

  // 按视口高度自适应预览区目标高度，确保首屏同时完整呈现顶部操作栏与下方左右预览图
  useEffect(() => {
    const updateHeight = () => {
      const next = Math.round(clamp(window.innerHeight - 410, 260, 420));
      setPreviewTargetHeight(next);
    };
    updateHeight();
    window.addEventListener('resize', updateHeight);
    return () => window.removeEventListener('resize', updateHeight);
  }, []);

  // 组件卸载时释放 ObjectURL
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (imgUrlRef.current) URL.revokeObjectURL(imgUrlRef.current);
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  const revokeCurrentImage = useCallback(() => {
    if (imgUrlRef.current) {
      URL.revokeObjectURL(imgUrlRef.current);
      imgUrlRef.current = null;
    }
  }, []);

  // ===== 加载图片（含 HEIC 转换与超大尺寸降采样保护）=====
  const handleFileSelect = useCallback(
    async (file: File) => {
      setError(null);
      setDownloadedAllFeedback(false);

      if (!isSupportedImage(file)) {
        setError(t('errorInvalidImage'));
        return;
      }
      if (file.size > MAX_FILE_SIZE) {
        setError(t('errorFileTooLarge'));
        return;
      }

      const currentLoadId = ++loadIdRef.current;
      setIsProcessing(true);
      try {
        let workingBlob: Blob = file;
        const gifFlag = isGifFile(file);

        if (isHeicFile(file)) {
          try {
            const { heicTo } = await import('heic-to');
            workingBlob = await heicTo({
              blob: file,
              type: 'image/png',
              quality: 0.95,
            });
          } catch {
            try {
              const heic2any = (await import('heic2any')).default;
              const converted = await heic2any({
                blob: file,
                toType: 'image/png',
                quality: 0.95,
              });
              workingBlob = Array.isArray(converted) ? converted[0] : converted;
            } catch {
              if (mountedRef.current && loadIdRef.current === currentLoadId) {
                setError(t('errorHeicConversionFailed'));
              }
              return;
            }
          }
        }

        if (!mountedRef.current || loadIdRef.current !== currentLoadId) return;

        const tempUrl = URL.createObjectURL(workingBlob);
        let loadedImg: HTMLImageElement;
        try {
          loadedImg = await loadHtmlImage(tempUrl);
        } catch {
          URL.revokeObjectURL(tempUrl);
          if (mountedRef.current && loadIdRef.current === currentLoadId) {
            setError(t('errorInvalidImage'));
          }
          return;
        }

        if (!mountedRef.current || loadIdRef.current !== currentLoadId) {
          URL.revokeObjectURL(tempUrl);
          return;
        }

        let finalImg = loadedImg;
        let finalUrl = tempUrl;
        let finalW = loadedImg.naturalWidth;
        let finalH = loadedImg.naturalHeight;

        // 移动端 OOM 防御：极端超大图片降采样至安全边长
        const maxEdge = Math.max(finalW, finalH);
        if (maxEdge > MAX_SOURCE_EDGE) {
          const scale = MAX_SOURCE_EDGE / maxEdge;
          const nextW = Math.max(1, Math.round(finalW * scale));
          const nextH = Math.max(1, Math.round(finalH * scale));
          const canvas = document.createElement('canvas');
          canvas.width = nextW;
          canvas.height = nextH;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(loadedImg, 0, 0, nextW, nextH);
            const resizedBlob = await new Promise<Blob | null>((resolve) =>
              canvas.toBlob((b) => resolve(b), 'image/png'),
            );
            if (resizedBlob) {
              URL.revokeObjectURL(tempUrl);
              finalUrl = URL.createObjectURL(resizedBlob);
              finalImg = await loadHtmlImage(finalUrl);
              finalW = nextW;
              finalH = nextH;
            }
          }
        }

        if (!mountedRef.current || loadIdRef.current !== currentLoadId) {
          URL.revokeObjectURL(finalUrl);
          return;
        }

        revokeCurrentImage();
        imgUrlRef.current = finalUrl;
        setImg({
          image: finalImg,
          width: finalW,
          height: finalH,
          url: finalUrl,
          name: file.name,
          fileSize: file.size,
          isGif: gifFlag,
        });
      } catch (err) {
        console.error('Load image failed:', err);
        if (mountedRef.current && loadIdRef.current === currentLoadId) {
          setError(t('errorInvalidImage'));
        }
      } finally {
        if (mountedRef.current && loadIdRef.current === currentLoadId) {
          setIsProcessing(false);
        }
      }
    },
    [revokeCurrentImage, t],
  );

  // 支持 Ctrl+V / Cmd+V 全局粘贴图片
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            handleFileSelect(file);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [handleFileSelect]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFile(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDraggingFile(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDraggingFile(false);
      const files = e.dataTransfer.files;
      if (files && files.length > 0) {
        handleFileSelect(files[0]);
      }
    },
    [handleFileSelect],
  );

  const handleClearImage = useCallback(() => {
    revokeCurrentImage();
    setImg(null);
    setError(null);
    setExportProgress(null);
    setDownloadedAllFeedback(false);
    setPreviewTileIndex(null);
    setIsSourcePreviewOpen(false);
  }, [revokeCurrentImage]);

  const updateRows = useCallback((nextRows: number) => {
    const clamped = clamp(nextRows, MIN_GRID, MAX_GRID);
    setRows(clamped);
    setRowSplits(buildEqualSplits(clamped));
  }, []);

  const updateCols = useCallback((nextCols: number) => {
    const clamped = clamp(nextCols, MIN_GRID, MAX_GRID);
    setCols(clamped);
    setColSplits(buildEqualSplits(clamped));
  }, []);

  const applyPreset = useCallback((nextRows: number, nextCols: number) => {
    setRows(nextRows);
    setCols(nextCols);
    setRowSplits(buildEqualSplits(nextRows));
    setColSplits(buildEqualSplits(nextCols));
    setIsCustomMode(false);
  }, []);

  const handleResetEqualSplits = useCallback(() => {
    setRowSplits(buildEqualSplits(rows));
    setColSplits(buildEqualSplits(cols));
    setIsCustomMode(false);
  }, [rows, cols]);

  const handleSplitLinePointerDown = useCallback(
    (axis: 'row' | 'col', index: number, e: React.PointerEvent<HTMLDivElement>) => {
      e.stopPropagation();
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      setIsCustomMode(true);
      setDraggingLine({ axis, index });
      justDraggedUntilRef.current = Date.now() + 10000;
    },
    [],
  );

  const handleSplitLinePointerMove = useCallback(
    (axis: 'row' | 'col', index: number, e: React.PointerEvent<HTMLDivElement>) => {
      if (!draggingLine || draggingLine.axis !== axis || draggingLine.index !== index) return;
      const box = sourceBoxRef.current;
      if (!box) return;
      const rect = box.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      if (axis === 'col') {
        const raw = (e.clientX - rect.left) / rect.width;
        const minGap = Math.min(0.04, 0.5 / cols);
        const minVal = (index === 0 ? 0 : colSplits[index - 1]) + minGap;
        const maxVal = (index === colSplits.length - 1 ? 1 : colSplits[index + 1]) - minGap;
        const nextVal = clamp(raw, minVal, maxVal);
        setColSplits((prev) => {
          const next = [...prev];
          next[index] = nextVal;
          return next;
        });
      } else {
        const raw = (e.clientY - rect.top) / rect.height;
        const minGap = Math.min(0.04, 0.5 / rows);
        const minVal = (index === 0 ? 0 : rowSplits[index - 1]) + minGap;
        const maxVal = (index === rowSplits.length - 1 ? 1 : rowSplits[index + 1]) - minGap;
        const nextVal = clamp(raw, minVal, maxVal);
        setRowSplits((prev) => {
          const next = [...prev];
          next[index] = nextVal;
          return next;
        });
      }
    },
    [draggingLine, cols, rows, colSplits, rowSplits],
  );

  const handleSplitLinePointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDraggingLine(null);
    justDraggedUntilRef.current = Date.now() + 250;
  }, []);

  const isCustomSplit = useMemo(
    () => isUnequalSplits(rowSplits, rows) || isUnequalSplits(colSplits, cols),
    [rowSplits, rows, colSplits, cols],
  );

  const rowBounds = useMemo(() => [0, ...rowSplits, 1], [rowSplits]);
  const colBounds = useMemo(() => [0, ...colSplits, 1], [colSplits]);

  const colGridTemplate = useMemo(
    () =>
      colBounds
        .slice(1)
        .map((b, i) => `${(Math.max(0.01, b - colBounds[i]) * 100).toFixed(4)}fr`)
        .join(' '),
    [colBounds],
  );

  // ===== 精确像素切片坐标（支持均分与自定义不等分，保证无缝拼接）=====
  const tiles = useMemo<TileRect[]>(() => {
    if (!img) return [];
    const list: TileRect[] = [];
    let index = 0;
    for (let r = 0; r < rows; r++) {
      const y0 = Math.round(rowBounds[r] * img.height);
      const y1 = Math.round(rowBounds[r + 1] * img.height);
      const h = Math.max(1, y1 - y0);
      for (let c = 0; c < cols; c++) {
        const x0 = Math.round(colBounds[c] * img.width);
        const x1 = Math.round(colBounds[c + 1] * img.width);
        const w = Math.max(1, x1 - x0);
        list.push({ index, row: r, col: c, x: x0, y: y0, w, h });
        index += 1;
      }
    }
    return list;
  }, [img, rows, cols, rowBounds, colBounds]);

  const tileBaseSize = useMemo(() => {
    if (!img) return { w: 0, h: 0 };
    return {
      w: Math.round(img.width / cols),
      h: Math.round(img.height / rows),
    };
  }, [img, rows, cols]);

  // ===== 按需单块 Canvas 导出（绝不进入拖动滑块热路径）=====
  const renderTileBlob = useCallback(
    (tile: TileRect, targetFormat: ExportFormat, targetQuality: number): Promise<Blob | null> => {
      if (!img) return Promise.resolve(null);
      const canvas = document.createElement('canvas');
      canvas.width = tile.w;
      canvas.height = tile.h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return Promise.resolve(null);

      // JPEG 无 Alpha 通道：先铺纯白底，避免透明区域发黑
      if (targetFormat === 'jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, tile.w, tile.h);
      }

      ctx.drawImage(
        img.image,
        tile.x,
        tile.y,
        tile.w,
        tile.h,
        0,
        0,
        tile.w,
        tile.h,
      );

      const q = targetFormat === 'png' ? undefined : clamp(targetQuality / 100, 0.1, 1);
      return new Promise((resolve) => {
        canvas.toBlob((blob) => {
          // 显式释放临时画布内存
          canvas.width = 0;
          canvas.height = 0;
          resolve(blob);
        }, MIME_MAP[targetFormat], q);
      });
    },
    [img],
  );

  const triggerDownload = useCallback((blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, []);

  const handleDownloadSingle = useCallback(
    async (tile: TileRect) => {
      if (!img || downloadingIndex !== null || isExportingAll) return;
      setError(null);
      setDownloadingIndex(tile.index);
      try {
        const blob = await renderTileBlob(tile, format, quality);
        if (!blob) {
          setError(t('errorExport'));
          return;
        }
        const base = stripFileExtension(img.name);
        const ext = EXT_MAP[format];
        const filename = `${base}_r${tile.row + 1}_c${tile.col + 1}.${ext}`;
        triggerDownload(blob, filename);
        trackResourceAction(toolId, 'TOOL', 'IMAGE_SPLIT_DOWNLOAD_SINGLE', analyticsPath).catch(
          () => {},
        );
      } catch (err) {
        console.error('Single tile export failed:', err);
        setError(t('errorExport'));
      } finally {
        setDownloadingIndex(null);
      }
    },
    [img, downloadingIndex, isExportingAll, renderTileBlob, format, quality, triggerDownload, toolId, t, analyticsPath],
  );

  const handleDownloadAllZip = useCallback(async () => {
    if (!img || isExportingAll || tiles.length === 0) return;
    setError(null);
    setIsExportingAll(true);
    setExportProgress({ current: 0, total: tiles.length });

    try {
      const base = stripFileExtension(img.name);
      const ext = EXT_MAP[format];
      const entries: ZipEntryInput[] = [];

      // 只有 1 块时直接下载单图，不套多余 ZIP
      if (tiles.length === 1) {
        const blob = await renderTileBlob(tiles[0], format, quality);
        if (!blob) {
          setError(t('errorExport'));
          return;
        }
        triggerDownload(blob, `${base}_1x1.${ext}`);
        trackResourceAction(toolId, 'TOOL', 'IMAGE_SPLIT_DOWNLOAD_SINGLE', analyticsPath).catch(
          () => {},
        );
        return;
      }

      const padLen = String(tiles.length).length;
      for (let i = 0; i < tiles.length; i++) {
        const tile = tiles[i];
        const blob = await renderTileBlob(tile, format, quality);
        if (!blob) {
          setError(t('errorExport'));
          return;
        }
        const num = String(i + 1).padStart(padLen, '0');
        entries.push({
          name: `${base}_${num}_r${tile.row + 1}c${tile.col + 1}.${ext}`,
          blob,
        });
        setExportProgress({ current: i + 1, total: tiles.length });
        // 定期让出主线程，保持进度条与页面响应流畅
        if ((i + 1) % 4 === 0 || i === tiles.length - 1) {
          await yieldFrame();
        }
      }

      const zipBlob = await createZipBlob(entries);
      triggerDownload(zipBlob, `${base}_${rows}x${cols}_split.zip`);
      setDownloadedAllFeedback(true);
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = setTimeout(() => setDownloadedAllFeedback(false), 2500);
      trackResourceAction(toolId, 'TOOL', 'IMAGE_SPLIT_DOWNLOAD_ZIP', analyticsPath).catch(
        () => {},
      );
    } catch (err) {
      console.error('Batch zip export failed:', err);
      setError(t('errorExport'));
    } finally {
      setIsExportingAll(false);
      setExportProgress(null);
    }
  }, [
    img,
    isExportingAll,
    tiles,
    format,
    quality,
    rows,
    cols,
    renderTileBlob,
    triggerDownload,
    toolId,
    t,
    analyticsPath,
  ]);

  const totalTiles = rows * cols;
  const activePresetId =
    isCustomMode || isCustomSplit
      ? null
      : (GRID_PRESETS.find((p) => p.rows === rows && p.cols === cols)?.id ?? null);
  const previewGap = cols >= 8 || rows >= 8 ? 4 : 8;

  // 根据原图宽高比与视口自适应高度约束右侧预览网格最大宽度，与左侧原图高度严格一致且完整呈现
  const previewMaxWidth = useMemo(() => {
    if (!img) return undefined;
    const totalGapY = (rows - 1) * previewGap;
    const totalGapX = (cols - 1) * previewGap;
    const availImgHeight = Math.max(160, previewTargetHeight - totalGapY);
    const fittedImgWidth = (img.width / img.height) * availImgHeight;
    return `${Math.max(200, Math.round(fittedImgWidth + totalGapX))}px`;
  }, [img, rows, cols, previewGap, previewTargetHeight]);

  const activePreviewTile =
    previewTileIndex !== null && previewTileIndex >= 0 && previewTileIndex < tiles.length
      ? tiles[previewTileIndex]
      : null;

  // 切换行列导致索引越界时自动关闭大图预览
  useEffect(() => {
    if (previewTileIndex !== null && previewTileIndex >= tiles.length) {
      setPreviewTileIndex(null);
    }
  }, [previewTileIndex, tiles.length]);

  // 仅在打开单块大图预览时按需渲染该单块高清图，关闭或切换时立即释放 ObjectURL
  useEffect(() => {
    setPreviewTileUrl(null);
    if (!activePreviewTile || !img) {
      return;
    }
    let cancelled = false;
    let objectUrl: string | null = null;

    renderTileBlob(activePreviewTile, 'png', 100).then((blob) => {
      if (cancelled || !blob) return;
      objectUrl = URL.createObjectURL(blob);
      setPreviewTileUrl(objectUrl);
    });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [activePreviewTile, img, renderTileBlob]);

  // 大图预览支持左右方向键切换相邻分块
  useEffect(() => {
    if (previewTileIndex === null || tiles.length <= 1) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setPreviewTileIndex((prev) => (prev === null ? null : (prev - 1 + tiles.length) % tiles.length));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setPreviewTileIndex((prev) => (prev === null ? null : (prev + 1) % tiles.length));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewTileIndex, tiles.length]);

  return (
    <>
      {error && (
        <div className="mb-3 p-3 bg-red-50 border border-red-100 rounded-xl text-red-600 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/jpg,image/png,image/webp,image/gif,image/bmp,image/heic,image/heif,.heic,.heif"
        onChange={(e) => {
          const files = e.target.files;
          if (files && files.length > 0) handleFileSelect(files[0]);
          e.target.value = '';
        }}
        className="hidden"
      />

      {!img ? (
        <div className="apple-glass rounded-2xl p-5 md:p-6">
          <div className="max-w-2xl mx-auto">
            <div
              className={`
                relative border-2 border-dashed rounded-2xl p-8 sm:p-12 text-center cursor-pointer
                transition-all duration-300
                ${isDraggingFile ? 'border-[#e52129] bg-red-50/50' : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'}
                ${isProcessing ? 'pointer-events-none opacity-60' : ''}
              `}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <div className="flex flex-col items-center gap-4">
                <div
                  className={`w-16 h-16 rounded-full flex items-center justify-center transition-colors duration-300 ${
                    isDraggingFile ? 'bg-[#e52129]' : 'bg-gray-100'
                  }`}
                >
                  {isProcessing ? (
                    <Loader2 className="w-8 h-8 text-[#e52129] animate-spin" />
                  ) : (
                    <Upload
                      className={`w-8 h-8 ${isDraggingFile ? 'text-white' : 'text-gray-400'}`}
                    />
                  )}
                </div>
                <div>
                  <p className="text-lg font-medium text-gray-900 mb-1">
                    {isProcessing
                      ? t('converting')
                      : isDraggingFile
                        ? t('dropZoneDragging')
                        : t('dropZone')}
                  </p>
                  <p className="text-sm text-gray-500">
                    {t('orClick')} | {t('orPaste')}
                  </p>
                </div>
                <p className="text-xs text-gray-400">{t('supportedFormats')}</p>
              </div>
            </div>
          </div>
          <p className="mt-8 text-center text-xs text-gray-400 lg:whitespace-nowrap">
            {t('privacyNotice')}
          </p>
        </div>
      ) : (
        <>
          <div className="space-y-4">
            {/* ===== 上排：左右分区一体化操作栏（左侧分割参数，右侧导出下载）===== */}
            <div className="bg-white border border-gray-100 rounded-2xl p-4 sm:p-5 shadow-sm">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-stretch">
                {/* 左侧：预设分段条 + 尺寸摘要（第一行） / 行数与列数等宽滑块（第二行） */}
                <div className="lg:col-span-7 flex flex-col justify-between gap-3 min-w-0">
                  {/* 第一行：移动端 3×2 等宽网格 / 桌面端紧凑分段条 + 块数/尺寸摘要 */}
                  <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2.5">
                    <div
                      className="grid grid-cols-3 w-full sm:w-auto sm:inline-flex sm:flex-wrap items-center gap-1 p-1 bg-gray-100 rounded-xl sm:rounded-lg"
                      role="group"
                      aria-label={t('presetsLabel')}
                    >
                      {GRID_PRESETS.map((preset) => {
                        const active = activePresetId === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => applyPreset(preset.rows, preset.cols)}
                            className={`h-8 sm:h-7 px-2 sm:px-2.5 rounded-lg sm:rounded-md text-xs font-medium transition-colors whitespace-nowrap truncate text-center ${
                              active
                                ? 'bg-[#e52129] text-white shadow-sm'
                                : 'text-gray-600 hover:text-gray-900 hover:bg-white/60'
                            }`}
                          >
                            {t(`preset_${preset.id}`)}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => setIsCustomMode(true)}
                        className={`h-8 sm:h-7 px-2 sm:px-2.5 rounded-lg sm:rounded-md text-xs font-medium transition-colors whitespace-nowrap truncate text-center ${
                          isCustomMode || isCustomSplit
                            ? 'bg-[#e52129] text-white shadow-sm'
                            : 'text-gray-600 hover:text-gray-900 hover:bg-white/60'
                        }`}
                      >
                        {t('preset_custom')}
                      </button>
                    </div>

                    <span className="text-xs text-gray-400 tabular-nums whitespace-nowrap text-center sm:text-right">
                      <strong className="font-semibold text-gray-700">{totalTiles}</strong> {t('tileUnit')} ·{' '}
                      {isCustomSplit ? t('customSizeLabel') : `${tileBaseSize.w} × ${tileBaseSize.h} px`}
                    </span>
                  </div>

                  {/* 第二行：行数与列数等宽滑块，移动端增大触控热区 */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-5 min-h-[38px] items-center">
                    <div className="flex items-center gap-2">
                      <label htmlFor="split-rows" className="text-xs font-medium text-gray-500 shrink-0 min-w-[2.5rem] sm:min-w-0">
                        {t('rowsLabel')}
                      </label>
                      <button
                        type="button"
                        onClick={() => updateRows(rows - 1)}
                        disabled={rows <= MIN_GRID}
                        className="w-7 h-7 sm:w-6 sm:h-6 rounded-md bg-gray-100 hover:bg-gray-200 text-gray-600 inline-flex items-center justify-center shrink-0 disabled:opacity-40 transition-colors"
                        aria-label={t('decreaseRows')}
                      >
                        <Minus className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                      </button>
                      <RangeSlider
                        id="split-rows"
                        min={MIN_GRID}
                        max={MAX_GRID}
                        step={1}
                        value={rows}
                        recommendedValue={3}
                        onChange={(v) => updateRows(v)}
                        className="flex-1 min-w-0"
                      />
                      <button
                        type="button"
                        onClick={() => updateRows(rows + 1)}
                        disabled={rows >= MAX_GRID}
                        className="w-7 h-7 sm:w-6 sm:h-6 rounded-md bg-gray-100 hover:bg-gray-200 text-gray-600 inline-flex items-center justify-center shrink-0 disabled:opacity-40 transition-colors"
                        aria-label={t('increaseRows')}
                      >
                        <Plus className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                      </button>
                      <span className="w-6 sm:w-5 text-right text-xs font-semibold text-[#e52129] tabular-nums shrink-0">
                        {rows}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <label htmlFor="split-cols" className="text-xs font-medium text-gray-500 shrink-0 min-w-[2.5rem] sm:min-w-0">
                        {t('colsLabel')}
                      </label>
                      <button
                        type="button"
                        onClick={() => updateCols(cols - 1)}
                        disabled={cols <= MIN_GRID}
                        className="w-7 h-7 sm:w-6 sm:h-6 rounded-md bg-gray-100 hover:bg-gray-200 text-gray-600 inline-flex items-center justify-center shrink-0 disabled:opacity-40 transition-colors"
                        aria-label={t('decreaseCols')}
                      >
                        <Minus className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                      </button>
                      <RangeSlider
                        id="split-cols"
                        min={MIN_GRID}
                        max={MAX_GRID}
                        step={1}
                        value={cols}
                        recommendedValue={3}
                        onChange={(v) => updateCols(v)}
                        className="flex-1 min-w-0"
                      />
                      <button
                        type="button"
                        onClick={() => updateCols(cols + 1)}
                        disabled={cols >= MAX_GRID}
                        className="w-7 h-7 sm:w-6 sm:h-6 rounded-md bg-gray-100 hover:bg-gray-200 text-gray-600 inline-flex items-center justify-center shrink-0 disabled:opacity-40 transition-colors"
                        aria-label={t('increaseCols')}
                      >
                        <Plus className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                      </button>
                      <span className="w-6 sm:w-5 text-right text-xs font-semibold text-[#e52129] tabular-nums shrink-0">
                        {cols}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 右侧：输出格式 + 质量滑块（第一行） / 打包下载主按钮（第二行） */}
                <div className="lg:col-span-5 pt-3.5 lg:pt-0 border-t lg:border-t-0 lg:border-l border-gray-100 lg:pl-5 flex flex-col justify-between gap-3 min-w-0">
                  <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2.5">
                    <div className="grid grid-cols-3 w-full sm:w-auto sm:inline-grid gap-1 p-1 bg-gray-100 rounded-xl sm:rounded-lg">
                      {FORMATS.map((fmt) => {
                        const active = format === fmt;
                        return (
                          <button
                            key={fmt}
                            type="button"
                            onClick={() => setFormat(fmt)}
                            className={`sm:min-w-[52px] h-8 sm:h-7 px-2.5 rounded-lg sm:rounded-md text-xs font-medium uppercase tracking-wide transition-colors ${
                              active
                                ? 'bg-[#e52129] text-white shadow-sm'
                                : 'text-gray-500 hover:text-gray-700'
                            }`}
                          >
                            {fmt === 'jpeg' ? 'JPG' : fmt}
                          </button>
                        );
                      })}
                    </div>

                    {format === 'png' ? (
                      <span className="text-xs text-gray-400 text-center sm:text-right">
                        {t('pngLosslessHint')}
                      </span>
                    ) : (
                      <div className="flex items-center gap-2 w-full sm:w-auto">
                        <label htmlFor="split-quality" className="text-xs font-medium text-gray-600 shrink-0">
                          {t('qualityLabel')}
                        </label>
                        <RangeSlider
                          id="split-quality"
                          min={60}
                          max={100}
                          step={1}
                          value={quality}
                          recommendedValue={92}
                          onChange={(v) => setQuality(clamp(v, 60, 100))}
                          className="flex-1 sm:flex-none sm:w-28"
                        />
                        <span className="text-xs font-semibold text-[#e52129] tabular-nums w-9 text-right shrink-0">
                          {quality}%
                        </span>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handleDownloadAllZip}
                    disabled={isExportingAll || isProcessing}
                    className="w-full min-h-[38px] inline-flex items-center justify-center gap-2 px-4 bg-[#e52129] text-white rounded-xl text-sm font-medium hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
                  >
                    {isExportingAll ? (
                      <>
                        <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                        <span className="tabular-nums">
                          {exportProgress
                            ? t('exportingProgress', {
                                current: exportProgress.current,
                                total: exportProgress.total,
                              })
                            : t('exporting')}
                        </span>
                      </>
                    ) : downloadedAllFeedback ? (
                      <>
                        <Check className="w-4 h-4 shrink-0" />
                        <span>{t('downloadedFeedback')}</span>
                      </>
                    ) : (
                      <>
                        {totalTiles > 1 ? (
                          <Archive className="w-4 h-4 shrink-0" />
                        ) : (
                          <Download className="w-4 h-4 shrink-0" />
                        )}
                        <span>
                          {totalTiles > 1
                            ? t('downloadAllZip', { count: totalTiles })
                            : t('downloadSingle')}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* ===== 下排：原图与分割网格 + 分割预览（同行等高、首屏完整可见）===== */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* 原图与网格叠加卡片 */}
              <div
                className="bg-white border border-gray-100 rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col min-w-0"
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {t('sourceTitle')}
                    </p>
                    <p className="text-xs text-gray-400 tabular-nums truncate">
                      {img.width} × {img.height} px · {formatBytes(img.fileSize)}
                      {totalTiles > 1 ? ` · ${t('dragLineHint')}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {isCustomSplit && (
                      <button
                        type="button"
                        onClick={handleResetEqualSplits}
                        className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg text-xs font-medium text-[#e52129] bg-red-50 hover:bg-red-100 transition-colors"
                        title={t('resetEqual')}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{t('resetEqual')}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg text-xs font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 transition-colors"
                      title={t('changeImage')}
                    >
                      <ImagePlus className="w-3.5 h-3.5" />
                      <span>{t('changeImage')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleClearImage}
                      className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-gray-400 hover:bg-red-50 hover:text-[#e52129] transition-colors"
                      title={t('clearImage')}
                      aria-label={t('clearImage')}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* 原图 + 可拖拽分割线（点击空白处放大预览，拖动红线自由调整位置） */}
                <div className="relative flex-1 rounded-xl bg-[#f9fafb] border border-gray-100 p-2.5 sm:p-4 flex items-center justify-center min-h-[240px]">
                  <div
                    ref={sourceBoxRef}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      if (Date.now() < justDraggedUntilRef.current) return;
                      setIsSourcePreviewOpen(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setIsSourcePreviewOpen(true);
                      }
                    }}
                    title={t('inspectSourceTitle')}
                    aria-label={t('inspectSourceTitle')}
                    className="group relative inline-block max-w-full leading-none select-none cursor-zoom-in rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e52129]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={img.url}
                      alt={img.name}
                      className="block max-w-full w-auto h-auto rounded-md"
                      style={{ maxHeight: `${previewTargetHeight}px` }}
                      draggable={false}
                    />

                    {/* 外框参考线 */}
                    <div className="absolute inset-0 pointer-events-none rounded-md ring-1 ring-[#e52129]/75" />

                    {/* 悬停放大预览提示层（拖动分割线时隐藏） */}
                    {!draggingLine && (
                      <div className="absolute inset-0 flex items-center justify-center rounded-md bg-black/0 group-hover:bg-black/15 transition-colors pointer-events-none">
                        <span className="opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/90 text-gray-800 shadow-md">
                          <ZoomIn className="w-4 h-4" />
                        </span>
                      </div>
                    )}

                    {/* 可拖拽垂直分割线 */}
                    {colSplits.map((ratio, idx) => {
                      const isDraggingThis = draggingLine?.axis === 'col' && draggingLine.index === idx;
                      const showGrip = isCustomMode || isCustomSplit || isDraggingThis;
                      return (
                        <div
                          key={`col-${idx}`}
                          role="separator"
                          aria-orientation="vertical"
                          aria-label={`${t('colsLabel')} ${idx + 1}`}
                          onClick={(e) => e.stopPropagation()}
                          onPointerDown={(e) => handleSplitLinePointerDown('col', idx, e)}
                          onPointerMove={(e) => handleSplitLinePointerMove('col', idx, e)}
                          onPointerUp={handleSplitLinePointerUp}
                          onPointerCancel={handleSplitLinePointerUp}
                          className="group/line absolute top-0 bottom-0 z-10 w-6 -ml-3 sm:w-4 sm:-ml-2 cursor-col-resize flex items-center justify-center"
                          style={{ left: `${ratio * 100}%`, touchAction: 'none' }}
                        >
                          <div
                            className={`h-full transition-all ${
                              isDraggingThis
                                ? 'w-[2.5px] bg-[#e52129] shadow-[0_0_0_1px_rgba(255,255,255,0.95)]'
                                : 'w-[1.5px] bg-[#e52129]/85 group-hover/line:w-[2.5px] group-hover/line:bg-[#e52129] shadow-[0_0_0_0.5px_rgba(255,255,255,0.85)]'
                            }`}
                          />
                          <span
                            className={`absolute w-2.5 h-7 rounded-full bg-white border-2 border-[#e52129] shadow-sm transition-opacity ${
                              showGrip ? 'opacity-100' : 'opacity-0 group-hover/line:opacity-100'
                            }`}
                          />
                          {isDraggingThis && (
                            <span className="absolute top-2 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-black/80 text-white text-[10px] font-medium tabular-nums whitespace-nowrap pointer-events-none shadow">
                              {Math.round(ratio * img.width)} px
                            </span>
                          )}
                        </div>
                      );
                    })}

                    {/* 可拖拽水平分割线 */}
                    {rowSplits.map((ratio, idx) => {
                      const isDraggingThis = draggingLine?.axis === 'row' && draggingLine.index === idx;
                      const showGrip = isCustomMode || isCustomSplit || isDraggingThis;
                      return (
                        <div
                          key={`row-${idx}`}
                          role="separator"
                          aria-orientation="horizontal"
                          aria-label={`${t('rowsLabel')} ${idx + 1}`}
                          onClick={(e) => e.stopPropagation()}
                          onPointerDown={(e) => handleSplitLinePointerDown('row', idx, e)}
                          onPointerMove={(e) => handleSplitLinePointerMove('row', idx, e)}
                          onPointerUp={handleSplitLinePointerUp}
                          onPointerCancel={handleSplitLinePointerUp}
                          className="group/line absolute left-0 right-0 z-10 h-6 -mt-3 sm:h-4 sm:-mt-2 cursor-row-resize flex items-center justify-center"
                          style={{ top: `${ratio * 100}%`, touchAction: 'none' }}
                        >
                          <div
                            className={`w-full transition-all ${
                              isDraggingThis
                                ? 'h-[2.5px] bg-[#e52129] shadow-[0_0_0_1px_rgba(255,255,255,0.95)]'
                                : 'h-[1.5px] bg-[#e52129]/85 group-hover/line:h-[2.5px] group-hover/line:bg-[#e52129] shadow-[0_0_0_0.5px_rgba(255,255,255,0.85)]'
                            }`}
                          />
                          <span
                            className={`absolute h-2.5 w-7 rounded-full bg-white border-2 border-[#e52129] shadow-sm transition-opacity ${
                              showGrip ? 'opacity-100' : 'opacity-0 group-hover/line:opacity-100'
                            }`}
                          />
                          {isDraggingThis && (
                            <span className="absolute left-2 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-black/80 text-white text-[10px] font-medium tabular-nums whitespace-nowrap pointer-events-none shadow">
                              {Math.round(ratio * img.height)} px
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {isProcessing && (
                    <div className="absolute inset-0 z-20 bg-white/75 flex flex-col items-center justify-center gap-2 rounded-xl">
                      <Loader2 className="w-7 h-7 text-[#e52129] animate-spin" />
                      <p className="text-xs text-gray-600">{t('converting')}</p>
                    </div>
                  )}
                </div>

                {img.isGif && (
                  <p className="mt-2.5 text-xs text-amber-600 bg-amber-50 border border-amber-100 rounded-lg px-2.5 py-1.5">
                    {t('gifFirstFrameNotice')}
                  </p>
                )}
              </div>

              {/* 实时分割预览卡片 */}
              <div className="bg-white border border-gray-100 rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col min-w-0">
                <div className="mb-3">
                  <p className="text-sm font-medium text-gray-900">{t('previewTitle')}</p>
                  <p className="text-xs text-gray-400">{t('previewHint')}</p>
                </div>

                {/* 高性能 CSS 切片网格预览：支持均分与自定义不等分比例 */}
                <div className="flex-1 rounded-xl bg-[#f9fafb] border border-gray-100 p-2.5 sm:p-4 flex items-center justify-center min-h-[240px]">
                  <div
                    className="grid w-full mx-auto"
                    style={{
                      gridTemplateColumns: colGridTemplate,
                      gap: `${previewGap}px`,
                      maxWidth: previewMaxWidth,
                    }}
                  >
                    {tiles.map((tile) => {
                      const isDownloadingThis = downloadingIndex === tile.index;
                      return (
                        <div
                          key={`${rows}-${cols}-${tile.index}`}
                          role="button"
                          tabIndex={0}
                          onClick={() => setPreviewTileIndex(tile.index)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setPreviewTileIndex(tile.index);
                            }
                          }}
                          title={t('inspectSingleTitle', { index: tile.index + 1 })}
                          aria-label={t('inspectSingleTitle', { index: tile.index + 1 })}
                          className="group relative overflow-hidden rounded-md bg-white border border-gray-200/80 shadow-sm cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e52129]"
                          style={{
                            aspectRatio: `${tile.w} / ${tile.h}`,
                            backgroundImage:
                              'linear-gradient(45deg, #f3f4f6 25%, transparent 25%), linear-gradient(-45deg, #f3f4f6 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #f3f4f6 75%), linear-gradient(-45deg, transparent 75%, #f3f4f6 75%)',
                            backgroundSize: '12px 12px',
                            backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0',
                          }}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={img.url}
                            alt={`${img.name} #${tile.index + 1}`}
                            draggable={false}
                            className="absolute max-w-none pointer-events-none select-none"
                            style={{
                              width: `${(img.width / tile.w) * 100}%`,
                              height: `${(img.height / tile.h) * 100}%`,
                              left: `${-(tile.x / tile.w) * 100}%`,
                              top: `${-(tile.y / tile.h) * 100}%`,
                            }}
                          />

                          {/* 悬停放大预览提示层 */}
                          <div className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/25 transition-colors pointer-events-none">
                            <span className="opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center justify-center w-8 h-8 rounded-full bg-white/90 text-gray-800 shadow-md">
                              <ZoomIn className="w-4 h-4" />
                            </span>
                          </div>

                          {/* 右下角独立下载按钮（阻止冒泡，避免与点击预览冲突） */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDownloadSingle(tile);
                            }}
                            disabled={isExportingAll || downloadingIndex !== null}
                            className="absolute bottom-1 right-1 z-10 w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-white/95 hover:bg-[#e52129] text-gray-700 hover:text-white shadow-sm opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-all inline-flex items-center justify-center disabled:cursor-not-allowed"
                            title={t('downloadSingleTitle', { index: tile.index + 1 })}
                            aria-label={t('downloadSingleTitle', { index: tile.index + 1 })}
                          >
                            {isDownloadingThis ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Download className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <p className="mt-8 text-center text-xs text-gray-400 lg:whitespace-nowrap">
            {t('privacyNotice')}
          </p>

          {/* 原图与分割网格放大预览弹窗（Lightbox） */}
          {isSourcePreviewOpen &&
            typeof document !== 'undefined' &&
            createPortal(
              <div
                className="fixed inset-0 bg-black/90 backdrop-blur-sm z-[120] flex items-center justify-center p-4 touch-manipulation"
                onClick={() => setIsSourcePreviewOpen(false)}
                role="dialog"
                aria-modal="true"
                aria-label={t('inspectSourceTitle')}
              >
                <button
                  type="button"
                  aria-label={t('closePreview')}
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsSourcePreviewOpen(false);
                  }}
                  className="fixed top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] z-20 flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white border border-white/15 backdrop-blur-md active:scale-95 hover:bg-black/80 transition-all"
                >
                  <X className="w-6 h-6" />
                </button>

                <div
                  className="relative inline-block max-w-[90vw] max-h-[78vh] leading-none select-none"
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.url}
                    alt={img.name}
                    className="block max-w-[90vw] max-h-[78vh] w-auto h-auto rounded-lg shadow-2xl"
                    draggable={false}
                  />
                  {showSourceGridInPreview && (
                    <div className="absolute inset-0 pointer-events-none rounded-lg overflow-hidden ring-1 ring-[#e52129]/80">
                      {colSplits.map((ratio, idx) => (
                        <div
                          key={`lb-col-${idx}`}
                          className="absolute top-0 bottom-0 w-[1.5px] -ml-[0.75px] bg-[#e52129]/85 shadow-[0_0_0_0.5px_rgba(255,255,255,0.85)]"
                          style={{ left: `${ratio * 100}%` }}
                        />
                      ))}
                      {rowSplits.map((ratio, idx) => (
                        <div
                          key={`lb-row-${idx}`}
                          className="absolute left-0 right-0 h-[1.5px] -mt-[0.75px] bg-[#e52129]/85 shadow-[0_0_0_0.5px_rgba(255,255,255,0.85)]"
                          style={{ top: `${ratio * 100}%` }}
                        />
                      ))}
                    </div>
                  )}
                </div>

                {/* 底部信息与网格线开关 */}
                <div
                  className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 px-3.5 py-2 rounded-full bg-black/70 border border-white/15 backdrop-blur-md max-w-[calc(100vw-2rem)]"
                  onClick={(e) => e.stopPropagation()}
                >
                  <span className="text-xs sm:text-sm font-medium text-white">
                    {t('sourceTitle')}
                  </span>
                  <span className="text-xs text-white/65 tabular-nums">
                    {img.width} × {img.height} px · {rows} × {cols}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowSourceGridInPreview((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3 h-8 rounded-full text-xs font-medium transition-colors ${
                      showSourceGridInPreview
                        ? 'bg-[#e52129] text-white hover:bg-red-700'
                        : 'bg-white/20 text-white hover:bg-white/30'
                    }`}
                  >
                    <Grid3X3 className="w-3.5 h-3.5" />
                    <span>
                      {showSourceGridInPreview ? t('hideGridLines') : t('showGridLines')}
                    </span>
                  </button>
                </div>
              </div>,
              document.body,
            )}

          {/* 单块高清放大预览弹窗（Lightbox） */}
          {activePreviewTile &&
            typeof document !== 'undefined' &&
            createPortal(
              <div
                className="fixed inset-0 bg-black/90 backdrop-blur-sm z-[120] flex items-center justify-center p-4 touch-manipulation"
                onClick={() => setPreviewTileIndex(null)}
                role="dialog"
                aria-modal="true"
                aria-label={t('inspectSingleTitle', { index: activePreviewTile.index + 1 })}
              >
                <button
                  type="button"
                  aria-label={t('closePreview')}
                  onClick={(e) => {
                    e.stopPropagation();
                    setPreviewTileIndex(null);
                  }}
                  className="fixed top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] z-20 flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white border border-white/15 backdrop-blur-md active:scale-95 hover:bg-black/80 transition-all"
                >
                  <X className="w-6 h-6" />
                </button>

                {tiles.length > 1 && (
                  <>
                    <button
                      type="button"
                      aria-label={t('prevTile')}
                      onClick={(e) => {
                        e.stopPropagation();
                        setPreviewTileIndex((prev) =>
                          prev === null ? null : (prev - 1 + tiles.length) % tiles.length,
                        );
                      }}
                      className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 z-20 w-11 h-11 sm:w-12 sm:h-12 bg-black/50 backdrop-blur-md border border-white/15 rounded-full flex items-center justify-center text-white hover:bg-black/75 active:scale-95 transition-all"
                    >
                      <ChevronLeft className="w-6 h-6" />
                    </button>

                    <button
                      type="button"
                      aria-label={t('nextTile')}
                      onClick={(e) => {
                        e.stopPropagation();
                        setPreviewTileIndex((prev) =>
                          prev === null ? null : (prev + 1) % tiles.length,
                        );
                      }}
                      className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 z-20 w-11 h-11 sm:w-12 sm:h-12 bg-black/50 backdrop-blur-md border border-white/15 rounded-full flex items-center justify-center text-white hover:bg-black/75 active:scale-95 transition-all"
                    >
                      <ChevronRight className="w-6 h-6" />
                    </button>
                  </>
                )}

                <div
                  className="relative flex items-center justify-center max-w-[90vw] max-h-[75vh]"
                  onClick={(e) => e.stopPropagation()}
                >
                  {previewTileUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={previewTileUrl}
                      alt={`${img.name} #${activePreviewTile.index + 1}`}
                      className="max-w-[90vw] max-h-[75vh] object-contain rounded-lg shadow-2xl"
                      style={{
                        backgroundColor: '#f9fafb',
                        backgroundImage:
                          'linear-gradient(45deg, #d8dce1 25%, transparent 25%), linear-gradient(-45deg, #d8dce1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #d8dce1 75%), linear-gradient(-45deg, transparent 75%, #d8dce1 75%)',
                        backgroundSize: '16px 16px',
                        backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0',
                      }}
                    />
                  ) : (
                    <Loader2 className="w-8 h-8 text-white animate-spin" />
                  )}
                </div>

                {/* 底部信息与显式单块下载栏 */}
                <div
                  className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 px-3.5 py-2 rounded-full bg-black/70 border border-white/15 backdrop-blur-md max-w-[calc(100vw-2rem)]"
                  onClick={(e) => e.stopPropagation()}
                >
                  <span className="text-xs sm:text-sm font-medium text-white tabular-nums">
                    #{activePreviewTile.index + 1} / {tiles.length}
                  </span>
                  <span className="text-xs text-white/60 tabular-nums">
                    {t('tilePosition', {
                      row: activePreviewTile.row + 1,
                      col: activePreviewTile.col + 1,
                    })}{' '}
                    · {activePreviewTile.w} × {activePreviewTile.h} px
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDownloadSingle(activePreviewTile)}
                    disabled={isExportingAll || downloadingIndex !== null}
                    className="inline-flex items-center gap-1.5 px-3 h-8 rounded-full bg-[#e52129] hover:bg-red-700 text-white text-xs font-medium transition-colors disabled:opacity-50"
                  >
                    {downloadingIndex === activePreviewTile.index ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Download className="w-3.5 h-3.5" />
                    )}
                    <span>{t('downloadThisTile')}</span>
                  </button>
                </div>
              </div>,
              document.body,
            )}
        </>
      )}
    </>
  );
}
