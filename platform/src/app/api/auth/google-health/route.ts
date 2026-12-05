import { NextResponse } from 'next/server';
import { recordApiError, recordFailed, recordSuccess } from '@/app/actions/metricsActions';
import { createResilientFetch, getGoogleOAuthProxyConfig } from '@/lib/oauth-fetch';

export const dynamic = 'force-dynamic';

const GOOGLE_OIDC_DISCOVERY = 'https://accounts.google.com/.well-known/openid-configuration';
// 走 Cloudflare Worker 自定义域名时冷启动或跨海抖动可能达 3~5 秒，单次超时设为 6.5 秒避免误拦截。
const googleCheck = createResilientFetch({ timeoutMs: 6500, attempts: 2 });

// OAuth 跳转前的服务端链路可用性检查（探测 ECS -> 反代/Google OIDC 是否可达）。
export async function GET() {
  const proxy = getGoogleOAuthProxyConfig();
  const targetUrl = proxy ? `${proxy.baseUrl}/google/health` : GOOGLE_OIDC_DISCOVERY;
  const headers: Record<string, string> = {};
  if (proxy?.secret) {
    headers['X-Proxy-Secret'] = proxy.secret;
  }

  try {
    const response = await googleCheck(targetUrl, {
      method: 'HEAD',
      cache: 'no-store',
      headers,
    });

    const available = proxy ? response.ok : response.status > 0 && response.status < 500;
    if (!available) {
      throw new Error(`Google OAuth preflight returned ${response.status}`);
    }

    recordSuccess();

    return NextResponse.json(
      { available: true },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.warn('[auth] Google OAuth preflight failed:', error);
    recordFailed();

    const cause = error instanceof Error && error.cause && typeof error.cause === 'object'
      ? error.cause as { code?: unknown }
      : null;
    await recordApiError({
      message: 'Google OAuth 服务暂时不可达',
      status: 503,
      path: '/api/auth/google-health',
      method: 'GET',
      detail: JSON.stringify({
        type: error instanceof Error ? error.name : 'UnknownError',
        code: typeof cause?.code === 'string' ? cause.code : undefined,
      }),
    });
    return NextResponse.json(
      { available: false },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
