'use client';

import { useState, useCallback, useRef, memo, startTransition, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Upload, Download, Loader2, ZoomIn, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Image from 'next/image';
import imageCompression from 'browser-image-compression';
import { trackResourceAction } from '@/app/actions/statsActions';
import { ensureLocaleAnalyticsPath } from '@/lib/analytics-path';
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock';
import { useEscapeKey } from '@/hooks/useEscapeKey';
import RangeSlider from '@/components/ui/RangeSlider';
import { extractIccFromHeic, injectIccIntoJpeg } from '@/lib/heic-icc';
import { consumeHandoffFile } from '@/lib/tool-file-handoff';

interface ImageInfo {
  file: File;
  url: string;
  size: number;
}

interface ImagePreviewProps {
  url: string;
  title: string;
  size: number;
  formatFileSize: (bytes: number) => string;
  onPreview: () => void;
}

const ImagePreview = memo<ImagePreviewProps>(({ url, title, onPreview }) => (
  <div className="aspect-video bg-gray-50 rounded-xl overflow-hidden flex items-center justify-center relative cursor-pointer group">
    <Image
      src={url}
      alt={title}
      width={400}
      height={225}
      className="max-w-full max-h-full object-contain"
      unoptimized
    />
    <button
      onClick={onPreview}
      className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100"
    >
      <ZoomIn className="w-8 h-8 text-white drop-shadow-lg" />
    </button>
  </div>
));
ImagePreview.displayName = 'ImagePreview';

/**
 * 兼容性调度器：在支持的环境下使用 requestIdleCallback，
 * 在 iOS 等不支持的环境下回退到 setTimeout
 */
const runInIdle = (callback: () => void) => {
  if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
    (window as any).requestIdleCallback(callback);
  } else {
    setTimeout(callback, 0);
  }
};

/**
 * Pure client-side SVG minifier: removes comments, metadata, redundant whitespace,
 * and rounds long decimal coordinates according to the quality slider (10-100).
 */
function minifySvgText(rawSvg: string, qualityValue: number): string {
  const decimals = qualityValue >= 90 ? 3 : qualityValue >= 70 ? 2 : qualityValue >= 40 ? 1 : 0;
  let out = rawSvg
    // Remove XML prolog & DOCTYPE
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    // Remove HTML/XML comments
    .replace(/<!--[\s\S]*?-->/g, '')
    // Remove editor metadata blocks
    .replace(/<metadata[\s\S]*?<\/metadata>/gi, '')
    // Remove Inkscape / Illustrator / Sketch namespaced attributes
    .replace(/\s+(?:inkscape|sodipodi|sketch|xmlns:(?:inkscape|sodipodi|sketch|dc|cc|rdf))="[^"]*"/gi, '')
    // Collapse whitespace between tags
    .replace(/>\s+</g, '><')
    // Collapse consecutive spaces/newlines inside tags
    .replace(/\s{2,}/g, ' ')
    .trim();

  // Round overly precise floating point numbers in path data & numeric attributes
  out = out.replace(/(\d+\.\d{2,})/g, (match) => {
    const num = Number(match);
    if (Number.isNaN(num)) return match;
    return Number(num.toFixed(decimals)).toString();
  });

  return out;
}

function getExtensionFromMime(mime: string, fallbackName: string): string {
  switch (mime) {
    case 'image/jpeg':
      return 'jpg';
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'image/avif':
      return 'avif';
    case 'image/svg+xml':
      return 'svg';
    case 'image/bmp':
      return 'bmp';
    default:
      return fallbackName.split('.').pop()?.toLowerCase() || 'png';
  }
}

interface ImageCompressorProps {
  // 对应 ToolCard 的稳定 ID，由服务端页面按 /imgcompress 解析注入
  toolId?: string | null;
}

