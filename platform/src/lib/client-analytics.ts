'use client';

import { trackResourceAction } from '@/app/actions/statsActions';
import type { ClientTrafficSignals } from '@/lib/traffic-classifier';

let hasUserInteracted = false;
let interactionListenersAttached = false;

function ensureInteractionListeners() {
  if (interactionListenersAttached || typeof window === 'undefined') return;
  interactionListenersAttached = true;
  const markInteracted = () => {
    hasUserInteracted = true;
  };
  const opts: AddEventListenerOptions = { once: true, passive: true };
  window.addEventListener('pointermove', markInteracted, opts);
  window.addEventListener('scroll', markInteracted, opts);
  window.addEventListener('keydown', markInteracted, opts);
  window.addEventListener('touchstart', markInteracted, opts);
}

/**
 * 采集极轻量的客户端环境信号（纯原生只读属性，耗时 < 1ms，无第三方指纹库），
 * 用于服务端区分无头浏览器/自动化脚本与真实用户访问。
 */
export function collectClientTrafficSignals(): ClientTrafficSignals {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {};
  }
  ensureInteractionListeners();
  return {
    webdriver: navigator.webdriver === true,
    visible: typeof document !== 'undefined' ? document.visibilityState === 'visible' : undefined,
    interacted: hasUserInteracted,
    languagesCount: Array.isArray(navigator.languages) ? navigator.languages.length : 0,
    headlessScreen: window.outerWidth === 0 && window.outerHeight === 0,
  };
}

const BEIJING_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function normalizeTrackingPath(path: string, locale: string): string {
  if (!path) return '';
  let fullPath = path.startsWith('/') ? path : `/${path}`;
  if (fullPath !== `/${locale}` && !fullPath.startsWith(`/${locale}/`)) {
    fullPath = `/${locale}${fullPath === '/' ? '' : fullPath}`;
  }
  if (fullPath.length > 1 && fullPath.endsWith('/')) {
    fullPath = fullPath.slice(0, -1);
  }
  return fullPath;
}

/**
 * 计算距离「北京时间次日 00:00」的剩余秒数，与服务端 getBeijingTodayStart() 去重窗口保持一致。
 */
function getBeijingSecondsUntilMidnight(nowMs: number = Date.now()): number {
  const beijingMs = nowMs + BEIJING_OFFSET_MS;
  const elapsedToday = ((beijingMs % DAY_MS) + DAY_MS) % DAY_MS;
  const remainingSec = Math.floor((DAY_MS - elapsedToday) / 1000);
  return Math.max(60, remainingSec);
}

const SESSION_ACTIVE_STORAGE_KEY = 'ichenghub.session-active';

function getAuthCookieScope(): 'u' | 'g' {
  if (typeof window === 'undefined') return 'g';
  try {
    return window.localStorage.getItem(SESSION_ACTIVE_STORAGE_KEY) === '1' ? 'u' : 'g';
  } catch {
    return 'g';
  }
}

function hasCookie(name: string): boolean {
  if (typeof document === 'undefined') return false;
  const value = `; ${document.cookie}`;
  return value.split(`; ${name}=`).length === 2;
}

function setCookie(name: string, maxAge: number) {
  if (typeof document === 'undefined') return;
  document.cookie = `${name}=1; max-age=${maxAge}; path=/; samesite=lax`;
}

/**
 * 将埋点请求推迟到浏览器空闲阶段执行，避免争抢首屏渲染、水合与交互主线程。
 */
function scheduleIdleTask(task: () => void): () => void {
  if (typeof window === 'undefined') return () => {};

  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };

  if (typeof win.requestIdleCallback === 'function') {
    const id = win.requestIdleCallback(task, { timeout: 2000 });
    return () => {
      win.cancelIdleCallback?.(id);
    };
  }

  const timer = window.setTimeout(task, 0);
  return () => window.clearTimeout(timer);
}

export interface TrackPageViewParams {
  path: string;
  locale: string;
  resourceId?: string | null;
  resourceType?: string;
}

/**
 * 统一的客户端 PV 去重与空闲异步上报入口。
 * 同一个页面即使被全局路由埋点和组件级埋点同时命中，也会在同步加锁阶段去重，确保只上报一次。
 */
export function trackPageViewOnce({
  path,
  locale,
  resourceId = null,
  resourceType = 'PAGE',
}: TrackPageViewParams): () => void {
  // 非 PAGE/TOOL 资源（如 BLOG/PROMPT）必须携带稳定 resourceId，避免写入无法关联的脏数据；
  // 内置自研工具（TOOL）支持按 path 识别，允许 resourceId 为空。
  if (resourceType !== 'PAGE' && resourceType !== 'TOOL' && !resourceId) {
    return () => {};
  }
  if (!resourceId && !path) {
    return () => {};
  }

  const fullPath = normalizeTrackingPath(path, locale);
  const pathKey = fullPath.replace(/^\/(zh|en)(?=\/|$)/, '').replace(/[^a-zA-Z0-9_-]/g, '_') || 'home';
  const authScope = getAuthCookieScope();
  const cookieName = `view_lock_${authScope}_${resourceType}_${resourceId || pathKey}`;

  if (hasCookie(cookieName)) {
    return () => {};
  }

  // 同步加锁，避免严格模式双渲染或父子组件同时挂载时触发重复请求
  setCookie(cookieName, getBeijingSecondsUntilMidnight());
  ensureInteractionListeners();

  return scheduleIdleTask(() => {
    const clientSignals = collectClientTrafficSignals();
    trackResourceAction(resourceId, resourceType, 'VIEW', fullPath, clientSignals).catch(() => {});
  });
}
