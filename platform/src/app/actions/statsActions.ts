'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import prisma from '@/lib/prisma';
import { getBeijingNextMidnight } from '@/lib/time';
import { incrementCounter, decrementCounter } from '@/lib/counter';
import { recordAnalyticsLog } from '@/lib/analytics-server';
import type { ClientTrafficSignals } from '@/lib/traffic-classifier';

export async function toggleLike(promptId: string) {
  if (!promptId) return { success: false, message: '缺少参数' };

  const cookieStore = await cookies();
  const cookieName = `liked_${promptId}`;

  const hasLock = cookieStore.has(cookieName);

  try {
    // 只改 likes 计数，不触发 @updatedAt 刷新（保持与收藏/浏览计数同一口径），启用 >0 守卫防止减成负数。
    const changedLikes = hasLock
      ? await decrementCounter(prisma, 'Prompt', 'likes', promptId, 1, true)
      : await incrementCounter(prisma, 'Prompt', 'likes', promptId);
    if (changedLikes === null) {
      return { success: false, message: '操作失败' };
    }
    const result = { likes: changedLikes };

    if (hasLock) {
      cookieStore.delete(cookieName);
    } else {
      cookieStore.set(cookieName, '1', {
        maxAge: 60 * 60 * 24 * 365,
        path: '/',
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax'
      });

      // 记录点赞事件（用于后台环比统计），必须 await：action 返回后未完成的异步任务可能被运行时丢弃
      try {
        await recordAnalyticsLog({
          resourceId: promptId,
          resourceType: 'PROMPT',
          actionType: 'LIKE',
          path: '',
        });
      } catch (err) {
        console.error('点赞日志记录失败:', err);
      }
    }

    // 仅刷新列表页缓存；当前详情页已由客户端回写权威计数，且本身依赖 cookies()/auth() 动态渲染，
    // 不在 Server Action 中 revalidate 当前详情页，避免每次点赞触发整页 RSC 重绘。
    revalidatePath('/zh/prompts');
    revalidatePath('/en/prompts');

    return {
      success: true,
      likesCount: result.likes,
      isLiked: !hasLock
    };
  } catch (error) {
    console.error('点赞更新失败:', error);
    return { success: false, message: '操作失败' };
  }
}

export async function incrementViews(promptId: string, _path: string = '') {
  if (!promptId) return;

  const cookieStore = await cookies();
  const cookieName = `pv_lock_${promptId}`;

  const hasLock = cookieStore.has(cookieName);

  if (hasLock) {
    return { success: true, skipped: true };
  }

  try {
    // 只改 views 计数，不触发 @updatedAt 刷新
    await incrementCounter(prisma, 'Prompt', 'views', promptId);

    const now = new Date();
      // 浏览锁到「北京次日 00:00」失效；UTC 服务器用本地午夜会偏到北京早 8 点
      const midnight = getBeijingNextMidnight(now);
      const maxAge = Math.floor((midnight.getTime() - now.getTime()) / 1000);
      
      cookieStore.set(cookieName, '1', {
        maxAge,
        path: '/',
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax'
      });

    // 注意：浏览事件日志由客户端在计数实际递增后单独 await 上报
    // （server action 内未 await 的异步任务在函数返回后可能被运行时丢弃，导致日志断流）
    return { success: true };
  } catch (error) {
    console.error('统计更新失败:', error);
    return { success: false };
  }
}

export async function trackResourceAction(
  resourceId: string | null,
  resourceType: string,
  actionType: string,
  path: string,
  clientSignals?: ClientTrafficSignals
) {
  try {
    const result = await recordAnalyticsLog({
      resourceId,
      resourceType,
      actionType,
      path,
      clientSignals,
    });
    return { success: true, skipped: result.skipped };
  } catch (error) {
    console.error('Track action failed:', error);
    return { success: false };
  }
}