'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Clock, Flame, Sparkles } from 'lucide-react';
import PromptCard, { type PromptData } from '@/components/PromptCard';
import ScrollReveal from '@/components/ScrollReveal';
import { scrollTabIntoCenter } from '@/lib/scroll-tab';

type SortMode = 'recommended' | 'latest' | 'hottest';

const PROMPT_LIST_STATE_KEY = 'ichenghub:prompts-list-state';
const PROMPT_LIST_STATE_TTL_MS = 30 * 60 * 1000;

interface SavedPromptListState {
  scrollY: number;
  category: string;
  sortMode: SortMode;
  savedAt: number;
}

interface PromptLibraryClientProps {
  prompts: PromptData[];
  isEnglish: boolean;
}

export default function PromptLibraryClient({ prompts, isEnglish }: PromptLibraryClientProps) {
  const [activeCategory, setActiveCategory] = useState<string>('ALL');
  const [sortMode, setSortMode] = useState<SortMode>('recommended');
  const [pendingScrollY, setPendingScrollY] = useState<number | null>(null);
  const [pendingCenterCategory, setPendingCenterCategory] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  // 按提示词数量降序排列，热门分类优先展示在首屏左侧
  const categories = useMemo(() => {
    const countMap = new Map<string, number>();
    for (const item of prompts) {
      const cat = item.category?.trim();
      if (!cat) continue;
      countMap.set(cat, (countMap.get(cat) || 0) + 1);
    }
    return Array.from(countMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [prompts]);

  // 从详情页返回列表时，恢复离开前的分类、排序与滚动位置（一次性消费，避免影响重新访问）；
  // 若无快照（例如从外部直达详情页后点击带 scroll={false} 的面包屑返回），则重置到顶部避免继承详情页滚动位置。
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(PROMPT_LIST_STATE_KEY);
      if (!raw) {
        if (window.scrollY > 0) {
          window.scrollTo({ top: 0, behavior: 'instant' });
        }
        return;
      }
      window.sessionStorage.removeItem(PROMPT_LIST_STATE_KEY);

      const saved = JSON.parse(raw) as Partial<SavedPromptListState>;
      if (
        typeof saved.savedAt !== 'number'
        || Date.now() - saved.savedAt > PROMPT_LIST_STATE_TTL_MS
      ) {
        if (window.scrollY > 0) {
          window.scrollTo({ top: 0, behavior: 'instant' });
        }
        return;
      }

      if (
        typeof saved.category === 'string'
        && (saved.category === 'ALL' || categories.some((c) => c.name === saved.category))
      ) {
        setActiveCategory(saved.category);
        if (saved.category !== 'ALL') {
          setPendingCenterCategory(saved.category);
        }
      }
      if (saved.sortMode === 'recommended' || saved.sortMode === 'latest' || saved.sortMode === 'hottest') {
        setSortMode(saved.sortMode);
      }
      if (typeof saved.scrollY === 'number' && saved.scrollY > 0) {
        setPendingScrollY(saved.scrollY);
      }
    } catch {
      // 忽略 sessionStorage 异常
    }
  }, [categories]);

  useEffect(() => {
    if (pendingScrollY === null) return;

    let cancelled = false;
    const cancelOnUserScroll = () => {
      cancelled = true;
    };
    window.addEventListener('wheel', cancelOnUserScroll, { passive: true, once: true });
    window.addEventListener('touchstart', cancelOnUserScroll, { passive: true, once: true });

    const restore = () => {
      if (cancelled) return;
      window.scrollTo({ top: pendingScrollY, behavior: 'instant' });
    };

    const raf1 = window.requestAnimationFrame(() => {
      restore();
      window.requestAnimationFrame(restore);
    });
    const timer = window.setTimeout(() => {
      restore();
      setPendingScrollY(null);
    }, 80);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf1);
      window.clearTimeout(timer);
      window.removeEventListener('wheel', cancelOnUserScroll);
      window.removeEventListener('touchstart', cancelOnUserScroll);
    };
  }, [pendingScrollY]);

  // 恢复靠后的分类时，将对应横向分类胶囊居中滚入视野
  useEffect(() => {
    if (!pendingCenterCategory) return;
    const container = scrollRef.current;
    if (!container) return;

    const raf = window.requestAnimationFrame(() => {
      const buttons = container.querySelectorAll<HTMLButtonElement>('button[data-category]');
      for (const btn of buttons) {
        if (btn.dataset.category === pendingCenterCategory) {
          scrollTabIntoCenter(btn);
          break;
        }
      }
      setPendingCenterCategory(null);
    });

    return () => window.cancelAnimationFrame(raf);
  }, [pendingCenterCategory]);

  const saveListStateBeforeNavigate = useCallback(() => {
    try {
      const payload: SavedPromptListState = {
        scrollY: window.scrollY,
        category: activeCategory,
        sortMode,
        savedAt: Date.now(),
      };
      window.sessionStorage.setItem(PROMPT_LIST_STATE_KEY, JSON.stringify(payload));
    } catch {
      // 忽略 sessionStorage 异常
    }
  }, [activeCategory, sortMode]);

  const updateScrollArrows = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateScrollArrows();
    const el = scrollRef.current;
    if (!el) return;

    const onScroll = () => updateScrollArrows();
    el.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', updateScrollArrows);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateScrollArrows);
      observer.observe(el);
    }

    return () => {
      el.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', updateScrollArrows);
      observer?.disconnect();
    };
  }, [updateScrollArrows, categories.length]);

  const scrollByAmount = (direction: 'left' | 'right') => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = Math.max(200, Math.floor(el.clientWidth * 0.65));
    el.scrollBy({
      left: direction === 'left' ? -distance : distance,
      behavior: 'smooth',
    });
  };

  const displayedPrompts = useMemo(() => {
    const filtered =
      activeCategory === 'ALL'
        ? prompts
        : prompts.filter((item) => item.category?.trim() === activeCategory);

    if (sortMode === 'recommended') {
      // 推荐：直接沿用后台 sortOrder 人工排序（置顶/上移/下移立即生效）
      return filtered;
    }

    return [...filtered].sort((a, b) => {
      if (sortMode === 'latest') {
        // 最新：按创建时间降序，同秒时按 CUID 倒序兜底（后创建者排前）
        const timeA = a.createdAt ? Date.parse(a.createdAt) : 0;
        const timeB = b.createdAt ? Date.parse(b.createdAt) : 0;
        if (timeB !== timeA) return timeB - timeA;
        return b.id.localeCompare(a.id);
      }
      // 最热：综合浏览量、点赞数与收藏数降序，同分时收藏/点赞多者优先
      const heatA = a.views + a.likes * 2 + a.favorites * 3;
      const heatB = b.views + b.likes * 2 + b.favorites * 3;
      if (heatB !== heatA) return heatB - heatA;
      if (b.favorites !== a.favorites) return b.favorites - a.favorites;
      return b.likes - a.likes;
    });
  }, [prompts, activeCategory, sortMode]);

  const sortOptions: { key: SortMode; label: string; icon: typeof Sparkles }[] = [
    { key: 'recommended', label: isEnglish ? 'Recommended' : '推荐', icon: Sparkles },
    { key: 'latest', label: isEnglish ? 'Latest' : '最新', icon: Clock },
    { key: 'hottest', label: isEnglish ? 'Popular' : '最热', icon: Flame },
  ];

  const scrollMaskStyle = useMemo(() => {
    if (canScrollLeft && canScrollRight) {
      const mask = 'linear-gradient(to right, transparent 0px, black 44px, black calc(100% - 44px), transparent 100%)';
      return { WebkitMaskImage: mask, maskImage: mask };
    }
    if (canScrollLeft) {
      const mask = 'linear-gradient(to right, transparent 0px, black 44px, black 100%)';
      return { WebkitMaskImage: mask, maskImage: mask };
    }
    if (canScrollRight) {
      const mask = 'linear-gradient(to right, black 0px, black calc(100% - 44px), transparent 100%)';
      return { WebkitMaskImage: mask, maskImage: mask };
    }
    return undefined;
  }, [canScrollLeft, canScrollRight]);

  return (
    <div className="space-y-6">
      {/* 单行轻量筛选与排序栏：使用 CSS mask-image 自然透明羽化边缘，零矩形色块 */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
        <div className="relative min-w-0 flex-1">
          {canScrollLeft && (
            <button
              type="button"
              onClick={() => scrollByAmount('left')}
              className="absolute left-0 top-1/2 z-10 hidden h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-white/90 bg-white/90 text-zinc-600 shadow-md backdrop-blur-md transition-all hover:scale-105 hover:bg-white hover:text-zinc-900 lg:flex"
              aria-label={isEnglish ? 'Scroll categories left' : '向左查看更多分类'}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}

          {/* 单行横向滑动分类胶囊 */}
          <div
            ref={scrollRef}
            style={scrollMaskStyle}
            className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 py-1 lg:mx-0 lg:px-1"
          >
            <button
              type="button"
              data-category="ALL"
              onClick={(e) => {
                setActiveCategory('ALL');
                scrollTabIntoCenter(e.currentTarget);
              }}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-all ${
                activeCategory === 'ALL'
                  ? 'bg-zinc-900 text-white shadow-sm'
                  : 'border border-zinc-200/80 bg-white/80 text-zinc-600 backdrop-blur-sm hover:bg-white hover:text-zinc-900'
              }`}
            >
              <span>{isEnglish ? 'All' : '全部'}</span>
              <span
                className={`text-[11px] tabular-nums ${
                  activeCategory === 'ALL' ? 'text-zinc-300' : 'text-zinc-400'
                }`}
              >
                {prompts.length}
              </span>
            </button>

            {categories.map((cat) => {
              const active = activeCategory === cat.name;
              return (
                <button
                  key={cat.name}
                  type="button"
                  data-category={cat.name}
                  onClick={(e) => {
                    setActiveCategory(cat.name);
                    scrollTabIntoCenter(e.currentTarget);
                  }}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-all ${
                    active
                      ? 'bg-zinc-900 text-white shadow-sm'
                      : 'border border-zinc-200/80 bg-white/80 text-zinc-600 backdrop-blur-sm hover:bg-white hover:text-zinc-900'
                  }`}
                >
                  <span>{cat.name}</span>
                  <span
                    className={`text-[11px] tabular-nums ${
                      active ? 'text-zinc-300' : 'text-zinc-400'
                    }`}
                  >
                    {cat.count}
                  </span>
                </button>
              );
            })}
          </div>

          {canScrollRight && (
            <button
              type="button"
              onClick={() => scrollByAmount('right')}
              className="absolute right-0 top-1/2 z-10 hidden h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-white/90 bg-white/90 text-zinc-600 shadow-md backdrop-blur-md transition-all hover:scale-105 hover:bg-white hover:text-zinc-900 lg:flex"
              aria-label={isEnglish ? 'Scroll categories right' : '向右查看更多分类'}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* 轻量排序切换 */}
        <div className="inline-flex self-start shrink-0 items-center rounded-full border border-zinc-200/80 bg-white/80 p-1 shadow-sm backdrop-blur-sm lg:self-auto">
          {sortOptions.map((opt) => {
            const Icon = opt.icon;
            const active = sortMode === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setSortMode(opt.key)}
                className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium transition-all ${
                  active
                    ? 'bg-zinc-900 text-white shadow-sm'
                    : 'text-zinc-500 hover:text-zinc-900'
                }`}
              >
                <Icon className="h-3 w-3" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 提示词卡片 4 列等高网格 */}
      {displayedPrompts.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-zinc-100 bg-white/70 py-20 text-center">
          <p className="text-sm text-zinc-500">
            {isEnglish ? 'No prompts match this category.' : '当前分类下暂无提示词'}
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveCategory('ALL');
              setSortMode('recommended');
            }}
            className="mt-3 rounded-full bg-zinc-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 transition-colors"
          >
            {isEnglish ? 'Reset filters' : '查看全部'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {displayedPrompts.map((prompt, index) => (
            <ScrollReveal
              key={`${sortMode}-${activeCategory}-${prompt.id}`}
              delayMs={(index % 4) * 70}
              className="h-full"
            >
              <PromptCard data={prompt} onBeforeNavigate={saveListStateBeforeNavigate} />
            </ScrollReveal>
          ))}
        </div>
      )}
    </div>
  );
}
