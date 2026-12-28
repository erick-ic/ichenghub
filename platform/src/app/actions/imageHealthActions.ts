"use server"

import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/admin-auth"
import {
  scanAllImages,
  replaceImageUrl,
  asImageRefs,
  mergeRefs,
  collectAllImageUrls,
  type ImageRef,
  type ScanResult,
} from "@/lib/image-health"

function revalidateHealthPaths() {
  revalidatePath("/ibackend/images")
  // 各模块管理页的失效红点/徽标依赖报告表，一并刷新
  revalidatePath("/ibackend/prompts")
  revalidatePath("/ibackend/tools")
  revalidatePath("/ibackend/links")
}

/** 全量扫描所有模块（提示词/工具/导航）图片的可访问性 */
export async function scanImagesAction(): Promise<ScanResult> {
  await requireAdmin()
  const result = await scanAllImages()
  revalidateHealthPaths()
  return result
}

/** 全局替换旧图片链接为新链接（跨模块），返回受影响的记录数量 */
export async function replaceImageUrlAction(
  oldUrl: string,
  newUrl: string
): Promise<{ affected: number }> {
  await requireAdmin()
  const affected = await replaceImageUrl(oldUrl, newUrl)
  revalidateHealthPaths()
  return { affected }
}

async function upsertHandledStatus(
  imageUrl: string,
  status: "FIXED" | "IGNORED",
  refs?: ImageRef[]
) {
  const now = new Date()
  const existing = await prisma.brokenImageReport.findUnique({
    where: { imageUrl },
    select: { id: true, refs: true },
  })

  let incomingRefs = asImageRefs(refs ?? [])
  if (!existing && incomingRefs.length === 0) {
    const all = await collectAllImageUrls()
    const matched = all.find((item) => item.url === imageUrl)
    if (matched) incomingRefs = matched.refs
  }

  if (existing) {
    const merged =
      incomingRefs.length > 0
        ? mergeRefs(asImageRefs(existing.refs), incomingRefs)
        : asImageRefs(existing.refs)
    await prisma.brokenImageReport.update({
      where: { id: existing.id },
      data: {
        status,
        resolvedAt: now,
        refs: merged,
      },
    })
  } else {
    await prisma.brokenImageReport.create({
      data: {
        imageUrl,
        refs: incomingRefs,
        source: "SCAN",
        lastCheckStatus: null,
        status,
        reportCount: 0,
        firstSeenAt: now,
        lastSeenAt: now,
        resolvedAt: now,
      },
    })
  }
}

/** 标记某图片为已修复（不存在体检记录时自动落库） */
export async function markImageFixedAction(imageUrl: string, refs?: ImageRef[]) {
  await requireAdmin()
  await upsertHandledStatus(imageUrl, "FIXED", refs)
  revalidateHealthPaths()
}

/** 忽略某图片（不存在体检记录时自动落库） */
export async function ignoreImageAction(imageUrl: string, refs?: ImageRef[]) {
  await requireAdmin()
  await upsertHandledStatus(imageUrl, "IGNORED", refs)
  revalidateHealthPaths()
}

/** 删除某失效记录 */
export async function deleteImageReportAction(id: string) {
  await requireAdmin()
  await prisma.brokenImageReport.delete({ where: { id } })
  revalidateHealthPaths()
}
