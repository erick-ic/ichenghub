import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { ADMIN_SESSION_COOKIE, verifyAdminSessionToken } from '@/lib/admin-session'
import { buildExportFilename, formatBeijingIsoString } from '@/lib/time'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const headers = { 'Cache-Control': 'no-store' }
  if (!(await verifyAdminSessionToken(request.cookies.get(ADMIN_SESSION_COOKIE)?.value))) {
    return NextResponse.json({ error: '登录已过期，请重新登录后台后导出' }, { status: 401, headers })
  }

  try {
    const blogs = await prisma.blog.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }, { id: 'asc' }],
    })
    const now = new Date()
    const generatedAt = formatBeijingIsoString(now)
    const filename = buildExportFilename('blogs', now)
    const body = JSON.stringify(
      {
        formatVersion: 1,
        module: 'blogs',
        generatedAt,
        count: blogs.length,
        blogs,
      },
      null,
      2
    )

    return new NextResponse(body, {
      headers: {
        ...headers,
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    })
  } catch (error) {
    console.error('[blogs] Export failed:', error)
    return NextResponse.json({ error: '导出失败，请稍后重试' }, { status: 500, headers })
  }
}
