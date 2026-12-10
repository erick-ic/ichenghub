'use server';

import prisma from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { normalizePublicUrl } from '@/lib/url-normalization';
import { requireAdmin } from '@/lib/admin-auth';
import { verifyBacklinkOnPage } from '@/lib/backlink-checker';

function revalidateSubmissionLayout() {
  revalidatePath('/ibackend', 'layout');
}

export async function getToolSubmissions() {
  await requireAdmin();
  try {
    const [data, tools] = await Promise.all([
      prisma.toolSubmission.findMany({
        include: { user: { select: { name: true, email: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.toolCard.findMany({
        where: { url: { not: null } },
        select: { id: true, name: true, url: true },
      }),
    ]);

    const enriched = data.map((item) => {
      const normalizedUrl = normalizePublicUrl(item.url);
      const matchingTool = tools.find((tool) => tool.url && normalizePublicUrl(tool.url) === normalizedUrl) ?? null;
      const matchingSubmissions = data
        .filter((other) => other.id !== item.id && normalizePublicUrl(other.url) === normalizedUrl)
        .map((other) => ({ id: other.id, name: other.name, status: other.status, createdAt: other.createdAt }));
      return { ...item, duplicateCheck: { matchingTool, matchingSubmissions } };
    });

    return JSON.parse(JSON.stringify(enriched));
  } catch (error) {
    console.error('Error fetching tool submissions:', error);
    return [];
  }
}

export async function getToolDemands() {
  await requireAdmin();
  try {
    const data = await prisma.toolDemand.findMany({
      include: { user: { select: { name: true, email: true } } },
      orderBy: {
        createdAt: 'desc',
      },
    });
    return JSON.parse(JSON.stringify(data));
  } catch (error) {
    console.error('Error fetching tool demands:', error);
    return [];
  }
}

export async function updateSubmissionStatus(id: string, status: string, reviewNote?: string) {
  await requireAdmin();
  if (!['PENDING', 'APPROVED', 'REJECTED'].includes(status)) throw new Error('无效状态');
  const submission = await prisma.toolSubmission.findUnique({ where: { id }, select: { name: true, userId: true } });
  if (!submission) throw new Error('提交记录不存在');
  const note = reviewNote?.trim() || null;
  const result = await prisma.$transaction(async (tx) => {
    const updated = await tx.toolSubmission.update({
      where: { id },
      data: { status, reviewNote: note, reviewedAt: status === 'PENDING' ? null : new Date() },
    });
    if (submission.userId && status !== 'PENDING') {
      const approved = status === 'APPROVED';
      await tx.notification.create({
        data: {
          userId: submission.userId,
          type: 'SUBMISSION_REVIEW',
          title: approved ? '工具推荐已通过' : '工具推荐审核结果',
          titleEn: approved ? 'Tool recommendation approved' : 'Tool recommendation reviewed',
          message: note || `你提交的「${submission.name}」${approved ? '已通过审核。' : '暂未通过审核。'}`,
          messageEn: note || `Your submission “${submission.name}” was ${approved ? 'approved.' : 'not approved.'}`,
          href: `/profile?tab=submissions&submission=TOOL-${id}`,
        },
      });
    }
    return updated;
  });
  revalidateSubmissionLayout();
  return result;
}

export async function updateDemandStatus(id: string, status: string, reviewNote?: string) {
  await requireAdmin();
  if (!['PENDING', 'APPROVED', 'REJECTED'].includes(status)) throw new Error('无效状态');
  const demand = await prisma.toolDemand.findUnique({ where: { id }, select: { title: true, userId: true } });
  if (!demand) throw new Error('提交记录不存在');
  const note = reviewNote?.trim() || null;
  const result = await prisma.$transaction(async (tx) => {
    const updated = await tx.toolDemand.update({
      where: { id },
      data: { status, reviewNote: note, reviewedAt: status === 'PENDING' ? null : new Date() },
    });
    if (demand.userId && status !== 'PENDING') {
      const approved = status === 'APPROVED';
      await tx.notification.create({
        data: {
          userId: demand.userId,
          type: 'DEMAND_REVIEW',
          title: approved ? '许愿已通过' : '许愿审核结果',
          titleEn: approved ? 'Wish approved' : 'Wish reviewed',
          message: note || `你提交的「${demand.title}」${approved ? '已通过审核。' : '暂未通过审核。'}`,
          messageEn: note || `Your submission “${demand.title}” was ${approved ? 'approved.' : 'not approved.'}`,
          href: `/profile?tab=submissions&submission=DEMAND-${id}`,
        },
      });
    }
    return updated;
  });
  revalidateSubmissionLayout();
  return result;
}

export async function updateSubmissionReviewNote(id: string, type: 'TOOL' | 'DEMAND', reviewNote: string) {
  await requireAdmin();
  const trimmed = reviewNote.trim();
  if (!trimmed) {
    throw new Error('请填写处理说明');
  }
  const data = { reviewNote: trimmed };
  return type === 'TOOL'
    ? prisma.toolSubmission.update({ where: { id }, data })
    : prisma.toolDemand.update({ where: { id }, data });
}

export async function deleteSubmission(id: string) {
  await requireAdmin();
  const deleted = await prisma.toolSubmission.delete({
    where: { id },
  });
  revalidateSubmissionLayout();
  return deleted;
}

export async function deleteDemand(id: string) {
  await requireAdmin();
  const deleted = await prisma.toolDemand.delete({
    where: { id },
  });
  revalidateSubmissionLayout();
  return deleted;
}

export async function checkSubmissionBacklink(id: string) {
  await requireAdmin();
  const submission = await prisma.toolSubmission.findUnique({
    where: { id },
    select: { id: true, url: true, backlinkUrl: true },
  });
  if (!submission) {
    throw new Error('提交记录不存在');
  }

  const targetUrl = submission.backlinkUrl?.trim() || submission.url;
  const result = await verifyBacklinkOnPage(targetUrl);
  const checkedAt = new Date();

  const updated = await prisma.toolSubmission.update({
    where: { id },
    data: {
      backlinkStatus: result.status,
      backlinkCheckedAt: checkedAt,
      backlinkDetail: result.detail,
    },
    select: {
      id: true,
      backlinkStatus: true,
      backlinkCheckedAt: true,
      backlinkDetail: true,
    },
  });

  revalidateSubmissionLayout();
  return JSON.parse(JSON.stringify(updated));
}

export async function batchCheckPendingBacklinks() {
  await requireAdmin();
  const pending = await prisma.toolSubmission.findMany({
    where: { status: 'PENDING' },
    orderBy: [{ backlinkCheckedAt: 'asc' }, { createdAt: 'desc' }],
    take: 20,
    select: { id: true, url: true, backlinkUrl: true },
  });

  let verified = 0;
  const batchSize = 4;

  for (let i = 0; i < pending.length; i += batchSize) {
    const chunk = pending.slice(i, i + batchSize);
    await Promise.all(
      chunk.map(async (item) => {
        const targetUrl = item.backlinkUrl?.trim() || item.url;
        const result = await verifyBacklinkOnPage(targetUrl);
        if (result.status === 'VERIFIED') verified += 1;
        await prisma.toolSubmission.update({
          where: { id: item.id },
          data: {
            backlinkStatus: result.status,
            backlinkCheckedAt: new Date(),
            backlinkDetail: result.detail,
          },
        });
      }),
    );
  }

  revalidateSubmissionLayout();
  return { checked: pending.length, verified };
}
