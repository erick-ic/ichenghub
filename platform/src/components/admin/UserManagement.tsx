'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useDebouncedCallback } from 'use-debounce'
import { Activity, Bookmark, CalendarDays, ChevronLeft, ChevronRight, Clock3, FileText, LogIn, LogOut, Search, Send, Users, X } from 'lucide-react'
import { GitHubIcon, GiteeIcon, GoogleIcon } from '@/components/auth/OAuthProviderIcons'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { getAnalyticsActionLabel } from '@/lib/analytics-labels'
import { revokeUserSessions } from '@/app/actions/userActions'
import { AdminSelect } from '@/components/admin/AdminSelect'
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock'
import { useEscapeKey } from '@/hooks/useEscapeKey'

export interface AdminProviderBinding {
  provider: string
  providerAccountId: string
  email: string | null
}

export interface AdminUserRow {
  id: string
  name: string | null
  email: string | null
  image: string | null
  createdAt: string
  providers: AdminProviderBinding[]
  favoriteCount: number
  promptFavoriteCount: number
  blogFavoriteCount: number
  submissionCount: number
  toolSubmissionCount: number
  toolDemandCount: number
  activeSessionCount: number
  sessionExpiresAt: string | null
  lastActiveAt: string | null
  recentActivities: Array<{ id: string; actionType: string; resourceType: string; path: string; timestamp: string }>
  recentSubmissions: Array<{ id: string; type: 'TOOL' | 'DEMAND'; title: string; status: string; createdAt: string }>
}

export interface AdminDeletedUserRow {
  id: string
  originalUserId: string
  name: string | null
  email: string | null
  image: string | null
  providers: AdminProviderBinding[]
  favoriteCount: number
  submissionCount: number
  activityCount: number
  reason: string
  mergedIntoUserId: string | null
  userCreatedAt: string
  deletedAt: string
}

interface Props {
  tab: 'active' | 'deleted'
  users: AdminUserRow[]
  deletedUsers: AdminDeletedUserRow[]
  stats: { totalUsers: number; newUsers: number; activeUsers: number; activeSessions: number; totalDeletedUsers: number }
  providers: string[]
  pagination: { page: number; total: number; totalPages: number }
  filters: { query: string; provider: string; sort: string }
}

function formatDate(value: string | null) {
  if (!value) return '暂无记录'
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Shanghai',
  }).format(new Date(value))
}

function providerLabel(provider: string) {
  return provider === 'github' ? 'GitHub' : provider.charAt(0).toUpperCase() + provider.slice(1)
}

