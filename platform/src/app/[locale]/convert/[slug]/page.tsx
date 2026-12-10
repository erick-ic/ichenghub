import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Link } from '@/navigation';
import {
  ArrowRight,
  CheckCircle2,
  HelpCircle,
  Layers,
  ListChecks,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import PageViewTracker from '@/components/PageViewTracker';
import ImageConverter from '@/components/tools/ImageConverter';
import {
  CONVERSION_PAIRS,
  FORMAT_SPECS,
  getAllConversionSlugs,
  getConversionPair,
  getRelatedConversions,
} from '@/data/image-conversions';

type Props = {
  params: Promise<{ locale: string; slug: string }>;
};

export function generateStaticParams() {
  const slugs = getAllConversionSlugs();
  const locales = ['zh', 'en'] as const;
  return locales.flatMap((locale) => slugs.map((slug) => ({ locale, slug })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const pair = getConversionPair(slug);
  const isEn = locale === 'en';

  if (!pair) {
    return {
      title: isEn ? 'Converter Not Found' : '转换工具未找到',
    };
  }

  const copy = isEn ? pair.en : pair.zh;

  return {
    title: copy.metaTitle,
    description: copy.metaDescription,
    keywords: copy.keywords,
    alternates: {
      canonical: `/${locale}/convert/${slug}`,
      languages: {
        zh: `/zh/convert/${slug}`,
        en: `/en/convert/${slug}`,
        'x-default': `/zh/convert/${slug}`,
      },
    },
    openGraph: {
      title: copy.metaTitle,
      description: copy.metaDescription,
      url: `https://ichenghub.cn/${locale}/convert/${slug}`,
      siteName: isEn ? 'iChengHub' : 'iChengHub 热荐工坊',
      locale: isEn ? 'en_US' : 'zh_CN',
      type: 'website',
      images: [{ url: '/brand/icon-512-v3.png', width: 512, height: 512, alt: copy.metaTitle }],
    },
    twitter: {
      card: 'summary_large_image',
      title: copy.metaTitle,
      description: copy.metaDescription,
      images: ['/brand/icon-512-v3.png'],
    },
  };
}

export default async function ImageConversionDetailPage({ params }: Props) {
  const { locale, slug } = await params;
  const pair = getConversionPair(slug);

  if (!pair) {
    notFound();
  }

  const isEn = locale === 'en';
  const langKey = isEn ? 'en' : 'zh';
  const copy = pair[langKey];
  const fromSpec = FORMAT_SPECS[pair.from];
  const toSpec = FORMAT_SPECS[pair.to];
  const relatedPairs = getRelatedConversions(pair, 8);

  const baseUrl = 'https://ichenghub.cn';
  const pageUrl = `${baseUrl}/${locale}/convert/${slug}`;

  const steps = isEn
    ? [
        {
          title: `Add ${fromSpec.label} Files`,
          desc: `Drag & drop one or multiple ${fromSpec.label} files into the upload area, click to browse, or press Ctrl/Cmd + V to paste.`,
        },
        {
          title: 'Tune Optional Settings',
          desc:
            pair.to === 'ico'
              ? 'Choose the Multi-Size bundle (16–256px) or pick a single icon resolution.'
              : pair.to === 'svg'
                ? 'Choose Vector Trace (2/8/16 colors) for logos & icons, or Embedded SVG for photos.'
                : pair.from === 'svg'
                  ? 'Select 1x–4x vector scale and quality or background fill if needed.'
                  : 'Adjust output quality or background fill color to match your use case.',
        },
        {
          title: 'Click Convert Locally',
          desc: `Click Convert and your browser decodes ${fromSpec.label} and encodes ${toSpec.label} locally without uploading anything.`,
        },
        {
          title: `Download ${toSpec.label}`,
          desc: `Check the converted size and dimensions, then save individual files or click Download All.`,
        },
      ]
    : [
        {
          title: `导入 ${fromSpec.label} 图片`,
          desc: `将单张或多张 ${fromSpec.label} 文件拖入虚线框、点击选择，或直接按 Ctrl/Cmd + V 粘贴截图。`,
        },
        {
          title: '按需微调参数',
          desc:
            pair.to === 'ico'
              ? '可选择标准多尺寸合集（16–256px）或指定单一正方形图标尺寸。'
              : pair.to === 'svg'
                ? '图标与 Logo 推荐「真实矢量化（2/8/16色）」，复杂照片可切至「内嵌封装」。'
                : pair.from === 'svg'
                  ? '可自由切换 1x–4x 高清矢量倍率，或调整画质与背景色。'
                  : '根据用途微调输出画质或透明区域的背景填充颜色。',
        },
        {
          title: '点击开始本地转换',
          desc: `点击「开始转换」，浏览器将在本地内存中完成 ${fromSpec.label} 解码与 ${toSpec.label} 重编码，原图全程不经过服务器。`,
        },
        {
          title: `导出 ${toSpec.label} 文件`,
          desc: `核对转换后的体积与像素尺寸，支持单张下载或一键批量全部保存。`,
        },
      ];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SoftwareApplication',
        name: copy.title,
        description: copy.metaDescription,
        url: pageUrl,
        applicationCategory: 'MultimediaApplication',
        operatingSystem: 'Web Browser',
        inLanguage: isEn ? 'en' : 'zh-CN',
        isAccessibleForFree: true,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: isEn ? 'USD' : 'CNY',
        },
        publisher: {
          '@type': 'Organization',
          name: isEn ? 'iChengHub' : 'iChengHub 热荐工坊',
          url: baseUrl,
        },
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
          {
            '@type': 'ListItem',
            position: 4,
            name: copy.name,
            item: pageUrl,
          },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: copy.faqs.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: faq.answer,
          },
        })),
      },
    ],
  };

  return (
    <div className="min-h-screen">
      <PageViewTracker path={`/convert/${slug}`} resourceType="TOOL" />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />

      <section className="container mx-auto px-4 py-6 md:py-8">
        {/* Breadcrumb */}
        <nav className="flex flex-wrap items-center gap-2 mb-4 text-xs sm:text-sm text-zinc-500">
          <Link href="/" className="hover:text-zinc-900 transition-colors">
            {isEn ? 'Home' : '首页'}
          </Link>
          <span className="text-zinc-400">/</span>
          <Link href="/tools" className="hover:text-zinc-900 transition-colors">
            {isEn ? 'Tools' : '工具分类'}
          </Link>
          <span className="text-zinc-400">/</span>
          <Link href="/convert" className="hover:text-zinc-900 transition-colors">
            {isEn ? 'Image Converter' : '图片格式转换'}
          </Link>
          <span className="text-zinc-400">/</span>
          <span className="text-zinc-900 font-medium">{copy.name}</span>
        </nav>

        {/* Page Hero */}
        <header className="text-center max-w-4xl mx-auto mb-6">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 mb-2">
            {copy.title}
          </h1>
          <p className="text-sm sm:text-base text-zinc-500 mx-auto">
            {copy.subtitle}
          </p>
        </header>

        {/* Interactive Converter Card */}
        <div className="apple-glass rounded-2xl p-4 sm:p-5 md:p-6 mb-10">
          <ImageConverter
            locale={locale}
            initialFrom={pair.from}
            initialTo={pair.to}
            navigateOnPairChange
          />
        </div>

        <div className="space-y-8">

        {/* Why Convert + Use Cases + Privacy */}
        <section className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-stretch">
          <div className="lg:col-span-3 h-full apple-glass-card rounded-2xl p-5 sm:p-6 md:p-8 space-y-5">
            <div className="space-y-2.5">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#e52129]">
                <Sparkles className="w-4 h-4" />
                <span>{isEn ? 'Why Convert' : '转换原因与优势'}</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-zinc-900 leading-snug">
                {copy.whyTitle}
              </h2>
              <p className="text-[15px] text-zinc-600 leading-[1.85]">{copy.whyBody}</p>
            </div>

            <div className="pt-4 border-t border-zinc-200/70 space-y-3">
              <h3 className="text-base font-bold text-zinc-900">
                {isEn ? 'Common Use Cases' : '典型使用场景'}
              </h3>
              <ul className="space-y-2.5 text-sm sm:text-[15px] text-zinc-600 leading-relaxed">
                {copy.useCases.map((uc, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#e52129] shrink-0 mt-1" />
                    <span>{uc}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="lg:col-span-2 h-full flex flex-col justify-between bg-emerald-50/60 backdrop-blur-md border border-emerald-200/70 rounded-2xl p-5 sm:p-6 md:p-8 gap-5 shadow-sm">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-700">
                <ShieldCheck className="w-4 h-4" />
                <span>{isEn ? 'Zero-Upload Privacy' : '零上传隐私保障'}</span>
              </div>
              <h2 className="text-lg font-bold text-zinc-900">
                {isEn
                  ? `Private ${fromSpec.label} to ${toSpec.label} in Your Browser`
                  : `所有 ${fromSpec.label} 转 ${toSpec.label} 均在本地完成`}
              </h2>
              <ul className="space-y-3 text-sm text-zinc-700 leading-relaxed">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    {isEn
                      ? 'Your images are never uploaded to any remote server or cloud bucket.'
                      : '图片原文件绝不上传至任何云端服务器，彻底杜绝证件照与设计稿泄露风险。'}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    {isEn
                      ? 'No account registration, no daily file quotas, and zero watermarks.'
                      : '无需注册登录，不限转换次数，导出的图片无任何水印。'}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    {isEn
                      ? 'Closing or refreshing the tab immediately releases all temporary memory.'
                      : '关闭或刷新页面后，浏览器临时内存立即释放，不留存任何图片痕迹。'}
                  </span>
                </li>
              </ul>
            </div>

            <p className="text-xs text-zinc-500 pt-3 border-t border-emerald-200/60 leading-relaxed">
              {isEn ? 'Read our ' : '查看完整的 '}
              <Link href="/privacy" className="text-emerald-700 font-medium underline underline-offset-2 hover:text-emerald-800">
                {isEn ? 'Privacy Policy' : '隐私政策'}
              </Link>
              {isEn ? ' for full details on local processing.' : '，了解本站浏览器本地处理与隐私保护说明。'}
            </p>
          </div>
        </section>

        {/* How-To Steps */}
        <section className="apple-glass-card rounded-2xl p-5 sm:p-6 md:p-8 space-y-5">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#e52129]">
              <ListChecks className="w-4 h-4" />
              <span>{isEn ? 'How to Use' : '操作步骤'}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-zinc-900">
              {isEn
                ? `How to Convert ${fromSpec.label} to ${toSpec.label} Online`
                : `如何在线将 ${fromSpec.label} 转换为 ${toSpec.label}`}
            </h2>
          </div>
          <ol className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {steps.map((step, idx) => (
              <li
                key={step.title}
                className="rounded-xl border border-zinc-100 bg-zinc-50/70 p-4 sm:p-5 space-y-2"
              >
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-zinc-900 text-white text-xs font-bold">
                  {idx + 1}
                </span>
                <h3 className="font-semibold text-zinc-900 text-[15px]">{step.title}</h3>
                <p className="text-sm text-zinc-600 leading-relaxed">{step.desc}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Format Comparison Table */}
        <section className="apple-glass-card rounded-2xl p-5 sm:p-6 md:p-8 space-y-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#e52129]">
              <Layers className="w-4 h-4" />
              <span>{isEn ? 'Format Comparison' : '格式参数对比'}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-zinc-900">
              {isEn
                ? `${fromSpec.label} vs ${toSpec.label}: Key Differences`
                : `${fromSpec.label} 与 ${toSpec.label} 核心特性对比`}
            </h2>
          </div>

          {/* Mobile: Stacked Cards (no horizontal clipping) */}
          <div className="md:hidden space-y-3">
            {[
              { label: isEn ? 'Full Name' : '格式全称', from: fromSpec[langKey].fullName, to: toSpec[langKey].fullName },
              { label: isEn ? 'Compression' : '压缩方式', from: fromSpec[langKey].compression, to: toSpec[langKey].compression },
              { label: isEn ? 'Transparency' : '透明通道', from: fromSpec[langKey].transparency, to: toSpec[langKey].transparency },
              { label: isEn ? 'Compatibility' : '平台兼容性', from: fromSpec[langKey].compatibility, to: toSpec[langKey].compatibility },
              { label: isEn ? 'Best Used For' : '最适用场景', from: fromSpec[langKey].bestFor, to: toSpec[langKey].bestFor },
            ].map((row) => (
              <div
                key={row.label}
                className="rounded-xl border border-zinc-100 bg-zinc-50/70 p-4 space-y-2.5"
              >
                <div className="text-sm font-semibold text-zinc-900 pb-2 border-b border-zinc-200/70">
                  {row.label}
                </div>
                <dl className="space-y-2 text-sm">
                  <div>
                    <dt className="text-xs font-medium text-zinc-400">
                      {fromSpec.label} ({isEn ? 'Source' : '源格式'})
                    </dt>
                    <dd className="text-zinc-600 mt-0.5 leading-relaxed">{row.from}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-[#e52129]">
                      {toSpec.label} ({isEn ? 'Target' : '目标格式'})
                    </dt>
                    <dd className="text-zinc-800 mt-0.5 leading-relaxed">{row.to}</dd>
                  </div>
                </dl>
              </div>
            ))}
          </div>

          {/* Desktop / Tablet: Standard Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50/80">
                  <th className="py-3 px-4 font-semibold text-zinc-900 whitespace-nowrap">
                    {isEn ? 'Attribute' : '对比维度'}
                  </th>
                  <th className="py-3 px-4 font-semibold text-zinc-900 whitespace-nowrap">
                    {fromSpec.label} ({isEn ? 'Source' : '源格式'})
                  </th>
                  <th className="py-3 px-4 font-semibold text-[#e52129] whitespace-nowrap">
                    {toSpec.label} ({isEn ? 'Target' : '目标格式'})
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                <tr>
                  <td className="py-3 px-4 font-semibold text-zinc-900 whitespace-nowrap">
                    {isEn ? 'Full Name' : '格式全称'}
                  </td>
                  <td className="py-3 px-4 text-zinc-600">{fromSpec[langKey].fullName}</td>
                  <td className="py-3 px-4 text-zinc-700 font-medium">{toSpec[langKey].fullName}</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-semibold text-zinc-900 whitespace-nowrap">
                    {isEn ? 'Compression' : '压缩方式'}
                  </td>
                  <td className="py-3 px-4 text-zinc-600">{fromSpec[langKey].compression}</td>
                  <td className="py-3 px-4 text-zinc-700">{toSpec[langKey].compression}</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-semibold text-zinc-900 whitespace-nowrap">
                    {isEn ? 'Transparency' : '透明通道'}
                  </td>
                  <td className="py-3 px-4 text-zinc-600">{fromSpec[langKey].transparency}</td>
                  <td className="py-3 px-4 text-zinc-700">{toSpec[langKey].transparency}</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-semibold text-zinc-900 whitespace-nowrap">
                    {isEn ? 'Compatibility' : '平台兼容性'}
                  </td>
                  <td className="py-3 px-4 text-zinc-600">{fromSpec[langKey].compatibility}</td>
                  <td className="py-3 px-4 text-zinc-700">{toSpec[langKey].compatibility}</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-semibold text-zinc-900 whitespace-nowrap">
                    {isEn ? 'Best Used For' : '最适用场景'}
                  </td>
                  <td className="py-3 px-4 text-zinc-600">{fromSpec[langKey].bestFor}</td>
                  <td className="py-3 px-4 text-zinc-700">{toSpec[langKey].bestFor}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Dedicated FAQ Section */}
        <section className="apple-glass-card rounded-2xl p-5 sm:p-6 md:p-8 space-y-5">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#e52129]">
              <HelpCircle className="w-4 h-4" />
              <span>FAQ</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-zinc-900">
              {isEn
                ? `${copy.name} Frequently Asked Questions`
                : `${copy.name} 常见问题`}
            </h2>
          </div>
          <div className="divide-y divide-zinc-100">
            {copy.faqs.map((faq) => (
              <div key={faq.question} className="py-4 first:pt-0 last:pb-0 space-y-1.5">
                <h3 className="text-[15px] sm:text-base font-semibold text-zinc-900">
                  {faq.question}
                </h3>
                <p className="text-sm sm:text-[15px] text-zinc-600 leading-[1.8]">{faq.answer}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Internal Linking Matrix: Related Conversions + Other Image Tools */}
        <section className="apple-glass-card rounded-2xl p-5 sm:p-6 md:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#e52129]">
                <Wrench className="w-4 h-4" />
                <span>{isEn ? 'Related Conversions' : '相关图片格式转换'}</span>
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-zinc-900">
                {isEn ? 'Explore More Format Converters' : '更多本地格式互转工具'}
              </h2>
            </div>
            <Link
              href="/convert"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#e52129] hover:underline"
            >
              <span>
                {isEn
                  ? `View All ${CONVERSION_PAIRS.length} Converters`
                  : `查看全部 ${CONVERSION_PAIRS.length} 种转换`}
              </span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {relatedPairs.map((rel) => {
              const relCopy = rel[langKey];
              return (
                <Link
                  key={rel.slug}
                  href={`/convert/${rel.slug}`}
                  className="group flex items-center justify-between gap-2 rounded-xl border border-zinc-200/70 bg-white/75 px-4 py-3 hover:border-[#e52129]/40 hover:bg-white transition-all"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-zinc-900 group-hover:text-[#e52129] transition-colors truncate">
                      {relCopy.name}
                    </div>
                    <div className="text-xs text-zinc-400">
                      {FORMAT_SPECS[rel.from].label} → {FORMAT_SPECS[rel.to].label}
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-[#e52129] group-hover:translate-x-0.5 transition-all shrink-0" />
                </Link>
              );
            })}
          </div>

          <div className="pt-4 border-t border-zinc-200/70 flex flex-wrap items-center gap-3 text-xs sm:text-sm">
            <span className="text-zinc-500 font-medium">
              {isEn ? 'Also try:' : '延伸图片工具：'}
            </span>
            <Link
              href="/imgcompress"
              className="rounded-full border border-zinc-200 bg-white/80 px-3.5 py-1.5 font-medium text-zinc-700 hover:border-[#e52129] hover:text-[#e52129] transition-colors"
            >
              {isEn ? 'Local Image Compressor' : '本地图片压缩器'}
            </Link>
            <Link
              href="/imgcrop"
              className="rounded-full border border-zinc-200 bg-white/80 px-3.5 py-1.5 font-medium text-zinc-700 hover:border-[#e52129] hover:text-[#e52129] transition-colors"
            >
              {isEn ? 'Shape Image Cropper' : '形状图片裁剪器'}
            </Link>
            <Link
              href="/imgsplit"
              className="rounded-full border border-zinc-200 bg-white/80 px-3.5 py-1.5 font-medium text-zinc-700 hover:border-[#e52129] hover:text-[#e52129] transition-colors"
            >
              {isEn ? 'Local Image Splitter' : '本地图片分割器'}
            </Link>
            <Link
              href="/qrcode"
              className="rounded-full border border-zinc-200 bg-white/80 px-3.5 py-1.5 font-medium text-zinc-700 hover:border-[#e52129] hover:text-[#e52129] transition-colors"
            >
              {isEn ? 'Offline QR Code Generator' : '静态二维码生成器'}
            </Link>
            <Link
              href="/barcode"
              className="rounded-full border border-zinc-200 bg-white/80 px-3.5 py-1.5 font-medium text-zinc-700 hover:border-[#e52129] hover:text-[#e52129] transition-colors"
            >
              {isEn ? 'Local Barcode Generator' : '本地条形码生成器'}
            </Link>
            <Link
              href="/codecard"
              className="rounded-full border border-zinc-200 bg-white/80 px-3.5 py-1.5 font-medium text-zinc-700 hover:border-[#e52129] hover:text-[#e52129] transition-colors"
            >
              {isEn ? 'Code & Prompt Card Generator' : '代码与提示词卡片生成器'}
            </Link>
            <Link
              href="/videogif"
              className="rounded-full border border-zinc-200 bg-white/80 px-3.5 py-1.5 font-medium text-zinc-700 hover:border-[#e52129] hover:text-[#e52129] transition-colors"
            >
              {isEn ? 'Local Video to GIF Converter' : '本地视频转 GIF 工具'}
            </Link>
          </div>
        </section>
        </div>
      </section>
    </div>
  );
}
