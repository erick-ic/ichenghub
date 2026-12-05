/**
 * Cloudflare Worker: GitHub / Google OAuth 服务端轻量反代
 *
 * 仅白名单转发 NextAuth GitHub / Google Provider 服务端所需的端点及健康检查端点，
 * 并通过 X-Proxy-Secret 校验请求来源，防止被外部滥用。
 */

const ALLOWED_ROUTES = {
  // GitHub OAuth 2.0（保持原有路径 100% 向后兼容）
  'POST:/login/oauth/access_token': 'https://github.com/login/oauth/access_token',
  'GET:/user': 'https://api.github.com/user',
  'GET:/user/emails': 'https://api.github.com/user/emails',
  // Google OIDC（发现文档、token 交换、JWKS 公钥、用户信息）
  'GET:/google/.well-known/openid-configuration': 'https://accounts.google.com/.well-known/openid-configuration',
  'POST:/google/token': 'https://oauth2.googleapis.com/token',
  'GET:/google/oauth2/v3/certs': 'https://www.googleapis.com/oauth2/v3/certs',
  'GET:/google/v1/userinfo': 'https://openidconnect.googleapis.com/v1/userinfo',
};

const HEALTH_PROBES = {
  '/health': 'https://github.com/login/oauth/authorize',
  '/google/health': 'https://accounts.google.com/.well-known/openid-configuration',
};
const FORWARDED_REQUEST_HEADERS = ['accept', 'authorization', 'content-type', 'user-agent'];
const FORWARDED_RESPONSE_HEADERS = ['content-type', 'cache-control', 'etag', 'x-ratelimit-remaining', 'x-ratelimit-reset'];

/**
 * 恒定时间字符串比较，避免密钥校验时序泄露。
 */
function timingSafeEqualString(a, b) {
  const encoder = new TextEncoder();
  const bufA = encoder.encode(a);
  const bufB = encoder.encode(b);
  if (bufA.byteLength !== bufB.byteLength) return false;

  let diff = 0;
  for (let i = 0; i < bufA.byteLength; i += 1) {
    diff |= bufA[i] ^ bufB[i];
  }
  return diff === 0;
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function logEvent(fields) {
  console.log(JSON.stringify({ service: 'github-oauth-proxy', ...fields }));
}

export default {
  async fetch(request, env) {
    const startedAt = Date.now();
    const url = new URL(request.url);
    const method = request.method.toUpperCase();
    const pathname = url.pathname.replace(/\/+$/, '') || '/';

    // 1. 必须配置 PROXY_SECRET，避免反代被公开滥用
    const expectedSecret = typeof env.PROXY_SECRET === 'string' ? env.PROXY_SECRET.trim() : '';
    if (!expectedSecret) {
      logEvent({ level: 'error', event: 'missing_secret', pathname });
      return jsonResponse({ error: 'Proxy secret is not configured' }, 500);
    }

    const providedSecret = request.headers.get('x-proxy-secret') ?? '';
    if (!timingSafeEqualString(providedSecret, expectedSecret)) {
      logEvent({ level: 'warn', event: 'unauthorized', method, pathname });
      return jsonResponse({ error: 'Unauthorized' }, 401);
    }

    // 2. 健康检查端点：探测 Worker -> GitHub / Google 出网连通性
    const healthProbeUrl = HEALTH_PROBES[pathname];
    if (healthProbeUrl && (method === 'GET' || method === 'HEAD')) {
      try {
        const upstream = await fetch(healthProbeUrl, {
          method: 'HEAD',
          redirect: 'manual',
          headers: { 'User-Agent': 'ichenghub-oauth-proxy' },
        });
        const ok = upstream.status > 0 && upstream.status < 500;
        logEvent({
          level: 'info',
          event: 'health_check',
          pathname,
          ok,
          upstreamStatus: upstream.status,
          durationMs: Date.now() - startedAt,
        });
        if (method === 'HEAD') {
          return new Response(null, {
            status: ok ? 200 : 502,
            headers: { 'Cache-Control': 'no-store' },
          });
        }
        return jsonResponse({ ok, upstreamStatus: upstream.status }, ok ? 200 : 502);
      } catch (error) {
        logEvent({
          level: 'error',
          event: 'health_check_failed',
          pathname,
          error: error instanceof Error ? error.name : 'UnknownError',
          durationMs: Date.now() - startedAt,
        });
        return jsonResponse({ ok: false }, 502);
      }
    }

    // 3. 严格白名单路由校验
    const routeKey = `${method}:${pathname}`;
    const targetUrl = ALLOWED_ROUTES[routeKey];
    if (!targetUrl) {
      logEvent({ level: 'warn', event: 'route_not_allowed', method, pathname });
      return jsonResponse({ error: 'Not Found' }, 404);
    }

    // 4. 仅透传必要请求头，绝不将 X-Proxy-Secret 发送给 GitHub
    const upstreamHeaders = new Headers();
    for (const headerName of FORWARDED_REQUEST_HEADERS) {
      const value = request.headers.get(headerName);
      if (value) upstreamHeaders.set(headerName, value);
    }
    if (!upstreamHeaders.has('user-agent')) {
      upstreamHeaders.set('user-agent', 'ichenghub-oauth-proxy');
    }

    try {
      const upstreamResponse = await fetch(`${targetUrl}${url.search}`, {
        method,
        headers: upstreamHeaders,
        body: method === 'POST' ? request.body : undefined,
        redirect: 'manual',
      });

      const responseHeaders = new Headers();
      for (const headerName of FORWARDED_RESPONSE_HEADERS) {
        const value = upstreamResponse.headers.get(headerName);
        if (value) responseHeaders.set(headerName, value);
      }
      responseHeaders.set('Cache-Control', 'no-store');

      logEvent({
        level: 'info',
        event: 'proxy_request',
        route: routeKey,
        status: upstreamResponse.status,
        durationMs: Date.now() - startedAt,
      });

      return new Response(upstreamResponse.body, {
        status: upstreamResponse.status,
        statusText: upstreamResponse.statusText,
        headers: responseHeaders,
      });
    } catch (error) {
      logEvent({
        level: 'error',
        event: 'upstream_fetch_failed',
        route: routeKey,
        error: error instanceof Error ? error.name : 'UnknownError',
        durationMs: Date.now() - startedAt,
      });
      return jsonResponse({ error: 'Upstream OAuth request failed' }, 502);
    }
  },
};
