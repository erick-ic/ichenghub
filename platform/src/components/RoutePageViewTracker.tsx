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

const PROMPT_LIST_STATE_KEY = 'ichenghub:prompts-list-state';

/**
 * 全局前台页面 PV 兜底埋点（纯客户端、浏览器空闲时执行，零阻塞首屏与服务端缓存）。
 * 覆盖 /submit、/links、/about、/contact、/profile、/privacy、/terms 及未来新增的普通页面；
 * 与已有 <PageViewTracker /> 共享同一套 Cookie 去重锁，确保不会重复上报。
 */
export default function RoutePageViewTracker({ locale }: RoutePageViewTrackerProps) {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname) return;

    // 离开提示词及其联动制图链路（/prompts、/codecard）进入其他频道时，清理提示词列表滚动快照，
    // 既支持「列表 → 详情 → 生成卡片 → 返回详情 → 返回列表」保留浏览位置，又避免跨频道重进时误恢复。
    const normalized = stripLocalePrefix(pathname);
    if (!/^\/(prompts|codecard)(\/|$)/.test(normalized)) {
      try {
        window.sessionStorage.removeItem(PROMPT_LIST_STATE_KEY);
      } catch {
        // 忽略 sessionStorage 异常
      }
    }

    if (hasDedicatedTracker(pathname)) {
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
