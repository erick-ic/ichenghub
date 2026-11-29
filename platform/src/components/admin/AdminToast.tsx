'use client'

import { Check, AlertCircle } from 'lucide-react'

export interface AdminToastState {
  message: string
  type: 'success' | 'error'
}

interface AdminToastProps {
  toast: AdminToastState | null
  onClose: () => void
}

/**
 * 极简悬浮胶囊消息提示：顶部居中、深色高对比胶囊，点击即可关闭。
 */
export function AdminToast({ toast, onClose }: AdminToastProps) {
  if (!toast) return null

  const isSuccess = toast.type === 'success'

  return (
    <div
      role={isSuccess ? 'status' : 'alert'}
      aria-live="polite"
      onClick={onClose}
      title="点击关闭"
      className={`fixed left-1/2 top-16 z-[250] flex max-w-[calc(100vw-2rem)] -translate-x-1/2 cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-[13px] font-medium shadow-[0_12px_32px_-6px_rgba(15,23,42,0.35),inset_0_1px_0_rgba(255,255,255,0.18)] backdrop-blur-2xl backdrop-saturate-150 transition-all animate-in fade-in slide-in-from-top-2 duration-200 lg:left-[calc(50%+7rem)] lg:top-6 ${
        isSuccess
          ? 'bg-slate-900/80 text-white ring-1 ring-white/15'
          : 'bg-[#e52129]/90 text-white ring-1 ring-white/20'
      }`}
    >
      {isSuccess ? (
        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
          <Check className="h-3 w-3" strokeWidth={2.75} />
        </span>
      ) : (
        <AlertCircle className="h-4 w-4 shrink-0 text-white/95" strokeWidth={2.25} />
      )}
      <span className="truncate">{toast.message}</span>
    </div>
  )
}