export default function UserManagement({ tab, users, deletedUsers, stats, providers, pagination, filters }: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [selectedUser, setSelectedUser] = useState<AdminUserRow | null>(null)
  const [selectedDeletedUser, setSelectedDeletedUser] = useState<AdminDeletedUserRow | null>(null)
  const [searchValue, setSearchValue] = useState(filters.query)

  useEffect(() => {
    setSearchValue(filters.query)
  }, [filters.query])
  const hasOpenDrawer = selectedUser !== null || selectedDeletedUser !== null
  useBodyScrollLock(hasOpenDrawer)
  useEscapeKey(hasOpenDrawer, () => {
    setSelectedUser(null)
    setSelectedDeletedUser(null)
  })

  const updateParams = (updates: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString())
    Object.entries(updates).forEach(([key, value]) => {
      if (!value || (key === 'provider' && value === 'all')) params.delete(key)
      else params.set(key, value)
    })
    router.replace(`${pathname}${params.size ? `?${params.toString()}` : ''}`, { scroll: false })
  }

  const handleSearch = useDebouncedCallback((value: string) => {
    updateParams({ q: value.trim() || null, page: null })
  }, 350)

  const cards = [
    { label: '用户总数', value: stats.totalUsers, icon: Users, tone: 'bg-slate-100 text-slate-700' },
    { label: '近 7 天新增', value: stats.newUsers, icon: CalendarDays, tone: 'bg-zinc-100 text-zinc-700' },
    { label: '近 7 天活跃', value: stats.activeUsers, icon: Activity, tone: 'bg-emerald-50 text-emerald-700' },
    { label: '有效会话', value: stats.activeSessions, icon: LogIn, tone: 'bg-red-50 text-[#e52129]' },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">用户管理</h1>
        <p className="mt-1 text-slate-500">查看注册用户、账号来源及站内行为概况</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {cards.map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className="min-w-0 rounded-xl border border-slate-100 bg-white p-4 shadow-sm transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-[#e52129]/20 hover:shadow-xl sm:p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0"><p className="truncate text-xs text-slate-500 sm:text-sm">{label}</p><p className="mt-1.5 break-all text-xl font-bold tabular-nums sm:mt-2 sm:text-2xl">{value}</p></div>
              <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg sm:h-10 sm:w-10 ${tone}`}><Icon className="h-4 w-4 sm:h-5 sm:w-5" /></div>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => updateParams({ tab: null, page: null })}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
            tab === 'active'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          <span>活跃用户</span>
          <span className={`rounded-full px-1.5 py-0.5 text-xs tabular-nums ${tab === 'active' ? 'bg-white/15 text-white' : 'bg-slate-100 text-slate-600'}`}>
            {stats.totalUsers}
          </span>
        </button>
        <button
          type="button"
          onClick={() => updateParams({ tab: 'deleted', page: null, provider: null, sort: null })}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
            tab === 'deleted'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          <span>已注销归档</span>
          <span className={`rounded-full px-1.5 py-0.5 text-xs tabular-nums ${tab === 'deleted' ? 'bg-white/15 text-white' : 'bg-slate-100 text-slate-600'}`}>
            {stats.totalDeletedUsers}
          </span>
        </button>
      </div>

      <div className="rounded-xl border border-slate-100 bg-white p-4 shadow-sm transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-[#e52129]/20 hover:shadow-xl">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1 lg:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={searchValue}
              onChange={(event) => {
                setSearchValue(event.target.value)
                handleSearch(event.target.value)
              }}
              placeholder={tab === 'deleted' ? '搜索昵称、邮箱或原用户 ID...' : '搜索昵称、邮箱或用户 ID...'}
              className="pl-9 pr-8"
            />
            {searchValue && (
              <button
                type="button"
                onClick={() => {
                  setSearchValue('')
                  handleSearch.cancel()
                  updateParams({ q: null, page: null })
                }}
                aria-label="清空搜索"
                className="absolute right-2.5 top-1/2 z-10 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          {tab === 'active' && (
            <>
              <FilterSelect value={filters.provider} onChange={(value) => updateParams({ provider: value, page: null })}>
                <option value="all">全部登录方式</option>
                {providers.map((item) => <option key={item} value={item}>{providerLabel(item)}</option>)}
              </FilterSelect>
              <FilterSelect value={filters.sort} onChange={(value) => updateParams({ sort: value, page: null })}>
                <option value="created_desc">注册时间：从新到旧</option>
                <option value="created_asc">注册时间：从旧到新</option>
                <option value="active_desc">最近活跃优先</option>
              </FilterSelect>
            </>
          )}
        </div>
      </div>

      <div className="max-sm:overflow-visible max-sm:border-0 max-sm:bg-transparent max-sm:shadow-none sm:overflow-hidden sm:rounded-xl sm:border sm:border-slate-100 sm:bg-white sm:shadow-sm sm:transition-all sm:duration-300 sm:ease-out sm:hover:-translate-y-0.5 sm:hover:border-[#e52129]/20 sm:hover:shadow-xl">
        <div className="overflow-x-auto max-sm:overflow-visible">
          {tab === 'deleted' ? (
            <Table className="admin-card-table admin-deleted-users-table">
              <TableHeader><TableRow className="bg-slate-50/80">
                <TableHead>原用户信息</TableHead><TableHead>原绑定平台</TableHead><TableHead>归档原因</TableHead>
                <TableHead className="text-center">收藏 / 提交 / 足迹</TableHead><TableHead>原注册时间</TableHead><TableHead>注销时间</TableHead><TableHead className="text-right">操作</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {deletedUsers.length === 0 ? (
                  <TableRow><TableCell colSpan={7} className="h-40 text-center text-slate-400">暂无已注销用户归档</TableCell></TableRow>
                ) : deletedUsers.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <UserIdentity user={{ name: item.name, email: item.email, image: item.image }} subText={`原 ID：${item.originalUserId}`} />
                    </TableCell>
                    <TableCell>
                      <ProviderIconList providers={item.providers} primaryEmail={item.email} />
                    </TableCell>
                    <TableCell>
                      {item.reason === 'MERGED' ? (
                        <Badge variant="outline" className="border-zinc-200 bg-zinc-100 text-zinc-700 font-normal">合并归档</Badge>
                      ) : (
                        <Badge variant="outline" className="border-red-200 bg-red-50 text-red-700 font-normal">主动注销</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-center text-sm tabular-nums text-slate-600">
                      {item.favoriteCount} / {item.submissionCount} / {item.activityCount}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm text-slate-600">{formatDate(item.userCreatedAt)}</TableCell>
                    <TableCell className="whitespace-nowrap text-sm text-slate-600">{formatDate(item.deletedAt)}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="outline" size="sm" onClick={() => setSelectedDeletedUser(item)}>查看详情</Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
          <Table className="admin-card-table admin-users-table">
            <TableHeader><TableRow className="bg-slate-50/80">
              <TableHead>用户</TableHead><TableHead>登录方式</TableHead><TableHead className="text-center">收藏</TableHead>
              <TableHead className="text-center">提交</TableHead><TableHead>最近活跃</TableHead><TableHead>注册时间</TableHead><TableHead className="text-right">操作</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {users.length === 0 ? <TableRow><TableCell colSpan={7} className="h-40 text-center text-slate-400">暂无匹配用户</TableCell></TableRow> : users.map((user) => (
                <TableRow key={user.id}>
                  <TableCell><UserIdentity user={user} subText={`ID：${user.id}`} /></TableCell>
                  <TableCell>
                    <ProviderIconList providers={user.providers} primaryEmail={user.email} />
                  </TableCell>
                  <TableCell className="text-center tabular-nums">{user.favoriteCount}</TableCell>
                  <TableCell className="text-center tabular-nums">{user.submissionCount}</TableCell>
                  <TableCell className="whitespace-nowrap text-sm text-slate-600">{formatDate(user.lastActiveAt)}</TableCell>
                  <TableCell className="whitespace-nowrap text-sm text-slate-600">{formatDate(user.createdAt)}</TableCell>
                  <TableCell className="text-right"><Button variant="outline" size="sm" onClick={() => setSelectedUser(user)}>查看详情</Button></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          )}
        </div>
        <div className="flex flex-col gap-3 px-1 pt-4 text-sm sm:flex-row sm:items-center sm:justify-between sm:border-t sm:px-4 sm:py-3">
          <p className="text-slate-500">共 {pagination.total} 条记录，第 {pagination.page}/{pagination.totalPages} 页</p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={pagination.page <= 1} onClick={() => updateParams({ page: String(pagination.page - 1) })}><ChevronLeft className="mr-1 h-4 w-4" />上一页</Button>
            <Button variant="outline" size="sm" disabled={pagination.page >= pagination.totalPages} onClick={() => updateParams({ page: String(pagination.page + 1) })}>下一页<ChevronRight className="ml-1 h-4 w-4" /></Button>
          </div>
        </div>
      </div>

      {selectedUser && (
        <UserDrawer
          user={selectedUser}
          onClose={() => setSelectedUser(null)}
          onSessionsRevoked={() => {
            setSelectedUser((prev) => prev ? { ...prev, activeSessionCount: 0, sessionExpiresAt: null } : null)
            router.refresh()
          }}
        />
      )}

      {selectedDeletedUser && (
        <DeletedUserDrawer
          item={selectedDeletedUser}
          onClose={() => setSelectedDeletedUser(null)}
        />
      )}
    </div>
  )
}

function FilterSelect({ value, onChange, children }: { value: string; onChange: (value: string) => void; children: React.ReactNode }) {
  return <AdminSelect value={value} onChange={(event) => onChange(event.target.value)} wrapperClassName="w-full lg:w-auto">{children}</AdminSelect>
}

function ProviderGlyph({ provider, className = 'h-3.5 w-3.5 shrink-0' }: { provider: string; className?: string }) {
  if (provider === 'google') return <GoogleIcon className={className} />
  if (provider === 'github') return <GitHubIcon className={`${className} text-slate-800`} />
  if (provider === 'gitee') return <GiteeIcon className={className} />
  return <span className="text-[11px] font-semibold text-slate-600">{providerLabel(provider).charAt(0)}</span>
}

function ProviderIconList({
  providers,
  primaryEmail = null,
}: {
  providers: AdminProviderBinding[]
  primaryEmail?: string | null
}) {
  if (providers.length === 0) {
    return <span className="text-xs text-slate-400">无绑定平台</span>
  }

  const singleProviderFallback = providers.length === 1 ? primaryEmail : null

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {providers.map(({ provider, providerAccountId, email }, idx) => {
        const displayEmail = email || singleProviderFallback
        const label = providerLabel(provider)
        return (
          <span
            key={`${provider}-${providerAccountId}-${idx}`}
            title={displayEmail ? `${label} · ${displayEmail}` : label}
            aria-label={label}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200/80 bg-slate-50/80"
          >
            <ProviderGlyph provider={provider} className="h-4 w-4 shrink-0" />
          </span>
        )
      })}
    </div>
  )
}

function ProviderEmailList({
  providers,
  primaryEmail = null,
  detailed = false,
}: {
  providers: AdminProviderBinding[]
  primaryEmail?: string | null
  detailed?: boolean
}) {
  if (providers.length === 0) {
    return (
      <div className="flex flex-col items-start gap-1">
        <span className="text-xs text-slate-400">无绑定平台</span>
        {primaryEmail && (
          <span className="max-w-[290px] truncate text-[11px] text-slate-500" title={`主邮箱：${primaryEmail}`}>
            主邮箱：{primaryEmail}
          </span>
        )}
      </div>
    )
  }

  const singleProviderFallback = providers.length === 1 ? primaryEmail : null
  // 历史多平台记录可能尚未逐平台记录 providerEmail；此时补充展示账号主邮箱，避免误以为邮箱丢失
  const showPrimaryEmailHint = providers.length > 1 && Boolean(primaryEmail) && providers.every((p) => !p.email)

  return (
    <div className={detailed ? 'space-y-2' : 'flex flex-col items-start gap-1.5'}>
      {providers.map(({ provider, providerAccountId, email }, idx) => {
        const displayEmail = email || singleProviderFallback
        return (
          <div
            key={`${provider}-${providerAccountId}-${idx}`}
            className={
              detailed
                ? 'flex items-center justify-between gap-3 rounded-lg border border-slate-200/80 bg-white px-3 py-2 text-xs'
                : 'inline-flex max-w-[290px] items-center gap-2 rounded-lg border border-slate-200/80 bg-slate-50/80 px-2.5 py-1 text-xs'
            }
          >
            <span className="inline-flex shrink-0 items-center gap-1.5 font-medium text-slate-700">
              <ProviderGlyph provider={provider} />
              <span>{providerLabel(provider)}</span>
            </span>
            {!detailed && <span className="h-3 w-px shrink-0 bg-slate-200" aria-hidden="true" />}
            <span
              className={`truncate ${displayEmail ? 'text-slate-600' : 'text-slate-400'}`}
              title={displayEmail || '未记录邮箱'}
            >
              {displayEmail || '未记录邮箱'}
            </span>
          </div>
        )
      })}
      {showPrimaryEmailHint && primaryEmail && (
        <span
          className="max-w-[290px] truncate pl-0.5 text-[11px] text-slate-400"
          title={`原账号主邮箱：${primaryEmail}`}
        >
          主邮箱：{primaryEmail}
        </span>
      )}
    </div>
  )
}

function UserIdentity({
  user,
  large = false,
  subText,
}: {
  user: Pick<AdminUserRow, 'name' | 'email' | 'image'>
  large?: boolean
  subText?: string
}) {
  const size = large ? 'h-14 w-14 text-xl' : 'h-9 w-9 text-sm'
  const secondary = subText ?? (user.email || '未提供邮箱')
  return <div className="flex min-w-0 items-center gap-3 sm:min-w-[180px]">
    {user.image ? (
      // OAuth 头像来源会随登录渠道扩展，保留原始远程地址，避免限制到单一图片域名。
      // eslint-disable-next-line @next/next/no-img-element
      <img src={user.image} alt="" className={`${size} rounded-full object-cover ring-1 ring-slate-200`} />
    ) : <div className={`flex ${size} items-center justify-center rounded-full bg-slate-100 font-semibold text-slate-500`}>{(user.name || user.email || '?').charAt(0).toUpperCase()}</div>}
    <div className="min-w-0">
      <p className={`${large ? 'text-lg' : ''} truncate font-semibold text-slate-900`}>{user.name || '未设置昵称'}</p>
      <p className="truncate text-xs text-slate-400" title={secondary}>{secondary}</p>
    </div>
  </div>
}

function UserDrawer({ user, onClose, onSessionsRevoked }: { user: AdminUserRow; onClose: () => void; onSessionsRevoked: () => void }) {
  const [confirmRevoke, setConfirmRevoke] = useState(false)
  const [revoking, setRevoking] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const handleRevoke = async () => {
    setRevoking(true)
    setFeedback(null)
    try {
      const res = await revokeUserSessions(user.id)
      if (res.success) {
        setFeedback({ type: 'success', text: `已注销 ${res.revokedCount ?? 0} 个活跃会话` })
        setConfirmRevoke(false)
        onSessionsRevoked()
      } else {
        setFeedback({ type: 'error', text: res.error || '操作失败' })
      }
    } catch (error) {
      setFeedback({ type: 'error', text: error instanceof Error ? error.message : '操作失败' })
    } finally {
      setRevoking(false)
    }
  }

  return createPortal(<div className="fixed inset-0 z-[200]" role="dialog" aria-modal="true" aria-labelledby="user-detail-title">
    <button
      type="button"
      disabled={revoking}
      className="absolute inset-0 bg-slate-950/35 backdrop-blur-md"
      onClick={() => { if (!revoking) onClose() }}
      aria-label="关闭详情"
    />
    <aside className="absolute inset-y-0 right-0 flex h-dvh w-full max-w-xl flex-col overflow-hidden border-l border-white/80 bg-white/90 shadow-2xl backdrop-blur-2xl backdrop-saturate-150 animate-in slide-in-from-right duration-300">
      <div className="z-10 flex shrink-0 items-center justify-between gap-3 border-b border-slate-200/70 bg-white/40 px-4 py-4 sm:px-6">
        <div className="min-w-0"><h2 id="user-detail-title" className="text-lg font-semibold">用户详情</h2><p className="mt-0.5 truncate text-xs text-slate-400" title={user.id}>ID：{user.id}</p></div>
        <Button variant="ghost" size="sm" disabled={revoking} onClick={() => { if (!revoking) onClose() }} aria-label="关闭"><X className="h-5 w-5" /></Button>
      </div>
      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6">
        <section className="rounded-xl bg-slate-50 p-4">
          <UserIdentity user={user} large subText={`ID：${user.id}`} />
          <div className="mt-3">
            <ProviderEmailList providers={user.providers} primaryEmail={user.email} detailed />
          </div>
        </section>
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Metric label="提示词收藏" value={user.promptFavoriteCount} icon={Bookmark} /><Metric label="博客收藏" value={user.blogFavoriteCount} icon={Bookmark} />
          <Metric label="工具推荐" value={user.toolSubmissionCount} icon={Send} /><Metric label="需求许愿" value={user.toolDemandCount} icon={FileText} />
        </section>
        <Section title="账号与会话">
          <div className="divide-y rounded-xl border text-sm">
            <Info label="注册时间" value={formatDate(user.createdAt)} />
            <Info label="最近活跃" value={formatDate(user.lastActiveAt)} />
            <Info label="有效会话" value={`${user.activeSessionCount} 个`} />
            <Info label="会话最晚过期" value={formatDate(user.sessionExpiresAt)} />
          </div>
          {user.activeSessionCount > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-100 bg-red-50/50 px-4 py-3 text-sm">
              <span className="text-slate-600">需要让该用户立即重新登录？</span>
              {confirmRevoke ? (
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="destructive" onClick={handleRevoke} disabled={revoking}>
                    {revoking ? '处理中...' : '确认强制下线'}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setConfirmRevoke(false)} disabled={revoking}>
                    取消
                  </Button>
                </div>
              ) : (
                <Button size="sm" variant="outline" className="border-red-200 text-red-600 hover:bg-red-50" onClick={() => setConfirmRevoke(true)}>
                  <LogOut className="mr-1.5 h-3.5 w-3.5" />
                  强制下线
                </Button>
              )}
            </div>
          )}
          {feedback && (
            <p className={`text-xs font-medium ${feedback.type === 'success' ? 'text-emerald-600' : 'text-red-600'}`}>
              {feedback.text}
            </p>
          )}
        </Section>
        <Section title="最近行为">
          <div className="min-w-0 space-y-2">
            {user.recentActivities.length ? user.recentActivities.map((item) => (
              <div key={item.id} className="admin-list-row flex min-w-0 items-start gap-3 overflow-hidden rounded-lg border p-3">
                <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <div className="min-w-0 flex-1 overflow-hidden">
                  <div className="flex min-w-0 flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                    <p className="min-w-0 truncate text-sm font-medium">{getAnalyticsActionLabel(item.actionType, item.resourceType)}</p>
                    <time className="shrink-0 whitespace-nowrap text-xs text-slate-400">{formatDate(item.timestamp)}</time>
                  </div>
                  <p className="mt-1 line-clamp-2 break-all text-xs leading-5 text-slate-400" title={item.path || '未记录路径'}>
                    {item.path || '未记录路径'}
                  </p>
                </div>
              </div>
            )) : <Empty text="暂无行为记录" />}
          </div>
        </Section>
        <Section title="最近提交"><div className="space-y-2">{user.recentSubmissions.length ? user.recentSubmissions.map((item) => <div key={`${item.type}-${item.id}`} className="admin-list-row flex items-center justify-between gap-3 rounded-lg border p-3"><div className="min-w-0"><p className="truncate text-sm font-medium">{item.title}</p><p className="mt-1 text-xs text-slate-400">{item.type === 'TOOL' ? '工具推荐' : '需求许愿'} · {formatDate(item.createdAt)}</p></div><Badge variant="outline">{item.status}</Badge></div>) : <Empty text="暂无提交记录" />}</div></Section>
      </div>
    </aside>
  </div>, document.body)
}

function DeletedUserDrawer({ item, onClose }: { item: AdminDeletedUserRow; onClose: () => void }) {
  const isMerged = item.reason === 'MERGED'

  return createPortal(<div className="fixed inset-0 z-[200]" role="dialog" aria-modal="true" aria-labelledby="deleted-user-detail-title">
    <button className="absolute inset-0 bg-slate-950/35 backdrop-blur-md" onClick={onClose} aria-label="关闭归档详情" />
    <aside className="absolute inset-y-0 right-0 flex h-dvh w-full max-w-xl flex-col overflow-hidden border-l border-white/80 bg-white/90 shadow-2xl backdrop-blur-2xl backdrop-saturate-150 animate-in slide-in-from-right duration-300">
      <div className="z-10 flex shrink-0 items-center justify-between gap-3 border-b border-slate-200/70 bg-white/40 px-4 py-4 sm:px-6">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 id="deleted-user-detail-title" className="text-lg font-semibold">归档详情</h2>
            {isMerged ? (
              <Badge variant="outline" className="border-zinc-200 bg-zinc-100 text-zinc-700 font-normal">合并归档</Badge>
            ) : (
              <Badge variant="outline" className="border-red-200 bg-red-50 text-red-700 font-normal">主动注销</Badge>
            )}
          </div>
          <p className="mt-0.5 truncate text-xs text-slate-400" title={item.originalUserId}>原 ID：{item.originalUserId}</p>
        </div>
        <Button variant="ghost" size="sm" onClick={onClose} aria-label="关闭"><X className="h-5 w-5" /></Button>
      </div>
      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6">
        <section className="rounded-xl bg-slate-50 p-4">
          <UserIdentity user={{ name: item.name, email: item.email, image: item.image }} large subText={`原 ID：${item.originalUserId}`} />
          <div className="mt-3">
            <ProviderEmailList providers={item.providers} primaryEmail={item.email} detailed />
          </div>
        </section>
        <section className="grid grid-cols-3 gap-3">
          <Metric label="历史收藏" value={item.favoriteCount} icon={Bookmark} />
          <Metric label="历史提交" value={item.submissionCount} icon={Send} />
          <Metric label="行为足迹" value={item.activityCount} icon={Activity} />
        </section>
        <Section title="归档信息">
          <div className="divide-y rounded-xl border text-sm">
            <Info label="归档原因" value={isMerged ? '合并归档' : '主动注销'} />
            {isMerged && item.mergedIntoUserId && (
              <Info label="合并至用户 ID" value={item.mergedIntoUserId} />
            )}
            <Info label="原注册时间" value={formatDate(item.userCreatedAt)} />
            <Info label="注销时间" value={formatDate(item.deletedAt)} />
            <Info label="归档记录 ID" value={item.id} />
          </div>
        </Section>
      </div>
    </aside>
  </div>, document.body)
}

function Metric({ label, value, icon: Icon }: { label: string; value: number; icon: typeof Users }) {
  return <div className="rounded-xl border p-3"><Icon className="h-4 w-4 text-slate-400" /><p className="mt-3 text-xl font-semibold tabular-nums">{value}</p><p className="text-xs text-slate-500">{label}</p></div>
}
function Section({ title, children }: { title: string; children: React.ReactNode }) { return <section className="space-y-3"><h3 className="font-semibold">{title}</h3>{children}</section> }
function Info({ label, value }: { label: string; value: string }) { return <div className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:justify-between sm:gap-4"><span className="text-slate-500">{label}</span><span className="break-words sm:text-right">{value}</span></div> }
function Empty({ text }: { text: string }) { return <div className="rounded-lg border border-dashed py-7 text-center text-sm text-slate-400">{text}</div> }
