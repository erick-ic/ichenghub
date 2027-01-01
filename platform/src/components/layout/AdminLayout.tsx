'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import Link from "next/link"
import {
  LayoutDashboard,
  Wrench,
  Lightbulb,
  Users,
  Link as LinkIcon,
  LogOut,
  FileText,
  Loader2,
  BarChart3,
  BookOpen,
  Menu,
  X,
  ExternalLink,
  ScanSearch
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock'
import { useEscapeKey } from '@/hooks/useEscapeKey'

export default function AdminLayout({
  children,
  pendingSubmissionCount = 0,
  pendingBrokenCount = 0,
}: {
  children: React.ReactNode
  pendingSubmissionCount?: number
  pendingBrokenCount?: number
}) {
  const router = useRouter()
  const pathname = usePathname()
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [logoutError, setLogoutError] = useState<string | null>(null)
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false)
  const isPopStateRef = useRef(false)
  useBodyScrollLock(isMobileNavOpen)
  useEscapeKey(isMobileNavOpen, () => setIsMobileNavOpen(false))

  // 客户端检查是否已登录
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const response = await fetch('/api/auth/check')
        if (!response.ok) {
          router.replace('/ibackendlogin')
        }
      } catch (error) {
        router.replace('/ibackendlogin')
      }
    }
    checkAuth()
  }, [router])

  // 记录浏览器前进/后退，避免覆盖原生返回滚动位置
  useEffect(() => {
    const onPopState = () => {
      isPopStateRef.current = true
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  // 路由切换时关闭移动端抽屉，并在前向跳转时立即回到页面顶部，避免受上一页滚动位置影响
  useEffect(() => {
    setIsMobileNavOpen(false)
    if (typeof window === 'undefined' || window.location.hash) return
    if (isPopStateRef.current) {
      isPopStateRef.current = false
      return
    }
    const scrollTop = () => {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior })
      document.documentElement.scrollTop = 0
      document.body.scrollTop = 0
    }
    scrollTop()
    const rafId = window.requestAnimationFrame(scrollTop)
    return () => window.cancelAnimationFrame(rafId)
  }, [pathname])

  const navItems: {
    title: string
    href: string
    icon: typeof LayoutDashboard
    iconClassName: string
    badge?: number
    badgeTitle?: string
  }[] = [
    { title: "控制面板", href: "/ibackend", icon: LayoutDashboard, iconClassName: "h-4 w-4" },
    { title: "数据看板", href: "/ibackend/dashboard", icon: BarChart3, iconClassName: "h-4 w-4" },
    { title: "工具管理", href: "/ibackend/tools", icon: Wrench, iconClassName: "h-[15.5px] w-[15.5px]" },
    { title: "导航管理", href: "/ibackend/links", icon: LinkIcon, iconClassName: "h-[15.5px] w-[15.5px]" },
    { title: "提示词管理", href: "/ibackend/prompts", icon: Lightbulb, iconClassName: "h-[16.5px] w-[16.5px]" },
    { title: "博客管理", href: "/ibackend/blogs", icon: BookOpen, iconClassName: "h-[15px] w-[15px]" },
    { title: "图片体检", href: "/ibackend/images", icon: ScanSearch, iconClassName: "h-[15px] w-[15px]", badge: pendingBrokenCount, badgeTitle: "条待处理失效图片" },
    { title: "提交管理", href: "/ibackend/submissions", icon: FileText, iconClassName: "h-4 w-4", badge: pendingSubmissionCount, badgeTitle: "条待审核" },
    { title: "用户管理", href: "/ibackend/users", icon: Users, iconClassName: "h-[15px] w-[15px]" },
  ]

  const handleLogout = async () => {
    setIsLoading(true)
    setLogoutError(null)
    try {
      const response = await fetch('/api/logout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      })
      if (response.ok) {
        router.replace('/')
      } else {
        console.error('Logout failed')
        setLogoutError('退出登录失败，请稍后重试')
        setIsLoading(false)
      }
    } catch (error) {
      console.error('Logout failed:', error)
      setLogoutError('网络异常，退出登录失败，请稍后重试')
      setIsLoading(false)
    }
  }

  const isNavItemActive = (href: string) => {
    if (href === '/ibackend') return pathname === href
    return pathname === href || pathname.startsWith(`${href}/`)
  }

  const navigation = (
    <>
      <nav className="flex-1 overflow-y-auto overscroll-contain p-4">
        <div className="space-y-1">
          {navItems.map((item) => {
            const isActive = isNavItemActive(item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setIsMobileNavOpen(false)}
                aria-current={isActive ? 'page' : undefined}
                className={`group flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? 'bg-white/[0.12] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]'
                    : 'text-slate-300 hover:bg-white/[0.07] hover:text-white'
                }`}
              >
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center">
                  <item.icon
                    strokeWidth={1.85}
                    className={`${item.iconClassName} shrink-0 ${isActive ? 'text-[#ff453a]' : ''}`}
                  />
                </span>
                <span className="flex-1 truncate">{item.title}</span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span
                    className="inline-flex min-w-5 items-center justify-center rounded-full bg-[#e52129] px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white tabular-nums"
                    title={`${item.badge} ${item.badgeTitle ?? '条待审核'}`}
                  >
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </Link>
            )
          })}
        </div>
      </nav>

      <div className="space-y-1 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <Separator className="mb-3 bg-white/10" />
        <a
          href="/zh"
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-slate-400 transition-colors hover:bg-white/[0.07] hover:text-slate-100"
        >
          <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center">
            <ExternalLink strokeWidth={1.85} className="h-4 w-4 shrink-0" />
          </span>
          访问前台站点
        </a>
        <Button
          variant="ghost"
          className="min-h-11 w-full justify-start gap-3 rounded-xl px-3 py-2 text-sm font-medium text-slate-400 hover:bg-white/[0.07] hover:text-slate-100"
          onClick={() => {
            setIsMobileNavOpen(false)
            setLogoutError(null)
            setIsConfirmOpen(true)
          }}
        >
          <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center">
            <LogOut strokeWidth={1.85} className="h-4 w-4 shrink-0" />
          </span>
          退出
        </Button>
      </div>
    </>
  )

  return (
    <div className="admin-shell flex min-h-screen">
      <aside className="admin-glass-sidebar fixed left-0 top-0 z-40 hidden h-dvh w-56 flex-col text-slate-200 lg:flex">
        <div className="flex h-16 items-center px-6">
          <Link
            href="/ibackend"
            className="flex items-baseline font-extrabold italic tracking-tighter hover:opacity-80 transition-opacity"
            style={{ fontFamily: "'Exo 2', sans-serif" }}
          >
            <span className="text-2xl text-white">iCheng</span>
            <span className="text-2xl text-[#e52129]">Hub</span>
          </Link>
        </div>

        {navigation}
      </aside>

      <div className="min-w-0 flex-1 overflow-x-clip lg:ml-56">
        <header className="admin-glass-header sticky top-0 z-30 grid h-14 grid-cols-[2.75rem_1fr_2.75rem] items-center px-2 lg:hidden">
          <Button variant="ghost" size="icon" className="h-11 w-11" onClick={() => setIsMobileNavOpen(true)} aria-label="打开后台导航" aria-controls="admin-mobile-navigation" aria-expanded={isMobileNavOpen}>
            <Menu className="h-5 w-5" />
          </Button>
          <Link href="/ibackend" className="mx-auto flex items-baseline font-extrabold italic tracking-tighter" style={{ fontFamily: "'Exo 2', sans-serif" }} aria-label="返回后台首页">
            <span className="text-xl text-slate-900">iCheng</span>
            <span className="text-xl text-[#e52129]">Hub</span>
          </Link>
          <span aria-hidden="true" className="h-11 w-11" />
        </header>

        <main className="admin-main min-h-[calc(100dvh-3.5rem)] bg-slate-50/50 px-4 py-5 sm:px-6 sm:py-6 lg:min-h-screen lg:p-8">
          {children}
        </main>
      </div>

      {isMobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="后台导航">
          <button className="absolute inset-0 bg-slate-950/45 backdrop-blur-sm" onClick={() => setIsMobileNavOpen(false)} aria-label="关闭后台导航" />
          <aside id="admin-mobile-navigation" className="admin-glass-sidebar absolute inset-y-0 left-0 flex w-[min(19rem,86vw)] flex-col text-slate-200 shadow-2xl animate-in slide-in-from-left duration-200">
            <div className="flex h-16 items-center justify-between px-5">
              <Link href="/ibackend" className="flex items-baseline font-extrabold italic tracking-tighter" style={{ fontFamily: "'Exo 2', sans-serif" }}>
                <span className="text-2xl text-white">iCheng</span><span className="text-2xl text-[#e52129]">Hub</span>
              </Link>
              <Button variant="ghost" size="icon" className="h-11 w-11 text-slate-300 hover:bg-slate-800 hover:text-white" onClick={() => setIsMobileNavOpen(false)} aria-label="关闭后台导航">
                <X className="h-5 w-5" />
              </Button>
            </div>
            {navigation}
          </aside>
        </div>
      )}

      <Dialog
        open={isConfirmOpen}
        onOpenChange={(next) => {
          if (!isLoading) {
            setIsConfirmOpen(next)
            if (!next) setLogoutError(null)
          }
        }}
      >
        <DialogContent className="sm:max-w-[400px]">
          <div className="flex flex-col items-center px-2 pb-2 pt-2 text-center">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-[#e52129] ring-4 ring-red-50/70">
              <LogOut className="h-5 w-5" />
            </div>
            <DialogTitle className="text-lg font-semibold text-slate-900">
              确认退出登录
            </DialogTitle>
            <DialogDescription className="mt-2.5 max-w-[300px] text-sm leading-relaxed text-slate-500">
              退出后将结束当前管理员会话并返回网站首页，下次进入后台需重新验证。
            </DialogDescription>
            {logoutError && (
              <p className="mt-3 w-full rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-600">
                {logoutError}
              </p>
            )}
            <div className="mt-7 flex w-full items-center justify-center gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsConfirmOpen(false)}
                disabled={isLoading}
                className="flex-1 border-slate-200 text-slate-700 hover:bg-slate-50 sm:flex-none sm:min-w-[116px]"
              >
                取消
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={handleLogout}
                disabled={isLoading}
                className="flex-1 bg-[#e52129] text-white hover:bg-[#c81c23] sm:flex-none sm:min-w-[116px]"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                    退出中...
                  </>
                ) : (
                  '确认退出'
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
