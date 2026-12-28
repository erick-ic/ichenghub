'use client';

import { useEffect, useState, useTransition } from 'react';
import { createPortal, useFormStatus } from 'react-dom';
import { AlertTriangle, ArrowDown, GitMerge, Link2, Loader2, ShieldCheck, Trash2, Unlink, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock';
import { useEscapeKey } from '@/hooks/useEscapeKey';
import { GitHubIcon, GiteeIcon, GoogleIcon } from '@/components/auth/OAuthProviderIcons';
import type { AccountMergePreview } from '@/lib/account-lifecycle';
import {
  cancelAccountMerge,
  confirmAccountMerge,
  deleteCurrentAccount,
  linkOAuthAccount,
  unlinkOAuthAccount,
} from './accountActions';

interface Props {
  locale: string;
  providers: string[];
  status?: string;
  mergePreview?: AccountMergePreview | null;
}

const supportedProviders = ['google', 'github', 'gitee'] as const;

function ProviderBrandIcon({ provider, className = 'h-4 w-4 shrink-0' }: { provider: string; className?: string }) {
  if (provider === 'google') return <GoogleIcon className={className} />;
  if (provider === 'github') return <GitHubIcon className={`${className} text-gray-800`} />;
  return <GiteeIcon className={className} />;
}

function LinkAccountButton({ label }: { label: string }) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      aria-label={label}
      className="relative inline-flex h-8 shrink-0 items-center justify-center rounded-lg bg-gray-900 px-2.5 text-xs font-medium text-white transition-colors hover:bg-black disabled:cursor-not-allowed disabled:opacity-60"
    >
      <span className={`inline-flex items-center gap-1 ${pending ? 'invisible' : ''}`}>
        <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
        {label}
      </span>
      {pending && <Loader2 className="absolute h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
    </button>
  );
}

function PendingSubmitButton({
  label,
  pendingLabel,
  disabled = false,
  className,
}: {
  label: string;
  pendingLabel: string;
  disabled?: boolean;
  className: string;
}) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={disabled || pending}
      aria-busy={pending}
      className={className}
    >
      {pending ? (
        <span className="inline-flex items-center gap-1.5">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          {pendingLabel}
        </span>
      ) : (
        label
      )}
    </button>
  );
}

