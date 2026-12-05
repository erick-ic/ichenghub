const LOCALE_PREFIX_REGEX = /^\/(zh|en)(?=\/|$|[?#])/
const NON_LOCALIZED_PREFIX_REGEX = /^\/(ibackend|ibackendlogin|api)(?=\/|$|[?#])/

/**
 * 规范化行为日志的页面路径：
 * 去除非根路径末尾多余的斜杠，使 `/zh` 与 `/zh/`、`/en` 与 `/en/` 等归为一类。
 */
export function normalizeAnalyticsPath(rawPath: string | null | undefined): string {
  const trimmed = (rawPath || '').trim()
  if (!trimmed) return ''

  const suffixIndex = trimmed.search(/[?#]/)
  const pathname = suffixIndex >= 0 ? trimmed.slice(0, suffixIndex) : trimmed
  const suffix = suffixIndex >= 0 ? trimmed.slice(suffixIndex) : ''

  const normalizedPathname = pathname.replace(/\/+$/, '') || '/'
  return `${normalizedPathname}${suffix}`
}

/**
 * 从路径中提取语言前缀（zh / en），未命中返回 null。
 */
export function extractLocaleFromPath(rawPath: string | null | undefined): 'zh' | 'en' | null {
  const normalized = normalizeAnalyticsPath(rawPath)
  if (!normalized) return null
  const match = normalized.match(LOCALE_PREFIX_REGEX)
  return match ? (match[1] as 'zh' | 'en') : null
}

/**
 * 为前台埋点路径补齐语言前缀（已有语言前缀或后台/API 路由保持原样）。
 */
export function ensureLocaleAnalyticsPath(
  rawPath: string | null | undefined,
  locale: string | null | undefined,
): string {
  const normalized = normalizeAnalyticsPath(rawPath)
  if (!normalized) return ''
  if (LOCALE_PREFIX_REGEX.test(normalized) || NON_LOCALIZED_PREFIX_REGEX.test(normalized)) {
    return normalized
  }
  if (locale !== 'zh' && locale !== 'en') {
    return normalized
  }

  const suffixIndex = normalized.search(/[?#]/)
  const pathname = suffixIndex >= 0 ? normalized.slice(0, suffixIndex) : normalized
  const suffix = suffixIndex >= 0 ? normalized.slice(suffixIndex) : ''
  const prefixedPathname = pathname === '/' ? `/${locale}` : `/${locale}${pathname.startsWith('/') ? pathname : `/${pathname}`}`
  return `${prefixedPathname}${suffix}`
}
