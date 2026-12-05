import prisma from "@/lib/prisma"
import { ToolTable } from "@/components/admin/ToolTable"

export const dynamic = 'force-dynamic'

export default async function AdminToolsPage({
  searchParams,
}: {
  searchParams: { q?: string }
}) {
  const query = searchParams.q || ''

  const tools = await prisma.toolCard.findMany({
    orderBy: [
      { sortOrder: 'asc' },
      { createdAt: 'desc' },
    ],
    where: query
      ? {
          OR: [
            { name: { contains: query, mode: 'insensitive' } },
            { desc: { contains: query, mode: 'insensitive' } },
          ],
        }
      : undefined,
  })

  const enabledCount = tools.filter((t) => t.status === 1).length
  const featuredEnabledCount = tools.filter((t) => t.status === 1 && t.isFeatured).length

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">工具管理</h1>
          <p className="text-slate-500 mt-1">
            管理所有工具卡片：已开启工具展示在「工具分类」页，设为精选的工具展示在首页
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
          <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium">
            共 {tools.length} 款
          </span>
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700">
            已开启 {enabledCount}
          </span>
          <span className="rounded-full bg-amber-50 px-2.5 py-1 font-medium text-amber-700">
            首页精选 {featuredEnabledCount}
          </span>
        </div>
      </div>
      <ToolTable tools={tools} />
    </div>
  )
}