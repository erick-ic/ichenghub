import { NextResponse } from 'next/server'
import { recordSuccess, recordFailed, recordApiError } from '@/app/actions/metricsActions'

function sanitizeText(text: string, maxLen = 600): string {
  return text
    .replace(/([?&](?:access_token|refresh_token|id_token|client_secret|secret|token|code|key|password)=)[^&\s"'`]+/gi, '$1[REDACTED]')
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, '$1[REDACTED]')
    .trim()
    .slice(0, maxLen)
}

function extractRequestMeta(req: Request | undefined) {
  let path = ''
  let query = ''
  if (typeof req?.url === 'string') {
    try {
      const parsed = new URL(req.url)
      path = parsed.pathname
      if (parsed.search) {
        query = sanitizeText(parsed.search, 200)
      }
    } catch {
      path = ''
    }
  }
  const method = (req as { method?: string } | undefined)?.method ?? ''
  const rawUa = typeof req?.headers?.get === 'function' ? req.headers.get('user-agent') || '' : ''
  const ua = rawUa ? rawUa.slice(0, 160) : ''
  return { path, query, method, ua }
}

export function withMetrics<T extends (...args: any[]) => Promise<NextResponse>>(handler: T): T {
  return (async function (this: unknown, ...args: Parameters<T>) {
    const startedAt = Date.now()
    const req = args?.[0] as Request | undefined
    const { path, query, method, ua } = extractRequestMeta(req)
    let status = 500
    try {
      const res = await handler.apply(this, args as any)
      const durationMs = Date.now() - startedAt
      status = res?.status ?? 200
      if (status >= 200 && status < 400) {
        recordSuccess()
      } else if (status >= 500) {
        recordFailed()
        const text = await res.clone().text().catch(() => '')
        recordApiError({
          message: `API ${status}`,
          status,
          path,
          method,
          durationMs,
          detail: {
            durationMs,
            ...(query ? { query } : {}),
            ...(ua ? { ua } : {}),
            ...(text ? { response: sanitizeText(text) } : {}),
          },
        }).catch(() => {})
      } else if (status >= 400 && status !== 401) {
        // 4xx 客户端错误不计入服务端健康失败率；跳过常规 401 未登录探测，仅记录其余 4xx 便于排查
        const text = await res.clone().text().catch(() => '')
        recordApiError({
          message: `API ${status}`,
          status,
          path,
          method,
          durationMs,
          detail: {
            durationMs,
            ...(query ? { query } : {}),
            ...(ua ? { ua } : {}),
            ...(text ? { response: sanitizeText(text) } : {}),
          },
        }).catch(() => {})
      }
      return res
    } catch (err) {
      const durationMs = Date.now() - startedAt
      recordFailed()
      const errMsg = err instanceof Error ? sanitizeText(err.message, 300) : sanitizeText(String(err), 300)
      const errStack = err instanceof Error && err.stack ? sanitizeText(err.stack, 1200) : undefined
      recordApiError({
        message: errMsg || 'Unhandled API Exception',
        status,
        path,
        method,
        durationMs,
        detail: {
          durationMs,
          ...(query ? { query } : {}),
          ...(ua ? { ua } : {}),
          error: errMsg,
          ...(errStack ? { stack: errStack } : {}),
        },
      }).catch(() => {})
      throw err
    }
  }) as T
}
