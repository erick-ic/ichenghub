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

  useEffect(() => {
    const handleScroll = () => {
      if (rafRef.current) return;

      rafRef.current = requestAnimationFrame(() => {
        const sections = document.querySelectorAll<HTMLElement>('[data-category]');
        let currentCategory = '';

        sections.forEach((section) => {
          if (section.offsetParent === null) return;
          const rect = section.getBoundingClientRect();
          if (rect.height === 0) return;
          if (rect.top <= 120 && rect.bottom >= 120) {
            currentCategory = safeDecodeCategory(section.getAttribute('data-category'));
          }
        });

        setActiveCategory(currentCategory);
        rafRef.current = null;
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const handleCategoryClick = (category: string) => {
    setActiveCategory(category);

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
          onClick={() => handleCategoryClick('')}
          className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors font-medium ${
            activeCategory === '' ? 'bg-primary/10 text-primary' : 'text-gray-600 hover:bg-gray-50'
          }`}
        >
          {isEnglish ? 'All' : '全部'} ({tools.length})
        </button>
        {categories.map((category) => (
          <button
            key={category}
            onClick={() => handleCategoryClick(category)}
            className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors ${
              activeCategory === category ? 'bg-primary/10 text-primary font-medium' : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            {category}
          </button>
        ))}
      </nav>
    </div>
  );
}