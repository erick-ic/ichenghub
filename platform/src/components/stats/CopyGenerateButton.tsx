'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Check, Sparkles } from 'lucide-react';
import { useLocale } from 'next-intl';
import { usePathname } from '@/navigation';
import { trackResourceAction } from '@/app/actions/statsActions';
import { copyToClipboard } from '@/lib/copyUtils';

interface CopyGenerateButtonProps {
  promptText: string;
  platformUrl: string;
  promptId: string;
  isEnglish?: boolean;
}

export default function CopyGenerateButton({
  promptText,
  platformUrl,
  promptId,
  isEnglish = false
}: CopyGenerateButtonProps) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const locale = useLocale();
  const pathname = usePathname();

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleClick = async () => {
    // 先在当前页面保持焦点的状态下完成剪贴板复制，再打开外部平台标签页
    const success = await copyToClipboard(promptText);
    setCopyState(success ? 'copied' : 'failed');
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopyState('idle'), 2000);

    window.open(platformUrl, '_blank', 'noopener,noreferrer');

    const fullPath = `/${locale}${pathname}`;
    trackResourceAction(promptId, 'PROMPT', 'COPY', fullPath).catch(() => {});
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className="group w-full h-14 bg-gradient-to-r from-zinc-800 to-zinc-900 text-white rounded-2xl font-semibold flex items-center justify-center gap-2 shadow-lg shadow-zinc-900/20 hover:shadow-xl hover:shadow-zinc-900/30 hover:from-zinc-700 hover:to-zinc-800 transition-all duration-300 hover:-translate-y-0.5 active:scale-[0.98]"
    >
      {copyState === 'copied' ? (
        <>
          <Check className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>{isEnglish ? 'Copied!' : '已复制'}</span>
        </>
      ) : copyState === 'failed' ? (
        <>
          <Sparkles className="w-4 h-4 shrink-0 text-amber-300" />
          <span>{isEnglish ? 'Copy failed, opened site' : '复制失败，已打开平台'}</span>
        </>
      ) : (
        <>
          <Sparkles className="w-4 h-4 shrink-0 text-amber-300" />
          <span>{isEnglish ? 'Copy & Generate' : '复制去生成'}</span>
          <ArrowUpRight className="w-4 h-4 shrink-0 opacity-75 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </>
      )}
    </button>
  );
}
