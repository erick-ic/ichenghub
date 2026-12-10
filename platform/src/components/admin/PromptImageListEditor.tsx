"use client"

import { useMemo, useRef, useState } from 'react'
import {
  ArrowUpToLine,
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  ListPlus,
  Plus,
  Trash2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

interface PromptImageListEditorProps {
  value: string[]
  onChange: (next: string[]) => void
  onPreview?: (urls: string[], index: number) => void
}

function looksLikeImageUrl(url: string): boolean {
  const trimmed = url.trim()
  return trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('/')
}

export function PromptImageListEditor({
  value,
  onChange,
  onPreview,
}: PromptImageListEditorProps) {
  const [bulkOpen, setBulkOpen] = useState(false)
  const [bulkText, setBulkText] = useState('')
  const [brokenMap, setBrokenMap] = useState<Record<string, boolean>>({})
  const inputRefs = useRef<Array<HTMLInputElement | null>>([])

  const rows = useMemo(() => (value.length > 0 ? value : ['']), [value])

  const validUrls = useMemo(() => {
    const seen = new Set<string>()
    const result: string[] = []
    for (const raw of rows) {
      const trimmed = raw.trim()
      if (!trimmed || seen.has(trimmed)) continue
      seen.add(trimmed)
      result.push(trimmed)
    }
    return result
  }, [rows])

  const updateRow = (index: number, nextUrl: string) => {
    const next = [...rows]
    next[index] = nextUrl
    onChange(next)
    if (brokenMap[nextUrl]) {
      setBrokenMap((prev) => {
        const copy = { ...prev }
        delete copy[nextUrl]
        return copy
      })
    }
  }

  const handleAddRow = () => {
    const next = [...rows, '']
    onChange(next)
    window.requestAnimationFrame(() => {
      inputRefs.current[next.length - 1]?.focus()
    })
  }

  const handleRemoveRow = (index: number) => {
    if (rows.length <= 1) {
      onChange([''])
      return
    }
    onChange(rows.filter((_, idx) => idx !== index))
  }

  const handleMove = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= rows.length || fromIndex === toIndex) return
    const next = [...rows]
    const [moved] = next.splice(fromIndex, 1)
    next.splice(toIndex, 0, moved)
    onChange(next)
  }

  const handleBulkAppend = () => {
    const incoming = bulkText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)

    if (incoming.length === 0) {
      setBulkOpen(false)
      return
    }

    const existing = rows.map((u) => u.trim()).filter(Boolean)
    const seen = new Set(existing)
    const merged = [...existing]
    for (const url of incoming) {
      if (!seen.has(url)) {
        seen.add(url)
        merged.push(url)
      }
    }

    onChange(merged.length > 0 ? merged : [''])
    setBulkText('')
    setBulkOpen(false)
  }

  const handlePreviewClick = (rawUrl: string) => {
    const trimmed = rawUrl.trim()
    if (!trimmed || !onPreview) return
    const idx = validUrls.indexOf(trimmed)
    if (idx >= 0) {
      onPreview(validUrls, idx)
    }
  }

  return (
    <div className="space-y-2.5">
      <input type="hidden" name="imageUrl" value={validUrls[0] || ''} />
      <input type="hidden" name="imageUrls" value={JSON.stringify(validUrls)} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Label htmlFor="prompt-image-url-0">展示图片链接（第 1 张为封面）</Label>
          <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 tabular-nums">
            共 {validUrls.length} 张
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setBulkOpen((prev) => !prev)}
            className="h-7 gap-1 rounded-lg px-2.5 text-xs text-slate-600"
          >
            <ListPlus className="h-3.5 w-3.5" />
            批量粘贴
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleAddRow}
            className="h-7 gap-1 rounded-lg px-2.5 text-xs text-slate-700"
          >
            <Plus className="h-3.5 w-3.5" />
            添加图片
          </Button>
        </div>
      </div>

      {bulkOpen && (
        <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 space-y-2">
          <p className="text-xs text-slate-500">
            每行粘贴一个图片 URL，将自动去重并追加到当前图片列表。
          </p>
          <Textarea
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            rows={3}
            placeholder={'https://example.com/image-1.webp\nhttps://example.com/image-2.webp'}
            className="bg-white text-xs font-mono"
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setBulkText('')
                setBulkOpen(false)
              }}
              className="h-7 px-2.5 text-xs"
            >
              取消
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleBulkAppend}
              className="h-7 px-3 text-xs"
            >
              添加到列表
            </Button>
          </div>
        </div>
      )}

      <div className="space-y-2 max-h-[260px] overflow-y-auto pr-0.5">
        {rows.map((rawUrl, index) => {
          const trimmed = rawUrl.trim()
          const canRenderImg = looksLikeImageUrl(trimmed) && !brokenMap[trimmed]
          const isCover = index === 0

          return (
            <div
              key={index}
              className="flex flex-wrap sm:flex-nowrap items-center gap-2 sm:gap-2.5 rounded-xl border border-slate-200/90 bg-slate-50/50 p-2 transition-colors focus-within:border-slate-300 focus-within:bg-white"
            >
              <button
                type="button"
                onClick={() => handlePreviewClick(rawUrl)}
                disabled={!canRenderImg || !onPreview}
                className={`relative h-12 w-9 shrink-0 overflow-hidden rounded-lg bg-slate-100 ring-1 ring-slate-200/80 flex items-center justify-center ${
                  canRenderImg && onPreview ? 'cursor-pointer hover:ring-slate-400 transition-all' : 'cursor-default'
                }`}
                title={canRenderImg ? '点击预览大图' : '填写有效链接后可预览'}
              >
                {canRenderImg ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={trimmed}
                    alt={`图片 ${index + 1}`}
                    className="h-full w-full object-cover"
                    onError={() =>
                      setBrokenMap((prev) => ({ ...prev, [trimmed]: true }))
                    }
                  />
                ) : (
                  <ImageIcon className="h-4 w-4 text-slate-300" />
                )}
              </button>

              <span
                className={`shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-medium tabular-nums ${
                  isCover
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-200/80 text-slate-600'
                }`}
              >
                {isCover ? '封面' : `图 ${index + 1}`}
              </span>

              <Input
                ref={(el) => {
                  inputRefs.current[index] = el
                }}
                id={`prompt-image-url-${index}`}
                value={rawUrl}
                onChange={(e) => updateRow(index, e.target.value)}
                placeholder={
                  isCover
                    ? '封面图链接，例如: https://example.com/cover.webp'
                    : '更多轮播图链接，例如: https://example.com/slide.webp'
                }
                required={isCover}
                className="h-9 min-w-[160px] flex-1 bg-white text-sm"
              />

              <div className="flex w-full sm:w-auto shrink-0 items-center justify-end gap-0.5 border-t border-slate-200/60 pt-1.5 sm:border-t-0 sm:pt-0">
                {!isCover && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => handleMove(index, 0)}
                    className="h-7 w-7 p-0 text-slate-500 hover:bg-amber-50 hover:text-amber-600"
                    title="设为封面"
                  >
                    <ArrowUpToLine className="h-3.5 w-3.5" />
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={index === 0}
                  onClick={() => handleMove(index, index - 1)}
                  className="h-7 w-7 p-0 text-slate-500 hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-30"
                  title="上移"
                >
                  <ChevronUp className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={index === rows.length - 1}
                  onClick={() => handleMove(index, index + 1)}
                  className="h-7 w-7 p-0 text-slate-500 hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-30"
                  title="下移"
                >
                  <ChevronDown className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => handleRemoveRow(index)}
                  className="h-7 w-7 p-0 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  title={rows.length <= 1 ? '清空链接' : '删除此图'}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )
        })}
      </div>

      <p className="text-xs text-slate-400">
        支持 jpg、png、webp、svg 等格式；配置 2 张及以上图片时，前台列表卡片与详情页将自动开启轮播展示。
      </p>
    </div>
  )
}
