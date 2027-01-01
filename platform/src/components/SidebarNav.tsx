'use client';

import { Link2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface ExternalTool {
  id: string;
  title: string;
  titleEn: string | null;
  description: string;
  descriptionEn: string | null;
  url: string;
  iconUrl?: string;
  category: string;
  categoryEn: string | null;
  status: number;
  sortOrder: number;
}

interface SidebarNavProps {
  categories: string[];
  tools: ExternalTool[];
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

export function SidebarNav({ categories, tools, isEnglish }: SidebarNavProps) {
  const [activeCategory, setActiveCategory] = useState('');
  const rafRef = useRef<number | null>(null);
  const isClickScrollingRef = useRef(false);
  const unlockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
      // 点击导航触发的平滑滚动期间锁定高亮，避免途经中间分类或触底回弹导致闪烁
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
          if (rect.top <= 140) {
            currentCategory = safeDecodeCategory(section.getAttribute('data-category'));
          }
        });

        setActiveCategory(currentCategory);
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('wheel', handleUserScrollStart, { passive: true });
    window.addEventListener('touchmove', handleUserScrollStart, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('wheel', handleUserScrollStart);
      window.removeEventListener('touchmove', handleUserScrollStart);
      clearUnlockTimer();
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const handleCategoryClick = (category: string) => {
    setActiveCategory(category);
    isClickScrollingRef.current = true;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (unlockTimerRef.current) {
      clearTimeout(unlockTimerRef.current);
    }
    // 若页面较短未触发 scroll 事件，兜底解除锁定
    unlockTimerRef.current = setTimeout(() => {
      isClickScrollingRef.current = false;
      unlockTimerRef.current = null;
    }, 700);

    if (!category) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const element = findVisibleCategoryElement(encodeURIComponent(category));
    if (element) {
      const offset = 88;
      const elementTop = element.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({
        top: Math.max(0, elementTop - offset),
        behavior: 'smooth',
      });
    }
  };

  return (
    <div className="apple-glass-card rounded-xl p-4 sticky top-24">
      <h2 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
        <Link2 className="w-4 h-4" />
        {isEnglish ? 'Categories' : '链接导航'}
      </h2>
      <nav className="space-y-1">
        <button
          type="button"
          aria-current={activeCategory === '' ? 'true' : undefined}
          onClick={() => handleCategoryClick('')}
          className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors font-medium ${
            activeCategory === '' ? 'bg-brand/[0.06] text-brand' : 'text-gray-600 hover:bg-gray-50'
          }`}
        >
          {isEnglish ? 'All' : '全部'} ({tools.length})
        </button>
        {categories.map((category) => (
          <button
            key={category}
            type="button"
            aria-current={activeCategory === category ? 'true' : undefined}
            onClick={() => handleCategoryClick(category)}
            className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors ${
              activeCategory === category ? 'bg-brand/[0.06] text-brand font-medium' : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            {category}
          </button>
        ))}
      </nav>
    </div>
  );
}