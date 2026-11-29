'use client'

import * as React from 'react'
import { Loader2, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'

interface AdminDeleteDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
  title?: string
  description: React.ReactNode
  loading?: boolean
  confirmText?: string
  loadingText?: string
  cancelText?: string
}

/**
 * 统一的后台删除确认弹窗：居中图标与文案，底部按钮居中对称排布。
 */
export function AdminDeleteDialog({
  open,
  onOpenChange,
  onConfirm,
  title = '确认删除',
  description,
  loading = false,
  confirmText = '确认删除',
  loadingText = '删除中...',
  cancelText = '取消',
}: AdminDeleteDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!loading) onOpenChange(next) }}>
      <DialogContent className="sm:max-w-[400px]">
        <div className="flex flex-col items-center px-2 pb-2 pt-2 text-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-[#e52129] ring-4 ring-red-50/70">
            <Trash2 className="h-5 w-5" />
          </div>
          <DialogTitle className="text-lg font-semibold text-slate-900">
            {title}
          </DialogTitle>
          <DialogDescription className="mt-2.5 max-w-[300px] text-sm leading-relaxed text-slate-500">
            {description}
          </DialogDescription>
          <div className="mt-7 flex w-full items-center justify-center gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading}
              className="min-w-[116px] border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              {cancelText}
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={onConfirm}
              disabled={loading}
              className="min-w-[116px] bg-[#e52129] text-white hover:bg-[#c81c23]"
            >
              {loading ? (
                <>
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  {loadingText}
                </>
              ) : (
                <>
                  <Trash2 className="mr-1.5 h-4 w-4" />
                  {confirmText}
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
