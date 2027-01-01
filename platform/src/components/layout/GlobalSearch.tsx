'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Search, X, ExternalLink, ArrowRight } from 'lucide-react';
import { useDebouncedCallback } from 'use-debounce';
import { ToolIcon } from '../ui/ToolIcon';

export interface SearchItem {
  id: string;
  title: string;
  titleEn: string | null;
  description: string;
  descriptionEn: string | null;
  url: string;
  iconUrl?: string;
  category: string;
  categoryEn?: string | null;
  type: 'tool' | 'convert' | 'guide' | 'link' | 'prompt' | 'blog';
  keywords?: string[];
}

const TYPE_META: Record<SearchItem['type'], { color: string; colorDark: string; cn: string; en: string; initial: string; }> = {
  tool: { color: 'text-zinc-700', colorDark: 'bg-zinc-100', cn: '工具', en: 'Tools', initial: '🛠' },
  convert: { color: 'text-orange-600', colorDark: 'bg-orange-50', cn: '格式转换', en: 'Converters', initial: '🔄' },
  guide: { color: 'text-emerald-600', colorDark: 'bg-emerald-50', cn: '实用指南', en: 'Guides', initial: '📖' },
  link: { color: 'text-green-600', colorDark: 'bg-green-50', cn: '链接', en: 'Links', initial: '🔗' },
  prompt: { color: 'text-purple-600', colorDark: 'bg-purple-50', cn: '提示词', en: 'Prompts', initial: '💡' },
  blog: { color: 'text-[#e52129]', colorDark: 'bg-red-50', cn: '技术博客', en: 'Blogs', initial: '📝' },
};

interface GlobalSearchProps {
  items: SearchItem[];
  isEnglish: boolean;
  onNavigate?: () => void;
}

