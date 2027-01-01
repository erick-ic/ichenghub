'use client';

import { useEffect, useRef, useState } from 'react';

interface CategoryItem {
  categoryName: string;
  displayCategoryName: string;
  toolCount: number;
}

interface MobileCategorySelectorProps {
  categories: CategoryItem[];
  isEnglish: boolean;
}

function findVisibleCategoryElement(encodedCategory: string): HTMLElement | null {
  const candidates = Array.from(
    document.querySelectorAll<HTMLElement>(`[data-category="${encodedCategory}"]`)
  );
  return candidates.find((el) => el.offsetParent !== null && el.getBoundingClientRect().height > 0) ?? null;
}

function safeDecodeCategory(raw: string | null): string {
  if (!raw) return '';
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export default function MobileCategorySelector({ categories, isEnglish }: MobileCategorySelectorProps) {
  const [activeCategory, setActiveCategory] = useState<string>('');
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const pillRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const rafRef = useRef<number | null>(null);
  const isClickScrollingRef = useRef(false);
  const unlockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const centerPill = (key: string) => {
    const container = scrollContainerRef.current;
    const pill = pillRefs.current.get(key);
    if (!container || !pill) return;
    const targetLeft = pill.offsetLeft - (container.clientWidth - pill.clientWidth) / 2;
    container.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
  };

  useEffect(() => {
    centerPill(activeCategory);
  }, [activeCategory]);

  useEffect(() => {
    const clearUnlockTimer = () => {
      if (unlockTimerRef.current) {
        clearTimeout(unlockTimerRef.current);
        unlockTimerRef.current = null;
      }
    };

    const scheduleUnlock = (delayMs: number) => {
      clearUnlockTimer();
      unlockTimerRef.current = setTimeout(() => {
        isClickScrollingRef.current = false;
        unlockTimerRef.current = null;
      }, delayMs);
    };

    const handleUserScrollStart = () => {
      if (isClickScrollingRef.current) {
        isClickScrollingRef.current = false;
        clearUnlockTimer();
      }
    };

    const handleScroll = () => {
      if (isClickScrollingRef.current) {
        scheduleUnlock(150);
        return;
      }
      if (rafRef.current) return;

      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        if (isClickScrollingRef.current) return;

        if (window.scrollY < 40) {
          setActiveCategory('');
          return;
        }

        const sections = document.querySelectorAll<HTMLElement>('[data-category]');
        let currentCategory = '';
        sections.forEach((section) => {
          if (section.offsetParent === null) return;
          const rect = section.getBoundingClientRect();
          if (rect.height === 0) return;
          if (rect.top <= 160) {
            currentCategory = safeDecodeCategory(section.getAttribute('data-category'));
          }
        });
        setActiveCategory(currentCategory);
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('touchmove', handleUserScrollStart, { passive: true });
    window.addEventListener('wheel', handleUserScrollStart, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('touchmove', handleUserScrollStart);
      window.removeEventListener('wheel', handleUserScrollStart);
      clearUnlockTimer();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handleCategoryClick = (categoryName: string) => {
    setActiveCategory(categoryName);
    isClickScrollingRef.current = true;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (unlockTimerRef.current) clearTimeout(unlockTimerRef.current);
    unlockTimerRef.current = setTimeout(() => {
      isClickScrollingRef.current = false;
      unlockTimerRef.current = null;
    }, 700);

    if (!categoryName) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const element = findVisibleCategoryElement(encodeURIComponent(categoryName));
    if (element) {
      const offset = 136;
      const elementTop = element.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({
        top: Math.max(0, elementTop - offset),
        behavior: 'smooth',
      });
    }
  };

  return (
    <div className="sticky top-[4.5rem] z-20 apple-glass rounded-2xl p-3">
      <div
        ref={scrollContainerRef}
        className="flex flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar"
      >
        <button
          ref={(el) => {
            if (el) pillRefs.current.set('', el);
            else pillRefs.current.delete('');
          }}
          type="button"
          aria-pressed={activeCategory === ''}
          onClick={() => handleCategoryClick('')}
          className={`shrink-0 whitespace-nowrap px-3.5 py-1.5 text-[13px] font-medium rounded-full transition-colors ${
            activeCategory === ''
              ? 'bg-zinc-900 text-white hover:bg-zinc-800'
              : 'bg-zinc-100/90 text-zinc-700 hover:bg-zinc-200/80'
          }`}
        >
          {isEnglish ? 'All' : '全部'}
        </button>
        {categories.map((category) => {
          const isActive = activeCategory === category.categoryName;
          return (
            <button
              key={category.categoryName}
              ref={(el) => {
                if (el) pillRefs.current.set(category.categoryName, el);
                else pillRefs.current.delete(category.categoryName);
              }}
              type="button"
              aria-pressed={isActive}
              onClick={() => handleCategoryClick(category.categoryName)}
              className={`shrink-0 whitespace-nowrap px-3.5 py-1.5 text-[13px] font-medium rounded-full transition-colors ${
                isActive
                  ? 'bg-zinc-900 text-white hover:bg-zinc-800'
                  : 'bg-zinc-100/90 text-zinc-700 hover:bg-zinc-200/80'
              }`}
            >
              {category.displayCategoryName}
            </button>
          );
        })}
      </div>
    </div>
  );
}
