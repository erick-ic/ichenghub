'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { trackPageViewOnce } from '@/lib/client-analytics';

interface RoutePageViewTrackerProps {
  locale: string;
}

/**
 * 已有专属资源埋点（TOOL / BLOG / PROMPT 等）的路由前缀或模式：
 * 这些页面由各自专属组件或 API 上报带精确 resourceType / resourceId 的记录，
 * 全局路由追踪器自动跳过，避免重复写入多余的 PAGE 记录。
 */
const DEDICATED_TRACKED_PATTERNS: RegExp[] = [
  /^\/tools\/[^/]+$/,
  /^\/blog\/[^/]+$/,
  /^\/prompts\/[^/]+$/,
  /^\/qrcode$/,
  /^\/barcode$/,
  /^\/codecard$/,
  /^\/videogif$/,
  /^\/imgcompress$/,
  /^\/imgcrop$/,
  /^\/imgsplit$/,
  /^\/aiquota$/,
  /^\/convert(\/|$)/,
  /^\/ibackend(\/|$)/,
  /^\/ibackendlogin(\/|$)/,
];

function stripLocalePrefix(pathname: string): string {
  const stripped = pathname.replace(/^\/(zh|en)(?=\/|$)/, '');
  if (!stripped) return '/';
  return stripped.length > 1 && stripped.endsWith('/') ? stripped.slice(0, -1) : stripped;
}

function hasDedicatedTracker(pathname: string): boolean {
  const normalized = stripLocalePrefix(pathname);
  return DEDICATED_TRACKED_PATTERNS.some((pattern) => pattern.test(normalized));
}

/**
 * 全局前台页面 PV 兜底埋点（纯客户端、浏览器空闲时执行，零阻塞首屏与服务端缓存）。
 * 覆盖 /submit、/links、/about、/contact、/profile、/privacy、/terms 及未来新增的普通页面；
 * 与已有 <PageViewTracker /> 共享同一套 Cookie 去重锁，确保不会重复上报。
 */
export default function RoutePageViewTracker({ locale }: RoutePageViewTrackerProps) {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname || hasDedicatedTracker(pathname)) {
      return;
    }

    return trackPageViewOnce({
      path: pathname,
      locale,
      resourceId: null,
      resourceType: 'PAGE',
    });
  }, [pathname, locale]);

  return null;
}
