import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { withMetrics } from '@/app/actions/withMetrics';
import { CONVERSION_PAIRS } from '@/data/image-conversions';
import { getAllGuides } from '@/data/guides';

export const dynamic = 'force-dynamic';

interface BuiltInSearchEntry {
  id: string;
  title: string;
  titleEn: string;
  description: string;
  descriptionEn: string;
  url: string;
  iconUrl?: string;
  category: string;
  categoryEn: string;
  type: 'tool' | 'convert' | 'guide';
  keywords?: string[];
}

const BUILTIN_TOOLS: BuiltInSearchEntry[] = [
  {
    id: 'builtin-convert',
    title: '图片格式互转矩阵',
    titleEn: 'Image Format Converter Matrix',
    description: '纯浏览器本地批量互转 HEIC、WebP、SVG、PNG、JPG、ICO 与 AVIF 等 27 种格式组合。',
    descriptionEn: 'Batch convert 27 image format pairs including HEIC, WebP, SVG, PNG, JPG, ICO & AVIF locally.',
    url: '/convert',
    category: '自研工具',
    categoryEn: 'Built-in Tools',
    type: 'tool',
    keywords: ['图片转换', '格式转换', 'image converter', 'heic', 'webp', 'svg', 'ico', 'avif', 'png', 'jpg'],
  },
  {
    id: 'builtin-imgcompress',
    title: '本地图片压缩器',
    titleEn: 'Local Image Compressor',
    description: '浏览器本地压缩 JPG、PNG、WebP 与 HEIC，支持质量滑块调节与前后画质对比，零上传。',
    descriptionEn: 'Compress JPG, PNG, WebP & HEIC locally in your browser with quality preview and zero uploads.',
    url: '/imgcompress',
    category: '自研工具',
    categoryEn: 'Built-in Tools',
    type: 'tool',
    keywords: ['图片压缩', '在线压缩', 'compress', 'jpg', 'png', 'webp', 'heic'],
  },
  {
    id: 'builtin-imgcrop',
    title: '形状图片裁剪器',
    titleEn: 'Shape Image Cropper',
    description: '支持圆形、星形、圆角与自定义多边形裁剪，导出透明背景 PNG / WebP。',
    descriptionEn: 'Crop circles, stars, rounded cards, or custom polygons with transparent PNG / WebP export.',
    url: '/imgcrop',
    category: '自研工具',
    categoryEn: 'Built-in Tools',
    type: 'tool',
    keywords: ['图片裁剪', '圆形裁剪', '头像裁剪', 'shape cropper', 'crop'],
  },
  {
    id: 'builtin-imgsplit',
    title: '本地图片分割器',
    titleEn: 'Local Image Splitter',
    description: '浏览器本地网格切图，支持九宫格预设、拖动自定义分割线、放大预览与 ZIP 一键批量下载。',
    descriptionEn: 'Split images into equal grids or drag custom split lines locally with zoom preview and ZIP download.',
    url: '/imgsplit',
    category: '自研工具',
    categoryEn: 'Built-in Tools',
    type: 'tool',
    keywords: ['图片分割', '图片切割', '九宫格', '切图', '自定义分割线', '不等分切图', '拼图拆分', 'image splitter', 'grid split', 'custom split', 'tile'],
  },
  {
    id: 'builtin-qrcode',
    title: '静态二维码生成器',
    titleEn: 'Offline QR Code Generator',
    description: '离线生成永不过期的静态二维码，支持高清 PNG 与矢量 SVG 导出，无短链追踪。',
    descriptionEn: 'Generate permanent offline static QR codes in high-res PNG and vector SVG with zero tracking.',
    url: '/qrcode',
    category: '自研工具',
    categoryEn: 'Built-in Tools',
    type: 'tool',
    keywords: ['二维码', '二维码生成', 'qr code', 'qrcode', 'svg'],
  },
  {
    id: 'builtin-barcode',
    title: '本地条形码生成器',
    titleEn: 'Local Barcode Generator',
    description: '纯浏览器本地生成 CODE128、EAN-13、UPC-A、CODE39、ITF-14 等 20 种条形码，支持高清 PNG/SVG 导出与复制。',
    descriptionEn: 'Generate 20 standard barcode formats (CODE128, EAN-13, UPC-A, CODE39, ITF-14) locally with PNG/SVG export and clipboard copy.',
    url: '/barcode',
    category: '自研工具',
    categoryEn: 'Built-in Tools',
    type: 'tool',
    keywords: ['条形码', '条码', '条形码生成', 'barcode', 'code128', 'ean13', 'upc', 'code39', 'itf14'],
  },
  {
    id: 'builtin-codecard',
    title: '代码与提示词卡片生成器',
    titleEn: 'Code & Prompt Card Generator',
    description: '本地版 Ray.so / Carbon：将代码片段或 AI 提示词渲染为带 macOS 窗口框、渐变背景与语法高亮的高清 PNG/WebP/SVG 图。',
    descriptionEn: 'Local Ray.so / Carbon alternative: render code snippets or AI prompts into macOS-framed PNG, WebP, and SVG cards with syntax highlighting.',
    url: '/codecard',
    category: '自研工具',
    categoryEn: 'Built-in Tools',
    type: 'tool',
    keywords: ['代码卡片', '代码截图', '提示词卡片', 'ray.so', 'carbon', 'codecard', 'code screenshot', 'prompt card', '语法高亮', 'macos'],
  },
  {
    id: 'builtin-videogif',
    title: '本地视频转 GIF 工具',
    titleEn: 'Local Video to GIF Converter',
    description: '浏览器本地将 MP4、WebM、MOV 视频片段转为高清 GIF 动图，支持时间轴裁剪、倍速、倒放与往返循环，全程零上传。',
    descriptionEn: 'Convert MP4, WebM, and MOV clips into animated GIFs locally in your browser with trimming, speed, reverse, and boomerang modes — zero uploads.',
    url: '/videogif',
    category: '自研工具',
    categoryEn: 'Built-in Tools',
    type: 'tool',
    keywords: ['视频转gif', 'mp4转gif', 'mov转gif', 'webm转gif', 'gif制作', '表情包', '动图', 'videogif', 'video to gif', 'gif maker', 'boomerang'],
  },
  {
    id: 'builtin-aiquota',
    title: 'AI 额度追踪器',
    titleEn: 'AI Quota Tracker',
    description: '本地隐私记录多平台 AI 配额、订阅周期与每日签到，支持 JSON 备份。',
    descriptionEn: 'Track multi-platform AI limits, renewal cycles, and daily check-ins privately in LocalStorage.',
    url: '/aiquota',
    category: '自研工具',
    categoryEn: 'Built-in Tools',
    type: 'tool',
    keywords: ['AI额度', '额度追踪', '配额管理', 'ai quota', 'tracker'],
  },
];

