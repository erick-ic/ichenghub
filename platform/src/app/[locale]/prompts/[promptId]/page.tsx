import { Metadata } from 'next';
import PromptDetailCard, { PromptDetailData } from '@/components/PromptDetailCard';
import ColorExtractedImage from '@/components/ColorExtractedImage';
import LikeButton from '@/components/stats/LikeButton';
import FavoriteButton from '@/components/stats/FavoriteButton';
import CopyGenerateButton from '@/components/stats/CopyGenerateButton';
import AnimatedNumber from '@/components/stats/AnimatedNumber';
import prisma from '@/lib/prisma';
import { notFound } from 'next/navigation';
import { Eye, Tag } from 'lucide-react';
import { Link } from '@/navigation';
import ViewsTracker from '@/components/ViewsTracker';
import { cookies } from 'next/headers';
import { auth } from '../../../../../auth';
import { normalizePromptImages } from '@/lib/prompt-images';

export const revalidate = 0;

export async function generateMetadata(
  { params }: { params: { promptId: string; locale: string } }
): Promise<Metadata> {
  const { promptId, locale } = params;
  const prompt = await prisma.prompt.findUnique({ where: { id: promptId } });

  if (!prompt || prompt.status !== 1) {
    return { title: locale === 'en' ? 'Prompt Not Found' : '提示词未找到' };
  }

  const isEnglish = locale === 'en';
  const title = isEnglish && prompt.titleEn ? prompt.titleEn : prompt.title;
  const promptTextForLocale = isEnglish && prompt.promptTextEn ? prompt.promptTextEn : prompt.promptText;
  const description = promptTextForLocale.substring(0, 150) + '...';
  const siteName = isEnglish ? 'iChengHub' : 'iChengHub 热荐工坊';
  const category = isEnglish && prompt.categoryEn ? prompt.categoryEn : prompt.category;
  const ogTitle = `${title} - ${siteName}`;
  const ogImage = prompt.imageUrl || '/brand/icon-512-v3.png';

  return {
    // 只返回页面自身标题，站点名由 layout 的 title.template 统一拼接，避免标签页出现两次品牌名
    title: title,
    description: description,
    keywords: [title, category, ...(isEnglish ? ['AI prompt', 'prompt template'] : ['AI提示词', '提示词模板'])].filter(Boolean),
    alternates: {
      canonical: `/${locale}/prompts/${promptId}`,
      languages: {
        zh: `/zh/prompts/${promptId}`,
        en: `/en/prompts/${promptId}`,
        'x-default': `/zh/prompts/${promptId}`,
      },
    },
    openGraph: {
      title: ogTitle,
      description: description,
      url: `https://ichenghub.cn/${locale}/prompts/${promptId}`,
      siteName: siteName,
      locale: isEnglish ? 'en_US' : 'zh_CN',
      type: 'article',
      images: [{ url: ogImage, alt: title }],
    },
    twitter: {
      card: 'summary_large_image',
      title: ogTitle,
      description: description,
      images: [ogImage],
    },
  };
}

interface PageProps {
  params: Promise<{ locale: string; promptId: string }>;
}

