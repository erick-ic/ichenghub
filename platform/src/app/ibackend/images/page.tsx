import prisma from '@/lib/prisma'
import {
  ImageHealthPanel,
  type EnrichedRef,
  type HealthItem,
  type HealthStats,
  type ModuleFilterOption,
  type AllImageItemView,
} from '@/components/admin/ImageHealthPanel'
import {
  collectAllImageUrls,
  listAllImagesWithStatus,
  asImageRefs,
  IMAGE_MODULES,
  IMAGE_MODULE_META,
  isImageModuleKey,
  REPORT_STATUS_OK,
  type ImageModuleKey,
  type ImageRef,
  type AllImageItem,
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
  const statusTab: StatusTab = STATUS_TABS.includes(rawStatus as StatusTab)
    ? (rawStatus as StatusTab)
    : 'ALL' // 默认展示全部图片，让用户一眼看到项目里所有图片

  const rawModule = searchParams?.module
  const moduleFilter: ModuleFilter =
    rawModule === 'ALL' ? 'ALL' : isImageModuleKey(rawModule) ? rawModule : 'ALL'

  const isAllView = statusTab === 'ALL'

  // 并行拉取：全部报告、统计、（全部图片视图时）全量图片清单
  const [allReports, stats, allImagesRaw] = await Promise.all([
    prisma.brokenImageReport.findMany({ orderBy: [{ lastSeenAt: 'desc' }] }),
    (async () => {
      const [totalImages, ok, pending, broken, suspicious, unconfirmed, fixed, ignored] =
        await Promise.all([
          collectAllImageUrls().then((list) => list.length),
          prisma.brokenImageReport.count({ where: { status: REPORT_STATUS_OK } }),
          prisma.brokenImageReport.count({ where: { status: 'PENDING' } }),
          prisma.brokenImageReport.count({
            where: { status: 'PENDING', lastCheckStatus: 'broken' },
          }),
          prisma.brokenImageReport.count({
            where: { status: 'PENDING', lastCheckStatus: 'suspicious' },
          }),
          prisma.brokenImageReport.count({
            where: { status: 'PENDING', lastCheckStatus: null },
          }),
          prisma.brokenImageReport.count({ where: { status: 'FIXED' } }),
          prisma.brokenImageReport.count({ where: { status: 'IGNORED' } }),
        ])
      return { totalImages, ok, pending, broken, suspicious, unconfirmed, fixed, ignored }
    })(),
    isAllView ? listAllImagesWithStatus() : Promise.resolve([] as AllImageItem[]),
  ])

  // 模块过滤：保留包含目标模块引用的项
  const hasModule = (refs: ImageRef[], mod: ModuleFilter) =>
    mod === 'ALL' || refs.some((ref) => ref.module === mod)

  const filteredReports = allReports.filter((r) =>
    hasModule(asImageRefs(r.refs), moduleFilter)
  )
  const tabReports = isAllView ? [] : filteredReports.filter((r) => r.status === statusTab)

  const filteredImages = isAllView
    ? allImagesRaw.filter((img) => hasModule(img.refs, moduleFilter))
    : []

  // 收集当前视图需要展示标题的全部引用，按模块批量取标题
  const refsToEnrich: ImageRef[] = []
  for (const r of tabReports) refsToEnrich.push(...asImageRefs(r.refs))
  for (const img of filteredImages) refsToEnrich.push(...img.refs)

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

  const items: HealthItem[] = tabReports.map((r) => ({
    id: r.id,
    imageUrl: r.imageUrl,
    refs: asImageRefs(r.refs).map(enrich),
    source: r.source,
    lastCheckStatus: r.lastCheckStatus,
    status: r.status,
    reportCount: r.reportCount,
    firstSeenAt: r.firstSeenAt.toISOString(),
    lastSeenAt: r.lastSeenAt.toISOString(),
    checkedAt: r.checkedAt?.toISOString() ?? null,
    resolvedAt: r.resolvedAt?.toISOString() ?? null,
  }))

  const allImages: AllImageItemView[] = filteredImages.map((img) => ({
    url: img.url,
    refs: img.refs.map(enrich),
    checkStatus: img.checkStatus,
    reportStatus: img.reportStatus,
    checkedAt: img.checkedAt,
    reportCount: img.reportCount,
  }))

  // 模块过滤选项：
  // - 全部图片视图：按各模块的图片总数计数
  // - 报告视图：按「当前标签页状态」的报告数计数，保证模块数字与列表、顶部标签一致
  const statusReports = isAllView ? [] : allReports.filter((r) => r.status === statusTab)
  const countByModule = (list: { refs: ImageRef[] }[], mod: ImageModuleKey) =>
    list.filter((x) => x.refs.some((ref) => ref.module === mod)).length

  const moduleOptions: ModuleFilterOption[] = [
    {
      key: 'ALL',
      label: '全部模块',
      count: isAllView ? allImagesRaw.length : statusReports.length,
    },
    ...(Object.keys(IMAGE_MODULE_META) as ImageModuleKey[]).map((module) => ({
      key: module,
      label: IMAGE_MODULE_META[module].label,
      count: isAllView
        ? countByModule(allImagesRaw, module)
        : statusReports.filter((r) => asImageRefs(r.refs).some((ref) => ref.module === module)).length,
    })),
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">图片体检</h1>
        <p className="mt-1 text-slate-500">
          集中管理项目所有图片（提示词 / 工具 / 导航），查看链接与状态，一键全局替换，无需逐条查找
        </p>
      </div>
      <ImageHealthPanel
        items={items}
        allImages={allImages}
        stats={stats}
        statusTab={statusTab}
        moduleFilter={moduleFilter}
        moduleOptions={moduleOptions}
      />
    </div>
  )
}
