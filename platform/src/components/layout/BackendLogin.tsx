'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { login } from '@/app/actions/authActions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Lock, Shield, Loader2, User } from 'lucide-react'

export default function BackendLogin() {
  const router = useRouter()
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()

  const handleSubmit = (formData: FormData) => {
    setError('')
    startTransition(async () => {
      try {
        const result = await login({ success: false }, formData)
        if (result.success) {
          router.replace('/ibackend')
        } else if (result.error) {
          setError(result.error)
        }
      } catch {
        setError('登录请求异常，请检查网络后重试')
      }
    })
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-zinc-950 px-4">
      <Card className="w-full max-w-md bg-zinc-900 border-zinc-800">
        <CardHeader className="space-y-4 text-center pb-8">
          <div className="flex justify-center">
            <div className="p-3 bg-zinc-800 border border-zinc-700/60 rounded-2xl">
              <Shield className="w-8 h-8 text-zinc-300" />
            </div>
          </div>
          <CardTitle className="text-2xl font-bold text-zinc-100">
            后台管理系统
          </CardTitle>
          <p className="text-zinc-400 text-sm">
            管理员安全登录
          </p>
        </CardHeader>
        <CardContent>
          <form action={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 z-10 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                <Input
                  type="text"
                  name="username"
                  placeholder="管理员账号"
                  autoComplete="username"
                  required
                  className="pl-10 bg-zinc-800 border-zinc-700 text-zinc-100 placeholder:text-zinc-500 hover:bg-zinc-800/90 hover:border-zinc-600 focus-visible:bg-zinc-800 focus-visible:border-zinc-500 focus-visible:ring-zinc-600/50 [&:-webkit-autofill]:shadow-[inset_0_0_0_1000px_#27272a] [&:-webkit-autofill]:[-webkit-text-fill-color:#f4f4f5] [&:-webkit-autofill]:caret-zinc-100"
                  disabled={isPending}
                />
              </div>
            </div>
            <div className="space-y-2">
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 z-10 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                <Input
                  type="password"
                  name="password"
                  placeholder="管理员密码"
                  autoComplete="current-password"
                  required
                  className="pl-10 bg-zinc-800 border-zinc-700 text-zinc-100 placeholder:text-zinc-500 hover:bg-zinc-800/90 hover:border-zinc-600 focus-visible:bg-zinc-800 focus-visible:border-zinc-500 focus-visible:ring-zinc-600/50 [&:-webkit-autofill]:shadow-[inset_0_0_0_1000px_#27272a] [&:-webkit-autofill]:[-webkit-text-fill-color:#f4f4f5] [&:-webkit-autofill]:caret-zinc-100"
                  disabled={isPending}
                />
              </div>
            </div>
            {error && (
              <p className="text-red-400 text-sm text-center">{error}</p>
            )}
            <Button
              type="submit"
              className="w-full bg-zinc-100 text-zinc-900 hover:bg-zinc-200 font-medium"
              disabled={isPending}
            >
              {isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  验证中...
                </>
              ) : (
                '登录后台'
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}