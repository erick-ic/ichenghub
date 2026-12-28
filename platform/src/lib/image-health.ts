import prisma from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { normalizePromptImages } from './prompt-images'

/** 参与图片体检的模块 */
export type ImageModuleKey = 'prompt' | 'tool' | 'link'
export const IMAGE_MODULE_KEYS: ImageModuleKey[] = ['prompt', 'tool', 'link']

export function isImageModuleKey(value: unknown): value is ImageModuleKey {
  return typeof value === 'string' && (IMAGE_MODULE_KEYS as string[]).includes(value)
}

/** 单张图片的检测结论 */
export type ImageCheckStatus = 'ok' | 'broken' | 'suspicious'

/** 一张图片的一处引用：哪个模块的哪条记录（用 type 而非 interface，便于赋值给 Prisma Json 字段） */
export type ImageRef = {
  module: ImageModuleKey
  recordId: string
}

/** 一张图片与其全部引用位置 */
export interface ImageUrlRef {
  url: string
  refs: ImageRef[]
}

export interface ScanResult {
  total: number
  ok: number
  broken: number
  suspicious: number
  skipped: number
}

const EXTERNAL_RE = /^https?:\/\//i
const isExternal = (url: string) => EXTERNAL_RE.test(url)

const FETCH_TIMEOUT_MS = 8000
const SCAN_CONCURRENCY = 6

const FETCH_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  Accept: 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
}

/** 模块元信息（可序列化，用于前台展示） */
export interface ImageModuleMeta {
  key: ImageModuleKey
  label: string
}

export const IMAGE_MODULE_META: Record<ImageModuleKey, ImageModuleMeta> = {
  prompt: { key: 'prompt', label: '提示词' },
  tool: { key: 'tool', label: '工具' },
  link: { key: 'link', label: '导航' },
}

/** 单个模块的体检配置：如何采集、如何替换、如何取标题、如何跳转 */
interface ImageModuleConfig {
  key: ImageModuleKey
  label: string
  /** 采集该模块所有外链图片：返回 [图片 url, 记录 id] 对 */
  collect: () => Promise<{ url: string; recordId: string }[]>
  /** 把某条记录中的 oldUrl 替换为 newUrl，返回是否发生了改动 */
  replaceInRecord: (recordId: string, oldUrl: string, newUrl: string) => Promise<boolean>
  /** 替换后需要刷新的路径 */
  revalidate: () => void
  /** 批量取记录标题，用于体检页展示 */
  fetchTitles: (ids: string[]) => Promise<Record<string, string>>
  /** 后台编辑页深链 */
  editHref: (recordId: string) => string
  /** 前台查看页链接 */
  viewHref: (recordId: string) => string
}

const PROMPT_CONFIG: ImageModuleConfig = {
  key: 'prompt',
  label: '提示词',
  collect: async () => {
    const prompts = await prisma.prompt.findMany({
      select: { id: true, imageUrl: true, imageUrls: true },
    })
    const out: { url: string; recordId: string }[] = []
    for (const p of prompts) {
      for (const url of normalizePromptImages(p.imageUrl, p.imageUrls)) {
        if (isExternal(url)) out.push({ url, recordId: p.id })
      }
    }
    return out
  },
  replaceInRecord: async (recordId, oldUrl, newUrl) => {
    const p = await prisma.prompt.findUnique({
      where: { id: recordId },
      select: { imageUrl: true, imageUrls: true },
    })
    if (!p) return false
    const list = normalizePromptImages(p.imageUrl, p.imageUrls)
    if (!list.includes(oldUrl)) return false
    const seen = new Set<string>()
    const next: string[] = []
    for (const u of list) {
      const replaced = u === oldUrl ? newUrl : u
      if (replaced && !seen.has(replaced)) {
        seen.add(replaced)
        next.push(replaced)
      }
    }
    if (next.length === 0) return false
    await prisma.prompt.update({
      where: { id: recordId },
      data: { imageUrl: next[0], imageUrls: next },
    })
    return true
  },
  revalidate: () => {
    revalidatePath('/')
    revalidatePath('/zh/prompts')
    revalidatePath('/en/prompts')
    revalidatePath('/ibackend/prompts')
  },
  fetchTitles: async (ids) => {
    if (ids.length === 0) return {}
    const rows = await prisma.prompt.findMany({
      where: { id: { in: ids } },
      select: { id: true, title: true },
    })
    const map: Record<string, string> = {}
    for (const r of rows) map[r.id] = r.title
    return map
  },
  editHref: (id) => `/ibackend/prompts?edit=${id}`,
  viewHref: (id) => `/zh/prompts/${id}`,
}

