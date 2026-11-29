import { cookies } from 'next/headers';
import { ADMIN_SESSION_COOKIE, verifyAdminSessionToken } from '@/lib/admin-session';

/**
 * 校验当前请求是否具备有效的后台管理员会话（仅用于服务端组件与 Server Actions）。
 */
export async function isAdminAuthenticated(): Promise<boolean> {
  const token = cookies().get(ADMIN_SESSION_COOKIE)?.value;
  return verifyAdminSessionToken(token);
}

/**
 * 在后台 Server Action 入口强制校验管理员权限，未通过则抛出异常。
 */
export async function requireAdmin(): Promise<void> {
  if (!(await isAdminAuthenticated())) {
    throw new Error('未授权的后台操作，请重新登录');
  }
}