function normalizeInternalPath(url: string | null | undefined): string {
  if (!url) return '';
  return url.trim().replace(/^\/(zh|en)(?=\/|$)/, '').replace(/\/+$/, '') || '/';
}

function buildStaticSearchItems(): BuiltInSearchEntry[] {
  const convertItems: BuiltInSearchEntry[] = CONVERSION_PAIRS.map((pair) => ({
    id: `convert-${pair.slug}`,
    title: pair.zh.name,
    titleEn: pair.en.name,
    description: pair.zh.subtitle,
    descriptionEn: pair.en.subtitle,
    url: `/convert/${pair.slug}`,
    category: '图片格式转换',
    categoryEn: 'Format Converter',
    type: 'convert',
    keywords: [...pair.zh.keywords, ...pair.en.keywords, pair.slug, pair.from, pair.to],
  }));

  const zhGuides = getAllGuides('zh');
  const enGuideMap = new Map(getAllGuides('en').map((g) => [g.slug, g]));

  const guideItems: BuiltInSearchEntry[] = zhGuides.map((zhGuide) => {
    const enGuide = enGuideMap.get(zhGuide.slug);
    return {
      id: `guide-${zhGuide.slug}`,
      title: zhGuide.title,
      titleEn: enGuide?.title ?? zhGuide.title,
      description: zhGuide.summary,
      descriptionEn: enGuide?.summary ?? zhGuide.summary,
      url: `/guides/${zhGuide.slug}`,
      category: zhGuide.category,
      categoryEn: enGuide?.category ?? zhGuide.category,
      type: 'guide',
      keywords: [zhGuide.slug, zhGuide.category, enGuide?.category ?? ''].filter(Boolean),
    };
  });

  return [...BUILTIN_TOOLS, ...convertItems, ...guideItems];
}

