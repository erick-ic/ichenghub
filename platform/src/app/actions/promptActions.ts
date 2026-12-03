"use server"

import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/admin-auth"

function revalidatePromptPaths() {
  revalidatePath('/ibackend')
  revalidatePath('/ibackend/prompts')
  revalidatePath('/')
  revalidatePath('/zh/prompts')
  revalidatePath('/en/prompts')
}

export async function createPrompt(formData: FormData) {
  await requireAdmin()
  const title = (formData.get('title') as string)?.trim()
  const titleEn = (formData.get('titleEn') as string | null)?.trim()
  const category = (formData.get('category') as string)?.trim()
  const categoryEn = (formData.get('categoryEn') as string | null)?.trim()
  const platform = (formData.get('toolId') as string)?.trim()
  const platformEn = (formData.get('platformEn') as string | null)?.trim()
  const platformUrl = (formData.get('platformUrl') as string | null)?.trim()
  const imageUrl = (formData.get('imageUrl') as string)?.trim()
  const promptText = (formData.get('promptText') as string)?.trim()
  const promptTextEn = (formData.get('promptTextEn') as string | null)?.trim()

  if (!title || !category || !platform || !imageUrl || !promptText) {
    throw new Error('请填写完整的必填项')
  }

  const maxSortOrder = await prisma.prompt.aggregate({
    _max: { sortOrder: true },
  })

  const newSortOrder = maxSortOrder._max?.sortOrder !== null
    ? maxSortOrder._max.sortOrder + 1
    : 1

  await prisma.prompt.create({
    data: {
      title,
      titleEn: titleEn || null,
      category,
      categoryEn: categoryEn || null,
      platform,
      platformEn: platformEn || null,
      platformUrl: platformUrl || null,
      imageUrl,
      promptText,
      promptTextEn: promptTextEn || null,
      sortOrder: newSortOrder,
      views: 0,
      likes: 0,
      comments: 0,
      status: 1,
    },
  })

  revalidatePromptPaths()
}

export async function updatePrompt(id: string, formData: FormData) {
  await requireAdmin()
  const title = (formData.get('title') as string)?.trim()
  const titleEn = (formData.get('titleEn') as string | null)?.trim()
  const category = (formData.get('category') as string)?.trim()
  const categoryEn = (formData.get('categoryEn') as string | null)?.trim()
  const platform = (formData.get('toolId') as string)?.trim()
  const platformEn = (formData.get('platformEn') as string | null)?.trim()
  const platformUrl = (formData.get('platformUrl') as string | null)?.trim()
  const imageUrl = (formData.get('imageUrl') as string)?.trim()
  const promptText = (formData.get('promptText') as string)?.trim()
  const promptTextEn = (formData.get('promptTextEn') as string | null)?.trim()

  if (!id || !title || !category || !platform || !imageUrl || !promptText) {
    throw new Error('请填写完整的必填项')
  }

  await prisma.prompt.update({
    where: { id },
    data: {
      title,
      titleEn: titleEn || null,
      category,
      categoryEn: categoryEn || null,
      platform,
      platformEn: platformEn || null,
      platformUrl: platformUrl || null,
      imageUrl,
      promptText,
      promptTextEn: promptTextEn || null,
    },
  })

  revalidatePromptPaths()
}

export async function deletePrompt(id: string) {
  await requireAdmin()
  await prisma.prompt.delete({
    where: { id },
  })

  revalidatePromptPaths()
}

export async function togglePromptStatus(id: string) {
  await requireAdmin()
  const prompt = await prisma.prompt.findUnique({
    where: { id },
    select: { status: true },
  })

  if (prompt) {
    await prisma.prompt.update({
      where: { id },
      data: { status: prompt.status === 1 ? 0 : 1 },
    })

    revalidatePromptPaths()
  }
}

export async function movePromptToTop(id: string) {
  await requireAdmin()
  const allPrompts = await prisma.prompt.findMany({
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    select: { id: true },
  })

  const currentIndex = allPrompts.findIndex(prompt => prompt.id === id)
  if (currentIndex <= 0) return

  allPrompts.splice(currentIndex, 1)
  allPrompts.unshift({ id })

  await prisma.$transaction(
    allPrompts.map((prompt, index) =>
      prisma.prompt.update({
        where: { id: prompt.id },
        data: { sortOrder: index + 1 },
      })
    )
  )

  revalidatePromptPaths()
}

export async function movePromptUp(id: string) {
  await requireAdmin()
  const currentPrompt = await prisma.prompt.findUnique({
    where: { id },
    select: { sortOrder: true },
  })

  if (!currentPrompt) return

  const prevPrompt = await prisma.prompt.findFirst({
    where: { sortOrder: { lt: currentPrompt.sortOrder } },
    orderBy: { sortOrder: 'desc' },
    select: { id: true, sortOrder: true },
  })

  if (prevPrompt) {
    await prisma.$transaction([
      prisma.prompt.update({
        where: { id },
        data: { sortOrder: prevPrompt.sortOrder },
      }),
      prisma.prompt.update({
        where: { id: prevPrompt.id },
        data: { sortOrder: currentPrompt.sortOrder },
      }),
    ])

    revalidatePromptPaths()
  }
}

export async function movePromptDown(id: string) {
  await requireAdmin()
  const currentPrompt = await prisma.prompt.findUnique({
    where: { id },
    select: { sortOrder: true },
  })

  if (!currentPrompt) return

  const nextPrompt = await prisma.prompt.findFirst({
    where: { sortOrder: { gt: currentPrompt.sortOrder } },
    orderBy: { sortOrder: 'asc' },
    select: { id: true, sortOrder: true },
  })

  if (nextPrompt) {
    await prisma.$transaction([
      prisma.prompt.update({
        where: { id },
        data: { sortOrder: nextPrompt.sortOrder },
      }),
      prisma.prompt.update({
        where: { id: nextPrompt.id },
        data: { sortOrder: currentPrompt.sortOrder },
      }),
    ])

    revalidatePromptPaths()
  }
}
