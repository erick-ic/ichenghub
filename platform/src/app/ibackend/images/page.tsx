import prisma from '@/lib/prisma'
import {
  ImageHealthPanel,
  type EnrichedRef,
  type ImageRowItem,
  type HealthStats,
} from '@/components/admin/ImageHealthPanel'
import {
  listAllImagesWithStatus,
  asImageRefs,
  IMAGE_MODULES,
  isImageModuleKey,
  REPORT_STATUS_OK,
  type AllImageCheckStatus,
  type ImageModuleKey,
  type ImageRef,
  type ReportStatus,
} from '@/lib/image-health'

export const dynamic = 'force-dynamic'

// 'ALL' = 全部图片视图；其余 = 失效报告视图
const STATUS_TABS = ['ALL', 'PENDING', 'FIXED', 'IGNORED'] as const
type StatusTab = (typeof STATUS_TABS)[number]
type ModuleFilter = ImageModuleKey | 'ALL'

export default async function ImageHealthPage({
  searchParams,
}: {
  searchParams: { status?: string; module?: string }
}) {
  const rawStatus = searchParams?.status
  const initialStatusTab: StatusTab = STATUS_TABS.includes(rawStatus as StatusTab)
    ? (rawStatus as StatusTab)
    : 'ALL' // 默认展示全部图片，让用户一眼看到项目里所有图片

  const rawModule = searchParams?.module
  const initialModuleFilter: ModuleFilter =
    rawModule === 'ALL' ? 'ALL' : isImageModuleKey(rawModule) ? rawModule : 'ALL'

  // 并行拉取全量报告与全量图片清单（客户端即时切换标签与模块，无路由卡顿）
  const [allReports, allImagesRaw] = await Promise.all([
    prisma.brokenImageReport.findMany({ orderBy: [{ lastSeenAt: 'desc' }] }),
    listAllImagesWithStatus(),
  ])

  const stats: HealthStats = {
    totalImages: allImagesRaw.length,
    ok: allReports.filter((r) => r.status === REPORT_STATUS_OK).length,
    pending: allReports.filter((r) => r.status === 'PENDING').length,
    broken: allReports.filter((r) => r.status === 'PENDING' && r.lastCheckStatus === 'broken').length,
    suspicious: allReports.filter(
      (r) => r.status === 'PENDING' && r.lastCheckStatus === 'suspicious'
    ).length,
    unconfirmed: allReports.filter((r) => r.status === 'PENDING' && r.lastCheckStatus === null)
      .length,
    fixed: allReports.filter((r) => r.status === 'FIXED').length,
    ignored: allReports.filter((r) => r.status === 'IGNORED').length,
  }

  const actionableReports = allReports.filter((r) => r.status !== REPORT_STATUS_OK)
  const reportByUrl = new Map(allReports.map((r) => [r.imageUrl, r] as const))

  // 收集全部引用，按模块批量取标题
  const refsToEnrich: ImageRef[] = []
  for (const r of actionableReports) refsToEnrich.push(...asImageRefs(r.refs))
  for (const img of allImagesRaw) refsToEnrich.push(...img.refs)

  const titleMap = new Map<string, string>() // key: `${module}:${recordId}`
  const byModule = new Map<ImageModuleKey, string[]>()
  for (const ref of refsToEnrich) {
    const list = byModule.get(ref.module) ?? []
    list.push(ref.recordId)
    byModule.set(ref.module, list)
  }
  for (const [module, ids] of byModule) {
    const titles = await IMAGE_MODULES[module].fetchTitles(Array.from(new Set(ids)))
    for (const [id, title] of Object.entries(titles)) {
      titleMap.set(`${module}:${id}`, title)
    }
  }

  const enrich = (ref: ImageRef): EnrichedRef => {
    const cfg = IMAGE_MODULES[ref.module]
    return {
      module: ref.module,
      moduleLabel: cfg.label,
      recordId: ref.recordId,
      title: titleMap.get(`${ref.module}:${ref.recordId}`) ?? '(已删除)',
      editHref: cfg.editHref(ref.recordId),
      viewHref: cfg.viewHref(ref.recordId),
    }
  }

  const allImages: ImageRowItem[] = allImagesRaw.map((img) => {
    const report = reportByUrl.get(img.url)
    return {
      key: img.url,
      url: img.url,
      refs: img.refs.map(enrich),
      checkStatus: img.checkStatus,
      reportId: img.reportId,
      reportStatus: img.reportStatus,
      source: report?.source ?? null,
      checkedAt: img.checkedAt,
      lastSeenAt: report?.lastSeenAt.toISOString() ?? null,
      reportCount: img.reportCount,
    }
  })

  const reportItems: ImageRowItem[] = actionableReports.map((r) => {
    let checkStatus: AllImageCheckStatus = 'ok'
    if (r.status === 'PENDING') {
      if (r.lastCheckStatus === 'broken') checkStatus = 'broken'
      else if (r.lastCheckStatus === 'suspicious') checkStatus = 'suspicious'
      else checkStatus = 'unchecked'
    }
    return {
      key: r.imageUrl,
      url: r.imageUrl,
      refs: asImageRefs(r.refs).map(enrich),
      checkStatus,
      reportId: r.id,
      reportStatus: r.status as ReportStatus,
      source: r.source,
      checkedAt: r.checkedAt?.toISOString() ?? null,
      lastSeenAt: r.lastSeenAt.toISOString(),
      reportCount: r.reportCount,
    }
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">图片体检</h1>
        <p className="mt-1 text-slate-500">
          集中管理项目所有图片（提示词 / 工具 / 导航），查看链接与状态，一键全局替换，无需逐条查找
        </p>
      </div>
      <ImageHealthPanel
        allImages={allImages}
        reportItems={reportItems}
        stats={stats}
        initialStatusTab={initialStatusTab}
        initialModuleFilter={initialModuleFilter}
      />
    </div>
  )
}