const TOOL_CONFIG: ImageModuleConfig = {
  key: 'tool',
  label: '工具',
  collect: async () => {
    const tools = await prisma.toolCard.findMany({ select: { id: true, logoUrl: true } })
    const out: { url: string; recordId: string }[] = []
    for (const t of tools) {
      if (t.logoUrl && isExternal(t.logoUrl)) out.push({ url: t.logoUrl, recordId: t.id })
    }
    return out
  },
  replaceInRecord: async (recordId, oldUrl, newUrl) => {
    const t = await prisma.toolCard.findUnique({
      where: { id: recordId },
      select: { logoUrl: true },
    })
    if (!t || t.logoUrl !== oldUrl) return false
    await prisma.toolCard.update({ where: { id: recordId }, data: { logoUrl: newUrl } })
    return true
  },
  revalidate: () => {
    revalidatePath('/')
    revalidatePath('/zh/tools')
    revalidatePath('/en/tools')
    revalidatePath('/ibackend/tools')
  },
  fetchTitles: async (ids) => {
    if (ids.length === 0) return {}
    const rows = await prisma.toolCard.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true },
    })
    const map: Record<string, string> = {}
    for (const r of rows) map[r.id] = r.name
    return map
  },
  editHref: (id) => `/ibackend/tools?edit=${id}`,
  viewHref: (id) => `/zh/tools/${id}`,
}

const LINK_CONFIG: ImageModuleConfig = {
  key: 'link',
  label: '导航',
  collect: async () => {
    const links = await prisma.navLink.findMany({ select: { id: true, iconUrl: true } })
    const out: { url: string; recordId: string }[] = []
    for (const l of links) {
      if (l.iconUrl && isExternal(l.iconUrl)) out.push({ url: l.iconUrl, recordId: l.id })
    }
    return out
  },
  replaceInRecord: async (recordId, oldUrl, newUrl) => {
    const l = await prisma.navLink.findUnique({
      where: { id: recordId },
      select: { iconUrl: true },
    })
    if (!l || l.iconUrl !== oldUrl) return false
    await prisma.navLink.update({ where: { id: recordId }, data: { iconUrl: newUrl } })
    return true
  },
  revalidate: () => {
    revalidatePath('/')
    revalidatePath('/zh/links')
    revalidatePath('/en/links')
    revalidatePath('/ibackend/links')
  },
  fetchTitles: async (ids) => {
    if (ids.length === 0) return {}
    const rows = await prisma.navLink.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true },
    })
    const map: Record<string, string> = {}
    for (const r of rows) map[r.id] = r.name
    return map
  },
  editHref: (id) => `/ibackend/links?edit=${id}`,
  viewHref: (_id) => `/zh/links`,
}

export const IMAGE_MODULES: Record<ImageModuleKey, ImageModuleConfig> = {
  prompt: PROMPT_CONFIG,
  tool: TOOL_CONFIG,
  link: LINK_CONFIG,
}

