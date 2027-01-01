'use client';

import { Copy, Check, Eye, Heart, Star, ChevronLeft, ChevronRight } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, usePathname } from '@/navigation';
import { useLocale } from 'next-intl';
import { trackResourceAction } from '@/app/actions/statsActions';
import { copyToClipboard } from '@/lib/copyUtils';
import { normalizePromptImages } from '@/lib/prompt-images';
import { reportBrokenImage, BROKEN_IMAGE_PLACEHOLDER } from '@/lib/broken-image-reporter';

export interface PromptData {
  id: string;
  platform: string;
  imageUrl: string;
  imageUrls?: string[];
  title: string;
  category: string;
  promptText: string;
  views: number;
  likes: number;
  favorites: number;
  createdAt?: string;
}

interface PromptCardProps {
  data: PromptData;
  onBeforeNavigate?: () => void;
}

export default function PromptCard({ data, onBeforeNavigate }: PromptCardProps) {
  const [copied, setCopied] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const didSwipeRef = useRef(false);
  const swipeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (swipeTimerRef.current) clearTimeout(swipeTimerRef.current);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);
  const pathname = usePathname();
  const locale = useLocale();

  const images = useMemo(
    () => normalizePromptImages(data.imageUrl, data.imageUrls),
    [data.imageUrl, data.imageUrls]
  );
  const count = images.length;
  const hasMultiple = count > 1;

  // 首尾克隆实现无缝循环轮播：[last, ...images, first]
  const loopImages = useMemo(
    () => (hasMultiple ? [images[count - 1], ...images, images[0]] : images),
    [hasMultiple, images, count]
  );
  const [trackIndex, setTrackIndex] = useState(hasMultiple ? 1 : 0);
  const [isTransitionEnabled, setIsTransitionEnabled] = useState(true);
  const trackIndexRef = useRef(trackIndex);
  trackIndexRef.current = trackIndex;

  // 破图兜底：记录失效 URL，切换为占位图并静默上报
  const [brokenUrls, setBrokenUrls] = useState<Record<string, boolean>>({});
  const handleImageError = useCallback(
    (url: string) => {
      if (!url) return;
      setBrokenUrls((prev) => {
        if (prev[url]) return prev;
        reportBrokenImage(url, 'prompt', data.id);
        return { ...prev, [url]: true };
      });
    },
    [data.id]
  );

  useEffect(() => {
    setIsTransitionEnabled(false);
    setTrackIndex(hasMultiple ? 1 : 0);
  }, [hasMultiple, count]);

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

  const safeIndex = hasMultiple
    ? (((trackIndex - 1) % count) + count) % count
    : 0;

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

  // 兜底：若页面切换导致 transitionend 未触发，自动静默复位
  useEffect(() => {
    if (!hasMultiple) return;
    if (trackIndex !== 0 && trackIndex !== count + 1) return;
    const fallback = setTimeout(snapIfAtClone, 560);
    return () => clearTimeout(fallback);
  }, [hasMultiple, trackIndex, count, snapIfAtClone]);

  const stepNext = useCallback(() => {
    if (!hasMultiple) return;
    if (trackIndexRef.current >= count + 1) {
      // 已处于末尾克隆帧时快速连点：先无感复位到真实首帧，下一帧再顺滑切到第 2 张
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
  }, [hasMultiple, count]);

  const stepPrev = useCallback(() => {
    if (!hasMultiple) return;
    if (trackIndexRef.current <= 0) {
      // 已处于开头克隆帧时快速连点：先无感复位到真实末帧，下一帧再顺滑切到倒数第 2 张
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
  }, [hasMultiple, count]);

  // 多图卡片错峰无缝循环自动轮播（4.0s~5.0s），仅在手指触摸拖拽中、页面不可见或系统开启减少动效时暂停
  const autoPlayDelayMs = useMemo(() => {
    let hash = 0;
    for (let i = 0; i < data.id.length; i++) {
      hash = (hash * 31 + data.id.charCodeAt(i)) | 0;
    }
    return 4000 + (Math.abs(hash) % 4) * 350;
  }, [data.id]);

  useEffect(() => {
    if (!hasMultiple || isPaused) return;
    if (typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    let timer: ReturnType<typeof setTimeout> | null = null;

    const scheduleNext = () => {
      if (document.hidden) return;
      timer = setTimeout(() => {
        stepNext();
      }, autoPlayDelayMs);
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
  }, [hasMultiple, isPaused, safeIndex, autoPlayDelayMs, stepNext]);

  const goPrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    stepPrev();
  };

  const goNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    stepNext();
  };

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
        stepNext();
      } else {
        stepPrev();
      }
      if (swipeTimerRef.current) clearTimeout(swipeTimerRef.current);
      swipeTimerRef.current = setTimeout(() => {
        didSwipeRef.current = false;
      }, 300);
    }
  };

  const handleTouchCancel = () => {
    touchStartRef.current = null;
    if (hasMultiple) setIsPaused(false);
  };

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const success = await copyToClipboard(data.promptText);
    if (success) {
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    }

    const fullPath = `/${locale}${pathname}`;
    trackResourceAction(data.id, 'PROMPT', 'COPY', fullPath).catch(() => {});
  };

  const handleCardLinkClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (didSwipeRef.current) {
      e.preventDefault();
      return;
    }
    onBeforeNavigate?.();
  };

  return (
    <article
      className="group/card relative flex h-full flex-col rounded-2xl apple-glass-card overflow-hidden cursor-pointer focus-within:ring-2 focus-within:ring-brand/40"
    >
      <Link
        href={`/prompts/${data.id}`}
        onClick={handleCardLinkClick}
        aria-label={data.title}
        className="absolute inset-0 z-0 focus:outline-none"
      />
      {/* 统一 3:4 竖版海报画幅，满铺无灰边、整行严格等高对齐；多图时支持轻量轮播 */}
      <div
        className="relative w-full aspect-[3/4] overflow-hidden bg-zinc-100/70 touch-pan-y"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchCancel}
      >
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
          {loopImages.map((src, idx) => {
            const isBroken = !!brokenUrls[src];
            return (
            <div key={`${src}-${idx}`} className="relative h-full w-full shrink-0 overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={isBroken ? BROKEN_IMAGE_PLACEHOLDER : src}
                alt={hasMultiple ? `${data.title} (${safeIndex + 1}/${images.length})` : data.title}
                loading="lazy"
                decoding="async"
                onError={() => handleImageError(src)}
                className="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover/card:scale-[1.04]"
              />
            </div>
            );
          })}
        </div>

        {hasMultiple && (
          <>
            {/* 右上角轻量毛玻璃计数胶囊 */}
            <span className="pointer-events-none absolute right-2.5 top-2.5 z-10 rounded-full bg-black/45 px-2 py-0.5 text-[11px] font-medium text-white/95 backdrop-blur-md tabular-nums">
              {safeIndex + 1}/{images.length}
            </span>

            {/* 桌面端悬停浮现左右切换按钮 */}
            <button
              type="button"
              onClick={goPrev}
              className="hidden sm:flex absolute left-2 top-1/2 z-10 h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-white/75 bg-white/80 text-zinc-800 shadow-sm backdrop-blur-md opacity-0 transition-all duration-200 group-hover/card:opacity-100 focus:opacity-100 hover:bg-white hover:scale-105 active:scale-95"
              aria-label={locale === 'en' ? 'Previous image' : '上一张图片'}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={goNext}
              className="hidden sm:flex absolute right-2 top-1/2 z-10 h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-white/75 bg-white/80 text-zinc-800 shadow-sm backdrop-blur-md opacity-0 transition-all duration-200 group-hover/card:opacity-100 focus:opacity-100 hover:bg-white hover:scale-105 active:scale-95"
              aria-label={locale === 'en' ? 'Next image' : '下一张图片'}
            >
              <ChevronRight className="h-4 w-4" />
            </button>

            {/* 底部极简指示点（保留纤细视觉外观，外扩透明点击热区便于移动端触控） */}
            <div
              className="absolute inset-x-0 bottom-0 z-10 flex items-center justify-center bg-gradient-to-t from-black/35 via-black/10 to-transparent pb-1.5 pt-4"
              onClick={(e) => e.stopPropagation()}
            >
              {images.map((_, idx) => {
                const active = idx === safeIndex;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsTransitionEnabled(true);
                      setTrackIndex(idx + 1);
                    }}
                    aria-label={locale === 'en' ? `Go to image ${idx + 1}` : `切换到第 ${idx + 1} 张`}
                    className="group/dot flex items-center justify-center px-1 py-2"
                  >
                    <span
                      className={`block h-1.5 rounded-full transition-all duration-200 ${
                        active
                          ? 'w-4 bg-white shadow-sm'
                          : 'w-1.5 bg-white/60 group-hover/dot:bg-white/90'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>

      <div className="p-3.5 flex flex-1 flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-bold text-zinc-900 line-clamp-1 leading-snug transition-colors group-hover/card:text-brand" title={data.title}>
              {data.title}
            </h3>
            <span className="mt-1 inline-block rounded-md bg-zinc-100/90 px-2 py-0.5 text-[11px] font-medium text-zinc-500">
              {data.category}
            </span>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors ${
              copied
                ? 'bg-emerald-50 text-emerald-600'
                : 'bg-zinc-100/80 text-zinc-500 hover:bg-zinc-200/80 hover:text-zinc-900'
            }`}
            title={locale === 'en' ? 'Copy prompt' : '一键复制提示词'}
            aria-label={locale === 'en' ? 'Copy prompt' : '一键复制提示词'}
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
          </button>
        </div>

        <p className="line-clamp-2 text-xs leading-relaxed text-zinc-500">
          {data.promptText}
        </p>

        <div className="mt-auto flex items-center justify-between gap-2 pt-2.5 border-t border-zinc-100 text-zinc-400 text-xs">
          <div className="flex items-center gap-3.5 shrink-0">
            <span className="inline-flex items-center gap-1 tabular-nums" title={locale === 'en' ? 'Views' : '浏览'}>
              <Eye size={13} />
              {data.views}
            </span>
            <span className="inline-flex items-center gap-1 tabular-nums" title={locale === 'en' ? 'Likes' : '点赞'}>
              <Heart size={13} />
              {data.likes}
            </span>
            <span className="inline-flex items-center gap-1 tabular-nums" title={locale === 'en' ? 'Favorites' : '收藏'}>
              <Star size={13} />
              {data.favorites}
            </span>
          </div>
          {data.platform && (
            <span
              className="max-w-[44%] truncate rounded-md bg-zinc-100/80 px-2 py-0.5 text-[11px] font-medium text-zinc-500"
              title={data.platform}
            >
              {data.platform}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
