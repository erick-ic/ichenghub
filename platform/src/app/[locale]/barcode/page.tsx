import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/navigation';
import BarcodeGenerator from '@/components/tools/barcode/BarcodeGenerator';
import PageViewTracker from '@/components/PageViewTracker';
import ToolGuideSection from '@/components/tools/ToolGuideSection';
import { getToolGuide } from '@/data/tool-guides';

type Props = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'Barcode' });
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    keywords: [
      '条形码生成器',
      '在线条形码生成',
      '免费条形码',
      '本地生成',
      'CODE128',
      'CODE39',
      'EAN13',
      'EAN-13',
      'UPC',
      'UPC-A',
      'ITF14',
      'ITF-14',
      'MSI',
      'SVG',
      'PNG',
      'barcode generator',
      'online barcode generator',
      'free barcode maker',
      'code128 generator',
      'ean13 generator',
    ],
    alternates: {
      canonical: `/${locale}/barcode`,
      languages: {
        zh: '/zh/barcode',
        en: '/en/barcode',
        'x-default': '/zh/barcode',
      },
    },
    openGraph: {
      title: t('metaTitle'),
      description: t('metaDescription'),
      url: `https://ichenghub.cn/${locale}/barcode`,
      siteName: locale === 'en' ? 'iChengHub' : 'iChengHub 热荐工坊',
      locale: locale === 'en' ? 'en_US' : 'zh_CN',
      type: 'website',
      images: [{ url: '/brand/icon-512-v2.png', width: 512, height: 512, alt: t('metaTitle') }],
    },
    twitter: {
      card: 'summary_large_image',
      title: t('metaTitle'),
      description: t('metaDescription'),
      images: ['/brand/icon-512-v2.png'],
    },
  };
}

export default async function BarcodePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'Barcode' });
  const isEn = locale === 'en';
  const guide = getToolGuide(locale, 'barcode');

  return (
    <>
      <PageViewTracker path="/barcode" resourceType="TOOL" />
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

          {/* Title / Description */}
          <header className="mb-6 text-center">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 mb-2">
              {t('title')}
            </h1>
            <p className="text-sm sm:text-base text-zinc-500 mx-auto xl:whitespace-nowrap">
              {t('description')}
            </p>
          </header>

          {/* Generator: mobile single-column / desktop 50-50 layout */}
          <BarcodeGenerator />

          {/* Privacy */}
          <p className="mt-10 text-center text-xs text-gray-400 mx-auto leading-relaxed lg:whitespace-nowrap">
            {t('privacy')}
          </p>

          <ToolGuideSection guide={guide} locale={locale} />
        </section>
      </div>
    </>
  );
}
