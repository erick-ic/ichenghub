'use server'

import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/admin-auth"

function revalidateToolPaths() {
  revalidatePath('/ibackend')
  revalidatePath('/ibackend/tools')
  revalidatePath('/')
  revalidatePath('/zh')
  revalidatePath('/en')
  revalidatePath('/zh/tools')
  revalidatePath('/en/tools')
}

export async function createTool(_prevState: any, formData: FormData) {
  await requireAdmin()
  const name = (formData.get('name') as string)?.trim()
  const nameEn = (formData.get('nameEn') as string)?.trim()
  const desc = (formData.get('desc') as string)?.trim()
  const descEn = (formData.get('descEn') as string)?.trim()
  const url = (formData.get('url') as string | null)?.trim()
  const logoUrl = (formData.get('logoUrl') as string)?.trim()
  const category = (formData.get('category') as string)?.trim()
  const categoryEn = (formData.get('categoryEn') as string)?.trim()

  if (!name || !desc || !logoUrl || !category) {
    throw new Error('请填写完整的必填项')
  }

  // 列表按 sortOrder 升序排列，新工具追加到末尾（排序值 = 最大值 + 1）
  const maxSortOrder = await prisma.toolCard.aggregate({
    _max: { sortOrder: true },
  })

  const newSortOrder = maxSortOrder._max?.sortOrder !== null
    ? maxSortOrder._max.sortOrder + 1
    : 1

  await prisma.toolCard.create({
    data: {
      name,
      nameEn: nameEn || null,
      desc,
      descEn: descEn || null,
      url: url || null,
      logoUrl,
      category,
      categoryEn: categoryEn || null,
      sortOrder: newSortOrder,
    },
  })

  revalidateToolPaths()
}

export async function updateTool(_prevState: any, formData: FormData) {
  await requireAdmin()
  const id = (formData.get('id') as string)?.trim()
  const name = (formData.get('name') as string)?.trim()
  const nameEn = (formData.get('nameEn') as string)?.trim()
  const desc = (formData.get('desc') as string)?.trim()
  const descEn = (formData.get('descEn') as string)?.trim()
  const url = (formData.get('url') as string | null)?.trim()
  const logoUrl = (formData.get('logoUrl') as string)?.trim()
  const category = (formData.get('category') as string)?.trim()
  const categoryEn = (formData.get('categoryEn') as string)?.trim()

  if (!id || !name || !desc || !logoUrl || !category) {
    throw new Error('请填写完整的必填项')
  }

  await prisma.toolCard.update({
    where: { id },
    data: {
      name,
      nameEn: nameEn || null,
      desc,
      descEn: descEn || null,
      url: url || null,
      logoUrl,
      category,
      categoryEn: categoryEn || null,
    },
  })

  revalidateToolPaths()
}

export async function deleteTool(id: string) {
  await requireAdmin()
  await prisma.toolCard.delete({
    where: { id },
  })

  revalidateToolPaths()
}

export async function toggleToolStatus(id: string) {
  await requireAdmin()
  const tool = await prisma.toolCard.findUnique({
    where: { id },
    select: { status: true },
  })

  if (tool) {
    const newStatus = tool.status === 1 ? 0 : 1
    await prisma.toolCard.update({
      where: { id },
      data: { status: newStatus },
    })
    revalidateToolPaths()
  }
}

export async function toggleToolFeatured(id: string) {
  await requireAdmin()
  const tool = await prisma.toolCard.findUnique({
    where: { id },
    select: { isFeatured: true },
  })

  if (tool) {
    await prisma.toolCard.update({
      where: { id },
      data: { isFeatured: !tool.isFeatured },
    })
    revalidateToolPaths()
  }
}

export async function moveToolToTop(id: string) {
  await requireAdmin()
  const allTools = await prisma.toolCard.findMany({
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    select: { id: true },
  })

  const currentIndex = allTools.findIndex(tool => tool.id === id)
  if (currentIndex <= 0) return

  allTools.splice(currentIndex, 1)
  allTools.unshift({ id })

  await prisma.$transaction(
    allTools.map((tool, index) =>
      prisma.toolCard.update({
        where: { id: tool.id },
        data: { sortOrder: index + 1 },
      })
    )
  )

  revalidateToolPaths()
}

export async function moveToolUp(id: string) {
  await requireAdmin()
  const currentTool = await prisma.toolCard.findUnique({
    where: { id },
    select: { sortOrder: true },
  })

  if (!currentTool) return

  const prevTool = await prisma.toolCard.findFirst({
    where: { sortOrder: { lt: currentTool.sortOrder } },
    orderBy: { sortOrder: 'desc' },
    select: { id: true, sortOrder: true },
  })

  if (prevTool) {
    await prisma.$transaction([
      prisma.toolCard.update({
        where: { id },
        data: { sortOrder: prevTool.sortOrder },
      }),
      prisma.toolCard.update({
        where: { id: prevTool.id },
        data: { sortOrder: currentTool.sortOrder },
      }),
    ])

    revalidateToolPaths()
  }
}

export async function moveToolDown(id: string) {
  await requireAdmin()
  const currentTool = await prisma.toolCard.findUnique({
    where: { id },
    select: { sortOrder: true },
  })

  if (!currentTool) return

  const nextTool = await prisma.toolCard.findFirst({
    where: { sortOrder: { gt: currentTool.sortOrder } },
    orderBy: { sortOrder: 'asc' },
    select: { id: true, sortOrder: true },
  })

  if (nextTool) {
    await prisma.$transaction([
      prisma.toolCard.update({
        where: { id },
        data: { sortOrder: nextTool.sortOrder },
      }),
      prisma.toolCard.update({
        where: { id: nextTool.id },
        data: { sortOrder: currentTool.sortOrder },
      }),
    ])

    revalidateToolPaths()
  }
}