/** 把数据库里的 refs Json 安全解析为 ImageRef[]（去重 + 过滤非法项） */
export function asImageRefs(value: unknown): ImageRef[] {
  if (!Array.isArray(value)) return []
  const out: ImageRef[] = []
  const seen = new Set<string>()
  for (const item of value) {
    if (!item || typeof item !== 'object') continue
    const mod = (item as { module?: unknown }).module
    const recordId = (item as { recordId?: unknown }).recordId
    if (!isImageModuleKey(mod) || typeof recordId !== 'string' || !recordId) continue
    const key = `${mod}:${recordId}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ module: mod, recordId })
  }
  return out
}

/** 合并两组引用，按 module+recordId 去重 */
export function mergeRefs(a: ImageRef[], b: ImageRef[]): ImageRef[] {
  const map = new Map<string, ImageRef>()
  for (const r of [...a, ...b]) {
    const key = `${r.module}:${r.recordId}`
    if (!map.has(key)) map.set(key, r)
  }
  return Array.from(map.values())
}

/**
 * 汇总所有模块的外链图片 URL，按 URL 去重并收集全部引用位置。
 */
export async function collectAllImageUrls(): Promise<ImageUrlRef[]> {
  const map = new Map<string, ImageRef[]>()
  for (const cfg of Object.values(IMAGE_MODULES)) {
    const pairs = await cfg.collect()
    for (const { url, recordId } of pairs) {
      const list = map.get(url) ?? []
      const ref: ImageRef = { module: cfg.key, recordId }
      const key = `${ref.module}:${ref.recordId}`
      if (!list.some((r) => `${r.module}:${r.recordId}` === key)) {
        list.push(ref)
        map.set(url, list)
      }
    }
  }
  return Array.from(map, ([url, refs]) => ({ url, refs }))
}

async function probeOnce(url: string, method: 'HEAD' | 'GET'): Promise<number | null> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
  try {
    const res = await fetch(url, {
      method,
      signal: controller.signal,
      headers: FETCH_HEADERS,
      redirect: 'follow',
      cache: 'no-store',
    })
    return res.status
  } catch {
    return null // 超时 / 网络错误 / DNS 失败
  } finally {
    clearTimeout(timer)
  }
}

/**
 * 检测单张图片 URL 是否可访问。
 * - 2xx/3xx → ok
 * - 403/405 → suspicious（疑似防盗链误判，需人工复核）
 * - 4xx（除 403/405）/ 5xx / 超时 → broken
 */
export async function checkImageUrl(url: string): Promise<ImageCheckStatus> {
  let status = await probeOnce(url, 'HEAD')
  if (status === null || status === 405 || status === 501) {
    status = await probeOnce(url, 'GET')
  }
  if (status === null) return 'broken'
  if (status >= 200 && status < 400) return 'ok'
  if (status === 403 || status === 405) return 'suspicious'
  return 'broken'
}

/** 已人工处理的状态：再次全量扫描或前台上报时保留该状态，不重置回待处理或正常 */
export const HANDLED_REPORT_STATUSES = ['FIXED', 'IGNORED'] as const

export function isHandledReportStatus(status: string | null | undefined): boolean {
  return status === 'FIXED' || status === 'IGNORED'
}

async function upsertBrokenReport(
  url: string,
  refs: ImageRef[],
  source: 'SCAN' | 'FRONTEND',
  now: Date,
  lastCheckStatus: 'broken' | 'suspicious' | null
) {
  const existing = await prisma.brokenImageReport.findUnique({
    where: { imageUrl: url },
    select: { id: true, status: true, refs: true },
  })
  const data = {
    refs: existing ? mergeRefs(asImageRefs(existing.refs), refs) : refs,
    lastSeenAt: now,
    checkedAt: now,
    lastCheckStatus,
  }
  if (existing) {
    // 此前已标记已修复/已忽略：保留人工处理状态与处理时间，不再重置回待处理
    if (isHandledReportStatus(existing.status)) {
      await prisma.brokenImageReport.update({
        where: { id: existing.id },
        data,
      })
      return
    }
    const wasOk = existing.status !== 'PENDING'
    await prisma.brokenImageReport.update({
      where: { id: existing.id },
      data: {
        ...data,
        // 此前为正常（OK）但再次扫描失效，重置回待处理
        status: wasOk ? 'PENDING' : existing.status,
        resolvedAt: wasOk ? null : undefined,
      },
    })
  } else {
    await prisma.brokenImageReport.create({
      data: {
        imageUrl: url,
        refs,
        source,
        lastCheckStatus,
        status: 'PENDING',
        reportCount: 1,
        firstSeenAt: now,
        lastSeenAt: now,
        checkedAt: now,
      },
    })
  }
}

/** 报告状态：PENDING 待处理 / FIXED 已修复 / IGNORED 已忽略 / OK 扫描确认正常 */
export const REPORT_STATUS_OK = 'OK'

/**
 * 写入「扫描确认正常」的记录，让全部图片视图能反映每张图的最新检测状态，
 * 而不是只有失效图片才有记录。若之前已上报失效（PENDING）但本次扫描正常，
 * 以服务端探测为准，直接重置为 OK；若此前已人工标记为 FIXED / IGNORED，保留原处理状态。
 */
async function upsertOkReport(url: string, refs: ImageRef[], now: Date) {
  const existing = await prisma.brokenImageReport.findUnique({
    where: { imageUrl: url },
    select: { id: true, status: true, refs: true },
  })
  const mergedRefs = existing ? mergeRefs(asImageRefs(existing.refs), refs) : refs
  if (existing) {
    if (isHandledReportStatus(existing.status)) {
      await prisma.brokenImageReport.update({
        where: { id: existing.id },
        data: {
          refs: mergedRefs,
          checkedAt: now,
        },
      })
      return
    }
    await prisma.brokenImageReport.update({
      where: { id: existing.id },
      data: {
        refs: mergedRefs,
        source: 'SCAN',
        lastCheckStatus: null,
        status: REPORT_STATUS_OK,
        checkedAt: now,
        resolvedAt: null,
      },
    })
  } else {
    await prisma.brokenImageReport.create({
      data: {
        imageUrl: url,
        refs: mergedRefs,
        source: 'SCAN',
        lastCheckStatus: null,
        status: REPORT_STATUS_OK,
        reportCount: 0,
        firstSeenAt: now,
        lastSeenAt: now,
        checkedAt: now,
      },
    })
  }
}

/**
 * 全量扫描所有模块的图片 URL：
 * - 已被人工标记为已修复（FIXED）或已忽略（IGNORED）的图片跳过扫描，保留原状态（仅同步最新引用），不会重新进入待处理；
 * - 其余图片失效/疑似写入待处理记录，正常图片写入 OK 记录，保证扫描后每张图都有明确的检测状态。
 */
export async function scanAllImages(): Promise<ScanResult> {
  const [refs, handledReports] = await Promise.all([
    collectAllImageUrls(),
    prisma.brokenImageReport.findMany({
      where: { status: { in: [...HANDLED_REPORT_STATUSES] } },
      select: { id: true, imageUrl: true, refs: true },
    }),
  ])

  const handledMap = new Map(handledReports.map((r) => [r.imageUrl, r] as const))
  const toScan: ImageUrlRef[] = []
  const handledRefs: { id: string; existingRefs: ImageRef[]; currentRefs: ImageRef[] }[] = []

  for (const ref of refs) {
    const handled = handledMap.get(ref.url)
    if (handled) {
      handledRefs.push({
        id: handled.id,
        existingRefs: asImageRefs(handled.refs),
        currentRefs: ref.refs,
      })
    } else {
      toScan.push(ref)
    }
  }

  const result: ScanResult = {
    total: refs.length,
    ok: 0,
    broken: 0,
    suspicious: 0,
    skipped: handledRefs.length,
  }
  const now = new Date()
  const okRefs: ImageUrlRef[] = []
  const findings: { ref: ImageUrlRef; checkStatus: 'broken' | 'suspicious' }[] = []

  let cursor = 0
  const worker = async () => {
    while (cursor < toScan.length) {
      const idx = cursor++
      const ref = toScan[idx]
      const status = await checkImageUrl(ref.url)
      if (status === 'ok') {
        result.ok++
        okRefs.push(ref)
      } else if (status === 'broken') {
        result.broken++
        findings.push({ ref, checkStatus: 'broken' })
      } else {
        result.suspicious++
        findings.push({ ref, checkStatus: 'suspicious' })
      }
    }
  }
  if (toScan.length > 0) {
    await Promise.all(
      Array.from({ length: Math.min(SCAN_CONCURRENCY, toScan.length) }, () => worker())
    )
  }

  for (const f of findings) {
    await upsertBrokenReport(f.ref.url, f.ref.refs, 'SCAN', now, f.checkStatus)
  }

  // 扫描确认正常的图片也落库为 OK，保证扫描后每张图都有明确状态
  for (const ref of okRefs) {
    await upsertOkReport(ref.url, ref.refs, now)
  }

  // 已处理记录仅同步最新引用位置，保持 FIXED / IGNORED 状态不变
  for (const item of handledRefs) {
    const merged = mergeRefs(item.existingRefs, item.currentRefs)
    if (merged.length !== item.existingRefs.length) {
      await prisma.brokenImageReport.update({
        where: { id: item.id },
        data: { refs: merged },
      })
    }
  }

  return result
}

/**
 * 全局替换：把所有引用 oldUrl 的记录（跨模块）中的该链接替换为 newUrl，
 * 并把对应失效记录标记为已修复。返回受影响的记录数量。
 */
export async function replaceImageUrl(oldUrl: string, newUrl: string): Promise<number> {
  const trimmedOld = oldUrl.trim()
  const trimmedNew = newUrl.trim()
  if (!trimmedOld || !trimmedNew) throw new Error('请填写旧链接与新链接')
  if (!isExternal(trimmedOld) || !isExternal(trimmedNew)) {
    throw new Error('链接必须以 http(s):// 开头')
  }
  if (trimmedOld === trimmedNew) throw new Error('新旧链接相同，无需替换')

  const all = await collectAllImageUrls()
  const entry = all.find((r) => r.url === trimmedOld)

  let affected = 0
  for (const ref of entry?.refs ?? []) {
    const cfg = IMAGE_MODULES[ref.module]
    const changed = await cfg.replaceInRecord(ref.recordId, trimmedOld, trimmedNew)
    if (changed) affected++
  }

  // 对应失效记录销案（不存在则忽略）
  await prisma.brokenImageReport
    .update({
      where: { imageUrl: trimmedOld },
      data: { status: 'FIXED', resolvedAt: new Date() },
    })
    .catch(() => {})

  // 刷新所有可能受影响的页面
  for (const cfg of Object.values(IMAGE_MODULES)) cfg.revalidate()
  revalidatePath('/ibackend/images')

  return affected
}

/** 全部图片视图中，单张图片的检测状态 */
export type AllImageCheckStatus = 'broken' | 'suspicious' | 'unchecked' | 'ok'

/** 失效报告记录的状态枚举（status 字段为 String，新增 OK 无需迁移） */
export type ReportStatus = 'PENDING' | 'FIXED' | 'IGNORED' | 'OK'

/** 全部图片视图的一条记录：图片 URL + 引用位置 + 检测状态（关联 BrokenImageReport） */
export interface AllImageItem {
  url: string
  refs: ImageRef[]
  checkStatus: AllImageCheckStatus
  reportId: string | null
  reportStatus: ReportStatus | null
  checkedAt: string | null
  reportCount: number
}

/** 检测状态排序权重：失效 > 疑似 > 未检测 > 正常 */
const CHECK_STATUS_RANK: Record<AllImageCheckStatus, number> = {
  broken: 0,
  suspicious: 1,
  unchecked: 2,
  ok: 3,
}

/**
 * 汇总全项目所有外链图片，并关联失效报告表得到每张图的检测状态。
 * 用于「全部图片」视图：展示项目里所有图片及其链接，而不仅是失效记录。
 */
export async function listAllImagesWithStatus(): Promise<AllImageItem[]> {
  const [all, reports] = await Promise.all([
    collectAllImageUrls(),
    prisma.brokenImageReport.findMany({
      select: {
        id: true,
        imageUrl: true,
        status: true,
        lastCheckStatus: true,
        checkedAt: true,
        reportCount: true,
      },
    }),
  ])

  const reportMap = new Map(
    reports.map((r) => [r.imageUrl, r] as const)
  )

  const items: AllImageItem[] = all.map(({ url, refs }) => {
    const r = reportMap.get(url)
    let checkStatus: AllImageCheckStatus = 'unchecked'
    let reportId: string | null = null
    let reportStatus: AllImageItem['reportStatus'] = null
    let checkedAt: string | null = null
    let reportCount = 0
    if (r) {
      reportId = r.id
      reportStatus = r.status as ReportStatus
      checkedAt = r.checkedAt?.toISOString() ?? null
      reportCount = r.reportCount
      if (r.status === 'PENDING') {
        if (r.lastCheckStatus === 'broken') checkStatus = 'broken'
        else if (r.lastCheckStatus === 'suspicious') checkStatus = 'suspicious'
        else checkStatus = 'unchecked' // 前台上报但尚未扫描确认
      } else {
        // FIXED / IGNORED / OK：当前视为正常
        checkStatus = 'ok'
      }
    }
    return { url, refs, checkStatus, reportId, reportStatus, checkedAt, reportCount }
  })

  // 失效/疑似优先，其次未检测，最后正常；同状态按引用数倒序
  items.sort((a, b) => {
    const rank = CHECK_STATUS_RANK[a.checkStatus] - CHECK_STATUS_RANK[b.checkStatus]
    if (rank !== 0) return rank
    return b.refs.length - a.refs.length
  })

  return items
}
