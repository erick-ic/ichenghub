import { Prisma } from '@prisma/client'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import prisma from '@/lib/prisma'
import UserManagement, { AdminDeletedUserRow, AdminUserRow } from '@/components/admin/UserManagement'
import { ADMIN_SESSION_COOKIE, verifyAdminSessionToken } from '@/lib/admin-session'

export const dynamic = 'force-dynamic'

const PAGE_SIZE = 20

type SearchParams = {
  tab?: string
  q?: string
  provider?: string
  sort?: string
  page?: string
}

function parseArchivedProviders(
  value: Prisma.JsonValue,
): Array<{ provider: string; providerAccountId: string; email: string | null }> {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const record = item as Record<string, unknown>
    if (typeof record.provider !== 'string') return []
    return [{
      provider: record.provider,
      providerAccountId: typeof record.providerAccountId === 'string' ? record.providerAccountId : '',
      email: typeof record.email === 'string' ? record.email : null,
    }]
  })
}

export default async function UsersPage({ searchParams }: { searchParams: SearchParams }) {
  if (!await verifyAdminSessionToken(cookies().get(ADMIN_SESSION_COOKIE)?.value)) {
    redirect('/ibackendlogin')
  }

  const tab = searchParams.tab === 'deleted' ? 'deleted' : 'active'
  const query = (searchParams.q || '').trim().slice(0, 100)
  const provider = (searchParams.provider || 'all').slice(0, 50)
  const sort = ['created_desc', 'created_asc', 'active_desc'].includes(searchParams.sort || '')
    ? searchParams.sort!
    : 'created_desc'
  const requestedPage = Math.max(1, Number.parseInt(searchParams.page || '1', 10) || 1)
  const where: Prisma.UserWhereInput = {
    ...(query ? { OR: [
      { id: { contains: query, mode: 'insensitive' } },
      { name: { contains: query, mode: 'insensitive' } },
      { email: { contains: query, mode: 'insensitive' } },
      { accounts: { some: { providerEmail: { contains: query, mode: 'insensitive' } } } },
    ] } : {}),
    ...(provider !== 'all' ? { accounts: { some: { provider } } } : {}),
  }

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
  const now = new Date()
  const [totalUsers, newUsers, activeGroups, activeSessions, totalDeletedUsers, providerRows] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { createdAt: { gte: sevenDaysAgo } } }),
    prisma.analyticsLog.groupBy({ by: ['userId'], where: { userId: { not: null }, timestamp: { gte: sevenDaysAgo } } }),
    prisma.session.count({ where: { expires: { gt: now } } }),
    prisma.deletedUserArchive.count(),
    prisma.account.findMany({ select: { provider: true }, distinct: ['provider'], orderBy: { provider: 'asc' } }),
  ])

  if (tab === 'deleted') {
    const deletedWhere: Prisma.DeletedUserArchiveWhereInput = query
      ? {
          OR: [
            { name: { contains: query, mode: 'insensitive' } },
            { email: { contains: query, mode: 'insensitive' } },
            { originalUserId: { contains: query, mode: 'insensitive' } },
          ],
        }
      : {}
    const filteredDeletedCount = await prisma.deletedUserArchive.count({ where: deletedWhere })
    const totalPages = Math.max(1, Math.ceil(filteredDeletedCount / PAGE_SIZE))
    const page = Math.min(requestedPage, totalPages)
    const skip = (page - 1) * PAGE_SIZE
    const archives = await prisma.deletedUserArchive.findMany({
      where: deletedWhere,
      orderBy: { deletedAt: 'desc' },
      skip,
      take: PAGE_SIZE,
    })

    const deletedRows: AdminDeletedUserRow[] = archives.map((item) => ({
      id: item.id,
      originalUserId: item.originalUserId,
      name: item.name,
      email: item.email,
      image: item.image,
      providers: parseArchivedProviders(item.providers),
      favoriteCount: item.favoriteCount,
      submissionCount: item.submissionCount,
      activityCount: item.activityCount,
      reason: item.reason,
      mergedIntoUserId: item.mergedIntoUserId,
      userCreatedAt: item.userCreatedAt.toISOString(),
      deletedAt: item.deletedAt.toISOString(),
    }))

    return <UserManagement
      tab="deleted"
      users={[]}
      deletedUsers={deletedRows}
      stats={{ totalUsers, newUsers, activeUsers: activeGroups.length, activeSessions, totalDeletedUsers }}
      providers={providerRows.map((item) => item.provider)}
      pagination={{ page, total: filteredDeletedCount, totalPages }}
      filters={{ query, provider, sort }}
    />
  }

  const filteredCount = await prisma.user.count({ where })

  const totalPages = Math.max(1, Math.ceil(filteredCount / PAGE_SIZE))
  const page = Math.min(requestedPage, totalPages)
  const skip = (page - 1) * PAGE_SIZE
  let orderedIds: string[]

  if (sort === 'active_desc') {
    const pattern = `%${query}%`
    const result = await prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT u."id" FROM "User" u
      LEFT JOIN "AnalyticsLog" l ON l."userId" = u."id"
      WHERE (${query === ''} OR u."id" ILIKE ${pattern} OR COALESCE(u."name", '') ILIKE ${pattern} OR COALESCE(u."email", '') ILIKE ${pattern} OR EXISTS (
        SELECT 1 FROM "Account" aq WHERE aq."userId" = u."id" AND COALESCE(aq."providerEmail", '') ILIKE ${pattern}
      ))
      AND (${provider === 'all'} OR EXISTS (
        SELECT 1 FROM "Account" a WHERE a."userId" = u."id" AND a."provider" = ${provider}
      ))
      GROUP BY u."id", u."createdAt"
      ORDER BY MAX(l."timestamp") DESC NULLS LAST, u."createdAt" DESC
      LIMIT ${PAGE_SIZE} OFFSET ${skip}
    `)
    orderedIds = result.map((item) => item.id)
  } else {
    const result = await prisma.user.findMany({
      where,
      select: { id: true },
      orderBy: { createdAt: sort === 'created_asc' ? 'asc' : 'desc' },
      skip,
      take: PAGE_SIZE,
    })
    orderedIds = result.map((item) => item.id)
  }

  const users = orderedIds.length ? await prisma.user.findMany({
    where: { id: { in: orderedIds } },
    include: {
      accounts: { select: { provider: true, providerAccountId: true, providerEmail: true } },
      sessions: { where: { expires: { gt: now } }, select: { expires: true }, orderBy: { expires: 'desc' } },
      analyticsLogs: {
        select: { id: true, actionType: true, resourceType: true, path: true, timestamp: true },
        orderBy: { timestamp: 'desc' },
        take: 8,
      },
      toolSubmissions: {
        select: { id: true, name: true, status: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
        take: 5,
      },
      toolDemands: {
        select: { id: true, title: true, status: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
        take: 5,
      },
      _count: { select: { promptFavorites: true, blogFavorites: true, toolSubmissions: true, toolDemands: true } },
    },
  }) : []

  const userMap = new Map(users.map((user) => [user.id, user]))
  const rows: AdminUserRow[] = orderedIds.flatMap((id) => {
    const user = userMap.get(id)
    if (!user) return []
    return [{
      id: user.id,
      name: user.name,
      email: user.email,
      image: user.image,
      createdAt: user.createdAt.toISOString(),
      providers: user.accounts.map((account) => ({
        provider: account.provider,
        providerAccountId: account.providerAccountId,
        email: account.providerEmail,
      })),
      favoriteCount: user._count.promptFavorites + user._count.blogFavorites,
      promptFavoriteCount: user._count.promptFavorites,
      blogFavoriteCount: user._count.blogFavorites,
      submissionCount: user._count.toolSubmissions + user._count.toolDemands,
      toolSubmissionCount: user._count.toolSubmissions,
      toolDemandCount: user._count.toolDemands,
      activeSessionCount: user.sessions.length,
      sessionExpiresAt: user.sessions[0]?.expires.toISOString() || null,
      lastActiveAt: user.analyticsLogs[0]?.timestamp.toISOString() || null,
      recentActivities: user.analyticsLogs.map((log) => ({ ...log, timestamp: log.timestamp.toISOString() })),
      recentSubmissions: [
        ...user.toolSubmissions.map((item) => ({ id: item.id, type: 'TOOL' as const, title: item.name, status: item.status, createdAt: item.createdAt.toISOString() })),
        ...user.toolDemands.map((item) => ({ id: item.id, type: 'DEMAND' as const, title: item.title, status: item.status, createdAt: item.createdAt.toISOString() })),
      ].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5),
    }]
  })

  return <UserManagement
    tab="active"
    users={rows}
    deletedUsers={[]}
    stats={{ totalUsers, newUsers, activeUsers: activeGroups.length, activeSessions, totalDeletedUsers }}
    providers={providerRows.map((item) => item.provider)}
    pagination={{ page, total: filteredCount, totalPages }}
    filters={{ query, provider, sort }}
  />
}
