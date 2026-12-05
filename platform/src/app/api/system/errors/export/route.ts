import { NextRequest, NextResponse } from 'next/server'
import { getRecentErrors } from '@/app/actions/metricsActions'
import { ADMIN_SESSION_COOKIE, verifyAdminSessionToken } from '@/lib/admin-session'
import { buildExportFilename, formatBeijingIsoString } from '@/lib/time'

export const dynamic = 'force-dynamic'

// 中间件显式放行 /api，后台专属的错误日志导出必须在路由内校验 admin_session
export async function GET(request: NextRequest) {
  const headers = { 'Cache-Control': 'no-store' }
  if (!await verifyAdminSessionToken(request.cookies.get(ADMIN_SESSION_COOKIE)?.value)) {
    return NextResponse.json({ error: '登录已过期，请重新登录后台后导出' }, { status: 401, headers })
  }

  const errors = await getRecentErrors(50)
  const now = new Date()
  const filename = buildExportFilename('error-logs', now)
  const body = JSON.stringify({
    formatVersion: 1,
    module: 'error-logs',
    generatedAt: formatBeijingIsoString(now),
    count: errors.length,
    errors,
  }, null, 2)

  return new NextResponse(body, {
    status: 200,
    headers: {
      ...headers,
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  })
}