export function GlobalSearch({ items, isEnglish, onNavigate }: GlobalSearchProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [settledQuery, setSettledQuery] = useState('');
  const [results, setResults] = useState<SearchItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const mobileInputRef = useRef<HTMLInputElement>(null);
  const desktopInputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const resultRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const locale = isEnglish ? 'en' : 'zh';

  const debouncedSearch = useDebouncedCallback((searchQuery: string) => {
    const trimmed = searchQuery.trim().toLowerCase();
    if (!trimmed) {
      setResults([]);
      setSettledQuery('');
      return;
    }

    const tokens = trimmed.split(/\s+/).filter(Boolean);

    const scored = items
      .map((item) => {
        const titleZh = (item.title || '').toLowerCase();
        const titleEn = (item.titleEn || '').toLowerCase();
        const descZh = (item.description || '').toLowerCase();
        const descEn = (item.descriptionEn || '').toLowerCase();
        const catZh = (item.category || '').toLowerCase();
        const catEn = (item.categoryEn || '').toLowerCase();
        const kw = (item.keywords || []).join(' ').toLowerCase();
        const haystack = `${titleZh} ${titleEn} ${descZh} ${descEn} ${catZh} ${catEn} ${kw}`;

        if (!tokens.every((token) => haystack.includes(token))) {
          return null;
        }

        let score = 0;
        const primaryTitle = isEnglish ? (titleEn || titleZh) : titleZh;
        if (primaryTitle === trimmed) score += 100;
        else if (primaryTitle.startsWith(trimmed)) score += 60;
        else if (titleZh.includes(trimmed) || titleEn.includes(trimmed)) score += 40;
        else if (kw.includes(trimmed)) score += 25;
        else score += 10;

        if (item.type === 'tool') score += 8;
        if (item.type === 'convert') score += 6;

        return { item, score };
      })
      .filter((entry): entry is { item: SearchItem; score: number } => entry !== null)
      .sort((a, b) => b.score - a.score)
      .slice(0, 12)
      .map((entry) => entry.item);

    setResults(scored);
    setSettledQuery(searchQuery);
    setActiveIndex(-1);
  }, 200);

  const isExternalUrl = (url: string) =>
    url.startsWith('http://') || url.startsWith('https://');

  const resolveUrl = (item: SearchItem) => {
    if (isExternalUrl(item.url)) return item.url;
    const normalized = item.url.startsWith('/') ? item.url : `/${item.url}`;
    if (normalized.startsWith('/zh/') || normalized.startsWith('/en/') || normalized === '/zh' || normalized === '/en') {
      return normalized;
    }
    return `/${locale}${normalized}`;
  };

  const handleResultClick = (item: SearchItem) => {
    const url = resolveUrl(item);

    if (isExternalUrl(url)) {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      router.push(url);
    }

    debouncedSearch.cancel();
    setIsOpen(false);
    setQuery('');
    setSettledQuery('');
    setResults([]);
    setActiveIndex(-1);
    onNavigate?.();
  };

  // Cmd+K / Ctrl+K 快捷聚焦桌面端搜索框
  useEffect(() => {
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        const desktopInput = desktopInputRef.current;
        if (!desktopInput || desktopInput.offsetParent === null) return;
        event.preventDefault();
        setIsOpen(true);
        desktopInput.focus();
        desktopInput.select();
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  // 监听输入变化
  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setQuery(value);
    setIsOpen(true);
    if (!value.trim()) {
      debouncedSearch.cancel();
      setResults([]);
      setSettledQuery('');
      return;
    }
    debouncedSearch(value);
  }, [debouncedSearch]);

  // 点击外部关闭下拉框
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
          }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // 打开时聚焦桌面端输入框（仅当桌面端输入框可见）
  useEffect(() => {
    if (isOpen && desktopInputRef.current && desktopInputRef.current.offsetParent !== null) {
      desktopInputRef.current.focus();
    }
  }, [isOpen]);

  // 清空搜索
  const handleClear = (target: 'mobile' | 'desktop') => {
    debouncedSearch.cancel();
    setQuery('');
    setSettledQuery('');
    setResults([]);
    setActiveIndex(-1);
    const ref = target === 'mobile' ? mobileInputRef : desktopInputRef;
    ref.current?.focus();
  };

  // 处理键盘事件（支持上下方向键选择与回车跳转）
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, target: 'mobile' | 'desktop') => {
    if (e.key === 'Escape') {
      e.preventDefault();
      if (target === 'mobile' && query) {
        e.nativeEvent.stopPropagation();
        debouncedSearch.cancel();
        setQuery('');
        setSettledQuery('');
        setResults([]);
        setActiveIndex(-1);
        return;
      }
      setIsOpen(false);
      setActiveIndex(-1);
      e.currentTarget.blur();
      return;
    }

    const navigableList = target === 'mobile' ? results.slice(0, 8) : orderedDesktopResults;

    if (e.key === 'ArrowDown' && navigableList.length > 0) {
      e.preventDefault();
      setIsOpen(true);
      setActiveIndex((prev) => {
        const next = prev < navigableList.length - 1 ? prev + 1 : 0;
        resultRefs.current[next]?.scrollIntoView({ block: 'nearest' });
        return next;
      });
      return;
    }

    if (e.key === 'ArrowUp' && navigableList.length > 0) {
      e.preventDefault();
      setIsOpen(true);
      setActiveIndex((prev) => {
        const next = prev > 0 ? prev - 1 : navigableList.length - 1;
        resultRefs.current[next]?.scrollIntoView({ block: 'nearest' });
        return next;
      });
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      if (navigableList.length > 0) {
        const selected = activeIndex >= 0 && activeIndex < navigableList.length
          ? navigableList[activeIndex]
          : navigableList[0];
        handleResultClick(selected);
      }
    }
  };

  const hasSettledQuery = Boolean(query.trim()) && settledQuery === query;

  // 按类型分组结果
  const groupedResults = results.reduce((acc, item) => {
    if (!acc[item.type]) {
      acc[item.type] = [];
    }
    acc[item.type].push(item);
    return acc;
  }, {} as Record<string, SearchItem[]>);

  const orderedDesktopResults = Object.values(groupedResults).flat();

  return (
    <div className="relative" ref={dropdownRef}>
      {/* 移动端：搜索框 + 结果列表 */}
      <div className="md:hidden">
        {/* 搜索框 */}
        <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-zinc-100/80 border border-zinc-200/80 shadow-[inset_0_1px_2px_rgba(0,0,0,0.03)] focus-within:bg-white focus-within:border-zinc-400 focus-within:ring-2 focus-within:ring-zinc-900/5 transition-all">
          <Search className="w-4 h-4 text-zinc-400 shrink-0" />
          <input
            ref={mobileInputRef}
            type="text"
            value={query}
            onChange={handleChange}
            onKeyDown={(e) => handleKeyDown(e, 'mobile')}
            placeholder={isEnglish ? 'Search tools, guides, blogs...' : '搜索工具、指南、博客...'}
            className="flex-1 min-w-0 bg-transparent text-base text-zinc-900 outline-none placeholder:text-zinc-400"
          />
          {query && (
            <button type="button" onClick={() => handleClear('mobile')} aria-label={isEnglish ? 'Clear search' : '清空搜索'} className="text-zinc-400 hover:text-zinc-600 p-0.5 rounded-full hover:bg-zinc-200/60 transition-colors">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* 移动端搜索结果列表 */}
        {query.trim() && (results.length > 0 || hasSettledQuery) && (
          <div className="mt-2 bg-white rounded-xl shadow-lg border border-gray-100 overflow-hidden max-h-64 overflow-y-auto">
            {results.length > 0 ? (
              <div>
                {results.slice(0, 8).map((item, idx) => {
                  const title = isEnglish ? (item.titleEn || item.title) : item.title;
                  const description = isEnglish ? (item.descriptionEn || item.description) : item.description;
                  const isActive = idx === activeIndex;
                  
                  return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleResultClick(item)}
                        className={`w-full flex items-center gap-3 px-4 py-3 transition-colors text-left ${isActive ? 'bg-gray-100' : 'hover:bg-gray-50'}`}
                      >
                        {item.iconUrl ? (
                          <ToolIcon url={item.url} title={title} iconUrl={item.iconUrl} />
                        ) : (
                          <span className={`w-8 h-8 flex items-center justify-center rounded-lg text-sm font-semibold shrink-0 ${TYPE_META[item.type].colorDark}`}>
                            {TYPE_META[item.type].initial}
                          </span>
                        )}
                        <div className="flex-1 min-w-0">
                          <span className="font-medium text-gray-900 truncate block">
                            {title}
                          </span>
                          <p className="text-sm text-gray-500 truncate mt-0.5">
                            {description}
                          </p>
                        </div>
                        {isExternalUrl(item.url) ? (
                          <ExternalLink className="w-4 h-4 text-gray-400 flex-shrink-0" />
                        ) : (
                          <ArrowRight className="w-4 h-4 text-gray-400 flex-shrink-0" />
                        )}
                      </button>
                    );
                  })}
              </div>
            ) : (
              <div className="py-6 px-4 text-center">
                <p className="text-sm text-gray-500">
                  {isEnglish ? 'No results found' : '未找到相关结果'}
                </p>
                <p className="text-xs text-gray-400 mt-1">
                  {isEnglish ? 'Try a different keyword' : '请尝试其他关键词'}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 桌面端：完整搜索框 */}
      <div className="hidden md:block">
        {/* 搜索框 */}
        <div
          className={`
            flex items-center gap-3 px-4 py-2.5 rounded-full cursor-pointer
            transition-all duration-200 w-64 md:w-72
            ${isOpen ? 'bg-white shadow-lg ring-2 ring-primary/20' : 'bg-[#f5f5f7] hover:bg-gray-200'}
          `}
          onClick={() => {
            setIsOpen(true);
            desktopInputRef.current?.focus();
          }}
        >
          <Search className="w-4 h-4 text-gray-400 flex-shrink-0" />
          <input
            ref={desktopInputRef}
            type="text"
            value={query}
            onChange={handleChange}
            onFocus={() => setIsOpen(true)}
            onKeyDown={(e) => handleKeyDown(e, 'desktop')}
            placeholder={isEnglish ? 'Search...' : '搜索...'}
            className="bg-transparent text-sm outline-none flex-1 placeholder:text-gray-400"
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen(true);
            }}
          />
          {query && (
            <button
              type="button"
              aria-label={isEnglish ? 'Clear search' : '清空搜索'}
              onClick={(e) => {
                e.stopPropagation();
                handleClear('desktop');
              }}
              className="text-gray-400 hover:text-gray-600"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* 下拉搜索结果 - 仅桌面端显示 */}
        {isOpen && (
          <div className={`
            absolute top-full mt-2 bg-white rounded-xl shadow-xl border border-gray-100 overflow-hidden z-50
            w-80
          `}>
            {/* 搜索结果列表 */}
            {results.length > 0 ? (
              <div className="max-h-80 overflow-y-auto">
                {/* 按类型分组显示 */}
                {(() => {
                  let flatIndex = 0;
                  return Object.entries(groupedResults).map(([type, items]) => (
                    <div key={type} className="border-b border-gray-50 last:border-b-0">
                      <div className="px-4 py-2 bg-gray-50/50">
                        <span className={`text-xs font-medium ${TYPE_META[type as SearchItem['type']].color}`}>
                          {isEnglish
                            ? TYPE_META[type as SearchItem['type']].en
                            : TYPE_META[type as SearchItem['type']].cn
                          } ({items.length})
                        </span>
                      </div>

                      {items.map((item) => {
                        const itemIndex = flatIndex++;
                        const isActive = itemIndex === activeIndex;
                        const title = isEnglish ? (item.titleEn || item.title) : item.title;
                        const description = isEnglish ? (item.descriptionEn || item.description) : item.description;

                        return (
                          <button
                            key={item.id}
                            type="button"
                            ref={(el) => { resultRefs.current[itemIndex] = el; }}
                            onMouseEnter={() => setActiveIndex(itemIndex)}
                            onClick={() => handleResultClick(item)}
                            className={`w-full flex items-center gap-3 px-4 py-3 transition-colors text-left ${isActive ? 'bg-gray-100/90' : 'hover:bg-gray-50'}`}
                          >
                            {item.iconUrl ? (
                              <ToolIcon url={item.url} title={title} iconUrl={item.iconUrl} />
                            ) : (
                              <span className={`w-8 h-8 flex items-center justify-center rounded-lg text-sm font-semibold shrink-0 ${TYPE_META[item.type].colorDark}`}>
                                {TYPE_META[item.type].initial}
                              </span>
                            )}
                            
                            {/* 文字内容 */}
                            <div className="flex-1 min-w-0">
                              <span className="font-medium text-gray-900 truncate block">
                                {title}
                              </span>
                              <p className="text-sm text-gray-500 truncate mt-0.5">
                                {description}
                              </p>
                            </div>
                            
                            {/* 站内箭头 / 外链图标 */}
                            {isExternalUrl(item.url) ? (
                              <ExternalLink className="w-4 h-4 text-gray-400 flex-shrink-0" />
                            ) : (
                              <ArrowRight className="w-4 h-4 text-gray-400 flex-shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ));
                })()}
              </div>
            ) : (
              /* 无结果提示 */
              <div className="py-8 px-4">
                {hasSettledQuery ? (
                  <div className="text-center">
                    <p className="text-sm text-gray-500">
                      {isEnglish ? 'No results found' : '未找到相关结果'}
                    </p>
                    <p className="text-xs text-gray-400 mt-1">
                      {isEnglish ? 'Try a different keyword' : '请尝试其他关键词'}
                    </p>
                  </div>
                ) : query.trim() ? (
                  <div className="text-center">
                    <p className="text-sm text-gray-400">
                      {isEnglish ? 'Searching...' : '搜索中...'}
                    </p>
                  </div>
                ) : (
                  <div className="text-center">
                    <p className="text-sm text-gray-500">
                      {isEnglish ? 'Search tools, converters, guides & blogs' : '搜索工具、格式转换、指南与博客'}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}