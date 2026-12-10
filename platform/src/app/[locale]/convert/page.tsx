import { Metadata } from 'next';
import { Link } from '@/navigation';
import { ArrowRight, ShieldCheck, Sparkles, Layers, Wrench } from 'lucide-react';
import PageViewTracker from '@/components/PageViewTracker';
import ImageConverter from '@/components/tools/ImageConverter';
import {
  CONVERSION_CATEGORIES,
  CONVERSION_PAIRS,
  FORMAT_SPECS,
  type ConversionCategory,
} from '@/data/image-conversions';

type Props = {
  params: Promise<{ locale: string }>;
};

export function generateStaticParams() {
  return [{ locale: 'zh' }, { locale: 'en' }];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const isEn = locale === 'en';
  const title = isEn
    ? 'Free Online Image Format Converter — HEIC, WebP, SVG, PNG, JPG, ICO & AVIF'
    : '免费在线图片格式转换矩阵 — HEIC、WebP、SVG、PNG、JPG、ICO 与 AVIF 本地互转';
  const description = isEn
    ? `Convert HEIC to JPG, WebP to PNG, SVG to PNG, PNG to SVG, PNG to ICO, AVIF to JPG and ${CONVERSION_PAIRS.length} image formats 100% locally in your browser. Zero server uploads, batch support, completely free.`
    : `纯浏览器本地免费批量转换 ${CONVERSION_PAIRS.length} 种高频图片格式组合：HEIC 转 JPG、WebP 转 PNG、SVG 转 PNG、PNG 转 SVG、PNG 转 ICO、AVIF 转 JPG 等。原图绝不上传服务器，零等待保护隐私。`;

  return {
    title,
    description,
    keywords: isEn
      ? ['image converter', 'heic to jpg', 'webp to png', 'svg to png', 'png to ico', 'avif to jpg', 'browser local image converter']
      : ['图片格式转换', 'HEIC转JPG', 'WebP转PNG', 'SVG转PNG', 'PNG转ICO', 'AVIF转JPG', '本地图片转换器'],
    alternates: {
      canonical: `/${locale}/convert`,
      languages: {
        zh: '/zh/convert',
        en: '/en/convert',
        'x-default': '/zh/convert',
      },
    },
    openGraph: {
      title,
      description,
      url: `https://ichenghub.cn/${locale}/convert`,
      siteName: isEn ? 'iChengHub' : 'iChengHub 热荐工坊',
      locale: isEn ? 'en_US' : 'zh_CN',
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

const CATEGORY_ORDER: ConversionCategory[] = ['apple', 'web', 'vector', 'icon', 'photo'];

export default async function ImageConvertHubPage({ params }: Props) {
  const { locale } = await params;
  const isEn = locale === 'en';
  const langKey = isEn ? 'en' : 'zh';
  const baseUrl = 'https://ichenghub.cn';

  const popularPairs = CONVERSION_PAIRS.filter((p) => p.popular);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: isEn ? 'Browser-Local Image Format Converter' : '浏览器本地图片格式转换矩阵',
        url: `${baseUrl}/${locale}/convert`,
        inLanguage: isEn ? 'en' : 'zh-CN',
        description: isEn
          ? `${CONVERSION_PAIRS.length} privacy-first image format converters running 100% locally in your browser.`
          : `${CONVERSION_PAIRS.length} 个隐私优先的纯前端图片格式转换工具，原图不上传服务器。`,
      },
      {
        '@type': 'ItemList',
        itemListElement: CONVERSION_PAIRS.map((pair, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: pair[langKey].name,
          url: `${baseUrl}/${locale}/convert/${pair.slug}`,
        })),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: isEn ? 'Home' : '首页',
            item: `${baseUrl}/${locale}`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: isEn ? 'Tools' : '工具分类',
            item: `${baseUrl}/${locale}/tools`,
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: isEn ? 'Image Converter' : '图片格式转换',
            item: `${baseUrl}/${locale}/convert`,
          },
        ],
      },
    ],
  };

  return (
    <div className="min-h-screen">
      <PageViewTracker path="/convert" resourceType="TOOL" />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />

      <section className="container mx-auto px-4 py-6 md:py-8">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 mb-4 text-xs sm:text-sm text-zinc-500">
          <Link href="/" className="hover:text-zinc-900 transition-colors">
            {isEn ? 'Home' : '首页'}
          </Link>
          <span className="text-zinc-400">/</span>
          <Link href="/tools" className="hover:text-zinc-900 transition-colors">
            {isEn ? 'Tools' : '工具分类'}
          </Link>
          <span className="text-zinc-400">/</span>
          <span className="text-zinc-900 font-medium">
            {isEn ? 'Image Converter' : '图片格式转换'}
          </span>
        </nav>

        {/* Header */}
        <header className="text-center max-w-4xl mx-auto mb-6">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 mb-2">
            {isEn ? 'Browser-Local Image Format Converter' : '在线图片格式转换矩阵'}
          </h1>
          <p className="text-sm sm:text-base text-zinc-500 mx-auto">
            {isEn
              ? `Batch convert ${CONVERSION_PAIRS.length} format pairs across HEIC, WebP, SVG, PNG, JPG, AVIF, BMP, GIF & ICO — free and watermark-free.`
              : `支持 HEIC、WebP、SVG、PNG、JPG、AVIF、BMP、GIF 与 ICO 共 ${CONVERSION_PAIRS.length} 种格式批量互转，无水印免费。`}
          </p>
        </header>

        {/* Quick Universal Converter Widget */}
        <div className="apple-glass rounded-2xl p-4 sm:p-5 md:p-6 mb-10">
          <ImageConverter locale={locale} initialTo="jpg" navigateOnPairChange />
        </div>

        <div className="space-y-10">

        {/* Popular Conversions Quick Grid */}
        <section className="space-y-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#e52129]">
            <Sparkles className="w-4 h-4" />
            <span>{isEn ? 'Most Popular Conversions' : '高频热门转换'}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {popularPairs.map((pair) => {
              const copy = pair[langKey];
              return (
                <Link
                  key={pair.slug}
                  href={`/convert/${pair.slug}`}
                  className="group apple-glass-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3 transition-all hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-[#e52129]">
                        {FORMAT_SPECS[pair.from].label}
                        <ArrowRight className="w-3 h-3" />
                        {FORMAT_SPECS[pair.to].label}
                      </span>
                      <ArrowRight className="w-4 h-4 text-zinc-300 group-hover:text-[#e52129] group-hover:translate-x-0.5 transition-all" />
                    </div>
                    <h2 className="text-base font-bold text-zinc-900 group-hover:text-[#e52129] transition-colors">
                      {copy.name}
                    </h2>
                    <p className="text-xs text-zinc-500 leading-relaxed line-clamp-2">
                      {copy.subtitle}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Full Categorized Matrix Directory */}
        <section className="space-y-8">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#e52129]">
              <Layers className="w-4 h-4" />
              <span>{isEn ? 'All Conversion Tools' : '全部格式转换工具目录'}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-zinc-900">
              {isEn ? 'Browse by Use Case & Format' : '按格式与场景分类浏览'}
            </h2>
          </div>

          <div className="space-y-6">
            {CATEGORY_ORDER.map((catKey) => {
              const catInfo = CONVERSION_CATEGORIES[catKey][langKey];
              const catPairs = CONVERSION_PAIRS.filter((p) => p.category === catKey);
              return (
                <div key={catKey} className="apple-glass-card rounded-2xl p-5 sm:p-6 md:p-7 space-y-4">
                  <div className="space-y-1">
                    <h3 className="text-lg font-bold text-zinc-900">{catInfo.title}</h3>
                    <p className="text-sm text-zinc-500">{catInfo.desc}</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {catPairs.map((pair) => {
                      const copy = pair[langKey];
                      return (
                        <Link
                          key={pair.slug}
                          href={`/convert/${pair.slug}`}
                          className="group flex items-center justify-between gap-3 rounded-xl border border-zinc-200/70 bg-white/70 px-4 py-3.5 hover:border-[#e52129]/40 hover:bg-white transition-all"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-sm text-zinc-900 group-hover:text-[#e52129] transition-colors">
                              {copy.name}
                            </div>
                            <div className="text-xs text-zinc-500 truncate mt-0.5">
                              {FORMAT_SPECS[pair.from].label} → {FORMAT_SPECS[pair.to].label}
                            </div>
                          </div>
                          <ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-[#e52129] group-hover:translate-x-0.5 transition-all shrink-0" />
                        </Link>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Privacy & Related Image Tools */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-emerald-50/60 backdrop-blur-md border border-emerald-200/70 rounded-2xl p-6 space-y-3">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-700">
              <ShieldCheck className="w-4 h-4" />
              <span>{isEn ? 'Privacy-First Architecture' : '隐私优先架构'}</span>
            </div>
            <h2 className="text-lg font-bold text-zinc-900">
              {isEn ? 'Why Browser-Local Conversion Matters' : '为什么坚持纯浏览器本地转换？'}
            </h2>
            <p className="text-sm text-zinc-700 leading-relaxed">
              {isEn
                ? 'Unlike traditional online converters that upload your personal ID photos, iPhone albums, or unreleased SVG brand assets to remote servers, every converter in this matrix runs inside your browser using Canvas 2D and client-side WebAssembly/JS codecs.'
                : `与传统需要把个人证件照、iPhone 相册或未发布品牌 SVG 上传至远程服务器的网站不同，本矩阵中的全部 ${CONVERSION_PAIRS.length} 个转换工具均在你的浏览器本地通过 Canvas 2D 与前端编解码器完成，真正做到零上传、零留存。`}
            </p>
          </div>

          <div className="apple-glass-card rounded-2xl p-6 space-y-3.5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#e52129]">
              <Wrench className="w-4 h-4" />
              <span>{isEn ? 'More Local Image Tools' : '更多本地图片工具'}</span>
            </div>
            <div className="space-y-2.5">
              <Link
                href="/imgcompress"
                className="group flex items-center justify-between rounded-xl border border-zinc-200/70 bg-white/70 p-3.5 hover:border-[#e52129]/40 transition-colors"
              >
                <div>
                  <div className="text-sm font-semibold text-zinc-900 group-hover:text-[#e52129]">
                    {isEn ? 'Local Image Compressor' : '本地图片压缩器'}
                  </div>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {isEn
                      ? 'Compress JPG, PNG, WebP & HEIC with side-by-side quality preview.'
                      : '实时调节质量滑块并对比前后画质，本地无损感瘦身。'}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-[#e52129] shrink-0" />
              </Link>
              <Link
                href="/imgcrop"
                className="group flex items-center justify-between rounded-xl border border-zinc-200/70 bg-white/70 p-3.5 hover:border-[#e52129]/40 transition-colors"
              >
                <div>
                  <div className="text-sm font-semibold text-zinc-900 group-hover:text-[#e52129]">
                    {isEn ? 'Shape Image Cropper' : '形状图片裁剪器'}
                  </div>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {isEn
                      ? 'Crop circles, rounded cards, stars, or custom polygons with transparent PNG export.'
                      : '支持圆形、星形与自定义多边形裁剪，导出透明背景 PNG / WebP。'}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-[#e52129] shrink-0" />
              </Link>
              <Link
                href="/imgsplit"
                className="group flex items-center justify-between rounded-xl border border-zinc-200/70 bg-white/70 p-3.5 hover:border-[#e52129]/40 transition-colors"
              >
                <div>
                  <div className="text-sm font-semibold text-zinc-900 group-hover:text-[#e52129]">
                    {isEn ? 'Local Image Splitter' : '本地图片分割器'}
                  </div>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {isEn
                      ? 'Split images into 3×3 grids or drag custom split lines with one-click ZIP download.'
                      : '支持九宫格与拖动自定义分割线不等分切图，高清预览并一键 ZIP 打包。'}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-[#e52129] shrink-0" />
              </Link>
            </div>
          </div>
        </section>
        </div>
      </section>
    </div>
  );
}
