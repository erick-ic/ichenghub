'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  FileInput,
  FileOutput,
  Loader2,
  FileJson,
  CheckCircle2,
  AlertCircle,
  X,
  FileDown,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  ADMIN_IO_MODULES,
  type AdminIoModule,
  type ParsedImportPreview,
  parseAdminImportPayload,
} from '@/lib/admin-io-config'
import { buildExportFilename } from '@/lib/time'

type ImportMode = 'skip' | 'overwrite'

interface AdminJsonIoActionsProps {
  module: AdminIoModule
  onNotify?: (message: string, type: 'success' | 'error') => void
  onImported?: () => void
}

interface ImportApiResult {
  created: number
  updated: number
  skipped: number
  failed: number
  errors?: string[]
  error?: string
}

export function AdminJsonIoActions({ module, onNotify, onImported }: AdminJsonIoActionsProps) {
  const router = useRouter()
  const meta = ADMIN_IO_MODULES[module]
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [exporting, setExporting] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [fileName, setFileName] = useState('')
  const [preview, setPreview] = useState<ParsedImportPreview | null>(null)
  const [parseError, setParseError] = useState('')
  const [mode, setMode] = useState<ImportMode>('skip')
  const [importing, setImporting] = useState(false)

  const resetDialogState = () => {
    setFileName('')
    setPreview(null)
    setParseError('')
    setMode('skip')
    setDragging(false)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleOpenChange = (open: boolean) => {
    if (!open && importing) return
    setDialogOpen(open)
    if (!open) {
      resetDialogState()
    }
  }

  const handleExport = async () => {
    if (exporting) return
    setExporting(true)
    try {
      const response = await fetch(meta.exportUrl, { cache: 'no-store' })
      if (!response.ok) {
        const result = await response.json().catch(() => ({}))
        throw new Error(result.error || '导出失败，请稍后重试')
      }
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download =
        response.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1] ||
        buildExportFilename(module)
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      onNotify?.(`已导出全部${meta.label}数据`, 'success')
    } catch (error) {
      onNotify?.(error instanceof Error ? error.message : '导出失败，请检查网络后重试', 'error')
    } finally {
      setExporting(false)
    }
  }

  const handleDownloadTemplate = () => {
    const content = JSON.stringify(meta.samplePayload, null, 2)
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = meta.sampleFilename
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const processFile = async (file: File) => {
    setParseError('')
    setPreview(null)
    setFileName(file.name)

    if (!file.name.toLowerCase().endsWith('.json') && file.type !== 'application/json') {
      setParseError('请选择 .json 格式的文件')
      return
    }

    try {
      const text = await file.text()
      const json = JSON.parse(text)
      const parsed = parseAdminImportPayload(module, json)
      setPreview(parsed)
    } catch (error) {
      setParseError(error instanceof Error ? error.message : 'JSON 解析失败，请检查文件内容')
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      void processFile(file)
    }
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) {
      void processFile(file)
    }
  }

  const handleConfirmImport = async () => {
    if (!preview || preview.validCount === 0 || importing) return
    setImporting(true)
    setParseError('')
    try {
      const response = await fetch(meta.importUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          items: preview.items,
        }),
      })
      const result = (await response.json().catch(() => ({}))) as ImportApiResult
      if (!response.ok) {
        throw new Error(result.error || '导入失败，请稍后重试')
      }

      const parts: string[] = []
      if (result.created > 0) parts.push(`新增 ${result.created}`)
      if (result.updated > 0) parts.push(`更新 ${result.updated}`)
      if (result.skipped > 0) parts.push(`跳过 ${result.skipped}`)
      if (result.failed > 0) parts.push(`失败 ${result.failed}`)
      const summary = parts.length > 0 ? parts.join(' · ') : '无数据变更'

      setDialogOpen(false)
      resetDialogState()
      onNotify?.(`${meta.label}导入完成：${summary}`, result.failed > 0 && result.created === 0 && result.updated === 0 ? 'error' : 'success')
      if (onImported) {
        onImported()
      } else {
        router.refresh()
      }
    } catch (error) {
      setParseError(error instanceof Error ? error.message : '导入失败，请稍后重试')
    } finally {
      setImporting(false)
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={(e) => {
          e.currentTarget.blur()
          setDialogOpen(true)
        }}
        className="w-full sm:w-auto"
        title={`从 JSON 文件批量导入${meta.label}`}
      >
        <FileInput className="mr-2 h-4 w-4" />
        导入
      </Button>

      <Button
        type="button"
        variant="outline"
        onClick={handleExport}
        disabled={exporting}
        className="w-full sm:w-auto"
        title={`导出全部${meta.label}为 JSON 文件，不受搜索和筛选影响`}
      >
        {exporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileOutput className="mr-2 h-4 w-4" />}
        {exporting ? '正在导出…' : '导出全部'}
      </Button>

      <Dialog open={dialogOpen} onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-[560px]">
          <DialogHeader className="text-left">
            <DialogTitle className="text-lg">导入{meta.label}数据</DialogTitle>
            <DialogDescription className="text-xs">
              支持导入「导出全部」生成的 JSON 包、JSON 数组或单条对象
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-600">上传 JSON 文件</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDownloadTemplate}
                className="h-7 shrink-0 px-2.5 text-xs"
              >
                <FileDown className="mr-1.5 h-3.5 w-3.5" />
                下载示例模板
              </Button>
            </div>
            {/* 拖拽 / 点击选择文件 */}
            <div
              onDragOver={(e) => {
                e.preventDefault()
                setDragging(true)
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-7 text-center transition-colors ${
                dragging
                  ? 'border-[#e52129] bg-red-50/40'
                  : 'border-slate-200 bg-slate-50/70 hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="hidden"
              />
              <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-600 shadow-sm ring-1 ring-slate-200/80">
                <FileJson className="h-5 w-5" />
              </div>
              {fileName ? (
                <div className="flex items-center gap-2 text-sm font-medium text-slate-800">
                  <span className="max-w-[320px] truncate">{fileName}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      resetDialogState()
                    }}
                    className="rounded p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                    aria-label="移除文件"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <>
                  <p className="text-sm font-medium text-slate-700">点击选择或拖拽 JSON 文件到此处</p>
                  <p className="mt-1 text-xs text-slate-400">单次最多导入 500 条记录</p>
                </>
              )}
            </div>

            {/* 解析错误提示 */}
            {parseError && (
              <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50/70 px-3.5 py-2.5 text-xs text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{parseError}</span>
              </div>
            )}

            {/* 解析预览摘要 */}
            {preview && (
              <div className="space-y-2 rounded-xl border border-slate-200/80 bg-white px-3.5 py-3 text-xs">
                <div className="flex items-center gap-2 font-medium text-slate-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>
                    已解析 {preview.totalCount} 条，可导入{' '}
                    <span className="font-semibold text-slate-900">{preview.validCount}</span> 条
                    {preview.invalidErrors.length > 0 && (
                      <span className="ml-1 text-amber-600">（{preview.invalidErrors.length} 条格式不完整将被忽略）</span>
                    )}
                  </span>
                </div>
                {preview.invalidErrors.length > 0 && (
                  <ul className="max-h-24 space-y-1 overflow-y-auto rounded-lg bg-amber-50/70 px-2.5 py-2 text-[11px] text-amber-800">
                    {preview.invalidErrors.slice(0, 6).map((err, idx) => (
                      <li key={idx}>{err}</li>
                    ))}
                    {preview.invalidErrors.length > 6 && (
                      <li>… 另有 {preview.invalidErrors.length - 6} 条缺失记录</li>
                    )}
                  </ul>
                )}
              </div>
            )}

            {/* 冲突处理策略 */}
            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-700">遇到已存在记录时的处理方式</div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setMode('skip')}
                  className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${
                    mode === 'skip'
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-semibold">跳过已存在（推荐）</div>
                  <div className={`mt-0.5 text-[11px] ${mode === 'skip' ? 'text-slate-300' : 'text-slate-400'}`}>
                    仅新增库中不存在的记录
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('overwrite')}
                  className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${
                    mode === 'overwrite'
                      ? 'border-[#e52129] bg-[#e52129] text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-semibold">覆盖更新已存在</div>
                  <div className={`mt-0.5 text-[11px] ${mode === 'overwrite' ? 'text-red-100' : 'text-slate-400'}`}>
                    保留原 ID 与统计，更新内容
                  </div>
                </button>
              </div>
              <p className="text-[11px] text-slate-400">判重规则：{meta.dedupeHint}</p>
            </div>
          </div>

          <DialogFooter className="mt-5 gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={importing}
            >
              取消
            </Button>
            <Button
              type="button"
              onClick={handleConfirmImport}
              disabled={!preview || preview.validCount === 0 || importing}
            >
              {importing ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  导入中...
                </>
              ) : (
                `确认导入${preview ? ` (${preview.validCount})` : ''}`
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