export default async function PromptDetailPage({ params }: PageProps) {
  const { locale, promptId } = await params;
  const isEnglish = locale === 'en';

  const cookieStore = await cookies();
  const isLiked = cookieStore.has(`liked_${promptId}`);

  const prompt = await prisma.prompt.findUnique({
    where: { id: promptId },
  });

  if (!prompt || prompt.status !== 1) {
    notFound();
  }

  // 收藏态：所有收藏操作需登录，仅登录用户查 UserPromptFavorite，游客一律为 false
  let isFavorited = false;
  const session = await auth();
  if (session?.user?.id) {
    const fav = await prisma.userPromptFavorite.findUnique({
      where: { userId_promptId: { userId: session.user.id, promptId } },
      select: { userId: true },
    });
    isFavorited = !!fav;
  }

  const promptTitle = isEnglish ? (prompt.titleEn || prompt.title) : prompt.title;
  const category = isEnglish ? (prompt.categoryEn || prompt.category) : prompt.category;
  const platformName = isEnglish ? (prompt.platformEn || prompt.platform) : prompt.platform;

  const relatedPrompts = await prisma.prompt.findMany({
    where: {
      status: 1,
      category: prompt.category,
      id: { not: prompt.id },
    },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    take: 3,
    select: {
      id: true,
      title: true,
      titleEn: true,
      category: true,
      categoryEn: true,
    },
  });

  const primaryPromptText = isEnglish && prompt.promptTextEn ? prompt.promptTextEn : prompt.promptText;
  const promptImages = normalizePromptImages(prompt.imageUrl, prompt.imageUrls);

  const promptData: PromptDetailData = {
    id: prompt.id,
    title: prompt.title,
    titleEn: prompt.titleEn,
    promptText: prompt.promptText,
    promptTextEn: prompt.promptTextEn,
    platformName: platformName,
    platformUrl: prompt.platformUrl || undefined,
    commentsCount: prompt.comments,
    category: category,
  };

  // 结构化数据：移除虚构评分，仅保留可验证的文章信息
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: promptTitle,
    name: promptTitle,
    description: primaryPromptText.substring(0, 200) + '...',
    url: `https://ichenghub.cn/${locale}/prompts/${promptId}`,
    image: promptImages.length > 0 ? promptImages : undefined,
    inLanguage: isEnglish ? 'en' : 'zh-CN',
    author: {
      '@type': 'Organization',
      name: isEnglish ? 'Heguang Studio' : '和光工作室',
    },
    publisher: {
      '@type': 'Organization',
      name: isEnglish ? 'iChengHub' : 'iChengHub 热荐工坊',
      url: 'https://ichenghub.cn',
    },
    articleSection: category,
    keywords: [category, 'AI', 'Prompt', isEnglish ? 'prompt template' : '提示词'].filter(Boolean),
    commentCount: prompt.comments,
  };


  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <ViewsTracker promptId={promptId} path={`/${locale}/prompts/${promptId}`} />
      <div className="min-h-screen">
        <section className="container mx-auto px-4 py-8 sm:py-16">
          <nav className="flex items-center gap-2 mb-6 sm:mb-10 text-xs sm:text-sm text-zinc-500 min-w-0">
            <Link href="/" className="shrink-0 whitespace-nowrap hover:text-zinc-800 transition-colors font-medium">
              {isEnglish ? 'Home' : '首页'}
            </Link>
            <span className="shrink-0 text-zinc-400">/</span>
            <Link href="/prompts" scroll={false} className="shrink-0 whitespace-nowrap hover:text-zinc-800 transition-colors font-medium">
              {isEnglish ? 'Prompt List' : '提示词列表'}
            </Link>
            <span className="shrink-0 text-zinc-400">/</span>
            <span className="min-w-0 truncate text-zinc-800 font-semibold" title={promptTitle}>
              {promptTitle}
            </span>
          </nav>

          <div className="mb-5 sm:mb-8">
            <h1 className="text-2xl md:text-[28px] font-bold text-zinc-900 tracking-tight leading-snug">
              {promptTitle}
            </h1>
          </div>

          {/* 标签区域：分类和推荐平台（移动端保持同一行，靠缩小字号/内边距容纳） */}
          <div className="flex flex-nowrap items-center gap-0.5 sm:gap-3 mb-6">
            {category && (
              <span className="inline-flex items-center gap-0.5 sm:gap-2 min-w-0 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100 rounded-full px-1 sm:px-4 py-1.5 sm:py-2">
                <div className="w-3.5 h-3.5 sm:w-5 sm:h-5 shrink-0 rounded-full bg-gradient-to-br from-blue-400 to-indigo-500 flex items-center justify-center">
                  <Tag className="w-2 h-2 sm:w-3 sm:h-3 text-white" />
                </div>
                <span className="text-[10px] sm:text-sm font-semibold text-blue-600 truncate">{category}</span>
              </span>
            )}
            {prompt.platform && (
              <span className="inline-flex items-center gap-0.5 sm:gap-2 min-w-0 bg-gradient-to-r from-orange-50 to-amber-50 border border-orange-100 rounded-full px-1 sm:px-4 py-1.5 sm:py-2">
                <div className="w-3.5 h-3.5 sm:w-5 sm:h-5 shrink-0 rounded-full bg-gradient-to-br from-orange-400 to-amber-500 flex items-center justify-center">
                  <svg className="w-2 h-2 sm:w-3 sm:h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                </div>
                <span className="text-[10px] sm:text-sm font-medium text-orange-700 shrink-0">{isEnglish ? 'Recommended Platform:' : '推荐平台'}</span>
                {prompt.platformUrl && (
                  <a
                    href={prompt.platformUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-orange-600 font-semibold hover:text-orange-800 transition-colors flex items-center gap-0 sm:gap-1 min-w-0 text-[10px] sm:text-sm"
                  >
                    <span className="truncate">{platformName}</span>
                    <svg className="w-3 h-3 sm:w-4 sm:h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                  </a>
                )}
              </span>
            )}
          </div>

          {/* 双栏布局：移动端垂直排列，桌面端右侧与 450px 主图框精准等高对齐，避免下方缩略图条把右侧撑出大块空白 */}
          <div className="grid grid-cols-1 lg:grid-cols-[3fr,1fr] gap-8 items-start">
            {/* 左侧：图片（支持多图轮播） */}
            <div className="flex-1 min-w-0">
              <ColorExtractedImage
                src={promptImages[0] || prompt.imageUrl || ''}
                images={promptImages}
                alt={promptTitle}
                promptId={promptId}
                unoptimized={(promptImages[0] || prompt.imageUrl)?.startsWith('http')}
              />
            </div>

            {/* 右侧统计卡片与行动按钮：桌面端与 450px 主图框等高，四项均匀分布 */}
            <div
              className={`flex flex-col gap-4 lg:h-[452px] ${
                prompt.platformUrl ? 'lg:justify-between' : 'lg:justify-start'
              }`}
            >
              <div className="relative bg-white/90 backdrop-blur-md border border-zinc-100 rounded-2xl p-5 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-300 overflow-hidden h-24">
                <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-blue-100/40 to-transparent rounded-bl-full"></div>
                <div className="relative h-full flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="relative w-10 h-10 rounded-xl bg-gradient-to-br from-blue-50 to-blue-100 flex items-center justify-center eye-container ring-2 ring-blue-100/50">
                      <Eye className="w-5 h-5 text-blue-500 eye-icon" />
                      <div className="absolute inset-0 bg-blue-500/5 rounded-xl"></div>
                    </div>
                    <span className="text-zinc-500 text-sm font-medium">{isEnglish ? 'Views' : '浏览'}</span>
                  </div>
                  <AnimatedNumber value={prompt.views} className="text-3xl font-bold text-zinc-900" />
                </div>
              </div>

              <LikeButton
                promptId={promptId}
                initialLiked={isLiked}
                initialCount={prompt.likes}
                isEnglish={isEnglish}
              />

              <FavoriteButton
                resourceType="PROMPT"
                resourceId={promptId}
                initialFavorited={isFavorited}
                initialCount={prompt.favorites}
                isEnglish={isEnglish}
                isLoggedIn={!!session?.user?.id}
              />

              {prompt.platformUrl && (
                <CopyGenerateButton
                  promptText={primaryPromptText}
                  platformUrl={prompt.platformUrl}
                  promptId={promptId}
                  isEnglish={isEnglish}
                />
              )}
            </div>
          </div>

          {/* 提示词详情卡片 - 在统计卡片下方 */}
          <div className="mt-8">
            <PromptDetailCard data={promptData} isEnglish={isEnglish} />
          </div>

          {/* 提示词拆解与定制指南 */}
          <div className="mt-8 apple-glass-card rounded-2xl p-6 md:p-8 space-y-5">
            <h2 className="text-xl font-bold text-zinc-900">
              {isEnglish ? 'How to Customize and Adapt This Prompt' : '提示词结构拆解与定制建议'}
            </h2>
            <p className="text-sm md:text-base text-zinc-600 leading-relaxed">
              {isEnglish
                ? `Rather than copying this ${category} prompt verbatim every time, treat it as a reusable template. Adjust one variable at a time so you can see how ${platformName || 'your chosen model'} responds.`
                : `建议将这条「${category}」提示词视为可复用的结构模板，而非一次性固定文案。每次只修改一个维度，更容易观察 ${platformName || '目标模型'} 对不同关键词的响应规律。`}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div className="rounded-xl bg-zinc-50/80 border border-zinc-100 p-4 space-y-1.5 transition-all duration-300 hover:bg-white hover:shadow-md hover:-translate-y-0.5">
                <div className="font-semibold text-zinc-900">
                  {isEnglish ? '1. Subject & Action' : '1. 替换主体与动作'}
                </div>
                <p className="text-xs md:text-sm text-zinc-600 leading-relaxed">
                  {isEnglish
                    ? 'Swap the core subject, pose, or object while keeping lighting and camera framing intact to preserve the overall aesthetic.'
                    : '保留构图与光影描述，仅替换画面核心人物、产品或动作细节，即可快速迁移到你的具体创作主题。'}
                </p>
              </div>
              <div className="rounded-xl bg-zinc-50/80 border border-zinc-100 p-4 space-y-1.5 transition-all duration-300 hover:bg-white hover:shadow-md hover:-translate-y-0.5">
                <div className="font-semibold text-zinc-900">
                  {isEnglish ? '2. Lighting & Palette' : '2. 调整光线与色调'}
                </div>
                <p className="text-xs md:text-sm text-zinc-600 leading-relaxed">
                  {isEnglish
                    ? 'Modify time of day, key light direction, or color temperature to shift the mood from warm editorial to clean studio lighting.'
                    : '通过调整光线方向、色温与环境氛围词（如柔和自然光、高对比棚拍光）控制成片情绪。'}
                </p>
              </div>
              <div className="rounded-xl bg-zinc-50/80 border border-zinc-100 p-4 space-y-1.5 transition-all duration-300 hover:bg-white hover:shadow-md hover:-translate-y-0.5">
                <div className="font-semibold text-zinc-900">
                  {isEnglish ? '3. Model Differences' : '3. 跨模型适配与偏差'}
                </div>
                <p className="text-xs md:text-sm text-zinc-600 leading-relaxed">
                  {isEnglish
                    ? 'Different image models weigh keywords differently; if details drift, shorten repetitive adjectives and specify aspect ratio explicitly.'
                    : '不同生图模型对权重语法和词序敏感度不同；若生成结果出现偏差，可精简重复修饰词并显式指定画幅比例。'}
                </p>
              </div>
            </div>
          </div>

          {relatedPrompts.length > 0 && (
            <div className="mt-8">
              <h2 className="text-lg font-bold text-zinc-900 mb-4">
                {isEnglish ? `Related ${category} Prompts` : `更多「${category}」相关提示词`}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {relatedPrompts.map((item) => {
                  const itemTitle = isEnglish ? (item.titleEn || item.title) : item.title;
                  const itemCat = isEnglish ? (item.categoryEn || item.category) : item.category;
                  return (
                    <Link
                      key={item.id}
                      href={`/prompts/${item.id}`}
                      className="group rounded-xl apple-glass-card p-4"
                    >
                      <div className="text-xs text-zinc-400 mb-1">{itemCat}</div>
                      <div className="font-semibold text-sm text-zinc-900 group-hover:text-[#e52129] transition-colors line-clamp-2">
                        {itemTitle}
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>
      <style>{`
        .eye-icon {
          transition: transform 0.3s ease;
          transform-origin: center;
        }
        .eye-container:hover .eye-icon {
          transform: scale(1.1);
          animation: eye-blink 0.6s ease-in-out;
        }
        @keyframes eye-blink {
          0%, 40%, 100% { 
            transform: scale(1.1); 
            clip-path: inset(0 0 0 0);
          }
          50% { 
            transform: scale(1.1);
            clip-path: inset(45% 0 45% 0);
          }
        }
      `}</style>
    </>
  );
}
