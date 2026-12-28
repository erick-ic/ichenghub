'use server';

import prisma from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/admin-auth';

function revalidateBlogPaths(id?: string) {
  revalidatePath('/ibackend');
  revalidatePath('/ibackend/blogs');
  revalidatePath('/zh/blog');
  revalidatePath('/en/blog');
  if (id) {
    revalidatePath(`/zh/blog/${id}`);
    revalidatePath(`/en/blog/${id}`);
  }
}

export async function createBlog(formData: FormData) {
  try {
    await requireAdmin();

    const titleZh = (formData.get('titleZh') as string)?.trim();
    const titleEn = (formData.get('titleEn') as string)?.trim();
    const excerptZh = (formData.get('excerptZh') as string)?.trim() || '';
    const excerptEn = (formData.get('excerptEn') as string)?.trim() || '';
    const categoryZh = (formData.get('categoryZh') as string)?.trim() || '';
    const categoryEn = (formData.get('categoryEn') as string)?.trim() || '';
    const contentZh = formData.get('contentZh') as string;
    const contentEn = formData.get('contentEn') as string;
    const parsedStatus = parseInt((formData.get('status') as string) || '0', 10);
    const status = parsedStatus === 1 ? 1 : 0;

    if (!titleZh || !titleEn || !contentZh || !contentEn) {
      const missing = [];
      if (!titleZh) missing.push('titleZh');
      if (!titleEn) missing.push('titleEn');
      if (!contentZh) missing.push('contentZh');
      if (!contentEn) missing.push('contentEn');
      return { success: false, error: `缺少必填字段: ${missing.join(', ')}` };
    }

    const blog = await prisma.$transaction(async (tx) => {
      await tx.blog.updateMany({
        where: { sortOrder: { gt: 0 } },
        data: { sortOrder: { increment: 1 } },
      });

      return tx.blog.create({
        data: {
          titleZh,
          titleEn,
          excerptZh,
          excerptEn,
          categoryZh,
          categoryEn,
          contentZh,
          contentEn,
          status,
          sortOrder: 1,
        },
      });
    });

    revalidateBlogPaths(blog.id);

    return { success: true, blog };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : '创建文章失败';
    console.error('Failed to create blog:', errorMessage);
    return { success: false, error: errorMessage };
  }
}

export async function updateBlog(formData: FormData) {
  try {
    await requireAdmin();

    const id = (formData.get('id') as string)?.trim();
    const titleZh = (formData.get('titleZh') as string)?.trim();
    const titleEn = (formData.get('titleEn') as string)?.trim();
    const excerptZh = (formData.get('excerptZh') as string)?.trim() || '';
    const excerptEn = (formData.get('excerptEn') as string)?.trim() || '';
    const categoryZh = (formData.get('categoryZh') as string)?.trim() || '';
    const categoryEn = (formData.get('categoryEn') as string)?.trim() || '';
    const contentZh = formData.get('contentZh') as string;
    const contentEn = formData.get('contentEn') as string;
    const parsedStatus = parseInt((formData.get('status') as string) || '0', 10);
    const status = parsedStatus === 1 ? 1 : 0;
    const parsedSortOrder = parseInt((formData.get('sortOrder') as string) || '0', 10);
    const sortOrder = Number.isFinite(parsedSortOrder) && parsedSortOrder > 0 ? parsedSortOrder : 1;

    if (!id || !titleZh || !titleEn || !contentZh || !contentEn) {
      return { success: false, error: '缺少必填字段' };
    }

    const blog = await prisma.$transaction(async (tx) => {
      const existing = await tx.blog.findUnique({ where: { id }, select: { sortOrder: true } });
      if (!existing) {
        throw new Error('文章不存在');
      }

      if (existing.sortOrder !== sortOrder) {
        if (existing.sortOrder === 0) {
          const target = await tx.blog.findFirst({
            where: { sortOrder },
            select: { id: true },
          });
          if (target) {
            await tx.blog.updateMany({
              where: { sortOrder: { gte: sortOrder }, id: { not: id } },
              data: { sortOrder: { increment: 1 } },
            });
          }
        } else if (sortOrder < existing.sortOrder) {
          await tx.blog.updateMany({
            where: {
              sortOrder: { gte: sortOrder, lt: existing.sortOrder },
              id: { not: id },
            },
            data: { sortOrder: { increment: 1 } },
          });
        } else {
          await tx.blog.updateMany({
            where: {
              sortOrder: { gt: existing.sortOrder, lte: sortOrder },
              id: { not: id },
            },
            data: { sortOrder: { decrement: 1 } },
          });
        }
      }

      return tx.blog.update({
        where: { id },
        data: {
          titleZh,
          titleEn,
          excerptZh,
          excerptEn,
          categoryZh,
          categoryEn,
          contentZh,
          contentEn,
          status,
          sortOrder,
        },
      });
    });

    revalidateBlogPaths(id);

    return { success: true, blog };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : '更新文章失败';
    console.error('Failed to update blog:', error);
    return { success: false, error: errorMessage };
  }
}

