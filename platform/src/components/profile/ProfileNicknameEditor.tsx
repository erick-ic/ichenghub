'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Check, Loader2, Pencil, X } from 'lucide-react';
import { NICKNAME_MAX_LENGTH, normalizeNickname, validateNickname } from '@/lib/nickname';
import { updateUserNickname } from './accountActions';

interface ProfileNicknameEditorProps {
  initialName?: string | null;
  locale: string;
}

export default function ProfileNicknameEditor({ initialName, locale }: ProfileNicknameEditorProps) {
  const t = useTranslations('Profile.nickname');
  const router = useRouter();
  const [displayName, setDisplayName] = useState(initialName?.trim() || '');
  const [draft, setDraft] = useState(displayName);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const next = initialName?.trim() || '';
    setDisplayName(next);
    if (!editing) setDraft(next);
  }, [initialName, editing]);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const startEditing = () => {
    setDraft(displayName);
    setError(null);
    setSavedNotice(false);
    setEditing(true);
  };

  const cancelEditing = () => {
    if (saving) return;
    setDraft(displayName);
    setError(null);
    setEditing(false);
  };

  const resolveErrorMessage = (code: string) => {
    const messageMap: Record<string, string> = {
      'too-short': t('tooShort'),
      'too-long': t('tooLong'),
      'invalid-chars': t('invalidChars'),
      reserved: t('reserved'),
      unauthorized: t('unauthorized'),
      failed: t('failed'),
    };
    return messageMap[code] || t('failed');
  };

  const handleSave = async () => {
    if (saving) return;
    const validation = validateNickname(draft);
    if (!validation.ok) {
      setError(resolveErrorMessage(validation.error));
      return;
    }
    if (validation.value === displayName) {
      setEditing(false);
      setError(null);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const result = await updateUserNickname(validation.value, locale);
      if (result.ok) {
        setDisplayName(result.name);
        setDraft(result.name);
        setEditing(false);
        if (!result.unchanged) {
          setSavedNotice(true);
          if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
          noticeTimerRef.current = setTimeout(() => setSavedNotice(false), 2200);
          // 同步刷新客户端全局会话状态（Navbar / ClientLayout）与服务端组件数据
          fetch('/api/auth/session', { credentials: 'same-origin', cache: 'no-store' })
            .then((res) => (res.ok ? res.json() : null))
            .then((session) => {
              if (session?.user) {
                window.dispatchEvent(new CustomEvent('ichenghub:session-changed', { detail: session.user }));
              }
            })
            .catch(() => {});
          router.refresh();
        }
      } else {
        setError(resolveErrorMessage(result.error));
      }
    } catch {
      setError(t('failed'));
    } finally {
      setSaving(false);
    }
  };

  if (editing) {
    return (
      <div className="mt-4">
        <div className="flex items-center justify-center gap-1.5">
          <input
            ref={inputRef}
            type="text"
            value={draft}
            maxLength={NICKNAME_MAX_LENGTH}
            disabled={saving}
            onChange={(e) => {
              setDraft(e.target.value);
              if (error) setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleSave();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                cancelEditing();
              }
            }}
            placeholder={t('placeholder')}
            aria-label={t('inputLabel')}
            className="h-8 w-full max-w-[168px] rounded-lg border border-gray-200 bg-gray-50/70 px-2.5 text-center text-sm font-semibold text-gray-900 outline-none transition-colors focus:border-gray-900 focus:bg-white disabled:opacity-60"
          />
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            title={t('save')}
            aria-label={t('save')}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gray-900 text-white transition-colors hover:bg-gray-800 disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={cancelEditing}
            disabled={saving}
            title={t('cancel')}
            aria-label={t('cancel')}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-500 transition-colors hover:bg-gray-50 hover:text-gray-700 disabled:opacity-60"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        {error ? (
          <p className="mt-1.5 text-[11px] leading-4 text-red-500">{error}</p>
        ) : (
          <p className="mt-1.5 text-[11px] leading-4 text-gray-400">
            {t('hint', { count: Array.from(normalizeNickname(draft)).length, max: NICKNAME_MAX_LENGTH })}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="mt-4">
      <div className="group/name inline-flex max-w-full items-center justify-center gap-1.5 pl-5">
        <h1 className="truncate text-lg font-bold text-gray-900" title={displayName || t('unnamed')}>
          {displayName || t('unnamed')}
        </h1>
        <button
          type="button"
          onClick={startEditing}
          title={t('edit')}
          aria-label={t('edit')}
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-900/20"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
      </div>
      {savedNotice && (
        <p className="mt-1 text-[11px] font-medium text-emerald-600">{t('saved')}</p>
      )}
    </div>
  );
}
