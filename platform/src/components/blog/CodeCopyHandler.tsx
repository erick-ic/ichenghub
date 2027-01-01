'use client';

import { useEffect } from 'react';
import { trackResourceAction } from '@/app/actions/statsActions';
import { copyToClipboard } from '@/lib/copyUtils';

interface CodeCopyHandlerProps {
  blogId?: string;
  locale?: string;
}

export default function CodeCopyHandler({ blogId, locale }: CodeCopyHandlerProps) {
  useEffect(() => {
    const timers = new WeakMap<Element, ReturnType<typeof setTimeout>>();

    const handleCopyClick = (e: MouseEvent) => {
      const button = (e.target as HTMLElement).closest('.copy-button');
      if (!button) return;

      e.preventDefault();
      e.stopPropagation();

      const container = button.parentElement;
      const pre = container?.querySelector('pre');
      const code = pre?.querySelector('code');
      const codeText = code?.textContent || pre?.textContent || '';

      if (!codeText) return;

      copyToClipboard(codeText.trim()).then((success) => {
        if (success) {
          const copyTextEl = button.querySelector('.copy-text');
          const copiedTextEl = button.querySelector('.copy-text-hidden');
          const copyLabel = button.getAttribute('data-copy-label');
          const copiedLabel = button.getAttribute('data-copied-label');
          if (copyTextEl && copyLabel) copyTextEl.textContent = copyLabel;
          if (copiedTextEl && copiedLabel) copiedTextEl.textContent = copiedLabel;

          button.classList.add('copied');

          const existingTimer = timers.get(button);
          if (existingTimer) clearTimeout(existingTimer);
          const nextTimer = setTimeout(() => {
            button.classList.remove('copied');
            timers.delete(button);
          }, 2000);
          timers.set(button, nextTimer);

          if (blogId) {
            const fullPath = locale ? `/${locale}/blog/${blogId}` : `/blog/${blogId}`;
            trackResourceAction(blogId, 'BLOG', 'COPY', fullPath).catch(() => {});
          }
        }
      }).catch((err) => {
        console.error('Failed to copy:', err);
      });
    };

    document.addEventListener('click', handleCopyClick);
    return () => document.removeEventListener('click', handleCopyClick);
  }, [blogId, locale]);

  return null;
}
