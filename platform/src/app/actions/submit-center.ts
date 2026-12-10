'use server';

import prisma from '@/lib/prisma';
import { auth } from '../../../auth';
import { normalizePublicUrl } from '@/lib/url-normalization';
import { recordAnalyticsLog } from '@/lib/analytics-server';
import { runSubmissionGuard, recordSubmissionMemoryHit } from '@/lib/submission-guard';
import { verifyBacklinkOnPage, type BacklinkStatus } from '@/lib/backlink-checker';

export interface SubmitState {
  success: boolean;
  error?: string;
  backlinkStatus?: BacklinkStatus;
  backlinkDetail?: string;
}

// 服务端解析当前用户 ID：登录则关联提交记录，游客返回 null（继续允许游客提交）。
// 不从 contact 或表单字段推断用户身份。
async function resolveCurrentUserId(): Promise<string | null> {
  try {
    const session = await auth();
    return session?.user?.id ?? null;
  } catch (error) {
    console.error('[submit] resolve user id failed:', error);
    return null;
  }
}

export async function submitRecommendation(_prevState: SubmitState, formData: FormData): Promise<SubmitState> {
  const locale = formData.get('locale') === 'en' ? 'en' : 'zh';
  const msg = (zh: string, en: string) => (locale === 'en' ? en : zh);

  try {
    const name = (formData.get('name') as string | null) ?? '';
    const url = (formData.get('url') as string | null) ?? '';
    const description = (formData.get('description') as string | null) ?? '';
    const contact = (formData.get('contact') as string | null) ?? null;
    const backlinkUrlRaw = ((formData.get('backlinkUrl') as string | null) ?? '').trim();
    const claimedBacklink = formData.get('claimedBacklink') === 'on';

    // 验证必填字段
    if (!name.trim()) {
      return { success: false, error: msg('请输入工具名称', 'Please enter the tool name.') };
    }
    if (!url.trim()) {
      return { success: false, error: msg('请输入官网链接', 'Please enter the official website URL.') };
    }
    if (!description.trim() || description.trim().length < 6) {
      return { success: false, error: msg('请输入至少 6 个字的推荐理由', 'Please enter a recommendation of at least 6 characters.') };
    }
    if (name.trim().length > 80 || description.trim().length > 2000 || (contact?.trim().length ?? 0) > 200) {
      return { success: false, error: msg('提交内容过长，请精简后重试', 'Submission is too long. Please shorten it and try again.') };
    }

    const normalizedUrl = normalizePublicUrl(url);
    if (!normalizedUrl) {
      return { success: false, error: msg('请输入有效的 http 或 https 官网链接', 'Please enter a valid http or https URL.') };
    }

    const normalizedBacklinkUrl = backlinkUrlRaw ? normalizePublicUrl(backlinkUrlRaw) : null;
    if (backlinkUrlRaw && !normalizedBacklinkUrl) {
      return { success: false, error: msg('请输入有效的 http 或 https 反链页面地址', 'Please enter a valid http or https backlink page URL.') };
    }

    const userId = await resolveCurrentUserId();

    // 防刷校验（蜜罐 + 填写耗时 + Turnstile + IP 频控 + 同 URL 24h 冷却）
    const guard = await runSubmissionGuard({ formData, userId, normalizedUrl, locale });
    if (!guard.ok) {
      return { success: false, error: guard.error };
    }

    // 若用户勾选了“已放置反链徽章”或填写了反链页面地址，提交时立即自动检测一次
    let backlinkStatus: BacklinkStatus = 'UNCHECKED';
    let backlinkCheckedAt: Date | null = null;
    let backlinkDetail: string | null = null;

    if (claimedBacklink || normalizedBacklinkUrl) {
      const checkTarget = backlinkUrlRaw || url.trim();
      const checkResult = await verifyBacklinkOnPage(checkTarget);
      backlinkStatus = checkResult.status;
      backlinkCheckedAt = new Date();
      backlinkDetail = checkResult.detail;
    }

    const created = await prisma.toolSubmission.create({
      data: {
        name: name.trim(),
        url: normalizedUrl,
        description: description.trim(),
        contact: contact?.trim() || null,
        backlinkUrl: backlinkUrlRaw ? backlinkUrlRaw : null,
        backlinkStatus,
        backlinkCheckedAt,
        backlinkDetail,
        userId,
      },
      select: { id: true },
    });

    if (guard.ipHash) {
      recordSubmissionMemoryHit(guard.ipHash);
    }

    // 服务端直接落库提交埋点（跳过同日去重，复用 userId），即便跳过前端直调接口也能留痕且不阻断主流程
    try {
      await recordAnalyticsLog({
        resourceId: created.id,
        resourceType: 'SUBMISSION',
        actionType: 'SUBMIT_TOOL',
        path: '',
        fallbackPath: '/submit',
        userId,
        skipDuplicateCheck: true,
      });
    } catch (analyticsError) {
      console.error('[submit] recommendation analytics log failed:', analyticsError);
    }

    return {
      success: true,
      backlinkStatus,
      backlinkDetail: backlinkDetail ?? undefined,
    };
  } catch (error) {
    console.error('Submit recommendation error:', error);
    return { success: false, error: msg('提交失败，请稍后重试', 'Submission failed. Please try again later.') };
  }
}

