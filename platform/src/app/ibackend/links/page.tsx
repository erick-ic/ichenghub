import prisma from "@/lib/prisma"
import { LinkTable } from "@/components/admin/LinkTable"

export const dynamic = 'force-dynamic'

export default async function AdminLinksPage({
  searchParams,
}: {
  searchParams: { q?: string }
}) {
  const query = searchParams.q || ''

  const links = await prisma.navLink.findMany({
    orderBy: [
      { sortOrder: 'asc' },
      { createdAt: 'desc' },
    ],
    where: query
      ? {
          OR: [
            { name: { contains: query, mode: 'insensitive' } },
            { desc: { contains: query, mode: 'insensitive' } },
            { category: { contains: query, mode: 'insensitive' } },
          ],
        }
      : undefined,
  })

  const enabledCount = links.filter((l) => l.status === 1).length
  const disabledCount = links.filter((l) => l.status === 0).length

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">导航管理</h1>
          <p className="text-slate-500 mt-1">管理所有导航链接卡片</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
          <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium">
            共 {links.length} 条
          </span>
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700">
            已开启 {enabledCount}
          </span>
          <span className="rounded-full bg-amber-50 px-2.5 py-1 font-medium text-amber-700">
            已关闭 {disabledCount}
          </span>
        </div>
      </div>
      <LinkTable links={links} />
    </div>
  )
}