export default function ImageCompressor({ toolId = null }: ImageCompressorProps) {
  const t = useTranslations('ImageCompressor');
  const locale = useLocale();
  const analyticsPath = ensureLocaleAnalyticsPath('/imgcompress', locale);
  const [isCompressing, setIsCompressing] = useState(false);
  const [originalImage, setOriginalImage] = useState<ImageInfo | null>(null);
  const [compressedImage, setCompressedImage] = useState<ImageInfo | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quality, setQuality] = useState(80);
  const [previewMode, setPreviewMode] = useState<'original' | 'compressed' | null>(null);
  useBodyScrollLock(previewMode !== null);
  useEscapeKey(previewMode !== null, () => setPreviewMode(null));
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isProcessing = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const pendingQualityRef = useRef<number | null>(null);
  const originalUrlRef = useRef<string | null>(null);
  const compressedUrlRef = useRef<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    originalUrlRef.current = originalImage?.url ?? null;
  }, [originalImage]);

  useEffect(() => {
    compressedUrlRef.current = compressedImage?.url ?? null;
  }, [compressedImage]);

  // 组件卸载时中止进行中的压缩任务并释放所有 Blob Object URL，防止大图片常驻内存
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      if (originalUrlRef.current) {
        URL.revokeObjectURL(originalUrlRef.current);
        originalUrlRef.current = null;
      }
      if (compressedUrlRef.current) {
        URL.revokeObjectURL(compressedUrlRef.current);
        compressedUrlRef.current = null;
      }
    };
  }, []);

  const formatFileSize = useCallback((bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }, []);

  const compressImage = useCallback(async (file: File, qualityValue: number, signal: AbortSignal) => {
    try {
      const fileExt = file.name.toLowerCase().split('.').pop() || '';
      const isSvg = file.type === 'image/svg+xml' || fileExt === 'svg';
      let compressedFile: File;

      if (isSvg) {
        const rawText = await file.text();
        if (signal.aborted) return;
        const minified = minifySvgText(rawText, qualityValue);
        compressedFile = new File([minified], file.name, { type: 'image/svg+xml' });
      } else {
        const isAvifOrGif =
          file.type === 'image/avif' ||
          file.type === 'image/gif' ||
          fileExt === 'avif' ||
          fileExt === 'gif';
        const options = {
          maxSizeMB: 30,
          maxWidthOrHeight: 1024,
          useWebWorker: true,
          initialQuality: qualityValue / 100,
          ...(isAvifOrGif ? { fileType: 'image/webp' } : {}),
          signal,
        };

        compressedFile = await imageCompression(file, options);
      }

      if (signal.aborted) {
        return;
      }

      const compressedUrl = URL.createObjectURL(compressedFile);
      
      setCompressedImage(prev => {
        if (prev?.url) {
          URL.revokeObjectURL(prev.url);
        }
        return {
          file: compressedFile,
          url: compressedUrl,
          size: compressedFile.size,
        };
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setError(t('errorCompression'));
      console.error('Image compression failed:', err);
    }
  }, [t]);

  const startCompression = useCallback((file: File, qualityValue: number) => {
    return new Promise<void>((resolve) => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }

      const abortController = new AbortController();
      abortControllerRef.current = abortController;

      setIsCompressing(true);

      runInIdle(async () => {
        await compressImage(file, qualityValue, abortController.signal);

        if (!abortController.signal.aborted) {
          startTransition(() => {
            setIsCompressing(false);
          });
          
          if (pendingQualityRef.current !== null && pendingQualityRef.current !== qualityValue) {
            const pendingQuality = pendingQualityRef.current;
            pendingQualityRef.current = null;
            await startCompression(file, pendingQuality);
          } else {
            pendingQualityRef.current = null;
          }
        }

        if (abortControllerRef.current === abortController) {
          abortControllerRef.current = null;
        }
        resolve();
      });
    });
  }, [compressImage]);

  const handleFileSelect = useCallback(async (file: File) => {
    if (isProcessing.current) return;
    
    const supportedTypes = [
      'image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/bmp',
      'image/heic', 'image/heif', 'image/avif', 'image/gif', 'image/svg+xml'
    ];
    const supportedExts = ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'heic', 'heif', 'avif', 'gif', 'svg'];
    
    const fileExt = file.name.toLowerCase().split('.').pop() || '';
    const isTypeSupported = supportedTypes.includes(file.type) || supportedExts.includes(fileExt);
    
    if (!isTypeSupported) {
      setError(t('errorInvalidImage'));
      return;
    }

    const MAX_FILE_SIZE = 30 * 1024 * 1024;
    if (file.size > MAX_FILE_SIZE) {
      setError(t('errorFileTooLarge'));
      return;
    }

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }

    isProcessing.current = true;
    setError(null);
    setCompressedImage(prev => {
      if (prev?.url) {
        URL.revokeObjectURL(prev.url);
      }
      return null;
    });
    pendingQualityRef.current = null;

    let fileToProcess = file;
    const isHeic = file.type === 'image/heic' || file.type === 'image/heif' || fileExt === 'heic' || fileExt === 'heif';
    
    if (isHeic) {
      setIsCompressing(true);
      try {
        let blob: Blob;
        try {
          const { heicTo } = await import('heic-to/next');
          blob = await heicTo({
            blob: file,
            type: 'image/jpeg',
            quality: 0.9,
          });
        } catch {
          const heic2any = (await import('heic2any')).default;
          const convertedBlob = await heic2any({
            blob: file,
            toType: 'image/jpeg',
            quality: 0.8,
          });
          blob = Array.isArray(convertedBlob) ? convertedBlob[0] : convertedBlob;
        }

        try {
          const iccProfile = await extractIccFromHeic(file);
          if (iccProfile) {
            blob = await injectIccIntoJpeg(blob, iccProfile);
          }
        } catch {
          // Non-fatal fallback
        }

        fileToProcess = new File([blob], file.name.replace(/\.[^/.]+$/, '.jpg'), {
          type: 'image/jpeg',
        });
      } catch (err) {
        console.error('HEIC Conversion failed:', err);
        setError(t('errorHeicConversionFailed'));
        setIsCompressing(false);
        isProcessing.current = false;
        return;
      }
    }

    if (!mountedRef.current) {
      isProcessing.current = false;
      return;
    }

    const originalUrl = URL.createObjectURL(fileToProcess);
    setPreviewMode(null);
    pendingQualityRef.current = null;
    setCompressedImage(prev => {
      if (prev?.url) {
        URL.revokeObjectURL(prev.url);
      }
      return null;
    });
    setOriginalImage(prev => {
      if (prev?.url) {
        URL.revokeObjectURL(prev.url);
      }
      return {
        file: fileToProcess,
        url: originalUrl,
        size: fileToProcess.size,
      };
    });

    if (typeof window !== 'undefined' && window.scrollY > 0) {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }

    await startCompression(fileToProcess, quality);

    isProcessing.current = false;
  }, [t, quality, startCompression]);

  const handleFileSelectRef = useRef(handleFileSelect);
  handleFileSelectRef.current = handleFileSelect;

  // Receive one-time handed-off image from /convert via local IndexedDB (?handoff=...)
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
          void handleFileSelectRef.current(file);
        }
      })
      .catch(() => {
        // Ignore if handoff expired or already consumed
      });
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      handleFileSelect(files[0]);
    }
  }, [handleFileSelect]);

  const handleClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      handleFileSelect(files[0]);
    }
    e.target.value = '';
  }, [handleFileSelect]);

  // Global Ctrl+V / Cmd+V paste support
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            void handleFileSelectRef.current(file);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

  const handleDownload = useCallback(async () => {
    if (!compressedImage) return;

    const url = compressedImage.url;
    const link = document.createElement('a');
    link.href = url;
    const originalName = originalImage?.file.name || 'compressed-image';
    const ext = getExtensionFromMime(compressedImage.file.type, originalName);
    const baseName = originalName.replace(/\.[^/.]+$/, '');
    link.download = `${baseName}_compressed.${ext}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    await trackResourceAction(toolId, 'TOOL', 'IMAGE_COMPRESS_SUCCESS', analyticsPath);
  }, [compressedImage, originalImage, toolId, analyticsPath]);

  const handleReselect = useCallback(() => {
    if (isCompressing || !fileInputRef.current) return;
    fileInputRef.current.value = '';
    fileInputRef.current.click();
  }, [isCompressing]);

  const handleQualityChange = useCallback((value: number) => {
    if (value >= 10 && value <= 100) {
      setQuality(value);
      
      if (originalImage) {
        if (isCompressing) {
          pendingQualityRef.current = value;
        } else {
          startCompression(originalImage.file, value);
        }
      }
    }
  }, [originalImage, isCompressing, startCompression]);

  const compressionRatio = originalImage && compressedImage && originalImage.size > 0
    ? Math.max(0, Math.round((1 - compressedImage.size / originalImage.size) * 100))
    : 0;

  const increaseRatio = originalImage && compressedImage && originalImage.size > 0
    ? Math.max(0, Math.round((compressedImage.size / originalImage.size - 1) * 100))
    : 0;

  const hasCompressionGain = originalImage && compressedImage
    ? compressedImage.size < originalImage.size
    : false;

  return (
    <div>
      <div className="max-w-2xl mx-auto">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,.heic,.heif,.avif,.svg,.bmp,.gif"
        onChange={handleFileChange}
        className="hidden"
      />
      {!originalImage ? (
        <div
          className={`
            relative border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer
            transition-all duration-300
            ${isDragging
              ? 'border-[#e52129] bg-red-50/50'
              : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
            }
            ${isCompressing ? 'pointer-events-none opacity-50' : ''}
          `}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={handleClick}
        >

          <div className="flex flex-col items-center gap-4">
            <div className={`
              w-16 h-16 rounded-full flex items-center justify-center
              transition-colors duration-300
              ${isDragging ? 'bg-[#e52129]' : 'bg-gray-100'}
            `}>
              <Upload className={`w-8 h-8 ${isDragging ? 'text-white' : 'text-gray-400'}`} />
            </div>
            <div>
              <p className="text-lg font-medium text-gray-900 mb-1">
                {isDragging ? t('dropZoneDragging') : t('dropZone')}
              </p>
              <p className="text-sm text-gray-500">
                {t('orClick')} | {t('orPaste')}
              </p>
            </div>
            <p className="text-xs text-gray-400">
              {t('supportedFormats')}
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-medium text-gray-600">{t('compressionQuality')}</span>
              <span className="text-sm font-bold text-[#e52129]">{quality}%</span>
            </div>
            <RangeSlider
              min={10}
              max={100}
              step={1}
              value={quality}
              recommendedValue={80}
              onChange={handleQualityChange}
              className="w-full"
            />
            <div className="flex justify-between mt-2 text-xs text-gray-400">
              <span>10% ({t('lowQuality')})</span>
              <span>100% ({t('originalQuality')})</span>
            </div>
          </div>

          {isCompressing && (
            <div className="flex flex-col items-center justify-center py-16 bg-gray-50 rounded-2xl">
              <div className="relative">
                <div className="w-20 h-20 border-4 border-gray-200 rounded-full"></div>
                <div className="absolute inset-0 w-20 h-20 border-4 border-t-[#e52129] rounded-full animate-spin"></div>
                <Loader2 className="absolute inset-0 m-auto w-8 h-8 text-[#e52129] animate-pulse" />
              </div>
              <p className="mt-4 text-gray-600">{t('compressing')}</p>
              <p className="text-sm text-gray-400">{t('compressingHint')}</p>
            </div>
          )}

          {compressedImage && (
            <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm">
              <div className="grid grid-cols-1 md:grid-cols-2">
                <div className="p-6 border-b md:border-b-0 md:border-r border-gray-100 relative">
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-sm font-medium text-gray-600">{t('originalImage')}</span>
                    <span className="text-xs px-2 py-1 bg-gray-100 rounded-full text-gray-500">
                      {formatFileSize(originalImage.size)}
                    </span>
                  </div>
                  <ImagePreview
                    url={originalImage.url}
                    title={t('originalImage')}
                    size={originalImage.size}
                    formatFileSize={formatFileSize}
                    onPreview={() => setPreviewMode('original')}
                  />
                  <p className="text-xs text-gray-400 text-center mt-2">{t('clickToPreview')}</p>
                </div>

                <div className="p-6 relative">
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-sm font-medium text-gray-600">{t('compressedImage')}</span>
                    <span className="text-xs px-2 py-1 bg-red-50 rounded-full text-[#e52129]">
                      {formatFileSize(compressedImage.size)}
                    </span>
                  </div>
                  <ImagePreview
                    url={compressedImage.url}
                    title={t('compressedImage')}
                    size={compressedImage.size}
                    formatFileSize={formatFileSize}
                    onPreview={() => setPreviewMode('compressed')}
                  />
                  <p className="text-xs text-gray-400 text-center mt-2">{t('clickToPreview')}</p>
                </div>
              </div>

              <div className="px-6 py-4 bg-gradient-to-r from-red-50 to-transparent border-t border-gray-100">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                      hasCompressionGain ? 'bg-[#e52129]' : 'bg-gray-200'
                    }`}>
                      <span className={`font-bold text-sm ${
                        hasCompressionGain ? 'text-white' : 'text-gray-600'
                      }`}>
                        {hasCompressionGain ? `-${compressionRatio}%` : `+${increaseRatio}%`}
                      </span>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">{t('compressionRatio')}</p>
                      <p className="text-xs text-gray-500">
                        {formatFileSize(originalImage.size)} → {formatFileSize(compressedImage.size)}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={handleDownload}
                    disabled={isCompressing}
                    className="inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-[#e52129] text-white rounded-xl font-medium hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed w-full md:w-auto"
                  >
                    <Download className="w-4 h-4" />
                    {t('downloadButton')}
                  </button>
                </div>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleReselect}
            disabled={isCompressing}
            className="w-full py-3 border border-gray-200 text-gray-600 rounded-xl font-medium hover:bg-gray-50 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {t('resetButton')}
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 bg-red-50 border border-red-100 rounded-xl text-red-600 text-sm">
          {error}
        </div>
      )}

      {typeof document !== 'undefined' && previewMode && createPortal(
        <div 
          className="fixed inset-0 bg-black/90 backdrop-blur-sm z-[120] flex items-center justify-center p-4 touch-manipulation animate-fade-in"
          onClick={() => setPreviewMode(null)}
          role="dialog"
          aria-modal="true"
        >
          <button 
            type="button"
            aria-label="Close preview"
            onClick={(e) => {
              e.stopPropagation();
              setPreviewMode(null);
            }}
            className="fixed top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] z-20 flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white border border-white/15 backdrop-blur-md active:scale-95 hover:bg-black/80 transition-all touch-manipulation"
          >
            <X className="w-6 h-6" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPreviewMode(previewMode === 'original' ? 'compressed' : 'original');
            }}
            className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 z-20 w-11 h-11 sm:w-12 sm:h-12 bg-black/50 backdrop-blur-md border border-white/15 rounded-full flex items-center justify-center text-white hover:bg-black/75 active:scale-95 transition-all touch-manipulation"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPreviewMode(previewMode === 'original' ? 'compressed' : 'original');
            }}
            className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 z-20 w-11 h-11 sm:w-12 sm:h-12 bg-black/50 backdrop-blur-md border border-white/15 rounded-full flex items-center justify-center text-white hover:bg-black/75 active:scale-95 transition-all touch-manipulation"
          >
            <ChevronRight className="w-6 h-6" />
          </button>

          <Image
            src={(previewMode === 'original' ? originalImage?.url : compressedImage?.url) || ''}
            alt={previewMode === 'original' ? t('originalImage') : t('compressedImage')}
            width={1200}
            height={800}
            className="max-w-full max-h-full object-contain"
            unoptimized
            onClick={(e) => e.stopPropagation()}
          />

          <div className="absolute bottom-4 flex items-center gap-4">
            <span className={`px-3 py-1 rounded-full text-sm ${
              previewMode === 'original' 
                ? 'bg-white text-black' 
                : 'bg-[#e52129] text-white'
            }`}>
              {previewMode === 'original' ? t('originalImage') : t('compressedImage')}
            </span>
            <span className="text-white/70 text-sm">
              {previewMode === 'original' 
                ? formatFileSize(originalImage?.size || 0) 
                : formatFileSize(compressedImage?.size || 0)}
            </span>
          </div>

          <div className="absolute bottom-16 flex items-center gap-2">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setPreviewMode('original');
              }}
              className={`px-4 py-2 rounded-full text-sm transition-colors ${
                previewMode === 'original'
                  ? 'bg-white text-black'
                  : 'bg-white/20 text-white hover:bg-white/30'
              }`}
            >
              {t('originalImage')}
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setPreviewMode('compressed');
              }}
              className={`px-4 py-2 rounded-full text-sm transition-colors ${
                previewMode === 'compressed'
                  ? 'bg-[#e52129] text-white'
                  : 'bg-white/20 text-white hover:bg-white/30'
              }`}
            >
              {t('compressedImage')}
            </button>
          </div>
        </div>,
        document.body,
      )}

      </div>

      <p className="text-center text-xs text-gray-400 mt-8 lg:whitespace-nowrap">
        {t('privacyNotice')}
      </p>
    </div>
  );
}
