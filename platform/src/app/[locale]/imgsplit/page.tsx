import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/navigation';
import ImageSplitter from '@/components/tools/ImageSplitter';
import PageViewTracker from '@/components/PageViewTracker';
import ToolGuideSection from '@/components/tools/ToolGuideSection';
import { getToolGuide } from '@/data/tool-guides';

type Props = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'ImageSplitter' });

  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    keywords: [
      '图片分割',
      '图片切割',
      '九宫格切图',
      '在线切图',
      '朋友圈九宫格',
      '小红书切图',
      '长图分割',
      '网格切图',
      '自定义分割线',
      '不等分切图',
      '拼图拆分',
      '批量下载',
      '本地处理',
      'image splitter',
      'grid image splitter',
      'split image online',
      '3x3 grid maker',
      'instagram grid splitter',
      'custom split lines',
      'collage splitter',
      'tile image splitter',
    ],
    alternates: {
      canonical: `/${locale}/imgsplit`,
      languages: {
        zh: '/zh/imgsplit',
        en: '/en/imgsplit',
        'x-default': '/zh/imgsplit',
      },
    },
    openGraph: {
      title: t('metaTitle'),
      description: t('metaDescription'),
      url: `https://ichenghub.cn/${locale}/imgsplit`,
      siteName: locale === 'en' ? 'iChengHub' : 'iChengHub 热荐工坊',
      locale: locale === 'en' ? 'en_US' : 'zh_CN',
      type: 'website',
      images: [{ url: '/brand/icon-512-v3.png', width: 512, height: 512, alt: t('metaTitle') }],
    },
    twitter: {
      card: 'summary_large_image',
      title: t('metaTitle'),
      description: t('metaDescription'),
      images: ['/brand/icon-512-v3.png'],
    },
  };
}

export default async function ImageSplitterPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'ImageSplitter' });
  const isEn = locale === 'en';
  const guide = getToolGuide(locale, 'imgsplit');

  return (
    <>
      <PageViewTracker path="/imgsplit" resourceType="TOOL" />
      <div className="min-h-screen">
        <section className="container mx-auto px-4 py-6 md:py-8">
          <nav className="flex items-center gap-2 mb-4 text-xs sm:text-sm text-zinc-500">
            <Link href="/" className="hover:text-zinc-900 transition-colors">
              {isEn ? 'Home' : '首页'}
            </Link>
            <span className="text-zinc-400">/</span>
            <Link href="/tools" className="hover:text-zinc-900 transition-colors">
              {isEn ? 'Tools' : '工具分类'}
            </Link>
            <span className="text-zinc-400">/</span>
            <span className="text-zinc-900 font-medium">{guide.name}</span>
          </nav>

          <header className="mb-6 text-center">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 mb-2">
              {t('title')}
            </h1>
            <p className="text-sm sm:text-base text-zinc-500 mx-auto xl:whitespace-nowrap">
              {t('description')}
            </p>
          </header>

          <ImageSplitter />

          <ToolGuideSection guide={guide} locale={locale} />
        </section>
      </div>
    </>
  );
}