export default function AccountConnections({ locale, providers, status, mergePreview }: Props) {
  const t = useTranslations('Profile.accounts');
  const [confirmProvider, setConfirmProvider] = useState<string | null>(null);
  const [isUnlinking, startUnlinkTransition] = useTransition();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteAcknowledged, setDeleteAcknowledged] = useState(false);
  const [deleteCountdown, setDeleteCountdown] = useState(0);
  const [mounted, setMounted] = useState(false);

  const closeDeleteDialog = () => {
    setDeleteDialogOpen(false);
    setDeleteAcknowledged(false);
    setDeleteCountdown(0);
  };

  const showMergeDialog = Boolean(mergePreview);
  const anyDialogOpen = Boolean(confirmProvider || showMergeDialog || deleteDialogOpen);

  useBodyScrollLock(anyDialogOpen);
  useEscapeKey(Boolean(confirmProvider) && !isUnlinking, () => setConfirmProvider(null));
  useEscapeKey(deleteDialogOpen, closeDeleteDialog);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!deleteDialogOpen || !deleteAcknowledged || deleteCountdown <= 0) return;
    const timer = setTimeout(() => {
      setDeleteCountdown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [deleteDialogOpen, deleteAcknowledged, deleteCountdown]);

  const statusKeys = new Set([
    'linked',
    'unlinked',
    'merged',
    'merge-conflict',
    'merge-expired',
    'already-linked',
    'not-linked',
    'last-account',
    'unsupported',
  ]);
  const visibleStatus = status && statusKeys.has(status) ? status : null;
  const isWarningStatus = visibleStatus === 'last-account'
    || visibleStatus === 'unsupported'
    || visibleStatus === 'not-linked'
    || visibleStatus === 'merge-conflict'
    || visibleStatus === 'merge-expired';

  const formatProviderName = (provider: string) => {
    if (provider === 'google' || provider === 'github' || provider === 'gitee') {
      return t(`providers.${provider}`);
    }
    return provider;
  };

  return (
    <>
      <div className="mt-4 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm transition-all duration-300 hover:shadow-lg hover:-translate-y-1">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gray-100 text-gray-700">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-gray-900">{t('title')}</h2>
            <p className="mt-0.5 text-xs leading-relaxed text-gray-500">{t('description')}</p>
          </div>
        </div>

        {visibleStatus && (
          <p
            role="status"
            className={`mt-3 rounded-lg px-3 py-2 text-xs leading-relaxed ${
              isWarningStatus
                ? 'bg-amber-50 text-amber-800'
                : 'bg-emerald-50 text-emerald-700'
            }`}
          >
            {t(`status.${visibleStatus}`)}
          </p>
        )}

        <div className="mt-4 space-y-2.5">
          {supportedProviders.map((provider) => {
            const connected = providers.includes(provider);
            const providerName = t(`providers.${provider}`);
            return (
              <div key={provider} className="flex items-center justify-between gap-3 rounded-xl border border-gray-100 px-3 py-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <ProviderBrandIcon provider={provider} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-gray-800">{providerName}</p>
                    <p className={`text-[11px] ${connected ? 'text-emerald-600' : 'text-gray-400'}`}>
                      {connected ? t('connected') : t('notConnected')}
                    </p>
                  </div>
                </div>

                {connected ? (
                  <button
                    type="button"
                    onClick={() => setConfirmProvider(provider)}
                    className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-gray-500 transition-colors hover:bg-red-50 hover:text-red-600"
                  >
                    <Unlink className="h-3.5 w-3.5" aria-hidden="true" />
                    {t('unlink')}
                  </button>
                ) : (
                  <form action={linkOAuthAccount.bind(null, provider, locale)}>
                    <LinkAccountButton label={t('link')} />
                  </form>
                )}
              </div>
            );
          })}
        </div>

        <p className="mt-3 text-[11px] leading-relaxed text-gray-400">{t('unlinkHint')}</p>
      </div>

      {/* 独立克制的注销账号区域，与上方登录方式卡片保持一致的纵向布局 */}
      <div className="mt-4 rounded-2xl border border-red-100/80 bg-white p-5 shadow-sm transition-all duration-300 hover:shadow-lg hover:-translate-y-1">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-gray-900">{t('deleteAccount.title')}</h2>
            <p className="mt-0.5 text-xs leading-relaxed text-gray-500">{t('deleteAccount.description')}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setDeleteAcknowledged(false);
            setDeleteCountdown(0);
            setDeleteDialogOpen(true);
          }}
          className="mt-4 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-red-200/90 bg-red-50/30 px-3 text-xs font-medium text-red-600 transition-colors hover:border-red-300 hover:bg-red-50"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          {t('deleteAccount.button')}
        </button>
      </div>

      {/* 解绑确认弹窗 */}
      {mounted && confirmProvider && createPortal((
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isUnlinking) setConfirmProvider(null);
          }}
        >
          <div role="dialog" aria-modal="true" aria-labelledby="unlink-account-title" className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="unlink-account-title" className="text-base font-semibold text-gray-900">{t('confirmTitle')}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-gray-500">
                  {t('confirmDescription', { provider: formatProviderName(confirmProvider) })}
                </p>
              </div>
              <button
                type="button"
                disabled={isUnlinking}
                onClick={() => setConfirmProvider(null)}
                aria-label={t('cancel')}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={isUnlinking}
                onClick={() => setConfirmProvider(null)}
                className="h-9 rounded-lg border border-gray-200 px-4 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                disabled={isUnlinking}
                aria-busy={isUnlinking}
                onClick={() => {
                  const targetProvider = confirmProvider;
                  if (!targetProvider || isUnlinking) return;
                  startUnlinkTransition(async () => {
                    try {
                      await unlinkOAuthAccount(targetProvider, locale);
                    } finally {
                      setConfirmProvider(null);
                    }
                  });
                }}
                className="h-9 rounded-lg bg-red-600 px-4 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isUnlinking ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    {t('confirmUnlink')}
                  </span>
                ) : (
                  t('confirmUnlink')
                )}
              </button>
            </div>
          </div>
        </div>
      ), document.body)}

      {/* 跨邮箱账号合并二次确认弹窗 */}
      {mounted && mergePreview && createPortal((
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
          role="presentation"
        >
          <div role="dialog" aria-modal="true" aria-labelledby="merge-account-title" className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-200/70">
                <GitMerge className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 id="merge-account-title" className="text-base font-semibold text-gray-900">
                  {t('merge.title')}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-gray-500">
                  {t('merge.description', { provider: formatProviderName(mergePreview.provider) })}
                </p>
              </div>
            </div>

            {/* 合并方向可视化：被并入账号（将注销） -> 当前账号（将保留） */}
            <div className="mt-4 space-y-2 text-xs">
              <div className="rounded-xl border border-gray-200/90 bg-gray-50/70 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-gray-500">{t('merge.sourceAccount')}</span>
                  <span className="inline-flex items-center rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-600 ring-1 ring-inset ring-red-200/70">
                    {t('merge.willCloseBadge')}
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-gray-900">
                    {mergePreview.sourceName || t('merge.unnamed')}
                    {mergePreview.sourceEmailMasked ? (
                      <span className="ml-1 text-xs font-normal text-gray-500">({mergePreview.sourceEmailMasked})</span>
                    ) : null}
                  </span>
                  <div className="flex shrink-0 items-center gap-1">
                    {mergePreview.sourceProviders.map((item) => (
                      <span
                        key={item}
                        className="inline-flex items-center gap-1 rounded-md border border-gray-200 bg-white px-2 py-0.5 text-[11px] font-medium text-gray-700"
                      >
                        <ProviderBrandIcon provider={item} className="h-3 w-3 shrink-0" />
                        {formatProviderName(item)}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 border-t border-gray-200/70 pt-2.5 text-center">
                  <div>
                    <p className="text-sm font-semibold tabular-nums text-gray-900">{mergePreview.favoriteCount}</p>
                    <p className="text-[11px] text-gray-500">{t('merge.favoritesLabel')}</p>
                  </div>
                  <div>
                    <p className="text-sm font-semibold tabular-nums text-gray-900">{mergePreview.submissionCount}</p>
                    <p className="text-[11px] text-gray-500">{t('merge.submissionsLabel')}</p>
                  </div>
                  <div>
                    <p className="text-sm font-semibold tabular-nums text-gray-900">{mergePreview.activityCount}</p>
                    <p className="text-[11px] text-gray-500">{t('merge.activitiesLabel')}</p>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-center">
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200/70">
                  <ArrowDown className="h-3 w-3" aria-hidden="true" />
                  {t('merge.transferHint')}
                </span>
              </div>

              <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/35 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-emerald-800">{t('merge.targetAccount')}</span>
                  <span className="inline-flex items-center rounded-full bg-emerald-100/80 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                    {t('merge.willKeepBadge')}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-gray-900">
                    {mergePreview.targetName || t('merge.unnamed')}
                    {mergePreview.targetEmailMasked ? (
                      <span className="ml-1 text-xs font-normal text-gray-500">({mergePreview.targetEmailMasked})</span>
                    ) : null}
                  </span>
                  <div className="flex flex-wrap items-center gap-1">
                    {mergePreview.targetProviders.map((item) => (
                      <span
                        key={item}
                        className="inline-flex items-center gap-1 rounded-md border border-gray-200 bg-white px-2 py-0.5 text-[11px] font-medium text-gray-700"
                      >
                        <ProviderBrandIcon provider={item} className="h-3 w-3 shrink-0" />
                        {formatProviderName(item)}
                      </span>
                    ))}
                    {mergePreview.sourceProviders
                      .filter((item) => !mergePreview.targetProviders.includes(item))
                      .map((item) => (
                        <span
                          key={`incoming-${item}`}
                          className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800"
                        >
                          <span>+</span>
                          <ProviderBrandIcon provider={item} className="h-3 w-3 shrink-0" />
                          {formatProviderName(item)}
                        </span>
                      ))}
                  </div>
                </div>
              </div>
            </div>

            {mergePreview.conflictingProviders.length > 0 ? (
              <div className="mt-3.5 flex items-start gap-2 rounded-xl border border-amber-200/80 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                <p>
                  {t('merge.conflictWarning', {
                    providers: mergePreview.conflictingProviders.map(formatProviderName).join(' / '),
                  })}
                </p>
              </div>
            ) : (
              <div className="mt-3.5 rounded-xl border border-amber-200/80 bg-amber-50/70 p-3 text-xs leading-relaxed text-amber-950">
                <ul className="space-y-1.5">
                  <li className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                    <span>
                      <strong className="font-semibold text-gray-900">{t('merge.safePointTitle')}</strong>
                      {t('merge.safePointDesc')}
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-red-500" />
                    <span>
                      <strong className="font-semibold text-red-700">{t('merge.irreversiblePointTitle')}</strong>
                      {t('merge.irreversiblePointDesc')}
                    </span>
                  </li>
                </ul>
              </div>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <form action={cancelAccountMerge.bind(null, locale)}>
                <button
                  type="submit"
                  className="h-9 rounded-lg border border-gray-200 px-4 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  {t('merge.cancel')}
                </button>
              </form>
              <form action={confirmAccountMerge.bind(null, locale)}>
                <PendingSubmitButton
                  label={t('merge.confirm')}
                  pendingLabel={t('merge.confirming')}
                  disabled={mergePreview.conflictingProviders.length > 0}
                  className="h-9 rounded-lg bg-gray-900 px-4 text-sm font-medium text-white transition-colors hover:bg-black disabled:cursor-not-allowed disabled:opacity-50"
                />
              </form>
            </div>
          </div>
        </div>
      ), document.body)}

      {/* 注销账号二次确认弹窗 */}
      {mounted && deleteDialogOpen && createPortal((
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeDeleteDialog();
          }}
        >
          <div role="dialog" aria-modal="true" aria-labelledby="delete-account-title" className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
                  <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 id="delete-account-title" className="text-base font-semibold text-gray-900">
                    {t('deleteAccount.confirmTitle')}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-gray-500">
                    {t('deleteAccount.confirmDescription')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeDeleteDialog}
                aria-label={t('deleteAccount.cancel')}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <ul className="mt-4 space-y-2 rounded-xl border border-red-100 bg-red-50/40 p-3.5 text-xs leading-relaxed text-gray-700">
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-red-500" />
                <span>{t('deleteAccount.willDelete')}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gray-400" />
                <span>{t('deleteAccount.willAnonymize')}</span>
              </li>
            </ul>

            <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-gray-700 select-none">
              <input
                type="checkbox"
                checked={deleteAcknowledged}
                onChange={(event) => {
                  const checked = event.target.checked;
                  setDeleteAcknowledged(checked);
                  setDeleteCountdown(checked ? 5 : 0);
                }}
                className="mt-0.5 h-4 w-4 rounded border-gray-300 accent-red-600"
              />
              <span>{t('deleteAccount.checkboxLabel')}</span>
            </label>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeDeleteDialog}
                className="h-9 rounded-lg border border-gray-200 px-4 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                {t('deleteAccount.cancel')}
              </button>
              <form action={deleteCurrentAccount.bind(null, locale)}>
                <PendingSubmitButton
                  label={
                    deleteAcknowledged && deleteCountdown > 0
                      ? t('deleteAccount.confirmCountdown', { seconds: deleteCountdown })
                      : t('deleteAccount.confirm')
                  }
                  pendingLabel={t('deleteAccount.deleting')}
                  disabled={!deleteAcknowledged || deleteCountdown > 0}
                  className="h-9 rounded-lg bg-red-600 px-4 text-sm font-medium tabular-nums text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                />
              </form>
            </div>
          </div>
        </div>
      ), document.body)}
    </>
  );
}
