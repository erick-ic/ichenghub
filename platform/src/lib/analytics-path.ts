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
