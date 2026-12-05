'use client';

import { FormEvent, useEffect, useRef, useState, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

interface OAuthProviderButtonProps {
  // 来自父级（Server Component）的 bound server action，作为原生 form action 触发 signIn 跳转
  action: () => Promise<void>;
  label: string;
  redirectingLabel: string;
  icon: ReactNode;
  // 'featured': 首行全宽主入口（纯净白底微立体）；'compact': 下方双列并排次级入口（柔和浅灰白底）
  layout?: 'featured' | 'compact';
  buttonClassName?: string;
  // 外部 OAuth 服务不可达时留在当前页面，并交由父组件展示统一提示。
  onAvailabilityError?: () => void;
  availabilityCheckUrl?: string;
}

export default function OAuthProviderButton({
  action,
  label,
  redirectingLabel,
  icon,
  layout = 'featured',
  buttonClassName = '',
  onAvailabilityError,
  availabilityCheckUrl,
}: OAuthProviderButtonProps) {
  const [pending, setPending] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const preflightPassedRef = useRef(false);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    // requestSubmit() 触发的第二次提交已完成预检，直接交给 React Server Action。
    if (preflightPassedRef.current) {
      preflightPassedRef.current = false;
      return;
    }

    event.preventDefault();
    if (pending) return;

    const form = event.currentTarget;
    setPending(true);
    // 探测最多 8s；额外预留 Server Action 和页面跳转时间，避免过早解除锁定。
    timerRef.current = setTimeout(() => setPending(false), 15000);

    try {
      if (availabilityCheckUrl) {
        const response = await fetch(availabilityCheckUrl, {
          method: 'GET',
          cache: 'no-store',
        });
        if (!response.ok) throw new Error('OAuth provider is unavailable');
      }

      // 由 React 正常处理第二次 submit 事件，保留 Server Action 的内部提交协议。
      preflightPassedRef.current = true;
      form.requestSubmit();
    } catch {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = null;
      setPending(false);
      onAvailabilityError?.();
    }
  };

  const layoutClass =
    layout === 'compact'
      ? 'h-[46px] border border-zinc-200/80 bg-zinc-50/70 px-3 text-zinc-800 hover:border-zinc-300 hover:bg-white hover:text-zinc-950 hover:shadow-[0_2px_8px_rgba(24,24,27,0.05)]'
      : 'h-[48px] border border-zinc-200 bg-white px-4 text-zinc-900 shadow-[0_2px_8px_rgba(24,24,27,0.05)] hover:border-zinc-300 hover:bg-zinc-50/60 hover:shadow-[0_4px_14px_rgba(24,24,27,0.08)]';

  return (
    <form action={action} onSubmit={handleSubmit} aria-busy={pending || undefined} className="w-full">
      <button
        type="submit"
        disabled={pending}
        aria-busy={pending || undefined}
        className={`group flex w-full min-h-11 items-center justify-center gap-2.5 rounded-[12px] text-[14px] font-medium tracking-[-0.005em] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e52129] focus-visible:ring-offset-2 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 ${layoutClass} ${buttonClassName}`}
      >
        {pending ? (
          <Loader2 className="h-5 w-5 shrink-0 animate-spin text-zinc-500" aria-hidden="true" />
        ) : (
          <span className="flex h-5 w-5 shrink-0 items-center justify-center" aria-hidden="true">
            {icon}
          </span>
        )}
        <span className="truncate">{pending ? redirectingLabel : label}</span>
      </button>
    </form>
  );
}
