// OAuth 出网请求的容错封装：单次超时 + 网络层重试。
// GitHub 从国内服务器访问时会出现间歇性连接超时、TLS 重置，
// 单次抖动会直接让一次登录失败，因此在这里统一做短重试。

const RETRYABLE_NETWORK_CODES = new Set([
  'ECONNRESET',
  'ECONNREFUSED',
  'ETIMEDOUT',
  'EAI_AGAIN',
  'ENOTFOUND',
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_SOCKET',
  'UND_ERR_CLOSED',
])

interface ResilientFetchOptions {
  // 单次请求超时时间，默认 10 秒
  timeoutMs?: number
  // 总尝试次数（含首次），默认 2 次
  attempts?: number
}

// 只有网络层失败才重试；HTTP 4xx/5xx 属于上游明确响应，重试没有意义。
// 自己触发的超时只对幂等请求（GET/HEAD）重试，避免授权码被重复消费。
function isRetryableNetworkError(error: unknown, method: string): boolean {
  if (!(error instanceof Error)) return false

  if (error.name === 'TimeoutError' || error.name === 'AbortError') {
    return method === 'GET' || method === 'HEAD'
  }

  if (error.name === 'TypeError' && error.message === 'fetch failed') {
    const cause = error.cause as { code?: unknown } | undefined
    return typeof cause?.code === 'string' ? RETRYABLE_NETWORK_CODES.has(cause.code) : true
  }

  return false
}

export interface OAuthProxyConfig {
  baseUrl: string
  secret: string | null
}

export type GitHubOAuthProxyConfig = OAuthProxyConfig

const GITHUB_PROXY_ALLOWED_TARGETS = new Set([
  'https://github.com/login/oauth/access_token',
  'https://api.github.com/user',
  'https://api.github.com/user/emails',
])

const GOOGLE_PROXY_TARGET_PATHS: Record<string, string> = {
  'https://accounts.google.com/.well-known/openid-configuration': '/google/.well-known/openid-configuration',
  'https://oauth2.googleapis.com/token': '/google/token',
  'https://www.googleapis.com/oauth2/v3/certs': '/google/oauth2/v3/certs',
  'https://openidconnect.googleapis.com/v1/userinfo': '/google/v1/userinfo',
}

export function getGitHubOAuthProxyConfig(): OAuthProxyConfig | null {
  const rawBase = process.env.GITHUB_OAUTH_PROXY_BASE?.trim()
  if (!rawBase) return null

  const baseUrl = rawBase.replace(/\/+$/, '')
  const secret = process.env.GITHUB_OAUTH_PROXY_SECRET?.trim() || null
  return { baseUrl, secret }
}

// 优先读取独立的 GOOGLE_OAUTH_PROXY_*，未单独配置时自动复用 GITHUB_OAUTH_PROXY_*
export function getGoogleOAuthProxyConfig(): OAuthProxyConfig | null {
  const rawBase = process.env.GOOGLE_OAUTH_PROXY_BASE?.trim() || process.env.GITHUB_OAUTH_PROXY_BASE?.trim()
  if (!rawBase) return null

  const baseUrl = rawBase.replace(/\/+$/, '')
  const secret =
    process.env.GOOGLE_OAUTH_PROXY_SECRET?.trim()
    || process.env.GITHUB_OAUTH_PROXY_SECRET?.trim()
    || null
  return { baseUrl, secret }
}

export function rewriteGitHubOAuthUrl(rawUrl: string, proxyBase: string): string {
  try {
    const parsed = new URL(rawUrl)
    const canonical = `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`
    if (!GITHUB_PROXY_ALLOWED_TARGETS.has(canonical)) return rawUrl
    return `${proxyBase}${parsed.pathname}${parsed.search}`
  } catch {
    return rawUrl
  }
}

export function rewriteGoogleOAuthUrl(rawUrl: string, proxyBase: string): string {
  try {
    const parsed = new URL(rawUrl)
    const canonical = `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`
    const proxyPath = GOOGLE_PROXY_TARGET_PATHS[canonical]
    if (!proxyPath) return rawUrl
    return `${proxyBase}${proxyPath}${parsed.search}`
  } catch {
    return rawUrl
  }
}

export function createResilientFetch({
  timeoutMs = 10_000,
  attempts = 2,
}: ResilientFetchOptions = {}): typeof fetch {
  return async (input, init) => {
    const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase()
    let lastError: unknown

    for (let attempt = 1; attempt <= attempts; attempt += 1) {
      if (init?.signal?.aborted) throw init.signal.reason

      const controller = new AbortController()
      const timer = setTimeout(
        () => controller.abort(new DOMException('OAuth request timeout', 'TimeoutError')),
        timeoutMs
      )
      // 保留调用方自己的取消信号（如框架超时）
      const abortFromCaller = () => controller.abort(init?.signal?.reason)
      init?.signal?.addEventListener('abort', abortFromCaller, { once: true })

      try {
        return await fetch(input, { ...init, signal: controller.signal })
      } catch (error) {
        lastError = error
        if (attempt >= attempts || !isRetryableNetworkError(error, method)) throw error
        await new Promise((resolve) => setTimeout(resolve, attempt * 400))
      } finally {
        clearTimeout(timer)
        init?.signal?.removeEventListener('abort', abortFromCaller)
      }
    }

    throw lastError
  }
}

function createProxiedOAuthFetch(
  getProxyConfig: () => OAuthProxyConfig | null,
  rewriteUrl: (rawUrl: string, proxyBase: string) => string,
  options: ResilientFetchOptions = {},
): typeof fetch {
  const baseFetch = createResilientFetch(options)

  return async (input, init) => {
    const proxy = getProxyConfig()
    if (!proxy) return baseFetch(input, init)

    const rawUrl = typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url
    const rewrittenUrl = rewriteUrl(rawUrl, proxy.baseUrl)
    if (rewrittenUrl === rawUrl) return baseFetch(input, init)

    const headers = new Headers(input instanceof Request ? input.headers : undefined)
    if (init?.headers) {
      new Headers(init.headers).forEach((value, key) => {
        headers.set(key, value)
      })
    }
    if (proxy.secret) {
      headers.set('X-Proxy-Secret', proxy.secret)
    }

    const nextInput = input instanceof Request ? new Request(rewrittenUrl, input) : rewrittenUrl
    return baseFetch(nextInput, { ...init, headers })
  }
}

// 为 GitHub OAuth 请求增加可选的反代路由（如 Cloudflare Workers 自定义域名）。
// 未配置 GITHUB_OAUTH_PROXY_BASE 时自动回退为直连 GitHub。
export function createGitHubOAuthFetch(options: ResilientFetchOptions = {}): typeof fetch {
  return createProxiedOAuthFetch(getGitHubOAuthProxyConfig, rewriteGitHubOAuthUrl, options)
}

// 为 Google OIDC 请求增加可选的反代路由（优先 GOOGLE_OAUTH_PROXY_*，否则复用 GITHUB_OAUTH_PROXY_*）。
export function createGoogleOAuthFetch(options: ResilientFetchOptions = {}): typeof fetch {
  return createProxiedOAuthFetch(getGoogleOAuthProxyConfig, rewriteGoogleOAuthUrl, options)
}