export async function updateBlogsSortOrder(updates: { id: string; sortOrder: number }[]) {
  try {
    await requireAdmin();

    if (!Array.isArray(updates) || updates.length === 0) {
      return { success: true };
    }

    const validUpdates = updates.filter(
      (u) => typeof u.id === 'string' && u.id.length > 0 && Number.isInteger(u.sortOrder) && u.sortOrder > 0
    );

    if (validUpdates.length === 0) {
      return { success: true };
    }

    await prisma.$transaction(
      validUpdates.map(({ id, sortOrder }) =>
        prisma.blog.update({
          where: { id },
          data: { sortOrder },
        })
      )
    );

    revalidateBlogPaths();

    return { success: true };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : '更新排序失败';
    console.error('Failed to update blogs sort order:', error);
    return { success: false, error: errorMessage };
  }
}

export async function deleteBlog(id: string) {
  try {
    await requireAdmin();

    await prisma.blog.delete({
      where: { id },
    });

    revalidateBlogPaths(id);

    return { success: true };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : '删除文章失败';
    console.error('Failed to delete blog:', error);
    return { success: false, error: errorMessage };
  }
}

export async function getBlogs(
  query?: string,
  page: number = 1,
  pageSize: number = 20,
  category?: string,
  status?: 'ALL' | '1' | '0'
) {
  try {
    await requireAdmin();

    const safePage = Math.max(1, Number.isFinite(page) ? Math.floor(page) : 1);
    const safePageSize = Math.min(100, Math.max(1, Number.isFinite(pageSize) ? Math.floor(pageSize) : 20));

    const trimmedQuery = query?.trim();
    const conditions: Record<string, unknown>[] = [];
    if (trimmedQuery) {
      conditions.push({
        OR: [
          { titleZh: { contains: trimmedQuery, mode: 'insensitive' as const } },
          { titleEn: { contains: trimmedQuery, mode: 'insensitive' as const } },
          { categoryZh: { contains: trimmedQuery, mode: 'insensitive' as const } },
          { categoryEn: { contains: trimmedQuery, mode: 'insensitive' as const } },
          { excerptZh: { contains: trimmedQuery, mode: 'insensitive' as const } },
          { excerptEn: { contains: trimmedQuery, mode: 'insensitive' as const } },
        ],
      });
    }
    if (category && category !== 'ALL') {
      conditions.push({ categoryZh: category });
    }
    if (status === '1' || status === '0') {
      conditions.push({ status: Number(status) });
    }

    const where = conditions.length > 0 ? { AND: conditions } : {};

    const [total, categoryRows, publishedCount, draftCount] = await Promise.all([
      prisma.blog.count({ where }),
      prisma.blog.findMany({
        distinct: ['categoryZh'],
        select: { categoryZh: true },
        orderBy: { categoryZh: 'asc' },
      }),
      prisma.blog.count({ where: { ...where, status: 1 } }),
      prisma.blog.count({ where: { ...where, status: 0 } }),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / safePageSize));
    const clampedPage = totalPages > 0 ? Math.max(1, Math.min(safePage, totalPages)) : 1;

    const blogs = await prisma.blog.findMany({
      where,
      orderBy: [
        { sortOrder: 'asc' },
        { createdAt: 'desc' },
      ],
      skip: (clampedPage - 1) * safePageSize,
      take: safePageSize,
    });

    const categories = categoryRows
      .map((row) => row.categoryZh?.trim())
      .filter((c): c is string => Boolean(c));

    return { success: true, blogs, total, totalPages, currentPage: clampedPage, pageSize: safePageSize, categories, publishedCount, draftCount };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : '获取文章列表失败';
    console.error('Failed to get blogs:', error);
    return { success: false, error: errorMessage, blogs: [], categories: [] };
  }
}
