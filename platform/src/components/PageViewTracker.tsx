'use client';

import { useEffect } from 'react';
import { useLocale } from 'next-intl';
import { trackResourceAction } from '@/app/actions/statsActions';

interface PageViewTrackerProps {
  path?: string;
  resourceId?: string | null;
  resourceType?: string;
}

function getCookie(name: string): boolean {
  if (typeof document === 'undefined') return false;
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) return true;
  return false;
}

function setCookie(name: string, maxAge: number) {
  if (typeof document === 'undefined') return;
  document.cookie = `${name}=1; max-age=${maxAge}; path=/; samesite=lax`;
}

export default function PageViewTracker({ path = '', resourceId = null, resourceType = 'PAGE' }: PageViewTrackerProps) {
  const locale = useLocale();

  useEffect(() => {
    // 非 PAGE/TOOL 资源（如 BLOG/PROMPT）必须携带稳定 resourceId，避免写入无法关联的脏数据；
    // 内置自研工具（TOOL）支持按 path 识别，允许 resourceId 为空。
    if (resourceType !== 'PAGE' && resourceType !== 'TOOL' && !resourceId) {
      return;
    }
    if (!resourceId && !path) {
      return;
    }

    let fullPath = path;
    if (fullPath && !fullPath.startsWith('/' + locale)) {
      fullPath = '/' + locale + (fullPath.startsWith('/') ? fullPath : '/' + fullPath);
    }

    // 使用稳定资源 ID 或规范化路径生成去重锁，避免不同页面共用同一个 view_lock_PAGE_home 锁
    const pathKey = fullPath.replace(/^\/(zh|en)(?=\/|$)/, '').replace(/[^a-zA-Z0-9_-]/g, '_') || 'home';
    const cookieName = `view_lock_${resourceType}_${resourceId || pathKey}`;

    if (getCookie(cookieName)) {
      return;
    }

    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
    const maxAge = Math.floor((midnight.getTime() - now.getTime()) / 1000);

    setCookie(cookieName, maxAge);

    trackResourceAction(resourceId, resourceType, 'VIEW', fullPath).catch(() => {});
  }, [resourceId, resourceType, locale, path]);

  return null;
}
