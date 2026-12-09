export type AdminIoModule = 'tools' | 'links' | 'prompts' | 'blogs'

export interface AdminIoModuleMeta {
  module: AdminIoModule
  label: string
  exportUrl: string
  importUrl: string
  arrayKeys: string[]
  requiredFields: { key: string; altKey?: string; label: string }[]
  dedupeHint: string
  sampleFilename: string
  samplePayload: Record<string, unknown>
}

export const ADMIN_IO_MODULES: Record<AdminIoModule, AdminIoModuleMeta> = {
  tools: {
    module: 'tools',
    label: '工具',
    exportUrl: '/api/admin/tools/export',
    importUrl: '/api/admin/tools/import',
    arrayKeys: ['tools', 'items'],
    requiredFields: [
      { key: 'name', label: '名称 (name)' },
      { key: 'desc', label: '描述 (desc)' },
      { key: 'logoUrl', label: 'Logo 地址 (logoUrl)' },
      { key: 'category', label: '分类 (category)' },
    ],
    dedupeHint: '优先按 id 匹配，其次按链接 url 或中文名称 name 判重',
    sampleFilename: 'ichenghub-tools-template.json',
    samplePayload: {
      formatVersion: 1,
      module: 'tools',
      tools: [
        {
          name: '示例 AI 工具',
          nameEn: 'Sample AI Tool',
          desc: '一句话介绍该工具的核心能力',
          descEn: 'A concise description of this AI tool',
          url: 'https://example.com',
          logoUrl: 'https://example.com/logo.png',
          category: 'AI 对话',
          categoryEn: 'AI Chat',
          status: 1,
          isFeatured: true,
        },
      ],
    },
  },
  links: {
    module: 'links',
    label: '导航',
    exportUrl: '/api/admin/links/export',
    importUrl: '/api/admin/links/import',
    arrayKeys: ['links', 'items'],
    requiredFields: [
      { key: 'name', label: '名称 (name)' },
      { key: 'desc', label: '描述 (desc)' },
      { key: 'url', label: '链接 (url)' },
      { key: 'category', label: '分类 (category)' },
    ],
    dedupeHint: '优先按 id 匹配，其次按链接 url 或中文名称 name 判重',
    sampleFilename: 'ichenghub-links-template.json',
    samplePayload: {
      formatVersion: 1,
      module: 'links',
      links: [
        {
          name: '示例导航站点',
          nameEn: 'Sample Link Site',
          desc: '站点简介说明',
          descEn: 'Short site description',
          url: 'https://example.com',
          iconUrl: 'https://example.com/favicon.ico',
          category: '效率工具',
          categoryEn: 'Productivity',
          status: 1,
        },
      ],
    },
  },
  prompts: {
    module: 'prompts',
    label: '提示词',
    exportUrl: '/api/admin/prompts/export',
    importUrl: '/api/admin/prompts/import',
    arrayKeys: ['prompts', 'items'],
    requiredFields: [
      { key: 'title', label: '标题 (title)' },
      { key: 'category', label: '分类 (category)' },
      { key: 'platform', label: '平台 (platform)' },
      { key: 'imageUrl', altKey: 'imageUrls', label: '封面图/多图 (imageUrl / imageUrls)' },
      { key: 'promptText', label: '正文 (promptText)' },
    ],
    dedupeHint: '优先按 id 匹配，其次按中文标题 title 判重',
    sampleFilename: 'ichenghub-prompts-template.json',
    samplePayload: {
      formatVersion: 1,
      module: 'prompts',
      prompts: [
        {
          title: '极简海报生成提示词',
          titleEn: 'Minimalist Poster Prompt',
          category: '海报设计',
          categoryEn: 'Poster Design',
          platform: 'Gemini',
          platformEn: 'Gemini',
          platformUrl: 'https://gemini.google.com',
          imageUrl: 'https://example.com/cover.jpg',
          imageUrls: [
            'https://example.com/cover.jpg',
            'https://example.com/slide-2.jpg',
          ],
          promptText: '输入完整的中文提示词正文...',
          promptTextEn: 'Enter the full English prompt text (optional)...',
          status: 1,
        },
      ],
    },
  },
  blogs: {
    module: 'blogs',
    label: '博客',
    exportUrl: '/api/admin/blogs/export',
    importUrl: '/api/admin/blogs/import',
    arrayKeys: ['blogs', 'items'],
    requiredFields: [
      { key: 'titleZh', label: '中文标题 (titleZh)' },
      { key: 'titleEn', label: '英文标题 (titleEn)' },
      { key: 'contentZh', label: '中文正文 (contentZh)' },
      { key: 'contentEn', label: '英文正文 (contentEn)' },
    ],
    dedupeHint: '优先按 id 匹配，其次按中文标题 titleZh 判重；兼容单篇博客导出的 summaryZh/summaryEn 字段',
    sampleFilename: 'ichenghub-blogs-template.json',
    samplePayload: {
      formatVersion: 1,
      module: 'blogs',
      blogs: [
        {
          titleZh: '示例文章标题',
          titleEn: 'Sample Blog Post Title',
          excerptZh: '中文摘要简介',
          excerptEn: 'English excerpt summary',
          categoryZh: '技术实践',
          categoryEn: 'Engineering',
          contentZh: '# 中文正文\n\n支持 Markdown 格式。',
          contentEn: '# English Content\n\nSupports Markdown format.',
          status: 0,
        },
      ],
    },
  },
}