const handler = async function GET() {
  const staticItems = buildStaticSearchItems();

  try {
    const [tools, links, blogs, prompts] = await Promise.all([
      prisma.toolCard.findMany({
        where: { status: 1 },
        select: {
          id: true, name: true, nameEn: true, desc: true, descEn: true,
          url: true, logoUrl: true, category: true, categoryEn: true,
        },
      }),
      prisma.navLink.findMany({
        where: { status: 1 },
        select: {
          id: true, name: true, nameEn: true, desc: true, descEn: true,
          url: true, iconUrl: true, category: true, categoryEn: true,
        },
      }),
      prisma.blog.findMany({
        where: { status: 1 },
        select: {
          id: true,
          titleZh: true,
          titleEn: true,
          excerptZh: true,
          excerptEn: true,
          categoryZh: true,
          categoryEn: true,
        },
        orderBy: { createdAt: 'desc' as const },
        take: 60,
      }),
      prisma.prompt.findMany({
        where: { status: 1 },
        select: {
          id: true,
          title: true,
          titleEn: true,
          category: true,
          categoryEn: true,
          platform: true,
          platformEn: true,
          promptText: true,
          promptTextEn: true,
        },
        orderBy: { likes: 'desc' as const },
        take: 80,
      }),
    ]);

    const dbToolPaths = new Set(
      tools.map((t) => normalizeInternalPath(t.url)).filter(Boolean),
    );

    // Deduplicate built-in tools if the DB ToolCard table already contains the same internal path
    const dedupedStaticItems = staticItems.filter((item) => {
      if (item.type !== 'tool') return true;
      return !dbToolPaths.has(normalizeInternalPath(item.url));
    });

    const toolItems = tools.map((tool) => ({
      id: `tool-${tool.id}`,
      title: tool.name,
      titleEn: tool.nameEn,
      description: tool.desc,
      descriptionEn: tool.descEn,
      url: tool.url || '',
      iconUrl: tool.logoUrl,
      category: tool.category,
      categoryEn: tool.categoryEn,
      type: 'tool' as const,
    }));

    const linkItems = links.map((link) => ({
      id: `link-${link.id}`,
      title: link.name,
      titleEn: link.nameEn,
      description: link.desc,
      descriptionEn: link.descEn,
      url: link.url,
      iconUrl: link.iconUrl,
      category: link.category,
      categoryEn: link.categoryEn,
      type: 'link' as const,
    }));

    const blogItems = blogs.map((blog) => ({
      id: `blog-${blog.id}`,
      title: blog.titleZh,
      titleEn: blog.titleEn,
      description: blog.excerptZh || blog.categoryZh,
      descriptionEn: blog.excerptEn || blog.categoryEn,
      url: `/blog/${blog.id}`,
      iconUrl: undefined as string | undefined,
      category: blog.categoryZh,
      categoryEn: blog.categoryEn,
      type: 'blog' as const,
    }));

    const promptItems = prompts.map((p) => {
      const snippet = (t: string, max = 80) =>
        t.length > max ? t.slice(0, max) + '…' : t;
      return {
        id: `prompt-${p.id}`,
        title: p.title,
        titleEn: p.titleEn,
        description: snippet(p.promptText || p.platform || '', 80),
        descriptionEn: snippet(p.promptTextEn || p.promptText || p.platformEn || '', 80),
        url: `/prompts/${p.id}`,
        iconUrl: undefined as string | undefined,
        category: p.category,
        categoryEn: p.categoryEn,
        type: 'prompt' as const,
      };
    });

    const allItems = [
      ...dedupedStaticItems,
      ...toolItems,
      ...linkItems,
      ...blogItems,
      ...promptItems,
    ];

    return NextResponse.json(allItems, {
      headers: {
        'Cache-Control': 'public, max-age=60, stale-while-revalidate=300',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'X-XSS-Protection': '1; mode=block',
      },
    });
  } catch (error) {
    console.error('Search API error (falling back to static items):', error);
    return NextResponse.json(staticItems, {
      headers: {
        'Cache-Control': 'public, max-age=30',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }
};

const trackedGet = withMetrics(handler);
export { trackedGet as GET };
