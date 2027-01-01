'use client';

import { useEffect, useRef, useState } from 'react';
import { Copy, Check, Image as ImageIcon } from 'lucide-react';
import { useLocale } from 'next-intl';
import { usePathname, useRouter } from '@/navigation';
import { trackResourceAction } from '@/app/actions/statsActions';
import { copyToClipboard } from '@/lib/copyUtils';
import {
  CODECARD_HANDOFF_STORAGE_KEY,
  type CodeCardDraftHandoff,
} from '@/lib/codecard/codecard-service';

export interface PromptDetailData {
  id: string;
  title: string;
  titleEn: string | null;
  promptText: string;
  promptTextEn?: string | null;
  description?: string;
  platformName?: string;
  platformUrl?: string;
  commentsCount?: number;
  category?: string;
}

interface PromptDetailCardProps {
  data: PromptDetailData;
  isEnglish?: boolean;
  isPortrait?: boolean;
}

export default function PromptDetailCard({ data, isEnglish = false, isPortrait = false }: PromptDetailCardProps) {
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  // 进入或切换提示词详情页时始终从顶部开始浏览，与列表页滚动位置互不干扰
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [data.id]);

  const displayedPromptText =
    isEnglish && data.promptTextEn?.trim() ? data.promptTextEn : data.promptText;
  const displayedTitle =
    isEnglish && data.titleEn?.trim() ? data.titleEn : data.title;

  const handleMakeCard = () => {
    try {
      const payload: CodeCardDraftHandoff = {
        mode: 'prompt',
        title: displayedTitle || 'prompt.md',
        promptTag: data.platformName || data.category || 'Prompt',
        content: displayedPromptText,
        createdAt: Date.now(),
      };
      window.sessionStorage.setItem(CODECARD_HANDOFF_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage failures
    }
    const fullPath = `/${locale}${pathname}`;
    trackResourceAction(data.id, 'PROMPT', 'MAKE_CARD', fullPath).catch(() => {});
    router.push('/codecard');
  };

  const handleCopy = async () => {
    const success = await copyToClipboard(displayedPromptText);
    if (success) {
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    }

    const fullPath = `/${locale}${pathname}`;
    trackResourceAction(data.id, 'PROMPT', 'COPY', fullPath).catch(() => {});
  };

  if (isPortrait) {
    return (
      <div className="space-y-4">
        <div className="bg-zinc-900/40 backdrop-blur-2xl border border-zinc-700/50 rounded-xl overflow-hidden">
          <div className="flex justify-between items-center px-4 py-3 border-b border-zinc-700/30">
            <span className="text-white/80 text-sm font-semibold">
              {isEnglish ? 'Prompt' : '提示词'}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleMakeCard}
                className="group flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-white/10 transition-all"
                title={isEnglish ? 'Create Share Card' : '生成提示词卡片'}
              >
                <ImageIcon size={14} className="text-white/70 group-hover:text-white transition-colors" />
                <span className="text-white/70 text-xs opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100 transition-opacity">
                  {isEnglish ? 'Card' : '制图'}
                </span>
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="group flex items-center gap-2 px-3 py-1.5 rounded-lg hover:bg-white/10 transition-all"
                title={isEnglish ? 'Copy Prompt' : '复制提示词'}
              >
                {copied ? (
                  <>
                    <Check size={14} className="text-green-400" />
                    <span className="text-green-400 text-xs">
                      {isEnglish ? 'Copied!' : '已复制！'}
                    </span>
                  </>
                ) : (
                  <>
                    <Copy size={14} className="text-white/70 group-hover:text-white transition-colors" />
                    <span className="text-white/70 text-xs opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100 transition-opacity">
                      {isEnglish ? 'Copy' : '复制'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="p-4 font-mono text-xs leading-relaxed text-white/90 whitespace-pre-wrap break-all max-h-64 overflow-y-auto scrollbar-thin scrollbar-thumb-zinc-600 scrollbar-track-zinc-800">
            {displayedPromptText}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="apple-glass-card rounded-2xl overflow-hidden">
        <div className="flex justify-between items-center gap-2 px-3 sm:px-4 py-3 border-b border-zinc-200 bg-zinc-50/50">
          <span className="text-zinc-700 text-sm font-semibold shrink-0">
            {isEnglish ? 'Prompt' : '提示词'}
          </span>
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <button
              type="button"
              onClick={handleMakeCard}
              className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 py-2 sm:px-3.5 sm:py-2.5 rounded-xl border border-zinc-200 bg-white text-zinc-700 hover:border-[#e52129]/40 hover:text-[#e52129] transition-all duration-200 cursor-pointer"
              title={isEnglish ? 'Create Share Card' : '生成精美提示词卡片'}
            >
              <ImageIcon size={14} className="shrink-0 sm:h-[15px] sm:w-[15px]" />
              <span className="text-xs sm:text-sm font-medium whitespace-nowrap">
                {isEnglish ? 'Make Card' : '生成卡片'}
              </span>
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="group flex items-center gap-1 sm:gap-1.5 px-3 py-2 sm:px-4 sm:py-2.5 rounded-xl bg-[#1D1D1F] text-white shadow-md shadow-black/15 hover:bg-black hover:shadow-lg hover:shadow-black/20 hover:-translate-y-0.5 active:scale-[0.95] transition-all duration-300"
              title={isEnglish ? 'Copy Prompt' : '复制提示词'}
            >
              {copied ? (
                <>
                  <Check size={14} className="shrink-0 sm:h-[15px] sm:w-[15px]" />
                  <span className="text-xs sm:text-sm font-semibold whitespace-nowrap">
                    {isEnglish ? 'Copied!' : '已复制！'}
                  </span>
                </>
              ) : (
                <>
                  <Copy size={14} className="shrink-0 sm:h-[15px] sm:w-[15px]" />
                  <span className="text-xs sm:text-sm font-semibold whitespace-nowrap">
                    {isEnglish ? 'Copy Prompt' : '复制提示词'}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="p-6 font-mono text-sm leading-relaxed text-zinc-700 whitespace-pre-wrap break-all max-h-96 overflow-y-auto scrollbar-thin scrollbar-thumb-zinc-300 scrollbar-track-zinc-100 bg-zinc-50">
          {displayedPromptText}
        </div>
      </div>

      {/* <section id="comments-section" className="mt-8">
        <h3 className="text-lg font-bold mb-6">{isEnglish ? 'All Comments' : '全部评论'} ({commentsCount})</h3>
        <div className="mb-8">
          <textarea
            className="w-full bg-gray-50 border-transparent rounded-lg p-4 text-sm focus:border-[#e52129] focus:ring-1 focus:ring-[#e52129] focus:outline-none transition-all"
            placeholder={isEnglish ? 'Leave your thoughts...' : '留下你的想法...'}
            rows={3}
          ></textarea>
          <div className="flex justify-end mt-2">
            <button className="bg-gray-900 text-white px-6 py-2.5 rounded-xl text-sm font-medium hover:bg-gray-800 hover:shadow-lg hover:shadow-gray-900/20 hover:-translate-y-0.5 active:scale-[0.95] transition-all duration-300">
              {isEnglish ? 'Post Comment' : '发表评论'}
            </button>
          </div>
        </div>
      </section> */}
    </div>
  );
}
