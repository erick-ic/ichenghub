import { Metadata } from 'next';
import { type PromptData } from '@/components/PromptCard';
import PromptLibraryClient from '@/components/PromptLibraryClient';
import PageViewTracker from '@/components/PageViewTracker';
import prisma from '@/lib/prisma';
import { normalizePromptImages } from '@/lib/prompt-images';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const isEnglish = locale === 'en';
  const title = isEnglish
    ? 'AI Prompt Architect - Curated Prompt Templates'
    : 'AI 提示词构建器 - 精选爆款提示词模板';
  const description = isEnglish
    ? 'Browse curated AI prompt templates for image generation, writing and productivity. Copy ready-to-use prompts and turn vague ideas into precise AI instructions.'
    : '浏览精选 AI 提示词模板，覆盖图像生成、文本创作与效率场景。一键复制即用提示词，将模糊需求解构为精准的 AI 指令。';

  return {
    title,
    description,
    keywords: [
      'AI提示词', '提示词模板', 'Prompt', 'AI绘画提示词', '提示词工程',
      'AI prompts', 'prompt templates', 'prompt engineering', 'AI image prompts',
    ],
    alternates: {
      canonical: `/${locale}/prompts`,
      languages: {
        zh: '/zh/prompts',
        en: '/en/prompts',
        'x-default': '/zh/prompts',
      },
    },
    openGraph: {
      title,
      description,
      url: `https://ichenghub.cn/${locale}/prompts`,
      siteName: isEnglish ? 'iChengHub' : 'iChengHub 热荐工坊',
      locale: isEnglish ? 'en_US' : 'zh_CN',
      type: 'website',
      images: [{ url: '/brand/icon-512-v3.png', width: 512, height: 512, alt: title }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: ['/brand/icon-512-v3.png'],
    },
  };
}

export default async function PromptsPage({ params }: PageProps) {
  const { locale } = await params;
  const isEnglish = locale === 'en';

  const prompts = await prisma.prompt.findMany({
    where: { status: 1 },
    orderBy: [
      { sortOrder: 'asc' },
      { createdAt: 'desc' },
    ],
  });

  const promptData: PromptData[] = prompts.map(prompt => {
    const imageUrls = normalizePromptImages(prompt.imageUrl, prompt.imageUrls);
    return {
      id: prompt.id,
      platform: isEnglish ? (prompt.platformEn || prompt.platform) : prompt.platform,
      imageUrl: imageUrls[0] || prompt.imageUrl,
      imageUrls,
      title: isEnglish ? (prompt.titleEn || prompt.title) : prompt.title,
      category: isEnglish ? (prompt.categoryEn || prompt.category) : prompt.category,
      promptText: isEnglish ? (prompt.promptTextEn || prompt.promptText) : prompt.promptText,
      views: prompt.views,
      likes: prompt.likes,
      favorites: prompt.favorites,
      createdAt: prompt.createdAt.toISOString(),
    };
  });

  return (
    <>
      <PageViewTracker path={`/${locale}/prompts`} />
      <section className="container mx-auto px-4 py-6 md:py-8">
      <header className="mb-6 text-center">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 mb-2">
          {isEnglish ? 'AI Prompt Library' : 'AI 提示词库'}
        </h1>
        <p className="text-sm sm:text-base text-zinc-500 mx-auto xl:whitespace-nowrap">
          {isEnglish
            ? 'Browse reusable, structured AI prompt templates with copy and customization tips.'
            : '精选可复用的结构化 AI 提示词模板，支持分类浏览、一键复制与定制参考。'}
        </p>
      </header>

      {promptData.length === 0 ? (
        <div className="flex flex-col items-center justify-center min-h-[60vh]">
          <div className="text-6xl mb-6">📭</div>
          <h2 className="text-2xl font-bold text-zinc-900 mb-3">{isEnglish ? 'No prompts yet' : '暂无提示词'}</h2>
          <p className="text-zinc-500">{isEnglish ? 'Please check back later' : '敬请期待更多精彩内容'}</p>
        </div>
      ) : (
        <PromptLibraryClient prompts={promptData} isEnglish={isEnglish} />
      )}
    </section>
    </>
  );
}
