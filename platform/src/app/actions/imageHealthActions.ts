"use server"

import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/admin-auth"
import {
  scanAllImages,
  replaceImageUrl,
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

/** 标记某失效记录为已修复 */
export async function markImageFixedAction(imageUrl: string) {
  await requireAdmin()
  await prisma.brokenImageReport.update({
    where: { imageUrl },
    data: { status: "FIXED", resolvedAt: new Date() },
  })
  revalidateHealthPaths()
}

/** 忽略某失效记录（误报） */
export async function ignoreImageAction(imageUrl: string) {
  await requireAdmin()
  await prisma.brokenImageReport.update({
    where: { imageUrl },
    data: { status: "IGNORED", resolvedAt: new Date() },
  })
  revalidateHealthPaths()
}

/** 删除某失效记录 */
export async function deleteImageReportAction(id: string) {
  await requireAdmin()
  await prisma.brokenImageReport.delete({ where: { id } })
  revalidateHealthPaths()
}
