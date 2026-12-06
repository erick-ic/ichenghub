'use client';

import { Copy, Check, Eye, Heart, Star } from 'lucide-react';
import { useState } from 'react';
import { useRouter, usePathname } from '@/navigation';
import { useLocale } from 'next-intl';
import { trackResourceAction } from '@/app/actions/statsActions';
import { copyToClipboard } from '@/lib/copyUtils';

export interface PromptData {
  id: string;
  platform: string;
  imageUrl: string;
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
  const router = useRouter();
  const pathname = usePathname();
  const locale = useLocale();

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const success = await copyToClipboard(data.promptText);
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }

    const fullPath = `/${locale}${pathname}`;
    trackResourceAction(data.id, 'PROMPT', 'COPY', fullPath).catch(() => {});
  };

  const handleCardClick = () => {
    onBeforeNavigate?.();
    router.push(`/prompts/${data.id}`);
  };

  return (
    <article
      className="group/card flex h-full flex-col rounded-2xl apple-glass-card overflow-hidden cursor-pointer"
      onClick={handleCardClick}
    >
      {/* 统一 3:4 竖版海报画幅，满铺无灰边、整行严格等高对齐 */}
      <div className="relative w-full aspect-[3/4] overflow-hidden bg-zinc-100/70">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={data.imageUrl}
          alt={data.title}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover/card:scale-[1.04]"
        />
      </div>

      <div className="p-3.5 flex flex-1 flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-bold text-zinc-900 line-clamp-1 leading-snug" title={data.title}>
              {data.title}
            </h3>
            <span className="mt-1 inline-block rounded-md bg-zinc-100/90 px-2 py-0.5 text-[11px] font-medium text-zinc-500">
              {data.category}
            </span>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors ${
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
