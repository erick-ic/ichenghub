'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock';
import { useEscapeKey } from '@/hooks/useEscapeKey';
import { normalizePromptImages } from '@/lib/prompt-images';
import { reportBrokenImage, BROKEN_IMAGE_PLACEHOLDER } from '@/lib/broken-image-reporter';

interface ColorExtractedImageProps {
  src?: string;
  images?: string[];
  alt: string;
  className?: string;
  unoptimized?: boolean;
  promptId?: string;
}

export default function ColorExtractedImage({
  src,
  images,
  alt,
  className = '',
  unoptimized = false,
  promptId,
}: ColorExtractedImageProps) {
  const slides = useMemo(() => normalizePromptImages(src, images), [src, images]);
  const count = slides.length;
  const hasMultiple = count > 1;

  // 首尾克隆实现无缝循环轮播：[last, ...slides, first]
  const loopSlides = useMemo(
    () => (hasMultiple ? [slides[count - 1], ...slides, slides[0]] : slides),
    [hasMultiple, slides, count]
  );

  const [trackIndex, setTrackIndex] = useState(hasMultiple ? 1 : 0);
  const [isTransitionEnabled, setIsTransitionEnabled] = useState(true);
  const trackIndexRef = useRef(trackIndex);
  trackIndexRef.current = trackIndex;
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  // 破图兜底：记录失效 URL，切换为占位图并静默上报
  const [brokenUrls, setBrokenUrls] = useState<Record<string, boolean>>({});
  const handleImageError = useCallback(
    (url: string) => {
      if (!url) return;
      setBrokenUrls((prev) => {
        if (prev[url]) return prev;
        reportBrokenImage(url, 'prompt', promptId);
        return { ...prev, [url]: true };
      });
    },
    [promptId]
  );

  const effectiveSrc = (url: string) =>
    brokenUrls[url] ? BROKEN_IMAGE_PLACEHOLDER : url;
  const didSwipeRef = useRef(false);

  const safeIndex = hasMultiple
    ? (((trackIndex - 1) % count) + count) % count
    : 0;
  const currentSrc = slides[safeIndex] || src || '';

  useBodyScrollLock(isPreviewOpen);
  useEscapeKey(isPreviewOpen, () => setIsPreviewOpen(false));

  useEffect(() => {
    setIsTransitionEnabled(false);
    setTrackIndex(hasMultiple ? 1 : 0);
  }, [hasMultiple, count, src]);

  useEffect(() => {
    if (isTransitionEnabled) return;
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setIsTransitionEnabled(true);
      });
    });
    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
    };
  }, [isTransitionEnabled]);

  const snapIfAtClone = useCallback(() => {
    if (!hasMultiple) return;
    if (trackIndex === count + 1) {
      setIsTransitionEnabled(false);
      setTrackIndex(1);
    } else if (trackIndex === 0) {
      setIsTransitionEnabled(false);
      setTrackIndex(count);
    }
  }, [hasMultiple, trackIndex, count]);

  useEffect(() => {
    if (!hasMultiple) return;
    if (trackIndex !== 0 && trackIndex !== count + 1) return;
    const fallback = setTimeout(snapIfAtClone, 560);
    return () => clearTimeout(fallback);
  }, [hasMultiple, trackIndex, count, snapIfAtClone]);

  const goPrev = useCallback(() => {
    if (!hasMultiple) return;
    if (isPreviewOpen) {
      setIsTransitionEnabled(false);
      setTrackIndex(((safeIndex - 1 + count) % count) + 1);
      return;
    }
    if (trackIndexRef.current <= 0) {
      setIsTransitionEnabled(false);
      setTrackIndex(count);
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          setIsTransitionEnabled(true);
          setTrackIndex(count - 1);
        });
      });
      return;
    }
    setIsTransitionEnabled(true);
    setTrackIndex((prev) => prev - 1);
  }, [hasMultiple, isPreviewOpen, safeIndex, count]);

  const goNext = useCallback(() => {
    if (!hasMultiple) return;
    if (isPreviewOpen) {
      setIsTransitionEnabled(false);
      setTrackIndex(((safeIndex + 1) % count) + 1);
      return;
    }
    if (trackIndexRef.current >= count + 1) {
      setIsTransitionEnabled(false);
      setTrackIndex(1);
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          setIsTransitionEnabled(true);
          setTrackIndex(2);
        });
      });
      return;
    }
    setIsTransitionEnabled(true);
    setTrackIndex((prev) => prev + 1);
  }, [hasMultiple, isPreviewOpen, safeIndex, count]);

  const goToIndex = useCallback(
    (idx: number) => {
      if (!hasMultiple) return;
      setIsTransitionEnabled(true);
      setTrackIndex(idx + 1);
    },
    [hasMultiple]
  );

  // 详情页多图无缝循环自动轮播（每 4.5 秒切换），仅在手指触摸拖拽中、灯箱预览打开、页面不可见或减少动效时暂停
  useEffect(() => {
    if (!hasMultiple || isPaused || isPreviewOpen) return;
    if (typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    let timer: ReturnType<typeof setTimeout> | null = null;

    const scheduleNext = () => {
      if (document.hidden) return;
      timer = setTimeout(() => {
        goNext();
      }, 4500);
    };

    const handleVisibilityChange = () => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      if (!document.hidden) {
        scheduleNext();
      }
    };

    scheduleNext();
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      if (timer) clearTimeout(timer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [hasMultiple, isPaused, isPreviewOpen, safeIndex, goNext]);

  // 灯箱打开时支持键盘左右方向键切换
  useEffect(() => {
    if (!isPreviewOpen || !hasMultiple) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isPreviewOpen, hasMultiple, goPrev, goNext]);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (!hasMultiple) return;
    const touch = e.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    didSwipeRef.current = false;
    setIsPaused(true);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!hasMultiple) return;
    setIsPaused(false);
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    // 仅在明显的横向滑动时触发切图，避免移动端纵向滚屏时误触
    if (Math.abs(deltaX) >= 36 && Math.abs(deltaX) > Math.abs(deltaY) * 1.2) {
      didSwipeRef.current = true;
      if (deltaX < 0) {
        goNext();
      } else {
        goPrev();
      }
      window.setTimeout(() => {
        didSwipeRef.current = false;
      }, 300);
    }
  };

  const handleTouchCancel = () => {
    touchStartRef.current = null;
    if (hasMultiple) setIsPaused(false);
  };

  const handleStageClick = () => {
    if (didSwipeRef.current) return;
    setIsPreviewOpen(true);
  };

  const isUrlUnoptimized = (url: string) => unoptimized || url.startsWith('http');

  return (
    <>
      <div className={className}>
        <div
          className="group/stage relative w-full rounded-2xl overflow-hidden shadow-[0_20px_40px_rgba(0,0,0,0.04)] border border-[#D2D2D7] select-none touch-pan-y"
          onClick={handleStageClick}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchCancel}
        >
          {/* 随当前轮播图动态变化的毛玻璃氛围底图 */}
          <div className="absolute inset-0 w-full h-full">
            {currentSrc && (
              <Image
                key={currentSrc}
                src={effectiveSrc(currentSrc)}
                alt=""
                fill
                priority
                onError={() => handleImageError(currentSrc)}
                className="object-cover cursor-pointer transition-opacity duration-500"
                style={{
                  filter: 'blur(10px) brightness(0.85)',
                  transform: 'scale(1.1)',
                }}
                unoptimized={isUrlUnoptimized(currentSrc)}
              />
            )}
          </div>

          {/* 主图无缝循环轮播轨道（移动端更紧凑，桌面端严格 450px 与右侧栏等高对齐） */}
          <div className="relative z-10 w-full h-[340px] sm:h-[450px] overflow-hidden">
            <div
              className={`flex h-full w-full ${
                isTransitionEnabled ? 'transition-transform duration-500 ease-out' : ''
              }`}
              style={{ transform: `translateX(-${trackIndex * 100}%)` }}
              onTransitionEnd={(e) => {
                if (e.target === e.currentTarget && e.propertyName === 'transform') {
                  snapIfAtClone();
                }
              }}
            >
              {loopSlides.map((url, idx) => (
                <div key={`${url}-${idx}`} className="relative h-full w-full shrink-0">
                  <Image
                    src={effectiveSrc(url)}
                    alt={hasMultiple ? `${alt} (${safeIndex + 1}/${slides.length})` : alt}
                    fill
                    priority={idx === (hasMultiple ? 1 : 0)}
                    onError={() => handleImageError(url)}
                    className="object-contain cursor-pointer"
                    unoptimized={isUrlUnoptimized(url)}
                  />
                </div>
              ))}
            </div>
          </div>

          {hasMultiple && (
            <>
              {/* 右上角磨砂计数胶囊 */}
              <span className="pointer-events-none absolute right-3.5 top-3.5 z-20 rounded-full border border-white/15 bg-black/45 px-2.5 py-1 text-xs font-medium text-white/95 backdrop-blur-md tabular-nums">
                {safeIndex + 1} / {slides.length}
              </span>

              {/* 桌面端悬停浮现左右毛玻璃切换箭头（移动端使用滑动与下方缩略图切换） */}
              <button
                type="button"
                aria-label="Previous image"
                onClick={(e) => {
                  e.stopPropagation();
                  goPrev();
                }}
                className="hidden sm:flex absolute left-3 top-1/2 z-20 h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/75 bg-white/80 text-zinc-800 shadow-md backdrop-blur-md opacity-0 transition-all duration-200 group-hover/stage:opacity-100 focus:opacity-100 hover:scale-105 hover:bg-white active:scale-95"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Next image"
                onClick={(e) => {
                  e.stopPropagation();
                  goNext();
                }}
                className="hidden sm:flex absolute right-3 top-1/2 z-20 h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/75 bg-white/80 text-zinc-800 shadow-md backdrop-blur-md opacity-0 transition-all duration-200 group-hover/stage:opacity-100 focus:opacity-100 hover:scale-105 hover:bg-white active:scale-95"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
        </div>

        {/* 多图缩略图切换条（置于画幅外部下方，不遮挡海报底部文字细节） */}
        {hasMultiple && (
          <div className="no-scrollbar mt-3 flex items-center gap-2.5 overflow-x-auto px-0.5 py-0.5">
            {slides.map((url, idx) => {
              const active = idx === safeIndex;
              return (
                <button
                  key={`${url}-${idx}`}
                  type="button"
                  onClick={() => goToIndex(idx)}
                  aria-label={`View image ${idx + 1}`}
                  aria-current={active ? 'true' : undefined}
                  className={`relative h-14 w-11 sm:h-16 sm:w-12 shrink-0 overflow-hidden rounded-xl border bg-white/80 transition-all duration-200 ${
                    active
                      ? 'border-zinc-900 ring-2 ring-zinc-900/15 opacity-100 shadow-sm'
                      : 'border-zinc-200/90 opacity-60 hover:opacity-100 hover:border-zinc-300'
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={effectiveSrc(url)}
                    alt={`${alt} ${idx + 1}`}
                    loading="lazy"
                    onError={() => handleImageError(url)}
                    className="h-full w-full object-cover"
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 全屏灯箱预览（多图时同样支持左右切换与滑动） */}
      {isPreviewOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 touch-manipulation animate-fade-in"
          onClick={() => {
            if (didSwipeRef.current) return;
            setIsPreviewOpen(false);
          }}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchCancel}
          role="dialog"
          aria-modal="true"
        >
          {hasMultiple && (
            <span className="fixed top-[max(1.25rem,env(safe-area-inset-top))] left-[max(1.25rem,env(safe-area-inset-left))] z-20 rounded-full border border-white/15 bg-black/55 px-3 py-1.5 text-xs font-medium text-white/95 backdrop-blur-md tabular-nums">
              {safeIndex + 1} / {slides.length}
            </span>
          )}

          <button
            type="button"
            aria-label="Close preview"
            className="fixed top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] z-20 flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white border border-white/15 backdrop-blur-md active:scale-95 hover:bg-black/80 transition-all touch-manipulation"
            onClick={(e) => {
              e.stopPropagation();
              setIsPreviewOpen(false);
            }}
          >
            <X className="w-6 h-6" />
          </button>

          {hasMultiple && (
            <>
              <button
                type="button"
                aria-label="Previous image"
                className="hidden sm:flex fixed left-[max(1rem,env(safe-area-inset-left))] top-1/2 z-20 h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/55 text-white backdrop-blur-md transition-all hover:bg-black/80 active:scale-95"
                onClick={(e) => {
                  e.stopPropagation();
                  goPrev();
                }}
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
              <button
                type="button"
                aria-label="Next image"
                className="hidden sm:flex fixed right-[max(1rem,env(safe-area-inset-right))] top-1/2 z-20 h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/55 text-white backdrop-blur-md transition-all hover:bg-black/80 active:scale-95"
                onClick={(e) => {
                  e.stopPropagation();
                  goNext();
                }}
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            </>
          )}

          <div className="relative w-full h-full max-w-4xl max-h-[82dvh] pointer-events-none">
            {currentSrc && (
              <Image
                key={currentSrc}
                src={effectiveSrc(currentSrc)}
                alt={hasMultiple ? `${alt} (${safeIndex + 1}/${slides.length})` : alt}
                fill
                onError={() => handleImageError(currentSrc)}
                className="object-contain"
                unoptimized={isUrlUnoptimized(currentSrc)}
              />
            )}
          </div>

          {hasMultiple && (
            <div
              className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/15 bg-black/55 px-3.5 py-2 backdrop-blur-md"
              onClick={(e) => e.stopPropagation()}
            >
              {slides.map((_, idx) => {
                const active = idx === safeIndex;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => goToIndex(idx)}
                    aria-label={`Go to image ${idx + 1}`}
                    className={`h-2 rounded-full transition-all duration-200 ${
                      active ? 'w-6 bg-white' : 'w-2 bg-white/45 hover:bg-white/80'
                    }`}
                  />
                );
              })}
            </div>
          )}
        </div>
      )}
    </>
  );
}
