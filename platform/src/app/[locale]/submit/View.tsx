'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { useFormState, useFormStatus } from 'react-dom';
import Script from 'next/script';
import { useLocale, useTranslations } from 'next-intl';
import { Loader2, CheckCircle, AlertCircle, Copy, Check, Sparkles, ChevronDown, ChevronUp, ShieldCheck } from 'lucide-react';
import { submitRecommendation, submitDemand, type SubmitState } from '@/app/actions/submit-center';
import { copyToClipboard } from '@/lib/copyUtils';

const initialState: SubmitState = { success: false };
const SITE_ORIGIN = 'https://ichenghub.cn';
const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || '';

interface FormDataState {
  name: string;
  url: string;
  description: string;
  contact: string;
  backlinkUrl: string;
  claimedBacklink: boolean;
  title: string;
  detail: string;
  referenceUrl: string;
}

function SubmitButton({ mode, t }: { mode: 'TOOL' | 'DEMAND'; t: ReturnType<typeof useTranslations> }) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className={`w-full py-3.5 rounded-lg font-medium text-sm transition-all mt-6 flex items-center justify-center gap-2 ${
        pending
          ? 'bg-gray-400 text-gray-200 cursor-not-allowed'
          : 'bg-[#e52129] text-white hover:bg-[#d11a22] active:bg-[#b8161f]'
      }`}
    >
      {pending ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" />
          {t('submitting')}
        </>
      ) : (
        mode === 'TOOL' ? t('submitTool') : t('submitDemand')
      )}
    </button>
  );
}

interface ConfettiProps {
  show: boolean;
}

function Confetti({ show }: ConfettiProps) {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const confetti = useMemo(() => {
    if (!show) return [];
    const colors = ['#e52129', '#ff6b6b', '#ffd93d', '#6bcb77', '#4d96ff', '#ff9ff3', '#54a0ff'];
    return Array.from({ length: 50 }, (_, i) => ({
      id: i,
      left: Math.random() * 100,
      delay: Math.random() * 0.5,
      duration: 1.5 + Math.random() * 1,
      color: colors[Math.floor(Math.random() * colors.length)],
      size: 8 + Math.random() * 8,
    }));
  }, [show]);

  if (!show || reducedMotion) return null;

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-50">
      {confetti.map((c) => (
        <div
          key={c.id}
          className="absolute top-0 rounded-full animate-fall"
          style={{
            left: `${c.left}%`,
            width: `${c.size}px`,
            height: `${c.size}px`,
            backgroundColor: c.color,
            animationDelay: `${c.delay}s`,
            animationDuration: `${c.duration}s`,
          }}
        />
      ))}
      <style>{`
        @keyframes fall {
          0% {
            transform: translateY(-10px) rotate(0deg);
            opacity: 1;
          }
          100% {
            transform: translateY(100vh) rotate(720deg);
            opacity: 0;
          }
        }
        .animate-fall {
          animation: fall linear forwards;
        }
      `}</style>
    </div>
  );
}

