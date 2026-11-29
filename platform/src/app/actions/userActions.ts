'use server';

import prisma from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/admin-auth';

/**
 * 强制注销指定用户的所有活跃会话（用于后台异常账号排查）。
 */
export async function revokeUserSessions(userId: string) {
  await requireAdmin();
  if (!userId) {
    return { success: false, error: '缺少用户 ID' };
  }

  try {
    const result = await prisma.session.deleteMany({
      where: { userId },
    });
    revalidatePath('/ibackend/users');
    return { success: true, revokedCount: result.count };
  } catch (error) {
    console.error('[userActions] Failed to revoke user sessions:', error);
    return { success: false, error: '强制下线失败，请稍后重试' };
  }
}
