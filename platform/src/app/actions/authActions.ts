'use server'

import crypto from 'crypto'
import { cookies, headers } from 'next/headers'
import { ADMIN_SESSION_COOKIE, ADMIN_SESSION_MAX_AGE_SECONDS, createAdminSessionToken } from '@/lib/admin-session'

interface LoginState {
  success: boolean;
  error?: string;
}

const MAX_FAILED_ATTEMPTS = 5
const LOCKOUT_WINDOW_MS = 10 * 60 * 1000
const failedLoginMap = new Map<string, { count: number; resetAt: number }>()

const getEnvValue = (value: string | undefined): string => {
  if (!value) return ''
  return value.replace(/^["']|["']$/g, '').trim()
}

function getClientIp(): string {
  const headerList = headers()
  const forwarded = headerList.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0].trim()
  return headerList.get('x-real-ip') || 'unknown'
}

function timingSafeEqualString(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest()
  const hashB = crypto.createHash('sha256').update(b).digest()
  return crypto.timingSafeEqual(hashA, hashB)
}

export async function login(_state: LoginState, formData: FormData): Promise<LoginState> {
  const ip = getClientIp()
  const now = Date.now()
  const record = failedLoginMap.get(ip)

  if (record && record.resetAt > now && record.count >= MAX_FAILED_ATTEMPTS) {
    const remainingMinutes = Math.ceil((record.resetAt - now) / 60000)
    return { success: false, error: `尝试次数过多，请 ${remainingMinutes} 分钟后再试` }
  }

  const username = String(formData.get('username') ?? '').trim()
  const password = String(formData.get('password') ?? '')

  const AUTH_USER = getEnvValue(process.env.ADMIN_USERNAME)
  const AUTH_PASS = getEnvValue(process.env.ADMIN_PASSWORD)

  if (!AUTH_USER || !AUTH_PASS) {
    console.error('[admin-auth] ADMIN_USERNAME or ADMIN_PASSWORD is not configured')
    return { success: false, error: '后台登录未配置，请联系运维人员' }
  }

  const isUserMatch = timingSafeEqualString(username, AUTH_USER)
  const isPassMatch = timingSafeEqualString(password, AUTH_PASS)

  if (isUserMatch && isPassMatch) {
    failedLoginMap.delete(ip)
    const sessionToken = await createAdminSessionToken()
    cookies().set(ADMIN_SESSION_COOKIE, sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: ADMIN_SESSION_MAX_AGE_SECONDS,
    })
    return { success: true }
  }

  // 仅在失败时增加延迟与频次计数，减缓暴力破解
  const nextCount = record && record.resetAt > now ? record.count + 1 : 1
  failedLoginMap.set(ip, { count: nextCount, resetAt: now + LOCKOUT_WINDOW_MS })
  await new Promise((resolve) => setTimeout(resolve, 800))

  return { success: false, error: '用户名或密码错误' }
}