export interface ParsedImportPreview {
  items: Record<string, unknown>[]
  totalCount: number
  validCount: number
  invalidErrors: string[]
}

function hasNonEmptyValue(value: unknown): boolean {
  if (typeof value === 'string' && value.trim().length > 0) return true
  if (Array.isArray(value)) {
    return value.some((item) => typeof item === 'string' && item.trim().length > 0)
  }
  return false
}

function hasNonEmptyString(obj: Record<string, unknown>, key: string, altKey?: string): boolean {
  if (hasNonEmptyValue(obj[key])) return true
  if (altKey && hasNonEmptyValue(obj[altKey])) return true
  return false
}

export function parseAdminImportPayload(module: AdminIoModule, payload: unknown): ParsedImportPreview {
  const meta = ADMIN_IO_MODULES[module]
  let rawItems: unknown[] | null = null

  if (Array.isArray(payload)) {
    rawItems = payload
  } else if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>
    for (const key of meta.arrayKeys) {
      if (Array.isArray(obj[key])) {
        rawItems = obj[key] as unknown[]
        break
      }
    }
    if (!rawItems && obj.data && typeof obj.data === 'object' && !Array.isArray(obj.data)) {
      const inner = obj.data as Record<string, unknown>
      if (meta.requiredFields.some((f) => hasNonEmptyString(inner, f.key, f.altKey))) {
        rawItems = [inner]
      }
    }
    if (!rawItems) {
      // 兼容单条对象 JSON
      const looksLikeSingle = meta.requiredFields.some((f) => hasNonEmptyString(obj, f.key, f.altKey))
      if (looksLikeSingle) {
        rawItems = [obj]
      }
    }
  }

  if (!rawItems || rawItems.length === 0) {
    throw new Error(`未在文件中检测到有效的${meta.label}数据，请确认 JSON 格式`)
  }

  const validItems: Record<string, unknown>[] = []
  const invalidErrors: string[] = []

  rawItems.forEach((entry, index) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      invalidErrors.push(`第 ${index + 1} 条：不是合法的对象`)
      return
    }
    const item = entry as Record<string, unknown>
    const missing = meta.requiredFields
      .filter((f) => !hasNonEmptyString(item, f.key, f.altKey))
      .map((f) => f.label)

    if (missing.length > 0) {
      invalidErrors.push(`第 ${index + 1} 条：缺少 ${missing.join('、')}`)
      return
    }
    validItems.push(item)
  })

  return {
    items: validItems,
    totalCount: rawItems.length,
    validCount: validItems.length,
    invalidErrors,
  }
}
