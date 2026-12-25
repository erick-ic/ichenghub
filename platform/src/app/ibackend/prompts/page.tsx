import prisma from '@/lib/prisma'
import { PromptTable } from '@/components/admin/PromptTable'
import { asImageRefs } from '@/lib/image-health'

export const dynamic = 'force-dynamic'

export default async function PromptsPage({
  searchParams,
}: {
  searchParams: { q?: string; edit?: string }
}) {
  const query = searchParams?.q || ''

  const [prompts, brokenReports] = await Promise.all([
    prisma.prompt.findMany({
      where: query
        ? {
            OR: [
              { title: { contains: query, mode: 'insensitive' } },
              { titleEn: { contains: query, mode: 'insensitive' } },
              { category: { contains: query, mode: 'insensitive' } },
              { categoryEn: { contains: query, mode: 'insensitive' } },
              { promptText: { contains: query, mode: 'insensitive' } },
              { promptTextEn: { contains: query, mode: 'insensitive' } },
            ],
          }
        : {},
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    }),
    prisma.brokenImageReport.findMany({
      where: { status: 'PENDING' },
      select: { refs: true },
    }),
  ])

  const brokenPromptIds = new Set<string>()
  let pendingPromptBrokenCount = 0
  for (const r of brokenReports) {
    const promptRefs = asImageRefs(r.refs).filter((ref) => ref.module === 'prompt')
    if (promptRefs.length > 0) pendingPromptBrokenCount++
    for (const ref of promptRefs) brokenPromptIds.add(ref.recordId)
  }

  const publishedCount = prompts.filter((p) => p.status === 1).length
  const draftCount = prompts.filter((p) => p.status === 0).length

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">提示词管理</h1>
          <p className="text-slate-500 mt-1">管理所有提示词 · 推荐排序直接控制前台「推荐」视图的展示顺序</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
          <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium">
            共 {prompts.length} 条
          </span>
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700">
            已发布 {publishedCount}
          </span>
          <span className="rounded-full bg-amber-50 px-2.5 py-1 font-medium text-amber-700">
            草稿 {draftCount}
          </span>
        </div>
      </div>
      <PromptTable
        prompts={prompts}
        brokenPromptIds={Array.from(brokenPromptIds)}
        pendingBrokenCount={pendingPromptBrokenCount}
      />
    </div>
  )
}
