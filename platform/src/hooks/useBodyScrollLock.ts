'use client';

import { useEffect } from 'react';

let lockCount = 0;
let scrollY = 0;
let lockedPathname = '';
let savedBodyStyles: Partial<CSSStyleDeclaration> = {};
let savedHtmlOverflow = '';

function lockBody() {
  if (lockCount === 0) {
    scrollY = window.scrollY;
    lockedPathname = window.location.pathname;
    savedHtmlOverflow = document.documentElement.style.overflow;
    savedBodyStyles = {
      overflow: document.body.style.overflow,
      position: document.body.style.position,
      top: document.body.style.top,
      width: document.body.style.width,
    };
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    document.body.style.position = 'fixed';
    document.body.style.top = `-${scrollY}px`;
    document.body.style.width = '100%';
  }
  lockCount += 1;
}

function unlockBody() {
  lockCount = Math.max(0, lockCount - 1);
  if (lockCount !== 0) return;
  document.documentElement.style.overflow = savedHtmlOverflow;
  document.body.style.overflow = savedBodyStyles.overflow ?? '';
  document.body.style.position = savedBodyStyles.position ?? '';
  document.body.style.top = savedBodyStyles.top ?? '';
  document.body.style.width = savedBodyStyles.width ?? '';

  // 若锁定期间发生了路由跳转，绝不把上一页的 scrollY 恢复到新页面，改为回到顶部
  const pathnameChanged = window.location.pathname !== lockedPathname;
  if (pathnameChanged) {
    if (!window.location.hash) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }
    return;
  }

  window.scrollTo({ top: scrollY, left: 0, behavior: 'instant' as ScrollBehavior });
}

/** Locks the page behind a modal while keeping the modal's own scroller available. */
export function useBodyScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked) return;
    lockBody();
    return unlockBody;
  }, [locked]);
}
