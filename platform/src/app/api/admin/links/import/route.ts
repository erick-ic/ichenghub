import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import prisma from '@/lib/prisma'
import { ADMIN_SESSION_COOKIE, verifyAdminSessionToken } from '@/lib/admin-session'

export const dynamic = 'force-dynamic'

const MAX_IMPORT_COUNT = 500

interface RawLinkItem {
  id?: unknown
  name?: unknown
  nameEn?: unknown
  desc?: unknown
  descEn?: unknown
  url?: unknown
  iconUrl?: unknown
  category?: unknown
  categoryEn?: unknown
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

function extractItems(payload: unknown): RawLinkItem[] | null {
  if (Array.isArray(payload)) return payload as RawLinkItem[]
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>
    if (Array.isArray(obj.links)) return obj.links as RawLinkItem[]
    if (Array.isArray(obj.items)) return obj.items as RawLinkItem[]
    if (typeof obj.name === 'string') return [obj as RawLinkItem]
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
  const rawItems = extractItems(record && ('items' in record || 'links' in record) ? record : body)

  if (!rawItems || rawItems.length === 0) {
    return NextResponse.json({ error: '未检测到可导入的导航数据' }, { status: 400, headers })
  }
  if (rawItems.length > MAX_IMPORT_COUNT) {
    return NextResponse.json(
      { error: `单次最多支持导入 ${MAX_IMPORT_COUNT} 条导航，当前共 ${rawItems.length} 条` },
      { status: 400, headers }
    )
  }

  try {
    const existing = await prisma.navLink.findMany({
      select: { id: true, name: true, url: true, sortOrder: true },
    })
    const byId = new Map(existing.map((l) => [l.id, l]))
    const byUrl = new Map(existing.map((l) => [l.url.trim().toLowerCase(), l]))
    const byName = new Map(existing.map((l) => [l.name.trim().toLowerCase(), l]))
    const isEmptyDb = existing.length === 0
    let nextSortOrder = existing.reduce((max, l) => Math.max(max, l.sortOrder), 0) + 1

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
        errors.push(`第 ${i + 1} 条：数据格式无效`)
        continue
      }

      const name = asTrimmed(item.name)
      const desc = asTrimmed(item.desc)
      const url = asTrimmed(item.url)
      const category = asTrimmed(item.category)

      const missing: string[] = []
      if (!name) missing.push('name')
      if (!desc) missing.push('desc')
      if (!url) missing.push('url')
      if (!category) missing.push('category')

      if (missing.length > 0) {
        errors.push(`第 ${i + 1} 条${name ? `（${name}）` : ''}：缺少必填字段 ${missing.join(', ')}`)
        continue
      }

      const id = asOptional(item.id)
      const sequenceSortOrder = hasUniquePositiveOrders ? (parsedOrders[i] as number) : i + 1
      const urlKey = url.toLowerCase()
      const nameKey = name.toLowerCase()
      const matched =
        (id ? byId.get(id) : undefined) ??
        byUrl.get(urlKey) ??
        byName.get(nameKey)

      const data = {
        name,
        nameEn: asOptional(item.nameEn),
        desc,
        descEn: asOptional(item.descEn),
        url,
        iconUrl: asOptional(item.iconUrl),
        category,
        categoryEn: asOptional(item.categoryEn),
        status: item.status === 0 || item.status === '0' ? 0 : 1,
      }

      if (matched) {
        if (mode === 'skip') {
          skipped++
          continue
        }
        await prisma.navLink.update({
          where: { id: matched.id },
          data: {
            ...data,
            sortOrder: sequenceSortOrder,
          },
        })
        byUrl.set(urlKey, { ...matched, name, url })
        byName.set(nameKey, { ...matched, name, url })
        updated++
      } else {
        const resolvedSortOrder = shouldPreserveSequence ? sequenceSortOrder : nextSortOrder++
        const createdRecord = await prisma.navLink.create({
          data: { ...data, sortOrder: resolvedSortOrder },
          select: { id: true, name: true, url: true, sortOrder: true },
        })
        if (resolvedSortOrder >= nextSortOrder) {
          nextSortOrder = resolvedSortOrder + 1
        }
        byId.set(createdRecord.id, createdRecord)
        byUrl.set(urlKey, createdRecord)
        byName.set(nameKey, createdRecord)
        created++
      }
    }

    revalidatePath('/ibackend')
    revalidatePath('/ibackend/links')
    revalidatePath('/')
    revalidatePath('/zh/links')
    revalidatePath('/en/links')

    return NextResponse.json(
      { created, updated, skipped, failed: errors.length, errors: errors.slice(0, 20) },
      { headers }
    )
  } catch (error) {
    console.error('[links] Import failed:', error)
    return NextResponse.json({ error: '导入失败，请稍后重试' }, { status: 500, headers })
  }
}
