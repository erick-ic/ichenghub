/**
 * 前台图片失效上报工具：
 * - 图片 <img>/<Image> onError 时静默上报到后端，写入 BrokenImageReport 聚合表
 * - 双重去重：模块级 Set（当前页面内存）+ sessionStorage（同会话跨刷新）
 *   同一 (url, module, recordId) 同会话只上报一次
 * - 上报失败绝不影响页面渲染（catch 吞掉）
 */
import type { ImageModuleKey } from './image-health'

const STORAGE_KEY = 'broken_image_reported_v2'
const REPORT_PATH = '/api/image-health/report'

// 去重键：同一张图在同一处引用只报一次
const dedupKey = (url: string, module?: string, recordId?: string) =>
  `${url}::${module ?? ''}::${recordId ?? ''}`

// 当前页面内存已上报集合（防同一页面多图实例重复上报）
const reportedInMemory = new Set<string>()

function loadReportedMap(): Record<string, number> {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, number>) : {}
  } catch {
    return {}
  }
}

function saveReportedMap(map: Record<string, number>) {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(map))
  } catch {
    // sessionStorage 不可用时忽略，退化为仅内存去重
  }
}

/**
 * 静默上报一张失效图片。同一 (url, module, recordId) 同会话只上报一次。
 * module / recordId 可选：未提供时只按 url 去重，后端仍会记录但不关联具体记录。
 */
export function reportBrokenImage(url: string, module?: ImageModuleKey, recordId?: string) {
  if (typeof window === 'undefined') return
  const trimmed = typeof url === 'string' ? url.trim() : ''
  if (!trimmed) return
  // 仅上报真实外链，本地资源（/开头）与 data URI 跳过
  if (!/^https?:\/\//i.test(trimmed)) return

  const key = dedupKey(trimmed, module, recordId)
  if (reportedInMemory.has(key)) return
  const map = loadReportedMap()
  if (map[key]) return

  reportedInMemory.add(key)
  map[key] = Date.now()
  saveReportedMap(map)

  const payload: { url: string; module?: ImageModuleKey; recordId?: string } = { url: trimmed }
  if (module) payload.module = module
  if (recordId) payload.recordId = recordId

  // keepalive 确保页面卸载时也能发出去；失败静默
  try {
    fetch(REPORT_PATH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {})
  } catch {
    // 忽略
  }
}

/**
 * 失效占位图：内联 SVG data URI，不依赖任何外链，保证破图时一定能显示。
 * 灰底 + 图片图标 + 「图片加载失败」文字。
 */
export const BROKEN_IMAGE_PLACEHOLDER =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
      <rect width="400" height="400" fill="#f1f5f9"/>
      <g fill="none" stroke="#cbd5e1" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
        <rect x="110" y="140" width="180" height="130" rx="10"/>
        <circle cx="160" cy="185" r="14"/>
        <path d="M120 250l45-45 35 35 30-30 50 50"/>
      </g>
      <text x="200" y="305" text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif" font-size="18" fill="#94a3b8">图片加载失败</text>
    </svg>`
  )
