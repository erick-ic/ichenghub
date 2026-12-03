'use client';

import Image from 'next/image';
import { Copy, Check, Eye, Heart, MessageCircle } from 'lucide-react';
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
  comments: number;
}

interface PromptCardProps {
  data: PromptData;
}

export default function PromptCard({ data }: PromptCardProps) {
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
    router.push(`/prompts/${data.id}`);
  };

  return (
    <div
      className="group/card flex flex-col rounded-2xl apple-glass-card overflow-hidden cursor-pointer"
      onClick={handleCardClick}
    >
      <div className="relative w-full aspect-[4/3] overflow-hidden bg-zinc-100">
        {/* 底层柔和氛围模糊背景，自然填充任意画幅比例留白 */}
        <Image
          src={data.imageUrl}
          alt=""
          fill
          aria-hidden="true"
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          className="pointer-events-none scale-110 object-cover opacity-70 blur-2xl brightness-95 saturate-110"
          unoptimized={data.imageUrl?.startsWith('http')}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/[0.04] via-transparent to-black/[0.08]" />
        {/* 前景完整展示整张预览图，不裁切竖版海报与对比图 */}
        <div className="relative z-10 h-full w-full p-2">
          <div className="relative h-full w-full">
            <Image
              src={data.imageUrl}
              alt={data.title}
              fill
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
              className="object-contain drop-shadow-[0_6px_16px_rgba(15,23,42,0.18)] transition-transform duration-500 ease-out group-hover/card:scale-[1.03]"
              unoptimized={data.imageUrl?.startsWith('http')}
            />
          </div>
        </div>
      </div>

      <div className="p-4 flex flex-col flex-grow gap-3">
        <div className="flex justify-between items-start">
          <div className="flex-1 min-w-0">
            <h3 className="text-base font-bold text-gray-900 line-clamp-1 leading-snug">{data.title}</h3>
            <span className="text-xs text-gray-500 mt-0.5 block">{data.category}</span>
          </div>
          <button
            onClick={handleCopy}
            className={`ml-2 p-2 rounded-full transition-colors flex-shrink-0 ${
              copied ? 'bg-green-50 text-green-600' : 'bg-gray-50 text-gray-600 hover:bg-gray-100'
            }`}
            title="一键复制提示词"
          >
            {copied ? <Check size={16} /> : <Copy size={16} />}
          </button>
        </div>

        <div className="relative bg-gray-50 rounded-xl p-3 h-24 overflow-y-auto text-sm text-gray-700 leading-relaxed border border-gray-100">
          {data.promptText}
        </div>

        <div className="flex items-center justify-between mt-auto pt-3 border-t border-gray-100 text-gray-400 text-xs">
          <div className="flex gap-4">
            <div className="flex items-center gap-1.5 hover:text-gray-900 transition-colors cursor-pointer">
              <Eye size={16} />
              <span>{data.views}</span>
            </div>
            <div className="flex items-center gap-1.5 hover:text-red-500 transition-colors cursor-pointer">
              <Heart size={16} />
              <span>{data.likes}</span>
            </div>
            <div className="flex items-center gap-1.5 hover:text-blue-500 transition-colors cursor-pointer">
              <MessageCircle size={16} />
              <span>{data.comments}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
