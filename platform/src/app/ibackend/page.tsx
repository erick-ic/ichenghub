import Link from "next/link"
import prisma from "@/lib/prisma"
import { getSystemMetrics, summarizeErrorLogs } from "@/app/actions/metricsActions"
import { getBeijingDayKey } from "@/lib/time"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  Layers,
  Users,
  Clock,
  FileEdit,
  Plus,
  BarChart3,
  Wrench,
  Link2,
  Lightbulb,
  BookOpen,
  ArrowUpRight,
} from "lucide-react"
import { SystemStatusCard } from "@/components/SystemStatusCard"
import {
  WorkspacePendingTabs,
  PendingSubmissionItem,
  DraftBlogItem,
  InactiveAssetItem,
} from "@/components/admin/WorkspacePendingTabs"

export const dynamic = 'force-dynamic'

export default async function AdminDashboard() {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000)

  const [
    publishedTools,
    inactiveToolsCount,
    publishedLinks,
    inactiveLinksCount,
    publishedPrompts,
    inactivePromptsCount,
    publishedBlogs,
    draftBlogsCount,
    totalUsers,
    newUsers7d,
    pendingToolCount,
    pendingDemandCount,
    pendingToolRows,
    pendingDemandRows,
    draftBlogRows,
    inactiveToolRows,
    inactiveLinkRows,
    inactivePromptRows,
    systemMetrics,
  ] = await Promise.all([
    prisma.toolCard.count({ where: { status: 1 } }),
    prisma.toolCard.count({ where: { status: 0 } }),
    prisma.navLink.count({ where: { status: 1 } }),
    prisma.navLink.count({ where: { status: 0 } }),
    prisma.prompt.count({ where: { status: 1 } }),
    prisma.prompt.count({ where: { status: 0 } }),
    prisma.blog.count({ where: { status: 1 } }),
    prisma.blog.count({ where: { status: 0 } }),
    prisma.user.count(),
    prisma.user.count({ where: { createdAt: { gte: sevenDaysAgo } } }),
    prisma.toolSubmission.count({ where: { status: 'PENDING' } }),
    prisma.toolDemand.count({ where: { status: 'PENDING' } }),
    prisma.toolSubmission.findMany({
      where: { status: 'PENDING' },
      orderBy: { createdAt: 'desc' },
      take: 6,
      select: { id: true, name: true, description: true, createdAt: true },
    }),
    prisma.toolDemand.findMany({
      where: { status: 'PENDING' },
      orderBy: { createdAt: 'desc' },
      take: 6,
      select: { id: true, title: true, detail: true, createdAt: true },
    }),
    prisma.blog.findMany({
      where: { status: 0 },
      orderBy: { updatedAt: 'desc' },
      take: 6,
      select: { id: true, titleZh: true, categoryZh: true, updatedAt: true },
    }),
    prisma.toolCard.findMany({
      where: { status: 0 },
      orderBy: { createdAt: 'desc' },
      take: 4,
      select: { id: true, name: true, category: true, createdAt: true },
    }),
    prisma.navLink.findMany({
      where: { status: 0 },
      orderBy: { createdAt: 'desc' },
      take: 4,
      select: { id: true, name: true, category: true, createdAt: true },
    }),
    prisma.prompt.findMany({
      where: { status: 0 },
      orderBy: { createdAt: 'desc' },
      take: 4,
      select: { id: true, title: true, category: true, createdAt: true },
    }),
    getSystemMetrics(),
  ])

  const totalPublished = publishedTools + publishedLinks + publishedPrompts + publishedBlogs
  const totalPendingSubmissions = pendingToolCount + pendingDemandCount
  const totalInactiveAssets = inactiveToolsCount + inactiveLinksCount + inactivePromptsCount
  const totalDraftsAndInactive = draftBlogsCount + totalInactiveAssets

  const pendingSubmissions: PendingSubmissionItem[] = [
    ...pendingToolRows.map((row) => ({
      id: row.id,
      kind: 'TOOL' as const,
      title: row.name,
      subtitle: row.description,
      createdAtMs: row.createdAt.getTime(),
      createdAtLabel: getBeijingDayKey(row.createdAt),
    })),
    ...pendingDemandRows.map((row) => ({
      id: row.id,
      kind: 'DEMAND' as const,
      title: row.title,
      subtitle: row.detail,
      createdAtMs: row.createdAt.getTime(),
      createdAtLabel: getBeijingDayKey(row.createdAt),
    })),
  ]
    .sort((a, b) => b.createdAtMs - a.createdAtMs)
    .slice(0, 6)
    .map(({ createdAtMs: _unused, ...rest }) => rest)

  const draftBlogs: DraftBlogItem[] = draftBlogRows.map((row) => ({
    id: row.id,
    title: row.titleZh,
    category: row.categoryZh,
    updatedAtLabel: getBeijingDayKey(row.updatedAt),
  }))

  const inactiveAssets: InactiveAssetItem[] = [
    ...inactiveToolRows.map((row) => ({
      id: row.id,
      kind: 'TOOL' as const,
      title: row.name,
      category: row.category,
      createdAtMs: row.createdAt.getTime(),
      createdAtLabel: getBeijingDayKey(row.createdAt),
    })),
    ...inactiveLinkRows.map((row) => ({
      id: row.id,
      kind: 'LINK' as const,
      title: row.name,
      category: row.category,
      createdAtMs: row.createdAt.getTime(),
      createdAtLabel: getBeijingDayKey(row.createdAt),
    })),
    ...inactivePromptRows.map((row) => ({
      id: row.id,
      kind: 'PROMPT' as const,
      title: row.title,
      category: row.category,
      createdAtMs: row.createdAt.getTime(),
      createdAtLabel: getBeijingDayKey(row.createdAt),
    })),
  ]
    .sort((a, b) => b.createdAtMs - a.createdAtMs)
    .slice(0, 6)
    .map(({ createdAtMs: _unused, ...rest }) => rest)

  const errorSummary = summarizeErrorLogs((systemMetrics as any)?.errorLogs)

  const moduleLinks = [
    {
      label: '工具管理',
      published: publishedTools,
      pending: inactiveToolsCount,
      pendingLabel: '未启用',
      href: '/ibackend/tools',
      icon: Wrench,
      iconTone: 'bg-red-50 text-[#e52129]',
      barColor: 'bg-[#e52129]',
    },
    {
      label: '导航管理',
      published: publishedLinks,
      pending: inactiveLinksCount,
      pendingLabel: '未启用',
      href: '/ibackend/links',
      icon: Link2,
      iconTone: 'bg-zinc-100 text-zinc-700',
      barColor: 'bg-zinc-700',
    },
    {
      label: '提示词管理',
      published: publishedPrompts,
      pending: inactivePromptsCount,
      pendingLabel: '未启用',
      href: '/ibackend/prompts',
      icon: Lightbulb,
      iconTone: 'bg-amber-50 text-amber-600',
      barColor: 'bg-amber-500',
    },
    {
      label: '博客管理',
      published: publishedBlogs,
      pending: draftBlogsCount,
      pendingLabel: '草稿',
      href: '/ibackend/blogs',
      icon: BookOpen,
      iconTone: 'bg-emerald-50 text-emerald-600',
      barColor: 'bg-emerald-500',
    },
  ]

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">控制面板</h1>
          <p className="mt-1 text-slate-500">站长工作台 · 处理待办事项与管理核心资产</p>
        </div>
        <Button variant="outline" size="sm" asChild className="self-start sm:self-auto">
          <Link href="/ibackend/dashboard">
            <BarChart3 className="mr-2 h-4 w-4 text-[#e52129]" />
            进入数据看板
          </Link>
        </Button>
      </div>

      {/* 顶部 4 张核心概览卡 */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Card className="h-full min-w-0 border border-slate-100 bg-white shadow-sm transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-[#e52129]/20 hover:shadow-xl">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-4 pb-2 sm:p-5 sm:pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">已上线内容</CardTitle>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <Layers className="h-4 w-4" />
            </span>
          </CardHeader>
          <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
            <div className="text-2xl font-bold tabular-nums text-slate-900 sm:text-3xl">
              {totalPublished.toLocaleString('zh-CN')}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500">
              <Link href="/ibackend/tools" className="transition-colors hover:text-[#e52129] hover:underline">
                工具 {publishedTools}
              </Link>
              <span className="text-slate-300">·</span>
              <Link href="/ibackend/links" className="transition-colors hover:text-[#e52129] hover:underline">
                导航 {publishedLinks}
              </Link>
              <span className="text-slate-300">·</span>
              <Link href="/ibackend/prompts" className="transition-colors hover:text-[#e52129] hover:underline">
                提示词 {publishedPrompts}
              </Link>
              <span className="text-slate-300">·</span>
              <Link href="/ibackend/blogs" className="transition-colors hover:text-[#e52129] hover:underline">
                博客 {publishedBlogs}
              </Link>
            </div>
          </CardContent>
        </Card>

        <Link href="/ibackend/users" className="block min-w-0">
          <Card className="h-full min-w-0 border border-slate-100 bg-white shadow-sm transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-[#e52129]/20 hover:shadow-xl">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 p-4 pb-2 sm:p-5 sm:pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">注册用户</CardTitle>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-100 text-zinc-700">
                <Users className="h-4 w-4" />
              </span>
            </CardHeader>
            <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
              <div className="text-2xl font-bold tabular-nums text-slate-900 sm:text-3xl">
                {totalUsers.toLocaleString('zh-CN')}
              </div>
              <p className={`mt-2 text-xs font-medium ${newUsers7d > 0 ? 'text-red-600' : 'text-slate-400'}`}>
                近 7 天新增 +{newUsers7d}
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/ibackend/submissions" className="block min-w-0">
          <Card
            className={`h-full min-w-0 border bg-white shadow-sm transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-xl ${
              totalPendingSubmissions > 0
                ? 'border-amber-200 hover:border-amber-300'
                : 'border-slate-100 hover:border-[#e52129]/20'
            }`}
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 p-4 pb-2 sm:p-5 sm:pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">待审核提交</CardTitle>
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                  totalPendingSubmissions > 0
                    ? 'bg-amber-50 text-amber-600'
                    : 'bg-emerald-50 text-emerald-600'
                }`}
              >
                <Clock className="h-4 w-4" />
              </span>
            </CardHeader>
            <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
              <div
                className={`text-2xl font-bold tabular-nums sm:text-3xl ${
                  totalPendingSubmissions > 0 ? 'text-amber-600' : 'text-slate-900'
                }`}
              >
                {totalPendingSubmissions}
              </div>
              <p className="mt-2 truncate text-xs text-slate-500">
                {totalPendingSubmissions > 0
                  ? `推荐 ${pendingToolCount} · 心愿 ${pendingDemandCount}`
                  : '队列已清零'}
              </p>
            </CardContent>
          </Card>
        </Link>

        <Card className="h-full min-w-0 border border-slate-100 bg-white shadow-sm transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-[#e52129]/20 hover:shadow-xl">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-4 pb-2 sm:p-5 sm:pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">草稿与未启用</CardTitle>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
              <FileEdit className="h-4 w-4" />
            </span>
          </CardHeader>
          <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
            <div className="text-2xl font-bold tabular-nums text-slate-900 sm:text-3xl">
              {totalDraftsAndInactive}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500">
              <Link href="/ibackend/blogs" className="transition-colors hover:text-[#e52129] hover:underline">
                博客草稿 {draftBlogsCount}
              </Link>
              <span className="text-slate-300">·</span>
              <Link href="/ibackend/tools" className="transition-colors hover:text-[#e52129] hover:underline">
                未启用资源 {totalInactiveAssets}
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 主工作区：同一行左右卡片严格等高对齐 */}
      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-3">
        {/* 第一行左：待处理工作台 */}
        <div className="min-w-0 lg:col-span-2">
          <WorkspacePendingTabs
            pendingSubmissions={pendingSubmissions}
            draftBlogs={draftBlogs}
            inactiveAssets={inactiveAssets}
            totalPendingSubmissions={totalPendingSubmissions}
            totalDraftBlogs={draftBlogsCount}
            totalInactiveAssets={totalInactiveAssets}
          />
        </div>

        {/* 第一行右：快捷操作 */}
        <Card className="flex h-full min-w-0 flex-col border border-slate-100 bg-white shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">快捷操作</CardTitle>
            <CardDescription>直达高频发布与管理流程</CardDescription>
          </CardHeader>
          <CardContent className="grid flex-1 grid-cols-2 gap-3 pt-0">
            <Link
              href="/ibackend/tools?create=1"
              className="group flex flex-col justify-between gap-3 rounded-xl border border-slate-100 bg-gradient-to-br from-white via-slate-50/60 to-red-50/40 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-red-200 hover:bg-white hover:shadow-md"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-[#e52129] ring-1 ring-red-100/80 transition-transform duration-200 group-hover:scale-105">
                  <Wrench className="h-4 w-4" />
                </span>
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/80 text-slate-400 ring-1 ring-slate-200/70 transition-colors group-hover:bg-red-50 group-hover:text-[#e52129] group-hover:ring-red-200">
                  <Plus className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900">添加工具</div>
                <p className="mt-1 truncate text-xs text-slate-500">收录 AI 工具与产品</p>
              </div>
            </Link>

            <Link
              href="/ibackend/links"
              className="group flex flex-col justify-between gap-3 rounded-xl border border-slate-100 bg-gradient-to-br from-white via-slate-50/60 to-zinc-100/40 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-zinc-300 hover:bg-white hover:shadow-md"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-zinc-100 text-zinc-700 ring-1 ring-zinc-200/80 transition-transform duration-200 group-hover:scale-105">
                  <Link2 className="h-4 w-4" />
                </span>
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/80 text-slate-400 ring-1 ring-slate-200/70 transition-colors group-hover:bg-zinc-100 group-hover:text-zinc-900 group-hover:ring-zinc-300">
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900">管理导航</div>
                <p className="mt-1 truncate text-xs text-slate-500">维护常用站点与分类</p>
              </div>
            </Link>

            <Link
              href="/ibackend/prompts?create=1"
              className="group flex flex-col justify-between gap-3 rounded-xl border border-slate-100 bg-gradient-to-br from-white via-slate-50/60 to-amber-50/40 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-200 hover:bg-white hover:shadow-md"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-100/80 transition-transform duration-200 group-hover:scale-105">
                  <Lightbulb className="h-4 w-4" />
                </span>
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/80 text-slate-400 ring-1 ring-slate-200/70 transition-colors group-hover:bg-amber-50 group-hover:text-amber-600 group-hover:ring-amber-200">
                  <Plus className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900">发布提示词</div>
                <p className="mt-1 truncate text-xs text-slate-500">新增模板与效果示例</p>
              </div>
            </Link>

            <Link
              href="/ibackend/blogs?create=1"
              className="group flex flex-col justify-between gap-3 rounded-xl border border-slate-100 bg-gradient-to-br from-white via-slate-50/60 to-emerald-50/40 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-200 hover:bg-white hover:shadow-md"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100/80 transition-transform duration-200 group-hover:scale-105">
                  <BookOpen className="h-4 w-4" />
                </span>
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/80 text-slate-400 ring-1 ring-slate-200/70 transition-colors group-hover:bg-emerald-50 group-hover:text-emerald-600 group-hover:ring-emerald-200">
                  <Plus className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900">创作文章</div>
                <p className="mt-1 truncate text-xs text-slate-500">撰写双语博客内容</p>
              </div>
            </Link>
          </CardContent>
        </Card>

        {/* 第二行左：内容资产分布矩阵 */}
        <Card className="flex h-full min-w-0 flex-col border border-slate-100 bg-white shadow-sm lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">内容资产分布</CardTitle>
            <CardDescription>各模块已上线与待发布占比，点击卡片直达管理页</CardDescription>
          </CardHeader>
          <CardContent className="grid flex-1 grid-cols-1 gap-3.5 pt-0 sm:grid-cols-2">
            {moduleLinks.map(({ label, published, pending, pendingLabel, href, icon: Icon, iconTone, barColor }) => {
              const total = published + pending
              const ratio = total > 0 ? Math.round((published / total) * 100) : 100
              return (
                <Link
                  key={href}
                  href={href}
                  className="group flex flex-col justify-between rounded-xl border border-slate-100 bg-slate-50/60 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-200 hover:bg-white hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconTone}`}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <div>
                        <div className="text-sm font-semibold text-slate-900">{label}</div>
                        <div className="mt-0.5 text-xs text-slate-400">
                          {pending > 0 ? `${pendingLabel} ${pending} 项` : '全部已上线'}
                        </div>
                      </div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-slate-300 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-slate-600" />
                  </div>

                  <div className="mt-4">
                    <div className="flex items-baseline justify-between">
                      <div className="flex items-baseline gap-1">
                        <span className="text-2xl font-bold tabular-nums text-slate-900">{published}</span>
                        <span className="text-xs text-slate-400">/ 共 {total} 项</span>
                      </div>
                      <span className="text-xs font-medium tabular-nums text-slate-500">{ratio}% 在线</span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/70">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                        style={{ width: `${ratio}%` }}
                      />
                    </div>
                  </div>
                </Link>
              )
            })}
          </CardContent>
        </Card>

        {/* 第二行右：系统状态 */}
        <Card className="flex h-full min-w-0 flex-col border border-slate-100 bg-white shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">系统状态</CardTitle>
            <CardDescription>24 小时接口健康度与近 7 天错误日志</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col pt-0">
            <SystemStatusCard
              apiSuccess={systemMetrics?.apiSuccess ?? 0}
              apiFailed={systemMetrics?.apiFailed ?? 0}
              aiErrors={systemMetrics?.aiErrors ?? 0}
              rawErrorCount={errorSummary.total7d}
              recent24hErrorCount={errorSummary.recent24h}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
