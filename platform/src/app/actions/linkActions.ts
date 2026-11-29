'use server'

import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/admin-auth"

function revalidateLinkPaths() {
  revalidatePath('/ibackend')
  revalidatePath('/ibackend/links')
  revalidatePath('/')
  revalidatePath('/zh')
  revalidatePath('/en')
}

export async function createLink(_prevState: any, formData: FormData) {
  await requireAdmin()
  const name = (formData.get('name') as string)?.trim()
  const nameEn = (formData.get('nameEn') as string)?.trim()
  const desc = (formData.get('desc') as string)?.trim()
  const descEn = (formData.get('descEn') as string)?.trim()
  const url = (formData.get('url') as string)?.trim()
  const iconUrl = (formData.get('iconUrl') as string)?.trim()
  const category = (formData.get('category') as string)?.trim()
  const categoryEn = (formData.get('categoryEn') as string)?.trim()

  if (!name || !desc || !url || !category) {
    throw new Error('请填写完整的必填项')
  }

  const maxSortOrder = await prisma.navLink.aggregate({
    _max: { sortOrder: true },
  })

  const newSortOrder = maxSortOrder._max?.sortOrder !== null
    ? maxSortOrder._max.sortOrder + 1
    : 1

  await prisma.navLink.create({
    data: {
      name,
      nameEn: nameEn || null,
      desc,
      descEn: descEn || null,
      url,
      iconUrl: iconUrl || null,
      category,
      categoryEn: categoryEn || null,
      sortOrder: newSortOrder,
      status: 0,
    },
  })

  revalidateLinkPaths()
}

export async function updateLink(_prevState: any, formData: FormData) {
  await requireAdmin()
  const id = (formData.get('id') as string)?.trim()
  const name = (formData.get('name') as string)?.trim()
  const nameEn = (formData.get('nameEn') as string)?.trim()
  const desc = (formData.get('desc') as string)?.trim()
  const descEn = (formData.get('descEn') as string)?.trim()
  const url = (formData.get('url') as string)?.trim()
  const iconUrl = (formData.get('iconUrl') as string)?.trim()
  const category = (formData.get('category') as string)?.trim()
  const categoryEn = (formData.get('categoryEn') as string)?.trim()

  if (!id || !name || !desc || !url || !category) {
    throw new Error('请填写完整的必填项')
  }

  await prisma.navLink.update({
    where: { id },
    data: {
      name,
      nameEn: nameEn || null,
      desc,
      descEn: descEn || null,
      url,
      iconUrl: iconUrl || null,
      category,
      categoryEn: categoryEn || null,
    },
  })

  revalidateLinkPaths()
}

export async function deleteLink(id: string) {
  await requireAdmin()
  await prisma.navLink.delete({
    where: { id },
  })

  revalidateLinkPaths()
}

export async function toggleLinkStatus(id: string) {
  await requireAdmin()
  const link = await prisma.navLink.findUnique({
    where: { id },
    select: { status: true },
  })

  if (link) {
    const newStatus = link.status === 1 ? 0 : 1
    await prisma.navLink.update({
      where: { id },
      data: { status: newStatus },
    })
    revalidateLinkPaths()
  }
}

export async function moveLinkToTop(id: string) {
  await requireAdmin()
  const allLinks = await prisma.navLink.findMany({
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    select: { id: true },
  })

  const currentIndex = allLinks.findIndex(link => link.id === id)
  if (currentIndex <= 0) return

  allLinks.splice(currentIndex, 1)
  allLinks.unshift({ id })

  await prisma.$transaction(
    allLinks.map((link, index) =>
      prisma.navLink.update({
        where: { id: link.id },
        data: { sortOrder: index + 1 },
      })
    )
  )

  revalidateLinkPaths()
}

export async function moveLinkUp(id: string) {
  await requireAdmin()
  const currentLink = await prisma.navLink.findUnique({
    where: { id },
    select: { sortOrder: true },
  })

  if (!currentLink) return

  const prevLink = await prisma.navLink.findFirst({
    where: { sortOrder: { lt: currentLink.sortOrder } },
    orderBy: { sortOrder: 'desc' },
    select: { id: true, sortOrder: true },
  })

  if (prevLink) {
    await prisma.$transaction([
      prisma.navLink.update({
        where: { id },
        data: { sortOrder: prevLink.sortOrder },
      }),
      prisma.navLink.update({
        where: { id: prevLink.id },
        data: { sortOrder: currentLink.sortOrder },
      }),
    ])

    revalidateLinkPaths()
  }
}

export async function moveLinkDown(id: string) {
  await requireAdmin()
  const currentLink = await prisma.navLink.findUnique({
    where: { id },
    select: { sortOrder: true },
  })

  if (!currentLink) return

  const nextLink = await prisma.navLink.findFirst({
    where: { sortOrder: { gt: currentLink.sortOrder } },
    orderBy: { sortOrder: 'asc' },
    select: { id: true, sortOrder: true },
  })

  if (nextLink) {
    await prisma.$transaction([
      prisma.navLink.update({
        where: { id },
        data: { sortOrder: nextLink.sortOrder },
      }),
      prisma.navLink.update({
        where: { id: nextLink.id },
        data: { sortOrder: currentLink.sortOrder },
      }),
    ])

    revalidateLinkPaths()
  }
}