export async function submitDemand(_prevState: SubmitState, formData: FormData): Promise<SubmitState> {
  const locale = formData.get('locale') === 'en' ? 'en' : 'zh';
  const msg = (zh: string, en: string) => (locale === 'en' ? en : zh);

  try {
    const title = (formData.get('title') as string | null) ?? '';
    const detail = (formData.get('detail') as string | null) ?? '';
    const referenceUrl = (formData.get('referenceUrl') as string | null) ?? null;
    const contact = (formData.get('contact') as string | null) ?? null;

    // 验证必填字段
    if (!title.trim()) {
      return { success: false, error: msg('请输入需求标题', 'Please enter a request title.') };
    }
    if (!detail.trim() || detail.trim().length < 6) {
      return { success: false, error: msg('请输入至少 6 个字的详细描述', 'Please enter details of at least 6 characters.') };
    }
    if (title.trim().length > 120 || detail.trim().length > 3000 || (contact?.trim().length ?? 0) > 200) {
      return { success: false, error: msg('提交内容过长，请精简后重试', 'Submission is too long. Please shorten it and try again.') };
    }
    const normalizedReferenceUrl = referenceUrl?.trim() ? normalizePublicUrl(referenceUrl) : null;
    if (referenceUrl?.trim() && !normalizedReferenceUrl) {
      return { success: false, error: msg('请输入有效的 http 或 https 参考链接', 'Please enter a valid http or https reference URL.') };
    }

    const userId = await resolveCurrentUserId();

    const guard = await runSubmissionGuard({ formData, userId, locale });
    if (!guard.ok) {
      return { success: false, error: guard.error };
    }

    const created = await prisma.toolDemand.create({
      data: {
        title: title.trim(),
        detail: detail.trim(),
        referenceUrl: normalizedReferenceUrl,
        contact: contact?.trim() || null,
        userId,
      },
      select: { id: true },
    });

    if (guard.ipHash) {
      recordSubmissionMemoryHit(guard.ipHash);
    }

    try {
      await recordAnalyticsLog({
        resourceId: created.id,
        resourceType: 'SUBMISSION',
        actionType: 'SUBMIT_DEMAND',
        path: '',
        fallbackPath: '/submit',
        userId,
        skipDuplicateCheck: true,
      });
    } catch (analyticsError) {
      console.error('[submit] demand analytics log failed:', analyticsError);
    }

    return { success: true };
  } catch (error) {
    console.error('Submit demand error:', error);
    return { success: false, error: msg('提交失败，请稍后重试', 'Submission failed. Please try again later.') };
  }
}
