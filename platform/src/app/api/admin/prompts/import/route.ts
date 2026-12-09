import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import prisma from '@/lib/prisma'
import { ADMIN_SESSION_COOKIE, verifyAdminSessionToken } from '@/lib/admin-session'
import { normalizePromptImages, parsePromptImagesInput } from '@/lib/prompt-images'

export const dynamic = 'force-dynamic'

const MAX_IMPORT_COUNT = 500

interface RawPromptItem {
  id?: unknown
  title?: unknown
  titleEn?: unknown
  category?: unknown
  categoryEn?: unknown
  platform?: unknown
  platformEn?: unknown
  platformUrl?: unknown
  imageUrl?: unknown
  imageUrls?: unknown
  promptText?: unknown
  promptTextEn?: unknown
  status?: unknown
  sortOrder?: unknown
  createdAt?: unknown
}

function asOptionalDate(value: unknown): Date | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function asOptionalSortOrder(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.floor(value)
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number.parseInt(value.trim(), 10)
    if (Number.isFinite(parsed)) return parsed
  }
  return null
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function asOptionalString(value: unknown): string | null {
  const s = asTrimmedString(value)
  return s ? s : null
}

function extractRawItems(payload: unknown): RawPromptItem[] | null {
  if (Array.isArray(payload)) {
    return payload as RawPromptItem[]
  }
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>
    if (Array.isArray(obj.prompts)) {
      return obj.prompts as RawPromptItem[]
    }
    if (Array.isArray(obj.items)) {
      return obj.items as RawPromptItem[]
    }
    if (typeof obj.title === 'string' || typeof obj.promptText === 'string') {
      return [obj as RawPromptItem]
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
  const rawItems = extractRawItems(record && ('items' in record || 'prompts' in record) ? record : body)

  if (!rawItems || rawItems.length === 0) {
    return NextResponse.json({ error: '未检测到可导入的提示词数据' }, { status: 400, headers })
  }

  if (rawItems.length > MAX_IMPORT_COUNT) {
    return NextResponse.json(
      { error: `单次最多支持导入 ${MAX_IMPORT_COUNT} 条提示词，当前共 ${rawItems.length} 条` },
      { status: 400, headers }
    )
  }

  try {
    const existingPrompts = await prisma.prompt.findMany({
      select: { id: true, title: true, sortOrder: true },
    })
    const existingById = new Map(existingPrompts.map((p) => [p.id, p]))
    const existingByTitle = new Map(existingPrompts.map((p) => [p.title.trim().toLowerCase(), p]))
    const isEmptyDb = existingPrompts.length === 0
    let nextSortOrder = existingPrompts.reduce((max, p) => Math.max(max, p.sortOrder), 0) + 1

    // 若 JSON 中的 sortOrder 全为正整数且无重复，则保留原值；否则按数组顺序重编 1..N，
    // 防止历史数据 sortOrder 全为 0 时因入库 createdAt 递增而导致 createdAt desc 展示倒序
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

      const title = asTrimmedString(item.title)
      const category = asTrimmedString(item.category)
      const platform = asTrimmedString(item.platform)
      const imageUrls = normalizePromptImages(
        asTrimmedString(item.imageUrl),
        parsePromptImagesInput(item.imageUrls)
      )
      const imageUrl = imageUrls[0] || ''
      const promptText = asTrimmedString(item.promptText)

      const missing: string[] = []
      if (!title) missing.push('title')
      if (!category) missing.push('category')
      if (!platform) missing.push('platform')
      if (!imageUrl) missing.push('imageUrl')
      if (!promptText) missing.push('promptText')

      if (missing.length > 0) {
        errors.push(`第 ${i + 1} 条${title ? `（${title}）` : ''}：缺少必填字段 ${missing.join(', ')}`)
        continue
      }

      const id = asOptionalString(item.id)
      const parsedCreatedAt = asOptionalDate(item.createdAt)
      const sequenceSortOrder = hasUniquePositiveOrders ? (parsedOrders[i] as number) : i + 1
      const titleKey = title.toLowerCase()
      const matched = (id ? existingById.get(id) : undefined) ?? existingByTitle.get(titleKey)

      const normalizedData = {
        title,
        titleEn: asOptionalString(item.titleEn),
        category,
        categoryEn: asOptionalString(item.categoryEn),
        platform,
        platformEn: asOptionalString(item.platformEn),
        platformUrl: asOptionalString(item.platformUrl),
        imageUrl,
        imageUrls,
        promptText,
        promptTextEn: asOptionalString(item.promptTextEn),
        status: item.status === 0 || item.status === '0' ? 0 : 1,
      }

      if (matched) {
        if (mode === 'skip') {
          skipped++
          continue
        }
        await prisma.prompt.update({
          where: { id: matched.id },
          data: {
            ...normalizedData,
            sortOrder: sequenceSortOrder,
            ...(parsedCreatedAt ? { createdAt: parsedCreatedAt } : {}),
          },
        })
        existingByTitle.set(titleKey, { ...matched, title })
        updated++
      } else {
        const resolvedSortOrder = shouldPreserveSequence ? sequenceSortOrder : nextSortOrder++
        const createdRecord = await prisma.prompt.create({
          data: {
            ...normalizedData,
            sortOrder: resolvedSortOrder,
            ...(parsedCreatedAt ? { createdAt: parsedCreatedAt } : {}),
            views: 0,
            likes: 0,
            comments: 0,
          },
          select: { id: true, title: true, sortOrder: true },
        })
        if (resolvedSortOrder >= nextSortOrder) {
          nextSortOrder = resolvedSortOrder + 1
        }
        existingById.set(createdRecord.id, createdRecord)
        existingByTitle.set(titleKey, createdRecord)
        created++
      }
    }

    revalidatePath('/ibackend')
    revalidatePath('/ibackend/prompts')
    revalidatePath('/')
    revalidatePath('/zh/prompts')
    revalidatePath('/en/prompts')

    return NextResponse.json(
      {
        created,
        updated,
        skipped,
        failed: errors.length,
        errors: errors.slice(0, 20),
      },
      { headers }
    )
  } catch (error) {
    console.error('[prompts] Import failed:', error)
    return NextResponse.json({ error: '导入失败，请稍后重试' }, { status: 500, headers })
  }
}
