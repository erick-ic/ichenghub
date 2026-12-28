'use client';

import { useState } from 'react';

interface CategoryItem {
  categoryName: string;
  displayCategoryName: string;
  toolCount: number;
}

interface MobileCategorySelectorProps {
  categories: CategoryItem[];
  isEnglish: boolean;
}

export default function MobileCategorySelector({ categories, isEnglish }: MobileCategorySelectorProps) {
  const [activeCategory, setActiveCategory] = useState<string>('');

  const handleCategoryClick = (categoryName: string) => {
    setActiveCategory(categoryName);

    if (!categoryName) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    
    const escapedCategory = encodeURIComponent(categoryName);
    const selector = `[data-category="${escapedCategory}"]`;
    const element = document.querySelector(selector);
    
    if (element) {
      const offset = 80;
      const elementTop = element.getBoundingClientRect().top + window.pageYOffset;
      window.scrollTo({
        top: elementTop - offset,
        behavior: 'smooth'
      });
    }
  };

  return (
    <div className="apple-glass rounded-2xl p-3.5">
      <div className="flex flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar">
        <button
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
