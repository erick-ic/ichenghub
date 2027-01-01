'use client';

import { ArrowRight, X } from 'lucide-react';
import { useState } from 'react';
import { Link, usePathname } from '@/navigation';
import { useTranslations, useLocale } from 'next-intl';
import { ToolIcon } from '../ui/ToolIcon';
import { trackResourceAction } from '@/app/actions/statsActions';
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock';
import { useEscapeKey } from '@/hooks/useEscapeKey';

interface ToolCardProps {
  tool: {
    id: string;
    name: string;
    nameEn: string | null;
    desc: string;
    descEn: string | null;
    logoUrl: string;
    url: string | null;
  };
  isEnglish: boolean;
}

export default function ToolCard({ tool, isEnglish }: ToolCardProps) {
  const pathname = usePathname();
  const locale = useLocale();
  const [showModal, setShowModal] = useState(false);
  useBodyScrollLock(showModal);
  useEscapeKey(showModal, () => setShowModal(false));
  const t = useTranslations('HomePage');

  const title = isEnglish && tool.nameEn ? tool.nameEn : tool.name;
  const description = isEnglish && tool.descEn ? tool.descEn : tool.desc;
  const fullPath = `/${locale}${pathname}`;
  const isExternal = Boolean(tool.url && (tool.url.startsWith('http://') || tool.url.startsWith('https://')));
  const internalHref = tool.url ? (tool.url.startsWith('/') ? tool.url : `/${tool.url}`) : null;

  const trackClick = () => {
    trackResourceAction(tool.id, 'TOOL', 'CLICK', fullPath).catch(() => {});
  };

  const cardInner = (
    <>
      <ToolIcon url={tool.url || ''} title={tool.name} iconUrl={tool.logoUrl} module="tool" recordId={tool.id} />

      <div className="flex-1 min-w-0 text-left">
        <h3 className="font-semibold text-gray-900 truncate group-hover:text-brand transition-colors">
          {title}
        </h3>
        <p className="text-sm text-gray-500 truncate">
          {description}
        </p>
      </div>

      <ArrowRight className="w-4 h-4 text-gray-400 group-hover:text-brand group-hover:translate-x-1 transition-all flex-shrink-0" />
    </>
  );

  const cardClassName = 'flex w-full items-center gap-4 p-4 rounded-xl apple-glass-card cursor-pointer no-underline';

  return (
    <>
      <div className="group relative">
        {!tool.url ? (
          <button
            type="button"
            onClick={() => {
              trackClick();
              setShowModal(true);
            }}
            className={cardClassName}
          >
            {cardInner}
          </button>
        ) : isExternal ? (
          <a
            href={tool.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={trackClick}
            className={cardClassName}
          >
            {cardInner}
          </a>
        ) : (
          <Link
            href={internalHref!}
            onClick={trackClick}
            className={cardClassName}
          >
            {cardInner}
          </Link>
        )}

        <div className="hidden md:block absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 p-3 bg-zinc-900 text-white text-sm rounded-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-300 z-50 shadow-xl pointer-events-none">
          <div className="font-semibold mb-1">{title}</div>
          <div className="text-zinc-300 text-xs leading-relaxed">{description}</div>
          <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-zinc-900"></div>
        </div>
      </div>

      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
          role="presentation"
          onClick={() => setShowModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={`coming-soon-title-${tool.id}`}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl p-10 max-w-md mx-4 text-center shadow-2xl"
          >
            <div className="text-7xl mb-6">🚧</div>
            <h3 id={`coming-soon-title-${tool.id}`} className="text-2xl font-bold text-gray-900 mb-3">
              {t('comingSoon')}
            </h3>
            <p className="text-gray-500 mb-6 leading-relaxed">
              {t('comingSoonDesc', { name: title })}
            </p>
            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="inline-flex items-center gap-2 px-6 py-3 bg-gray-900 text-white rounded-full font-medium hover:bg-gray-800 transition-colors"
            >
              <X size={18} />
              {t('iKnow')}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
