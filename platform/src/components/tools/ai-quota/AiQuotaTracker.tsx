'use client';

import { useState, useEffect } from 'react';
import focusStyles from './quota-focus.module.css';
import motionStyles from './card-motion.module.css';
import { Plus, Pencil, Trash2, RotateCcw, Search, ChevronDown, LayoutGrid, ExternalLink, Sparkles } from 'lucide-react';
import { useTranslations, useLocale } from 'next-intl';
import { trackResourceAction } from '@/app/actions/statsActions';
import { ensureLocaleAnalyticsPath } from '@/lib/analytics-path';
import PlatformConfigModal from './PlatformConfigModal';
import ConfirmModal from './ConfirmModal';
import ImportExportModal from './ImportExportModal';
import { normalizePlatformUrl } from './platform-url';
import { normalizePlatformColor, PLATFORM_COLOR_STYLES, type PlatformColor } from './platform-colors';
import { normalizeCheckIns } from './check-ins';
import { settleExpiredCheckIns, resetForNewDay, syncCheckInExpiryRecords, toggleCheckIn } from './quota-state';
import PlatformCardContent from './PlatformCardContent';
import { normalizeExpiryIndicators, type ExpiryIndicator } from './expiry-indicators';
import DailyCheckInDialog from './DailyCheckInDialog';
import QuotaMoreActions from './QuotaMoreActions';
import CardDragHandle from './CardDragHandle';
import { migratePlatformOrder, movePlatform } from './platform-order';
import { hasDailyQuota, hasPendingCheckIns } from './daily-overview';
import {
  isRemainingIndicator,
  normalizeIndicator,
  remainingPercentToUsed,
  type IndicatorMode,
} from './indicator-utils';

// ===== 类型定义 =====
export interface Indicator {
  id: string;
  mode?: IndicatorMode;
  nameZh: string;
  nameEn: string;
  used: number;
  limit: number;
  unitZh?: string;
  unitEn?: string;
  resetDaily?: boolean;
}

export interface CreditBalance {
  current: number;
  initial: number;
  resetDaily: boolean;
}

export interface CheckInRecord {
  id: string;
  date: string;
  at?: number;
  creditedAmount: number;
}

export interface CheckIn {
  id: string;
  nameZh?: string;
  nameEn?: string;
  reward: number;
  validityMinutes?: number;
  // 有效期起点：当天零点或签到时刻，缺省按签到时刻
  validityStartMode?: 'midnight' | 'checkin';
  expiryRecordId?: string;
  completedDate?: string;
  completedRecordId?: string;
  history?: CheckInRecord[];
  creditedAmount?: number;
}

export interface Platform {
  id: string;
  pinned?: boolean;
  nameZh: string;
  nameEn: string;
  url?: string;
  color?: PlatformColor;
  indicators: Indicator[];
  expiryIndicators?: ExpiryIndicator[];
  balance?: CreditBalance;
  checkIns?: CheckIn[];
  checkIn?: Omit<CheckIn, 'id'> & { enabled: boolean };
}

interface QuotaStore {
  platforms: Platform[];
  lastResetDate: string;
}

// ===== 常量 =====
const STORAGE_KEY = 'ichenghub_ai_quotas';
const ANALYTICS_PATH = '/aiquota';
const MIDJOURNEY_PLATFORM_URL = 'https://www.midjourney.com/';

// 首次访问示例数据：Midjourney Standard 套餐（$30/月）的官方额度，
// 三个指标分别展示正常/预警/耗尽三种进度状态
// 依据：docs.midjourney.com Comparing Midjourney Plans
const samplePlatforms: Platform[] = [
  {
    id: 'sample-midjourney',
    nameZh: 'Midjourney',
    nameEn: 'Midjourney',
    url: MIDJOURNEY_PLATFORM_URL,
    indicators: [
      // Fast GPU Time：Standard 每月 15 小时
      { id: 's1', nameZh: '快速GPU时长', nameEn: 'Fast GPU Time', used: 3, limit: 15, unitZh: '小时', unitEn: 'hrs' },
      // Maximum Queued Jobs：Standard 最多排队 10 个任务
      { id: 's2', nameZh: '排队任务', nameEn: 'Queued Jobs', used: 8, limit: 10, unitZh: '个', unitEn: 'jobs' },
      // Maximum Concurrent Prompts：Standard 最多 3 个并发 Fast 任务
      { id: 's3', nameZh: '并发任务', nameEn: 'Concurrent Jobs', used: 3, limit: 3, unitZh: '个', unitEn: 'jobs' },
    ],
  },
];