export default function SubmitView() {
  const t = useTranslations('submitPage');
  const locale = useLocale();
  const badgeLang = locale === 'en' ? 'en' : 'zh';

  const [mode, setMode] = useState<'TOOL' | 'DEMAND'>('TOOL');
  const [showSuccess, setShowSuccess] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [lastSuccessBacklinkStatus, setLastSuccessBacklinkStatus] = useState<SubmitState['backlinkStatus']>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [formLoadedAt, setFormLoadedAt] = useState<string>('');
  const [badgeOpen, setBadgeOpen] = useState(true);
  const [badgeTheme, setBadgeTheme] = useState<'light' | 'dark'>('light');
  const [snippetFormat, setSnippetFormat] = useState<'html' | 'markdown'>('html');
  const [copiedSnippet, setCopiedSnippet] = useState(false);

  const successRef = useRef<HTMLDivElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handledStatesRef = useRef(new WeakSet<object>());

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const [formData, setFormData] = useState<FormDataState>({
    name: '',
    url: '',
    description: '',
    contact: '',
    backlinkUrl: '',
    claimedBacklink: false,
    title: '',
    detail: '',
    referenceUrl: '',
  });

  const [toolState, toolAction] = useFormState(submitRecommendation, initialState);
  const [demandState, demandAction] = useFormState(submitDemand, initialState);

  const currentAction = mode === 'TOOL' ? toolAction : demandAction;
  const currentState = mode === 'TOOL' ? toolState : demandState;

  const badgeImagePath = `/api/badge?theme=${badgeTheme}&lang=${badgeLang}&v=2`;
  const badgeAbsoluteUrl = `${SITE_ORIGIN}${badgeImagePath}`;
  const targetHomeUrl = `${SITE_ORIGIN}/${badgeLang}`;
  const badgeSnippet = snippetFormat === 'html'
    ? `<a href="${targetHomeUrl}" target="_blank" rel="noopener"><img src="${badgeAbsoluteUrl}" alt="Featured on iChengHub" width="${badgeLang === 'zh' ? 208 : 220}" height="54" /></a>`
    : `[![Featured on iChengHub](${badgeAbsoluteUrl})](${targetHomeUrl})`;

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleCopySnippet = async () => {
    const ok = await copyToClipboard(badgeSnippet);
    if (ok) {
      setCopiedSnippet(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedSnippet(false), 2000);
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      url: '',
      description: '',
      contact: '',
      backlinkUrl: '',
      claimedBacklink: false,
      title: '',
      detail: '',
      referenceUrl: '',
    });
    setFormLoadedAt(String(Date.now()));
  };

  const resetTurnstile = () => {
    (window as { turnstile?: { reset?: () => void } }).turnstile?.reset?.();
  };

  useEffect(() => {
    if (!currentState.success && !currentState.error) return;
    if (handledStatesRef.current.has(currentState)) return;
    handledStatesRef.current.add(currentState);

    setError(null);
    resetTurnstile();

    if (currentState.success) {
      setShowSuccess(true);
      setShowConfetti(true);
      setLastSuccessBacklinkStatus(currentState.backlinkStatus);
      resetForm();

      const focusTimer = setTimeout(() => successRef.current?.focus(), 0);
      const confettiTimer = setTimeout(() => setShowConfetti(false), 3000);
      const successTimer = setTimeout(() => setShowSuccess(false), 8000);

      return () => {
        clearTimeout(focusTimer);
        clearTimeout(confettiTimer);
        clearTimeout(successTimer);
      };
    } else if (currentState.error) {
      setError(currentState.error);
      const focusTimer = setTimeout(() => errorRef.current?.focus(), 0);
      const timer = setTimeout(() => setError(null), 6000);
      return () => {
        clearTimeout(focusTimer);
        clearTimeout(timer);
      };
    }
  }, [currentState]);

  // 初始化表单加载时间戳，切换标签页时保留用户输入草稿，仅清空提示与重置人机验证
  useEffect(() => {
    setFormLoadedAt((prev) => prev || String(Date.now()));
    resetTurnstile();
    setShowSuccess(false);
    setLastSuccessBacklinkStatus(undefined);
    setError(null);
  }, [mode]);

  return (
    <>
      {TURNSTILE_SITE_KEY && (
        <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" strategy="afterInteractive" />
      )}
      <Confetti show={showConfetti} />
      <div className="min-h-screen bg-[#f5f5f7] py-12 px-4">
        <div className="max-w-2xl mx-auto apple-glass-card rounded-2xl p-6 sm:p-10">
          {/* 顶部切换器 */}
          <div role="tablist" aria-label={badgeLang === 'en' ? 'Submission type' : '提交类型'} className="bg-[#f5f5f7] p-1 rounded-lg flex mb-8">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'TOOL'}
              onClick={() => setMode('TOOL')}
              className={`flex-1 py-2.5 text-sm font-medium rounded-md transition-all ${
                mode === 'TOOL'
                  ? 'bg-white text-[#e52129] shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {t('tabTool')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'DEMAND'}
              onClick={() => setMode('DEMAND')}
              className={`flex-1 py-2.5 text-sm font-medium rounded-md transition-all ${
                mode === 'DEMAND'
                  ? 'bg-white text-[#e52129] shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {t('tabDemand')}
            </button>
          </div>

          {/* 标题 */}
          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            {mode === 'TOOL' ? t('toolTitle') : t('demandTitle')}
          </h1>
          <p className="text-gray-500 text-sm mb-8">
            {mode === 'TOOL' ? t('toolSubtitle') : t('demandSubtitle')}
          </p>

          {/* 表单 */}
          <form id="submit-form" action={currentAction} className="space-y-5">
            {/* 语言标识 + 防刷隐藏字段：表单加载时间 + 蜜罐字段 */}
            <input type="hidden" name="locale" value={badgeLang} />
            <input type="hidden" name="formLoadedAt" value={formLoadedAt} />
            <div className="sr-only" aria-hidden="true">
              <label htmlFor="websiteConfirm">Leave this field empty</label>
              <input
                id="websiteConfirm"
                name="websiteConfirm"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                defaultValue=""
              />
            </div>

            {mode === 'TOOL' ? (
              <>
                <div>
                  <label htmlFor="submit-tool-name" className="block text-sm font-medium text-gray-700 mb-1.5">
                    {t('toolNameLabel')} <span className="text-[#e52129]">{t('required')}</span>
                  </label>
                  <input
                    id="submit-tool-name"
                    type="text"
                    maxLength={80}
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    required
                    placeholder={t('toolNamePlaceholder')}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#e52129]/20 focus:border-[#e52129] transition-all"
                  />
                </div>

                <div>
                  <label htmlFor="submit-tool-url" className="block text-sm font-medium text-gray-700 mb-1.5">
                    {t('urlLabel')} <span className="text-[#e52129]">{t('required')}</span>
                  </label>
                  <input
                    id="submit-tool-url"
                    type="url"
                    name="url"
                    value={formData.url}
                    onChange={handleInputChange}
                    required
                    placeholder={t('urlPlaceholder')}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#e52129]/20 focus:border-[#e52129] transition-all"
                  />
                </div>

                <div>
                  <label htmlFor="submit-tool-desc" className="block text-sm font-medium text-gray-700 mb-1.5">
                    {t('descriptionLabel')} <span className="text-[#e52129]">{t('required')}</span>
                  </label>
                  <textarea
                    id="submit-tool-desc"
                    name="description"
                    value={formData.description}
                    onChange={handleInputChange}
                    required
                    rows={3}
                    maxLength={2000}
                    placeholder={t('descriptionPlaceholder')}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#e52129]/20 focus:border-[#e52129] transition-all resize-none"
                  />
                </div>

                <div>
                  <label htmlFor="submit-tool-contact" className="block text-sm font-medium text-gray-700 mb-1.5">
                    {t('contactLabel')} <span className="text-gray-400 font-normal">（{t('contactOptional')}）</span>
                  </label>
                  <input
                    id="submit-tool-contact"
                    type="text"
                    maxLength={200}
                    name="contact"
                    value={formData.contact}
                    onChange={handleInputChange}
                    placeholder={t('contactToolPlaceholder')}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#e52129]/20 focus:border-[#e52129] transition-all"
                  />
                </div>

                {/* 反链徽章快速通道 */}
                <div className="rounded-xl border border-gray-200/90 bg-gradient-to-b from-gray-50/90 to-white p-4 sm:p-5">
                  <button
                    type="button"
                    aria-expanded={badgeOpen}
                    onClick={() => setBadgeOpen((prev) => !prev)}
                    className="flex w-full items-center justify-between gap-3 text-left"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#e52129]/10 px-2.5 py-0.5 text-xs font-semibold text-[#e52129]">
                        <Sparkles className="h-3 w-3" />
                        {t('backlinkBadgeTag')}
                      </span>
                      <span className="text-sm font-semibold text-gray-900 truncate">
                        {t('backlinkTitle')}
                      </span>
                      {!badgeOpen && formData.claimedBacklink && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                          <ShieldCheck className="h-3 w-3" />
                          {badgeLang === 'en' ? 'Auto-check on' : '已勾选检测'}
                        </span>
                      )}
                    </div>
                    {badgeOpen ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-gray-400" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-gray-400" />
                    )}
                  </button>

                  {/* 折叠面板时保留已勾选的反链检测状态，避免提交时丢失 */}
                  {!badgeOpen && formData.claimedBacklink && (
                    <>
                      <input type="hidden" name="claimedBacklink" value="on" />
                      {formData.backlinkUrl && (
                        <input type="hidden" name="backlinkUrl" value={formData.backlinkUrl} />
                      )}
                    </>
                  )}

                  {badgeOpen && (
                    <div className="mt-3 space-y-4">
                      <p className="text-xs leading-5 text-gray-500">
                        {t('backlinkDesc')}
                      </p>

                      {/* 徽章预览 + 主题切换 */}
                      <div className="flex flex-col gap-3 rounded-lg border border-gray-200/80 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
                        <div className={`flex items-center justify-center rounded-lg px-4 py-2.5 ${badgeTheme === 'dark' ? 'bg-gray-900' : 'bg-[#f5f5f7]'}`}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={badgeImagePath}
                            alt="Featured on iChengHub"
                            width={badgeLang === 'zh' ? 208 : 220}
                            height={54}
                            className="h-[46px] w-auto"
                          />
                        </div>
                        <div className="flex items-center gap-1.5 self-start sm:self-center">
                          <button
                            type="button"
                            onClick={() => setBadgeTheme('light')}
                            className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                              badgeTheme === 'light'
                                ? 'bg-gray-900 text-white'
                                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            }`}
                          >
                            {t('backlinkThemeLight')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setBadgeTheme('dark')}
                            className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                              badgeTheme === 'dark'
                                ? 'bg-gray-900 text-white'
                                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            }`}
                          >
                            {t('backlinkThemeDark')}
                          </button>
                        </div>
                      </div>

                      {/* 代码片段 + 一键复制 */}
                      <div className="rounded-lg border border-gray-200 bg-gray-950 text-gray-100 overflow-hidden">
                        <div className="flex items-center justify-between border-b border-gray-800 px-3 py-1.5">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setSnippetFormat('html')}
                              className={`rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                                snippetFormat === 'html' ? 'bg-gray-800 text-white' : 'text-gray-400 hover:text-gray-200'
                              }`}
                            >
                              HTML
                            </button>
                            <button
                              type="button"
                              onClick={() => setSnippetFormat('markdown')}
                              className={`rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                                snippetFormat === 'markdown' ? 'bg-gray-800 text-white' : 'text-gray-400 hover:text-gray-200'
                              }`}
                            >
                              Markdown
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={handleCopySnippet}
                            className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium text-gray-200 hover:bg-gray-800 transition-colors"
                          >
                            {copiedSnippet ? (
                              <>
                                <Check className="h-3 w-3 text-emerald-400" />
                                <span className="text-emerald-400">{t('backlinkCopied')}</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                <span>{t('backlinkCopy')}</span>
                              </>
                            )}
                          </button>
                        </div>
                        <pre className="overflow-x-auto px-3 py-2.5 text-[11px] leading-5 font-mono text-gray-300 select-all">
                          <code>{badgeSnippet}</code>
                        </pre>
                      </div>

                      {/* 勾选检测 + 可选自定义反链页面 */}
                      <div className="space-y-3 pt-1">
                        <label className="flex items-start gap-2.5 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            name="claimedBacklink"
                            checked={formData.claimedBacklink}
                            onChange={(e) => setFormData((prev) => ({ ...prev, claimedBacklink: e.target.checked }))}
                            className="mt-0.5 h-4 w-4 rounded border-gray-300 text-[#e52129] focus:ring-[#e52129]"
                          />
                          <span className="text-xs font-medium text-gray-700 leading-5">
                            {t('backlinkClaimedLabel')}
                          </span>
                        </label>

                        {formData.claimedBacklink && (
                          <div>
                            <label htmlFor="submit-backlink-url" className="block text-xs font-medium text-gray-600 mb-1">
                              {t('backlinkUrlLabel')} <span className="text-gray-400 font-normal">（{t('contactOptional')}）</span>
                            </label>
                            <input
                              id="submit-backlink-url"
                              type="url"
                              name="backlinkUrl"
                              value={formData.backlinkUrl}
                              onChange={handleInputChange}
                              placeholder={t('backlinkUrlPlaceholder')}
                              className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-[#e52129]/20 focus:border-[#e52129] transition-all"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <div>
                  <label htmlFor="submit-demand-title" className="block text-sm font-medium text-gray-700 mb-1.5">
                    {t('titleLabel')} <span className="text-[#e52129]">{t('required')}</span>
                  </label>
                  <input
                    id="submit-demand-title"
                    type="text"
                    maxLength={120}
                    name="title"
                    value={formData.title}
                    onChange={handleInputChange}
                    required
                    placeholder={t('titlePlaceholder')}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#e52129]/20 focus:border-[#e52129] transition-all"
                  />
                </div>

                <div>
                  <label htmlFor="submit-demand-detail" className="block text-sm font-medium text-gray-700 mb-1.5">
                    {t('detailLabel')} <span className="text-[#e52129]">{t('required')}</span>
                  </label>
                  <textarea
                    id="submit-demand-detail"
                    name="detail"
                    value={formData.detail}
                    onChange={handleInputChange}
                    required
                    rows={4}
                    maxLength={3000}
                    placeholder={t('detailPlaceholder')}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#e52129]/20 focus:border-[#e52129] transition-all resize-none"
                  />
                </div>

                <div>
                  <label htmlFor="submit-demand-ref" className="block text-sm font-medium text-gray-700 mb-1.5">
                    {t('referenceUrlLabel')} <span className="text-gray-400 font-normal">（{t('contactOptional')}）</span>
                  </label>
                  <input
                    id="submit-demand-ref"
                    type="url"
                    name="referenceUrl"
                    value={formData.referenceUrl}
                    onChange={handleInputChange}
                    placeholder={t('referenceUrlPlaceholder')}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#e52129]/20 focus:border-[#e52129] transition-all"
                  />
                </div>

                <div>
                  <label htmlFor="submit-demand-contact" className="block text-sm font-medium text-gray-700 mb-1.5">
                    {t('contactLabel')} <span className="text-gray-400 font-normal">（{t('contactOptional')}）</span>
                  </label>
                  <input
                    id="submit-demand-contact"
                    type="text"
                    maxLength={200}
                    name="contact"
                    value={formData.contact}
                    onChange={handleInputChange}
                    placeholder={t('contactDemandPlaceholder')}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#e52129]/20 focus:border-[#e52129] transition-all"
                  />
                </div>
              </>
            )}

            {/* 可选 Cloudflare Turnstile 人机验证（配置 NEXT_PUBLIC_TURNSTILE_SITE_KEY 后自动启用） */}
            {TURNSTILE_SITE_KEY && (
              <div className="pt-1">
                <div className="cf-turnstile" data-sitekey={TURNSTILE_SITE_KEY} data-theme="light" />
              </div>
            )}

            <SubmitButton mode={mode} t={t} />

            {error && (
              <div
                ref={errorRef}
                tabIndex={-1}
                role="alert"
                aria-live="assertive"
                className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 outline-none focus:ring-2 focus:ring-red-500/30"
              >
                <div className="flex items-start gap-3">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-500" />
                  <p className="text-sm font-medium leading-5 text-red-700">{error}</p>
                </div>
              </div>
            )}

            {showSuccess && (
              <div
                ref={successRef}
                tabIndex={-1}
                role="status"
                aria-live="polite"
                className="rounded-xl border border-green-200 bg-green-50 px-5 py-4 outline-none focus:ring-2 focus:ring-green-500/30"
              >
                <div className="flex items-start gap-3">
                  <CheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-green-600" />
                  <div>
                    <p className="font-semibold text-green-800">{mode === 'TOOL' ? t('toolSuccess') : t('demandSuccess')}</p>
                    <p className="mt-1 text-sm leading-5 text-green-700">{t('successHint')}</p>
                    {mode === 'TOOL' && lastSuccessBacklinkStatus === 'VERIFIED' && (
                      <p className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800">
                        <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                        {t('backlinkVerifiedHint')}
                      </p>
                    )}
                    {mode === 'TOOL' && (lastSuccessBacklinkStatus === 'NOT_FOUND' || lastSuccessBacklinkStatus === 'FETCH_FAILED') && (
                      <p className="mt-2 text-xs leading-5 text-amber-700">
                        {t('backlinkNotFoundHint')}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </form>
        </div>
      </div>
    </>
  );
}
