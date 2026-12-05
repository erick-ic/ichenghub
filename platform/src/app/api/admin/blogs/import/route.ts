import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import prisma from '@/lib/prisma'
import { ADMIN_SESSION_COOKIE, verifyAdminSessionToken } from '@/lib/admin-session'

export const dynamic = 'force-dynamic'

const MAX_IMPORT_COUNT = 500

interface RawBlogItem {
  id?: unknown
  titleZh?: unknown
  titleEn?: unknown
  excerptZh?: unknown
  excerptEn?: unknown
  summaryZh?: unknown
  summaryEn?: unknown
  categoryZh?: unknown
  categoryEn?: unknown
  contentZh?: unknown
  contentEn?: unknown
  status?: unknown
  sortOrder?: unknown
}

function asOptionalSortOrder(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.floor(value)
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number.parseInt(value.trim(), 10)
    if (Number.isFinite(parsed)) return parsed
  }
  return null
}

function asTrimmed(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function asOptional(value: unknown): string | null {
  const s = asTrimmed(value)
  return s ? s : null
}

function extractItems(payload: unknown): RawBlogItem[] | null {
  if (Array.isArray(payload)) return payload as RawBlogItem[]
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>
    if (Array.isArray(obj.blogs)) return obj.blogs as RawBlogItem[]
    if (Array.isArray(obj.items)) return obj.items as RawBlogItem[]
    if (obj.data && typeof obj.data === 'object' && !Array.isArray(obj.data)) {
      return [obj.data as RawBlogItem]
    }
    if (typeof obj.titleZh === 'string' || typeof obj.contentZh === 'string') {
      return [obj as RawBlogItem]
    }
  }
  return null
}

export async function POST(request: NextRequest) {
  const headers = { 'Cache-Control': 'no-store' }
  if (!(await verifyAdminSessionToken(request.cookies.get(ADMIN_SESSION_COOKIE)?.value))) {
    return NextResponse.json({ error: '登录已过期，请重新登录后台后导入' }, { status: 401, headers })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: '请求体不是合法的 JSON 格式' }, { status: 400, headers })
  }

  const record = body && typeof body === 'object' ? (body as Record<string, unknown>) : null
  const mode = record?.mode === 'overwrite' ? 'overwrite' : 'skip'
  const rawItems = extractItems(record && ('items' in record || 'blogs' in record) ? record : body)

  if (!rawItems || rawItems.length === 0) {
    return NextResponse.json({ error: '未检测到可导入的博客数据' }, { status: 400, headers })
  }
  if (rawItems.length > MAX_IMPORT_COUNT) {
    return NextResponse.json(
      { error: `单次最多支持导入 ${MAX_IMPORT_COUNT} 篇博客，当前共 ${rawItems.length} 篇` },
      { status: 400, headers }
    )
  }

  try {
    const existing = await prisma.blog.findMany({
      select: { id: true, titleZh: true, sortOrder: true },
    })
    const byId = new Map(existing.map((b) => [b.id, b]))
    const byTitleZh = new Map(existing.map((b) => [b.titleZh.trim().toLowerCase(), b]))
    const isEmptyDb = existing.length === 0
    let nextSortOrder = existing.reduce((max, b) => Math.max(max, b.sortOrder), 0) + 1

    const parsedOrders = rawItems.map((it) => asOptionalSortOrder(it?.sortOrder))
    const hasUniquePositiveOrders =
      parsedOrders.every((v): v is number => v !== null && v > 0) &&
      new Set(parsedOrders).size === parsedOrders.length
    const shouldPreserveSequence = mode === 'overwrite' || isEmptyDb

    let created = 0
    let updated = 0
    let skipped = 0
    const errors: string[] = []

    for (let i = 0; i < rawItems.length; i++) {
      const item = rawItems[i]
      if (!item || typeof item !== 'object') {
        errors.push(`第 ${i + 1} 篇：数据格式无效`)
        continue
      }

      const titleZh = asTrimmed(item.titleZh)
      const titleEn = asTrimmed(item.titleEn)
      const contentZh = asTrimmed(item.contentZh)
      const contentEn = asTrimmed(item.contentEn)

      const missing: string[] = []
      if (!titleZh) missing.push('titleZh')
      if (!titleEn) missing.push('titleEn')
      if (!contentZh) missing.push('contentZh')
      if (!contentEn) missing.push('contentEn')

      if (missing.length > 0) {
        errors.push(`第 ${i + 1} 篇${titleZh ? `（${titleZh}）` : ''}：缺少必填字段 ${missing.join(', ')}`)
        continue
      }

      const id = asOptional(item.id)
      const sequenceSortOrder = hasUniquePositiveOrders ? (parsedOrders[i] as number) : i + 1
      const titleKey = titleZh.toLowerCase()
      const matched = (id ? byId.get(id) : undefined) ?? byTitleZh.get(titleKey)

      const data = {
        titleZh,
        titleEn,
        excerptZh: asTrimmed(item.excerptZh) || asTrimmed(item.summaryZh),
        excerptEn: asTrimmed(item.excerptEn) || asTrimmed(item.summaryEn),
        categoryZh: asTrimmed(item.categoryZh),
        categoryEn: asTrimmed(item.categoryEn),
        contentZh,
        contentEn,
        status: item.status === 1 || item.status === '1' ? 1 : 0,
      }

      if (matched) {
        if (mode === 'skip') {
          skipped++
          continue
        }
        await prisma.blog.update({
          where: { id: matched.id },
          data: {
            ...data,
            sortOrder: sequenceSortOrder,
          },
        })
        byTitleZh.set(titleKey, { ...matched, titleZh })
        updated++
      } else {
        const resolvedSortOrder = shouldPreserveSequence ? sequenceSortOrder : nextSortOrder++
        const createdRecord = await prisma.blog.create({
          data: { ...data, sortOrder: resolvedSortOrder },
          select: { id: true, titleZh: true, sortOrder: true },
        })
        if (resolvedSortOrder >= nextSortOrder) {
          nextSortOrder = resolvedSortOrder + 1
        }
        byId.set(createdRecord.id, createdRecord)
        byTitleZh.set(titleKey, createdRecord)
        created++
      }
    }

    revalidatePath('/ibackend')
    revalidatePath('/ibackend/blogs')
    revalidatePath('/')
    revalidatePath('/zh')
    revalidatePath('/en')
    revalidatePath('/zh/blog')
    revalidatePath('/en/blog')

    return NextResponse.json(
      { created, updated, skipped, failed: errors.length, errors: errors.slice(0, 20) },
      { headers }
    )
  } catch (error) {
    console.error('[blogs] Import failed:', error)
    return NextResponse.json({ error: '导入失败，请稍后重试' }, { status: 500, headers })
  }
}