// 重建示例数据：与首次访问一致，三个指标分别展示正常(深灰)/预警(黄)/耗尽(红)三种进度颜色
const rebuildSamplePlatforms: Platform[] = samplePlatforms;

// YYYY-MM-DD 本地日期字符串
function getTodayStr(): string {
  return new Date().toLocaleDateString('en-CA');
}

export default function AiQuotaTracker() {
  // platforms: 平台与指标列表；lastResetDate: 上次重置日期(YYYY-MM-DD)
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [lastResetDate, setLastResetDate] = useState<string>('');
  // mounted: 规避 SSR/CSR Hydration 不匹配，挂载前渲染骨架
  const [mounted, setMounted] = useState(false);
  // 弹窗开关与当前编辑的平台
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPlatform, setEditingPlatform] = useState<Platform | null>(null);
  // 删除确认弹窗
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [deletingPlatformId, setDeletingPlatformId] = useState<string>('');
  const [deletingPlatformName, setDeletingPlatformName] = useState<string>('');
  // 重置确认弹窗
  const [isResetOpen, setIsResetOpen] = useState(false);
  const [resettingPlatformId, setResettingPlatformId] = useState<string>('');
  const [resettingPlatformName, setResettingPlatformName] = useState<string>('');
  // 全局一键重置确认弹窗
  const [isResetAllOpen, setIsResetAllOpen] = useState(false);
  // 导入导出弹窗
  const [isImportExportOpen, setIsImportExportOpen] = useState(false);
  // 示例平台引导弹窗（删除全部平台后触发）
  const [isExampleGuideOpen, setIsExampleGuideOpen] = useState(false);
  const [exampleCreateError, setExampleCreateError] = useState('');
  // 进度条挂载动画：挂载后从 0 填充到目标值
  const [animated, setAnimated] = useState(false);
  const [platformFilter, setPlatformFilter] = useState<'all' | 'pending' | 'available'>('all');
  const [search, setSearch] = useState('');
  const [dragPreview, setDragPreview] = useState<{ source: string | null; target: string | null }>({ source: null, target: null });
  const [orderAnnouncement, setOrderAnnouncement] = useState('');
  const t = useTranslations('AiQuota');
  const locale = useLocale();
  const analyticsPath = ensureLocaleAnalyticsPath(ANALYTICS_PATH, locale);

  // 根据当前语言取平台/指标名称，当前语言为空时回退到另一种语言
  const pickName = (zh: string, en: string) => {
    if (locale === 'en') return en || zh;
    return zh || en;
  };

  const getResetEffects = (items: Platform[]) => {
    const effects = [
      items.some((p) => p.indicators.some((ind) => !isRemainingIndicator(ind) && ind.resetDaily !== false)) && t('resetEffectUsage'),
      items.some((p) => p.indicators.some((ind) => isRemainingIndicator(ind) && ind.resetDaily !== false)) && t('resetEffectRemaining'),
      items.some((p) => p.balance?.resetDaily) && t('resetEffectBalance'),
      items.some((p) => p.checkIns?.length) && t('resetEffectCheckIn'),
    ].filter(Boolean);
    return effects.length ? effects.join(t('resetEffectSeparator')) : t('resetNoEffects');
  };

  // ===== 持久化写入 =====
  const persist = (nextPlatforms: Platform[], nextResetDate: string) => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ platforms: nextPlatforms, lastResetDate: nextResetDate })
      );
    } catch {
      // localStorage 不可用或配额已满：静默降级，不阻塞交互
    }
  };

  // ===== 挂载：读取 localStorage + 跨天重置校验 =====
  useEffect(() => {
    const today = getTodayStr();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const stored = JSON.parse(raw) as Partial<QuotaStore>;
        // 兼容旧数据格式（name → nameZh/nameEn, unit → unitZh/unitEn）
        const storedPlatforms = migratePlatformOrder(stored.platforms ?? samplePlatforms).map((p) => {
          const oldP = p as unknown as { name?: string; indicators: Array<{ name?: string; unit?: string } & Indicator> };
          return {
            ...p,
            nameZh: p.nameZh ?? oldP.name ?? '',
            nameEn: p.nameEn ?? oldP.name ?? '',
            // 为旧版本已落盘的 Midjourney 示例卡片补齐默认官网链接。
            url: normalizePlatformUrl(p.url) ?? (
              p.id === 'sample-midjourney' ? MIDJOURNEY_PLATFORM_URL : undefined
            ),
            color: normalizePlatformColor(p.color),
            pinned: p.pinned === true,
            balance: p.balance,
            checkIn: undefined,
            checkIns: normalizeCheckIns(p.checkIns, p.checkIn),
            expiryIndicators: normalizeExpiryIndicators(p.expiryIndicators),
            indicators: p.indicators.map((ind) =>
              normalizeIndicator(ind as Partial<Indicator> & { name?: string; unit?: string }),
            ),
          };
        });
        const storedResetDate = stored.lastResetDate ?? '';

        if (storedResetDate !== today) {
          // 跨天：所有指标 used 归零，刷新 lastResetDate
          const resetPlatforms = storedPlatforms.map((platform) => settleExpiredCheckIns(resetForNewDay(platform)));
          setPlatforms(resetPlatforms);
          setLastResetDate(today);
          persist(resetPlatforms, today);
        } else {
          const reconciledPlatforms = storedPlatforms.map((platform) => settleExpiredCheckIns(syncCheckInExpiryRecords(platform, today)));
          setPlatforms(reconciledPlatforms);
          setLastResetDate(storedResetDate);
          if (stored.platforms?.some((platform) => platform.pinned) || reconciledPlatforms.some((platform, index) => platform !== storedPlatforms[index])) {
            persist(reconciledPlatforms, storedResetDate);
          }
        }
      } else {
        // 首次访问：加载示例数据，帮助用户理解工具用法
        setPlatforms(samplePlatforms);
        setLastResetDate(today);
        persist(samplePlatforms, today);
      }
    } catch {
      // 解析失败：回退到示例数据
      setPlatforms(samplePlatforms);
      setLastResetDate(today);
    } finally {
      setMounted(true);
      // 延迟一帧触发进度条从 0 填充到目标值的动画，确保 0% 状态先被绘制
      setTimeout(() => setAnimated(true), 50);
    }
  }, []);

  // 页面保持打开时也在本地日期变更后重置。
  useEffect(() => {
    if (!mounted) return;
    const reconcile = () => {
      const today = getTodayStr();
      const crossedDay = today !== lastResetDate;
      setPlatforms((prev) => {
        const next = prev.map((platform) => settleExpiredCheckIns(crossedDay ? resetForNewDay(platform) : platform));
        if (!crossedDay && next.every((platform, index) => platform === prev[index])) return prev;
        persist(next, today);
        return next;
      });
      if (crossedDay) setLastResetDate(today);
    };
    const timer = window.setInterval(reconcile, 1_000);
    window.addEventListener('focus', reconcile);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', reconcile);
    };
  }, [mounted, lastResetDate]);

  const handleCheckIn = (platformId: string, checkInId: string) => {
    const today = getTodayStr();
    const crossedDay = lastResetDate !== today;
    setPlatforms((prev) => {
      const next = prev.map((p) => {
        const ready = crossedDay ? resetForNewDay(p) : p;
        return ready.id === platformId ? toggleCheckIn(ready, checkInId, today) : ready;
      });
      persist(next, today);
      return next;
    });
    if (crossedDay) setLastResetDate(today);
  };

  // 每日消费沿用卡片上的快捷加减操作。
  const handleUpdateQuota = (platformId: string, indicatorId: string, delta: number) => {
    const today = getTodayStr();
    const crossedDay = lastResetDate !== today;
    setPlatforms((prev) => {
      const next = prev.map((p) => {
        const ready = crossedDay ? resetForNewDay(p) : p;
        return ready.id !== platformId ? ready : {
          ...ready,
          indicators: ready.indicators.map((ind) => ind.id !== indicatorId ? ind : {
            ...ind,
            used: Math.max(0, Math.min(ind.limit, Number((ind.used + delta).toFixed(1)))),
          }),
        };
      });
      persist(next, today);
      return next;
    });
    if (crossedDay) setLastResetDate(today);
  };

  // 剩余额度百分比支持在卡片上直接输入目标百分比。
  const handleSetRemainingPercent = (platformId: string, indicatorId: string, remainingPercent: number) => {
    const today = getTodayStr();
    const crossedDay = lastResetDate !== today;
    const nextUsed = remainingPercentToUsed(remainingPercent);
    setPlatforms((prev) => {
      const next = prev.map((p) => {
        const ready = crossedDay ? resetForNewDay(p) : p;
        return ready.id !== platformId ? ready : {
          ...ready,
          indicators: ready.indicators.map((ind) => ind.id !== indicatorId ? ind : {
            ...ind,
            limit: 100,
            used: nextUsed,
          }),
        };
      });
      persist(next, today);
      return next;
    });
    if (crossedDay) setLastResetDate(today);
  };

  // ===== 保存平台：新增追加 / 编辑替换，统一持久化 =====
  const handleSavePlatform = (platform: Platform, recomputeIds: string[]) => {
    const ready = settleExpiredCheckIns(
      syncCheckInExpiryRecords(platform, getTodayStr(), Date.now(), new Set(recomputeIds)),
    );
    const actionType = editingPlatform ? 'AI_QUOTA_EDIT_PLATFORM' : 'AI_QUOTA_ADD_PLATFORM';
    // 本地 localStorage 平台 id 不是 ToolCard.id，资源 ID 留空；工具级归属由页面 VIEW 埋点承载
    trackResourceAction(null, 'TOOL', actionType, analyticsPath).catch(() => {});
    setPlatforms((prev) => {
      const exists = prev.some((p) => p.id === ready.id);
      const next = exists
        ? prev.map((p) => (p.id === ready.id ? ready : p))
        : [...prev, ready];
      persist(next, lastResetDate);
      return next;
    });
    setEditingPlatform(null);
  };

  // ===== 打开删除确认弹窗 =====
  const handleDeletePlatform = (platform: Platform) => {
    setDeletingPlatformId(platform.id);
    setDeletingPlatformName(pickName(platform.nameZh, platform.nameEn));
    setIsDeleteOpen(true);
  };

  // ===== 确认删除 =====
  const handleConfirmDelete = () => {
    const id = deletingPlatformId;
    trackResourceAction(null, 'TOOL', 'AI_QUOTA_DELETE_PLATFORM', analyticsPath).catch(() => {});
    let isBecomingEmpty = false;
    setPlatforms((prev) => {
      const next = prev.filter((p) => p.id !== id);
      persist(next, lastResetDate);
      isBecomingEmpty = prev.length > 0 && next.length === 0;
      return next;
    });
    setIsDeleteOpen(false);
    setDeletingPlatformId('');
    setDeletingPlatformName('');
    // 删光所有平台 → 弹出示例引导（用 requestAnimationFrame 等 setState 生效后再触发）
    if (isBecomingEmpty) {
      requestAnimationFrame(() => {
        setExampleCreateError('');
        setIsExampleGuideOpen(true);
      });
    }
  };

  // ===== 创建示例平台（删除全部后引导） =====
  const handleCreateSamples = () => {
    try {
      const today = getTodayStr();
      trackResourceAction(null, 'TOOL', 'AI_QUOTA_CREATE_SAMPLES', analyticsPath).catch(() => {});
      setPlatforms(rebuildSamplePlatforms);
      setLastResetDate(today);
      persist(rebuildSamplePlatforms, today);
      setIsExampleGuideOpen(false);
      setExampleCreateError('');
      // 创建完成后自动滚动聚焦第一张示例卡片
      requestAnimationFrame(() => {
        const card = document.querySelector<HTMLElement>('[data-quota-card]');
        if (card) {
          card.scrollIntoView({ behavior: 'smooth', block: 'center' });
          // 短暂的视觉高亮提示
          card.classList.add('ring-2', 'ring-zinc-500', 'ring-offset-2');
          setTimeout(() => {
            card.classList.remove('ring-2', 'ring-zinc-500', 'ring-offset-2');
          }, 1500);
        }
      });
    } catch {
      setExampleCreateError(t('exampleCreateError'));
    }
  };

  // ===== 跳过示例引导 =====
  const handleCancelExampleGuide = () => {
    setIsExampleGuideOpen(false);
    setExampleCreateError('');
  };

  // ===== 打开重置确认弹窗 =====
  const handleResetPlatform = (platform: Platform) => {
    setResettingPlatformId(platform.id);
    setResettingPlatformName(pickName(platform.nameZh, platform.nameEn));
    setIsResetOpen(true);
  };

  // ===== 手动重置与跨日使用相同规则，保留独立的有效期批次 =====
  const handleConfirmReset = () => {
    const id = resettingPlatformId;
    const today = getTodayStr();
    const crossedDay = lastResetDate !== today;
    trackResourceAction(null, 'TOOL', 'AI_QUOTA_RESET_PLATFORM', analyticsPath).catch(() => {});
    setPlatforms((prev) => {
      const next = prev.map((p) => p.id === id || crossedDay ? resetForNewDay(p) : p);
      persist(next, today);
      return next;
    });
    if (crossedDay) setLastResetDate(today);
    setIsResetOpen(false);
    setResettingPlatformId('');
    setResettingPlatformName('');
  };

  // ===== 打开全局一键重置确认弹窗 =====
  const handleResetAll = () => {
    setIsResetAllOpen(true);
  };

  // ===== 全局手动重置：与跨日使用相同规则 =====
  const handleConfirmResetAll = () => {
    const today = getTodayStr();
    const crossedDay = lastResetDate !== today;
    trackResourceAction(null, 'TOOL', 'AI_QUOTA_RESET_ALL', analyticsPath).catch(() => {});
    setPlatforms((prev) => {
      const next = prev.map(resetForNewDay);
      persist(next, today);
      return next;
    });
    if (crossedDay) setLastResetDate(today);
    setIsResetAllOpen(false);
  };

  // ===== 导入数据：替换或合并 =====
  const handleImport = (
    importedPlatforms: Platform[],
    importedResetDate: string,
    mode: 'replace' | 'merge'
  ) => {
    importedPlatforms = migratePlatformOrder(importedPlatforms);
    trackResourceAction(null, 'TOOL', 'AI_QUOTA_IMPORT', analyticsPath).catch(() => {});
    const today = getTodayStr();
    const readyPlatforms = importedResetDate === today
      ? importedPlatforms.map((platform) => settleExpiredCheckIns(platform))
      : importedPlatforms.map((platform) => settleExpiredCheckIns(resetForNewDay(platform)));
    if (mode === 'replace') {
      setPlatforms(readyPlatforms);
      setLastResetDate(today);
      persist(readyPlatforms, today);
      return;
    }
    // 合并模式：按平台 id 合并，同 id 平台内按指标 id 合并
    setPlatforms((prev) => {
      const map = new Map<string, Platform>();
      prev.forEach((p) => map.set(p.id, p));
      readyPlatforms.forEach((imp) => {
        const existing = map.get(imp.id);
        if (!existing) {
          map.set(imp.id, imp);
        } else {
          const indMap = new Map(existing.indicators.map((i) => [i.id, i]));
          imp.indicators.forEach((ind) => indMap.set(ind.id, ind));
          const expiryMap = new Map(existing.expiryIndicators?.map((item) => [item.id, item]));
          imp.expiryIndicators?.forEach((item) => expiryMap.set(item.id, item));
          map.set(imp.id, { ...existing, ...imp, indicators: Array.from(indMap.values()), expiryIndicators: Array.from(expiryMap.values()) });
        }
      });
      const next = Array.from(map.values());
      persist(next, lastResetDate);
      return next;
    });
  };

  // ===== 打开编辑弹窗 =====
  const handleMovePlatform = (source: string, target: string) => {
    if (source === target) return;
    setPlatforms((prev) => {
      const next = movePlatform(prev, visiblePlatforms.map((platform) => platform.id), source, target);
      if (next !== prev) persist(next, lastResetDate);
      return next;
    });
    setOrderAnnouncement(t('orderSaved'));
  };

  const handleEditPlatform = (platform: Platform) => {
    setEditingPlatform(platform);
    setIsModalOpen(true);
  };

  // ===== 打开新增弹窗 =====
  const handleOpenAdd = () => {
    setEditingPlatform(null);
    setIsModalOpen(true);
  };

  const today = getTodayStr();
  const orderedPlatforms = platforms;
  const query = search.trim().toLocaleLowerCase();
  const visiblePlatforms = orderedPlatforms.filter((platform) => {
    const matchesName = !query || [platform.nameZh, platform.nameEn].some((name) => name.toLocaleLowerCase().includes(query));
    return matchesName && (platformFilter === 'all'
      || (platformFilter === 'pending' && hasPendingCheckIns(platform, today))
      || (platformFilter === 'available' && hasDailyQuota(platform)));
  });

  // ===== 挂载前骨架：避免 Hydration 不匹配 =====
  if (!mounted) {
    return (
      <div className={`${focusStyles.scope} container mx-auto min-h-screen pt-0 px-4 pb-4 sm:pb-12`}>
        <div className="h-8 w-48 bg-zinc-200 rounded animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6 mt-6 sm:mt-8">
          {[0, 1].map((i) => (
            <div key={i} className="bg-white rounded-2xl shadow-sm border border-zinc-100 p-4 sm:p-6">
              <div className="h-5 w-32 bg-zinc-100 rounded animate-pulse" />
              <div className="flex flex-col gap-5 mt-6">
                <div className="h-10 bg-zinc-100 rounded animate-pulse" />
                <div className="h-10 bg-zinc-100 rounded animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={`${focusStyles.scope} container mx-auto min-h-screen pt-0 px-4 pb-4 sm:pb-12`}>
      {/* ===== 顶部标题区 ===== */}
      <header className="text-center mb-6">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 mb-2">
          {t('title')}
        </h1>
        <p className="text-sm sm:text-base text-zinc-500 mx-auto xl:whitespace-nowrap">
          {t('description')}
        </p>
      </header>

      {/* 搜索与筛选靠左，常用操作靠右，低频操作收进更多菜单。 */}
      <div className="mb-6 flex flex-wrap items-center gap-2 lg:flex-nowrap">
        {platforms.length > 0 && <>
          <div className="relative w-full lg:w-64 lg:shrink-0">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)}
              aria-label={t('searchPlatforms')} placeholder={t('searchPlatforms')}
              className="h-10 w-full rounded-lg border border-zinc-200 bg-white pl-9 pr-3 text-base outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-200 sm:text-sm" />
          </div>
        </>}
        <div className="flex w-full min-w-0 items-center gap-2 lg:contents">
        {platforms.length > 0 && <>
          <div className="relative mr-auto min-w-0 flex-1 lg:flex-none">
            <select value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value as 'all' | 'pending' | 'available')}
              aria-label={t('filterPlatforms')}
              aria-describedby={platformFilter === 'available' ? 'daily-quota-hint' : undefined}
              className="h-10 w-full appearance-none truncate rounded-lg border border-zinc-200 bg-white pl-3.5 pr-9 text-sm text-zinc-700 outline-none transition-colors hover:border-zinc-300 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-200 lg:w-auto">
              <option value="all">{t('filterAll')}</option>
              <option value="pending">{t('filterPending')}</option>
              <option value="available">{t('filterAvailable')}</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
          </div>
        </>}
        <div className="ml-auto flex shrink-0 items-center justify-end gap-2">
          {platforms.length > 0 && <DailyCheckInDialog platforms={orderedPlatforms} today={today} onCheckIn={handleCheckIn} />}
          <button type="button" onClick={handleOpenAdd} aria-label={t('addPlatform')}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-zinc-900 text-sm font-medium text-white transition-colors hover:bg-zinc-700 sm:w-auto sm:px-3">
            <Plus className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">{t('addPlatform')}</span>
          </button>
          <QuotaMoreActions onBackup={() => setIsImportExportOpen(true)} onReset={handleResetAll} canReset={platforms.length > 0} />
        </div>
        </div>
      </div>
      {platforms.length > 0 && platformFilter === 'available' &&
        <p id="daily-quota-hint" className="-mt-3 mb-4 text-xs text-zinc-500">{t('dailyQuotaHint')}</p>}

      <p role="status" aria-live="polite" className="sr-only">{orderAnnouncement}</p>
      {/* ===== 平台卡片网格 / 空状态 ===== */}
      {platforms.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 sm:py-20 px-4">
          <div className="w-20 h-20 rounded-2xl bg-white border border-zinc-100 shadow-sm flex items-center justify-center mb-6">
            <LayoutGrid className="w-9 h-9 text-zinc-300" />
          </div>
          <h3 className="text-xl font-bold text-zinc-800 mb-2">{t('emptyTitle')}</h3>
          <p className="text-sm text-zinc-400 text-center max-w-sm mb-8">{t('emptyDesc')}</p>
          <div className="flex flex-col sm:flex-row items-center gap-3">
            <button
              type="button"
              onClick={handleOpenAdd}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#e52129] text-white text-sm font-medium hover:bg-[#c81c24] transition-colors shadow-sm"
            >
              <Plus className="w-4 h-4" />
              {t('addPlatform')}
            </button>
            <button
              type="button"
              onClick={handleCreateSamples}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white border border-zinc-200 text-zinc-700 text-sm font-medium hover:bg-zinc-50 hover:border-zinc-300 transition-colors shadow-sm"
            >
              <Sparkles className="w-4 h-4 text-amber-500" />
              {t('addSamplePlatform')}
            </button>
          </div>
        </div>
      ) : visiblePlatforms.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-8 text-center">
          <p className="text-sm text-zinc-500">{t('noMatchingPlatforms')}</p>
          <button type="button" onClick={() => { setSearch(''); setPlatformFilter('all'); }}
            className="mt-3 text-sm font-medium text-zinc-900 underline">{t('clearFilters')}</button>
        </div>
      ) : (
      <div className="grid grid-cols-1 items-stretch gap-4 sm:gap-6 md:grid-cols-2 xl:grid-cols-3">
        {visiblePlatforms.map((platform) => {
          const colorStyle = PLATFORM_COLOR_STYLES[normalizePlatformColor(platform.color)];
          return (
          <div
            key={platform.id}
            data-quota-card={platform.id}
            data-sorting={!!dragPreview.source}
            className={`${motionStyles.card} relative flex h-[21rem] min-w-0 flex-col overflow-hidden bg-white rounded-2xl shadow-sm border p-4 sm:px-6 sm:py-5 ${colorStyle.card} ${dragPreview.source === platform.id ? 'opacity-50' : ''} ${dragPreview.target === platform.id && dragPreview.source !== platform.id ? 'ring-2 ring-zinc-500 ring-offset-2' : ''}`}
          >
            <div className={`absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r ${colorStyle.sheen}`} />
            {/* 卡片 Header */}
            <div className="flex shrink-0 items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full shadow-[0_0_0_4px_rgba(255,255,255,0.9)] ${colorStyle.marker}`} />
                <h2 className="text-base sm:text-lg font-bold text-gray-900 truncate">{pickName(platform.nameZh, platform.nameEn)}</h2>
                {platform.id.startsWith('sample-') && (
                  <span className="shrink-0 text-[10px] text-zinc-500 bg-zinc-100 px-1.5 py-0.5 rounded font-medium">
                    {t('sample')}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
                <CardDragHandle id={platform.id}
                  label={t('dragSortCard', { name: pickName(platform.nameZh, platform.nameEn) })}
                  hint={t('dragSortHint')}
                  onPreview={(source, target) => { setDragPreview({ source, target }); setOrderAnnouncement(''); }}
                  onMove={handleMovePlatform}
                  onStep={(direction) => {
                    const index = visiblePlatforms.findIndex((item) => item.id === platform.id);
                    const target = visiblePlatforms[index + direction];
                    if (target) handleMovePlatform(platform.id, target.id);
                  }} />
                {platform.url && (
                  <a
                    href={platform.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={t('aria.openPlatform', { name: pickName(platform.nameZh, platform.nameEn) })}
                    title={t('aria.openPlatform', { name: pickName(platform.nameZh, platform.nameEn) })}
                    onClick={() => {
                      trackResourceAction(null, 'TOOL', 'AI_QUOTA_OPEN_PLATFORM', analyticsPath).catch(() => {});
                    }}
                    className="w-9 h-9 sm:w-8 sm:h-8 flex items-center justify-center rounded-lg text-gray-400 hover:text-[#e52129] hover:bg-red-50 transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}
                <button
                  type="button"
                  aria-label={t('aria.edit')}
                  title={t('aria.edit')}
                  onClick={() => handleEditPlatform(platform)}
                  className="w-9 h-9 sm:w-8 sm:h-8 flex items-center justify-center rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label={t('aria.reset')}
                  title={t('aria.reset')}
                  onClick={() => handleResetPlatform(platform)}
                  className="w-9 h-9 sm:w-8 sm:h-8 flex items-center justify-center rounded-lg text-gray-400 hover:text-amber-600 hover:bg-amber-50 transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label={t('aria.delete')}
                  title={t('aria.delete')}
                  onClick={() => handleDeletePlatform(platform)}
                  className="w-9 h-9 sm:w-8 sm:h-8 flex items-center justify-center rounded-lg text-gray-400 hover:text-[#e52129] hover:bg-red-50 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <PlatformCardContent platform={platform} today={today} animated={animated}
              handleCheckIn={handleCheckIn} handleUpdateQuota={handleUpdateQuota}
              handleSetRemainingPercent={handleSetRemainingPercent} />
          </div>
          );
        })}
      </div>
      )}

      {/* ===== 平台配置弹窗（新增 / 编辑双模式） ===== */}
      <PlatformConfigModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingPlatform(null);
        }}
        onSave={handleSavePlatform}
        initialData={editingPlatform ?? undefined}
      />

      {/* ===== 删除确认弹窗 ===== */}
      <ConfirmModal
        isOpen={isDeleteOpen}
        platformName={deletingPlatformName}
        variant="delete"
        onCancel={() => {
          setIsDeleteOpen(false);
          setDeletingPlatformId('');
          setDeletingPlatformName('');
        }}
        onConfirm={handleConfirmDelete}
      />

      {/* ===== 重置确认弹窗 ===== */}
      <ConfirmModal
        isOpen={isResetOpen}
        platformName={resettingPlatformName}
        variant="reset"
        resetEffects={getResetEffects(platforms.filter((p) => p.id === resettingPlatformId))}
        resetProtection={platforms.some((p) => p.id === resettingPlatformId && p.checkIns?.some((item) => item.validityMinutes)) ? t('resetExpiryProtected') : undefined}
        onCancel={() => {
          setIsResetOpen(false);
          setResettingPlatformId('');
          setResettingPlatformName('');
        }}
        onConfirm={handleConfirmReset}
      />

      {/* ===== 全局一键重置确认弹窗 ===== */}
      <ConfirmModal
        isOpen={isResetAllOpen}
        platformName=""
        variant="resetAll"
        resetEffects={getResetEffects(platforms)}
        resetProtection={platforms.some((p) => p.checkIns?.some((item) => item.validityMinutes)) ? t('resetExpiryProtected') : undefined}
        onCancel={() => setIsResetAllOpen(false)}
        onConfirm={handleConfirmResetAll}
      />

      {/* ===== 删除全部后：示例平台引导弹窗 ===== */}
      <ConfirmModal
        isOpen={isExampleGuideOpen}
        platformName=""
        variant="exampleGuide"
        error={exampleCreateError}
        onCancel={handleCancelExampleGuide}
        onConfirm={handleCreateSamples}
      />

      {/* ===== 导入导出弹窗 ===== */}
      {isImportExportOpen && (
        <ImportExportModal
          platforms={platforms}
          lastResetDate={lastResetDate}
          onClose={() => setIsImportExportOpen(false)}
          onImport={handleImport}
        />
      )}
    </div>
  );
}
