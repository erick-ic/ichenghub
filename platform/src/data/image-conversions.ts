export type SourceFormatId = 'heic' | 'webp' | 'svg' | 'png' | 'jpg' | 'avif' | 'bmp' | 'gif';
export type TargetFormatId = 'jpg' | 'png' | 'webp' | 'ico' | 'avif' | 'bmp' | 'svg';
export type FormatId = SourceFormatId | TargetFormatId;

export type ConversionCategory = 'apple' | 'web' | 'vector' | 'icon' | 'photo';

export interface FormatSpec {
  id: FormatId;
  label: string;
  extension: string;
  mime: string;
  accept: string[];
  supportsTransparency: boolean;
  lossy: 'lossy' | 'lossless' | 'both';
  zh: {
    fullName: string;
    compression: string;
    transparency: string;
    compatibility: string;
    bestFor: string;
  };
  en: {
    fullName: string;
    compression: string;
    transparency: string;
    compatibility: string;
    bestFor: string;
  };
}

export interface LocalizedConversionCopy {
  name: string;
  title: string;
  subtitle: string;
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
  whyTitle: string;
  whyBody: string;
  useCases: string[];
  faqs: Array<{ question: string; answer: string }>;
}

export interface ConversionPair {
  slug: string;
  from: SourceFormatId;
  to: TargetFormatId;
  category: ConversionCategory;
  popular?: boolean;
  zh: LocalizedConversionCopy;
  en: LocalizedConversionCopy;
}

export const FORMAT_SPECS: Record<FormatId, FormatSpec> = {
  heic: {
    id: 'heic',
    label: 'HEIC',
    extension: 'heic',
    mime: 'image/heic',
    accept: ['.heic', '.heif', 'image/heic', 'image/heif'],
    supportsTransparency: true,
    lossy: 'lossy',
    zh: {
      fullName: 'HEIC / HEIF（苹果高效图像格式）',
      compression: '高压缩比有损 / 无损（HEVC）',
      transparency: '支持透明通道',
      compatibility: '苹果生态原生支持，Windows 及部分网页兼容性较差',
      bestFor: 'iPhone / iPad 原图拍摄与相册存储',
    },
    en: {
      fullName: 'HEIC / HEIF (High Efficiency Image Format)',
      compression: 'High-efficiency lossy / lossless (HEVC)',
      transparency: 'Supports alpha transparency',
      compatibility: 'Native on Apple devices; limited on Windows & older web apps',
      bestFor: 'iPhone and iPad camera capture and photo library storage',
    },
  },
  jpg: {
    id: 'jpg',
    label: 'JPG',
    extension: 'jpg',
    mime: 'image/jpeg',
    accept: ['.jpg', '.jpeg', 'image/jpeg'],
    supportsTransparency: false,
    lossy: 'lossy',
    zh: {
      fullName: 'JPG / JPEG（联合图像专家组格式）',
      compression: '有损压缩（体积小、色彩平滑）',
      transparency: '不支持透明背景',
      compatibility: '全平台、全浏览器及所有办公软件 100% 通用',
      bestFor: '实拍照片、社交媒体分享、证件上传与文档配图',
    },
    en: {
      fullName: 'JPG / JPEG (Joint Photographic Experts Group)',
      compression: 'Lossy compression (small size, rich gradients)',
      transparency: 'No transparency support',
      compatibility: 'Universal 100% support across all devices, OSes, and apps',
      bestFor: 'Photographs, social sharing, forms, and office documents',
    },
  },
  png: {
    id: 'png',
    label: 'PNG',
    extension: 'png',
    mime: 'image/png',
    accept: ['.png', 'image/png'],
    supportsTransparency: true,
    lossy: 'lossless',
    zh: {
      fullName: 'PNG（便携式网络图形）',
      compression: '无损压缩（画质零损失）',
      transparency: '完整支持 Alpha 透明通道',
      compatibility: '全平台与设计工具广泛兼容',
      bestFor: 'UI 截图、透明 Logo、图标素材与二次设计编辑',
    },
    en: {
      fullName: 'PNG (Portable Network Graphics)',
      compression: 'Lossless compression (zero quality degradation)',
      transparency: 'Full alpha channel transparency',
      compatibility: 'Universally supported by browsers and design tools',
      bestFor: 'UI screenshots, transparent logos, icons, and design editing',
    },
  },
  webp: {
    id: 'webp',
    label: 'WebP',
    extension: 'webp',
    mime: 'image/webp',
    accept: ['.webp', 'image/webp'],
    supportsTransparency: true,
    lossy: 'both',
    zh: {
      fullName: 'WebP（Google 现代网页图像格式）',
      compression: '支持有损与无损，同等画质比 JPG/PNG 小 25%-35%',
      transparency: '支持透明通道',
      compatibility: '所有现代浏览器支持，部分旧版办公/聊天软件不支持',
      bestFor: '网站配图、SEO 首屏加速与移动端加载优化',
    },
    en: {
      fullName: 'WebP (Modern Web Image Format)',
      compression: 'Lossy & lossless, 25–35% smaller than JPG/PNG at similar quality',
      transparency: 'Full alpha transparency support',
      compatibility: 'Supported in all modern browsers; limited in older desktop apps',
      bestFor: 'Website images, Core Web Vitals optimization, and fast mobile loading',
    },
  },
  svg: {
    id: 'svg',
    label: 'SVG',
    extension: 'svg',
    mime: 'image/svg+xml',
    accept: ['.svg', 'image/svg+xml'],
    supportsTransparency: true,
    lossy: 'lossless',
    zh: {
      fullName: 'SVG（可缩放矢量图形）',
      compression: '基于 XML 的矢量路径，无限放大不失真',
      transparency: '原生透明背景',
      compatibility: '现代浏览器与矢量软件支持，微信/PPT/部分后台禁止直接上传',
      bestFor: '品牌 Logo、UI 图标与矢量插画',
    },
    en: {
      fullName: 'SVG (Scalable Vector Graphics)',
      compression: 'XML-based vector paths; scales infinitely without blur',
      transparency: 'Native transparent background',
      compatibility: 'Supported in browsers & vector editors; often rejected by CMS/social uploads',
      bestFor: 'Brand logos, UI icons, diagrams, and vector illustrations',
    },
  },
  ico: {
    id: 'ico',
    label: 'ICO',
    extension: 'ico',
    mime: 'image/x-icon',
    accept: ['.ico', 'image/x-icon'],
    supportsTransparency: true,
    lossy: 'lossless',
    zh: {
      fullName: 'ICO（网站 Favicon 与 Windows 图标格式）',
      compression: '单文件可打包多尺寸（16×16 至 256×256）无损 PNG 帧',
      transparency: '支持透明背景',
      compatibility: '所有浏览器标签页、书签栏与 Windows 桌面原生识别',
      bestFor: '网站 favicon.ico、浏览器扩展图标与 Windows 软件图标',
    },
    en: {
      fullName: 'ICO (Website Favicon & Windows Icon Format)',
      compression: 'Multi-size container (16×16 up to 256×256) with lossless PNG frames',
      transparency: 'Full alpha transparency support',
      compatibility: 'Native support in all web browsers and Windows desktop apps',
      bestFor: 'Website favicon.ico, browser bookmarks, and Windows app icons',
    },
  },
  avif: {
    id: 'avif',
    label: 'AVIF',
    extension: 'avif',
    mime: 'image/avif',
    accept: ['.avif', 'image/avif'],
    supportsTransparency: true,
    lossy: 'both',
    zh: {
      fullName: 'AVIF（新一代 AV1 图像格式）',
      compression: '极致压缩比，同画质比 JPG 小约 50%',
      transparency: '支持透明通道与 HDR 色域',
      compatibility: 'Chrome/Safari/Firefox 新版支持，老软件与部分系统查看器无法打开',
      bestFor: '极致带宽优化的现代网站与高分辨率图库',
    },
    en: {
      fullName: 'AVIF (AV1 Image File Format)',
      compression: 'Next-gen compression, up to 50% smaller than JPG',
      transparency: 'Supports alpha transparency and HDR',
      compatibility: 'Supported in modern browsers; often unreadable in older editors/OS viewers',
      bestFor: 'Ultra-lightweight modern web delivery and high-res photography',
    },
  },
  bmp: {
    id: 'bmp',
    label: 'BMP',
    extension: 'bmp',
    mime: 'image/bmp',
    accept: ['.bmp', 'image/bmp'],
    supportsTransparency: false,
    lossy: 'lossless',
    zh: {
      fullName: 'BMP（Windows 位图格式）',
      compression: '几乎不压缩，文件体积通常极大',
      transparency: '常规 24 位 BMP 不支持透明',
      compatibility: 'Windows 与传统工业软件广泛支持，不适合网页传输',
      bestFor: '老旧系统截图、工业设备与未压缩原始位图归档',
    },
    en: {
      fullName: 'BMP (Bitmap Image File)',
      compression: 'Uncompressed raw pixels, very large file size',
      transparency: 'Standard 24-bit BMP has no transparency',
      compatibility: 'Wide legacy Windows support; unsuitable for web publishing',
      bestFor: 'Legacy software captures and uncompressed bitmap archives',
    },
  },
  gif: {
    id: 'gif',
    label: 'GIF',
    extension: 'gif',
    mime: 'image/gif',
    accept: ['.gif', 'image/gif'],
    supportsTransparency: true,
    lossy: 'lossless',
    zh: {
      fullName: 'GIF（图形交换格式）',
      compression: '最多 256 色索引调色板',
      transparency: '仅支持 1 位全透/不透（边缘易有锯齿）',
      compatibility: '全平台兼容，常用于短动图与表情包',
      bestFor: '提取静态封面帧、表情包静帧保存与兼容旧系统',
    },
    en: {
      fullName: 'GIF (Graphics Interchange Format)',
      compression: '256-color indexed palette',
      transparency: '1-bit binary transparency only',
      compatibility: 'Universal compatibility for simple animations and memes',
      bestFor: 'Extracting crisp static frames or converting legacy graphics',
    },
  },
};

export const CONVERSION_CATEGORIES: Record<
  ConversionCategory,
  { zh: { title: string; desc: string }; en: { title: string; desc: string } }
> = {
  apple: {
    zh: {
      title: '苹果 HEIC 照片转换',
      desc: '将 iPhone / iPad 拍摄的 HEIC / HEIF 照片在浏览器本地秒转通用格式，无需上传云端。',
    },
    en: {
      title: 'Apple HEIC Photo Conversions',
      desc: 'Convert iPhone & iPad HEIC / HEIF photos into universal formats locally in your browser.',
    },
  },
  web: {
    zh: {
      title: 'WebP / AVIF 现代网页格式互转',
      desc: '解决网页保存的 WebP、AVIF 无法打开的问题，或将传统图片升级为轻量网页格式提升 SEO 速度。',
    },
    en: {
      title: 'WebP & AVIF Web Format Conversions',
      desc: 'Convert downloaded WebP/AVIF images for universal editing, or optimize JPG/PNG for faster web performance.',
    },
  },
  vector: {
    zh: {
      title: 'SVG 矢量图互转（高清导出 & 位图矢量化）',
      desc: '支持将 SVG 矢量图按 1x–4x 倍率导出为位图，或将 PNG / JPG / WebP 描摹矢量化为可缩放 SVG。',
    },
    en: {
      title: 'SVG Vector Conversions & Image Vectorizer',
      desc: 'Rasterize SVG at 1x–4x retina scale, or vectorize PNG, JPG & WebP into scalable SVG paths locally.',
    },
  },
  icon: {
    zh: {
      title: 'Favicon / ICO 图标制作',
      desc: '一键生成包含多尺寸（16×16 至 256×256）的标准 favicon.ico 网站与桌面应用图标。',
    },
    en: {
      title: 'Favicon & ICO Icon Generators',
      desc: 'Build multi-size standard favicon.ico files (16×16 to 256×256) directly in your browser.',
    },
  },
  photo: {
    zh: {
      title: 'JPG / PNG / BMP / GIF 常用互转',
      desc: '日常办公、证件上传与设计素材最常用的图片格式互转，支持批量处理与背景填充。',
    },
    en: {
      title: 'JPG, PNG, BMP & GIF Everyday Conversions',
      desc: 'Fast batch conversion between everyday photo and graphic formats with custom quality and background fill.',
    },
  },
};

export const CONVERSION_PAIRS: ConversionPair[] = [
  // ======================== 1. APPLE / HEIC ========================
  {
    slug: 'heic-to-jpg',
    from: 'heic',
    to: 'jpg',
    category: 'apple',
    popular: true,
    zh: {
      name: 'HEIC 转 JPG',
      title: 'HEIC 转 JPG 在线转换器（免费本地批量）',
      subtitle: '把 iPhone / iPad 拍摄的 HEIC / HEIF 照片在浏览器本地直接转为通用 JPG，原图不上传服务器。',
      metaTitle: 'HEIC 转 JPG 在线免费转换 - 浏览器本地批量处理不上传',
      metaDescription: '免费在线将苹果 iPhone HEIC / HEIF 照片批量转换为 JPG 格式。纯浏览器本地解码转换，零服务器上传，支持调节画质与保留清晰度，安全快速。',
      keywords: ['HEIC转JPG', 'HEIC转换JPG', '苹果照片转JPG', 'iPhone照片格式转换', 'HEIF转JPG', '在线HEIC转JPG'],
      whyTitle: '为什么要将 HEIC 转换为 JPG？',
      whyBody: '苹果自 iOS 11 起默认使用 HEIC（HEIF）保存照片以节省手机空间，但 Windows 电脑、微信网页版、政务/招聘报名系统以及许多旧版办公软件仍无法直接打开或上传 HEIC 文件。将其转为 JPG 可在保持高画质的同时实现全平台 100% 兼容。',
      useCases: [
        '在 Windows 电脑上直接查看、编辑或打印从 iPhone 导出的 HEIC 照片。',
        '向招聘平台、考试报名、政务系统或电商后台上传仅支持 JPG 的证件与素材。',
        '批量转换旅行相册后发送给使用安卓手机或传统办公软件的同事与家人。',
      ],
      faqs: [
        {
          question: 'HEIC 转 JPG 会上传我的私人照片到服务器吗？',
          answer: '完全不会。本工具通过纯前端解码引擎在你的浏览器内存中完成 HEIC 到 JPG 的转换，照片全程停留在本地设备，断网后依然可正常转换。',
        },
        {
          question: '支持一次批量转换多张 iPhone HEIC 照片吗？',
          answer: '支持。你可以一次性拖入或选择多张 .heic / .heif 照片，系统会依次在本地快速转换，支持逐张下载或一键全部下载。',
        },
        {
          question: '转换后的 JPG 画质会明显下降吗？',
          answer: '默认使用 88% 高质量编码，肉眼几乎看不出与原图的差别；如果需要极致清晰度，可将画质滑块调至 95%–100%。',
        },
      ],
    },
    en: {
      name: 'HEIC to JPG',
      title: 'HEIC to JPG Converter — Free, Private & Batch Local',
      subtitle: 'Convert iPhone & iPad HEIC / HEIF photos to universally compatible JPG right in your browser with zero uploads.',
      metaTitle: 'HEIC to JPG Converter Online Free — Private Local Batch Conversion',
      metaDescription: 'Convert Apple iPhone HEIC and HEIF photos to JPG online for free. 100% browser-local processing with zero server uploads, batch support, and adjustable quality.',
      keywords: ['heic to jpg', 'convert heic to jpg', 'iphone photo to jpg', 'heif to jpg', 'free heic converter', 'private heic to jpg'],
      whyTitle: 'Why Convert HEIC to JPG?',
      whyBody: 'iPhones capture photos in HEIC by default to save storage, yet Windows PCs, web upload forms, Android devices, and legacy editors frequently reject .heic files. Converting HEIC to JPG gives you universal compatibility everywhere while keeping crisp photographic detail.',
      useCases: [
        'Open and share iPhone photos seamlessly on Windows PCs without installing paid HEVC codecs.',
        'Upload portraits or ID photos to portals, job boards, and government forms that require JPG.',
        'Batch convert vacation albums into universally viewable JPEG files for family and clients.',
      ],
      faqs: [
        {
          question: 'Are my iPhone photos uploaded to a server during HEIC to JPG conversion?',
          answer: 'Never. Decoding and JPEG encoding run entirely inside your browser locally. Your private photos never leave your device.',
        },
        {
          question: 'Can I batch convert multiple HEIC files at once?',
          answer: 'Yes. Drop or select multiple .heic or .heif photos at once, adjust your preferred JPG quality, and download them individually or all together.',
        },
        {
          question: 'What JPG quality setting is recommended for HEIC photos?',
          answer: 'The default 88% quality offers the best balance between crisp visual fidelity and compact file size. Raise it to 95–100% for printing or archival use.',
        },
      ],
    },
  },
  {
    slug: 'heic-to-png',
    from: 'heic',
    to: 'png',
    category: 'apple',
    zh: {
      name: 'HEIC 转 PNG',
      title: 'HEIC 转 PNG 在线转换器（无损画质本地处理）',
      subtitle: '将苹果 HEIC / HEIF 图片在浏览器本地无损转换为 PNG 格式，适合二次修图与设计排版。',
      metaTitle: 'HEIC 转 PNG 在线免费转换 - 无损画质本地处理',
      metaDescription: '免费在线将 iPhone HEIC 照片无损转换为 PNG 格式。浏览器本地解码，不上传原图，保留清晰细节，适合设计与文档排版。',
      keywords: ['HEIC转PNG', '苹果照片转PNG', 'HEIF转PNG', '无损HEIC转换'],
      whyTitle: '什么时候应该把 HEIC 转为 PNG 而不是 JPG？',
      whyBody: '如果你需要对 iPhone 拍摄的素材进行多次编辑、抠图、文字叠加或插入高清演示文稿，PNG 的无损压缩特性可以避免 JPG 反复保存带来的伪影与锯齿。',
      useCases: [
        '将 iPhone 拍摄的产品实拍图转为无损 PNG 后导入 Figma、Photoshop 或 Canva 精修。',
        '保留画面中的文字、线条和细节边缘，避免有损压缩造成模糊。',
        '在不支持 HEIC 的跨平台协作文档中插入高保真图片。',
      ],
      faqs: [
        {
          question: '为什么 HEIC 转 PNG 后文件体积会变大？',
          answer: 'HEIC 使用高压缩比有损编码，而 PNG 是完全无损格式，会完整保留每个像素信息，因此体积增大属于正常现象。如果追求小体积，建议使用 HEIC 转 JPG 或 HEIC 转 WebP。',
        },
        {
          question: 'HEIC 转 PNG 会保留原图分辨率吗？',
          answer: '会的，本工具按原图真实像素尺寸导出 PNG，不会强制缩小分辨率。',
        },
      ],
    },
    en: {
      name: 'HEIC to PNG',
      title: 'HEIC to PNG Converter — Lossless Browser-Local Tool',
      subtitle: 'Convert Apple HEIC / HEIF photos into lossless PNG images directly in your browser for editing and design.',
      metaTitle: 'HEIC to PNG Converter Online Free — Lossless Local Processing',
      metaDescription: 'Convert iPhone HEIC photos to lossless PNG online for free. Runs 100% locally in your browser with no file uploads and full original resolution.',
      keywords: ['heic to png', 'convert heic to png', 'heif to png', 'lossless heic converter'],
      whyTitle: 'When Should You Convert HEIC to PNG Instead of JPG?',
      whyBody: 'Choose PNG when you plan to edit, retouch, overlay text, or composite your iPhone photo in design software like Figma or Photoshop. PNG uses lossless compression so repeated saves never introduce compression artifacts.',
      useCases: [
        'Prepare iPhone product shots for lossless retouching and background removal.',
        'Preserve sharp edges on photographed documents, whiteboards, or UI screens.',
        'Insert high-fidelity visuals into slide decks and design systems.',
      ],
      faqs: [
        {
          question: 'Why is the converted PNG larger than the original HEIC file?',
          answer: 'HEIC uses aggressive lossy compression, whereas PNG stores pixel data losslessly. For smaller file sizes, use HEIC to JPG or HEIC to WebP instead.',
        },
        {
          question: 'Does HEIC to PNG keep my original photo dimensions?',
          answer: 'Yes. The converter preserves your photo’s full pixel dimensions without downscaling.',
        },
      ],
    },
  },
  {
    slug: 'heic-to-webp',
    from: 'heic',
    to: 'webp',
    category: 'apple',
    zh: {
      name: 'HEIC 转 WebP',
      title: 'HEIC 转 WebP 在线转换器（博客与网站配图优选）',
      subtitle: '把 iPhone HEIC 照片直接转为轻量 WebP，兼顾高清晰度与极速网页加载体验。',
      metaTitle: 'HEIC 转 WebP 在线免费转换 - 网页配图体积大幅瘦身',
      metaDescription: '免费在线将苹果 HEIC 照片批量转换为 WebP 网页格式。浏览器本地处理不上传，体积比 JPG 更小，助力博客与电商页面极速加载。',
      keywords: ['HEIC转WebP', '苹果照片转WebP', 'HEIF转WebP', '网站配图优化'],
      whyTitle: '为什么将 HEIC 直接转为 WebP？',
      whyBody: '对于博客作者、独立站卖家与内容创作者而言，将手机拍的 HEIC 一步转为 WebP，既能解决浏览器不识别 HEIC 的问题，又能比 JPG 再节省 25%–35% 的图片体积，显著提升页面加载速度与 Core Web Vitals 评分。',
      useCases: [
        '独立站、个人博客与技术文档直接发布手机实拍配图。',
        '电商商品详情页批量瘦身，降低 CDN 带宽成本。',
        '在现代浏览器间分享轻量高画质相册。',
      ],
      faqs: [
        {
          question: 'WebP 格式在主流浏览器上兼容吗？',
          answer: '是的，Chrome、Safari、Firefox、Edge 以及 iOS/Android 移动端浏览器均已全面原生支持 WebP。',
        },
        {
          question: '转换过程需要联网上传文件吗？',
          answer: '不需要，HEIC 解码与 WebP 编码均在浏览器本地完成，保护原图隐私。',
        },
      ],
    },
    en: {
      name: 'HEIC to WebP',
      title: 'HEIC to WebP Converter — Fast Web-Ready Photos',
      subtitle: 'Turn iPhone HEIC photos directly into lightweight WebP images for faster websites and better SEO.',
      metaTitle: 'HEIC to WebP Converter Online Free — Optimize iPhone Photos for Web',
      metaDescription: 'Convert Apple HEIC / HEIF photos directly to WebP online for free. 100% local browser processing for smaller file sizes and faster Core Web Vitals.',
      keywords: ['heic to webp', 'convert heic to webp', 'iphone photo to webp', 'optimize heic for web'],
      whyTitle: 'Why Convert HEIC Directly to WebP?',
      whyBody: 'WebP is supported by all modern browsers and produces files 25–35% smaller than JPG at equivalent visual quality. Converting iPhone HEIC photos straight to WebP skips an extra lossy generation and keeps your site fast.',
      useCases: [
        'Publish iPhone photography directly to blogs, portfolios, and e-commerce stores.',
        'Improve Largest Contentful Paint (LCP) and reduce CDN bandwidth.',
        'Batch convert mobile shots into compact, modern web assets.',
      ],
      faqs: [
        {
          question: 'Do all modern browsers support WebP images?',
          answer: 'Yes. Chrome, Safari, Firefox, Edge, and mobile browsers all natively render WebP.',
        },
        {
          question: 'Is there any file upload or watermark?',
          answer: 'No uploads and no watermarks. Everything runs locally in your browser for free.',
        },
      ],
    },
  },

  // ======================== 2. WEB / WEBP & AVIF ========================
  {
    slug: 'webp-to-png',
    from: 'webp',
    to: 'png',
    category: 'web',
    popular: true,
    zh: {
      name: 'WebP 转 PNG',
      title: 'WebP 转 PNG 在线转换器（完整保留透明背景）',
      subtitle: '将网页保存的 WebP 图片无损转换为通用 PNG，完美保留 Alpha 透明通道，支持批量处理。',
      metaTitle: 'WebP 转 PNG 在线免费转换 - 保留透明背景批量本地处理',
      metaDescription: '免费在线将 WebP 图片批量转换为 PNG 格式，完整保留透明背景与高清细节。浏览器本地转换零上传，秒速解决微信/PPT/PS 无法打开 WebP 的问题。',
      keywords: ['WebP转PNG', 'WebP转换PNG', '在线WebP转PNG', 'WebP透明转PNG', '网页图片转PNG'],
      whyTitle: '为什么要将 WebP 转换为 PNG？',
      whyBody: '如今大多数网站（包括电商、图库与 AI 绘图平台）默认以 WebP 格式提供图片，但很多桌面软件、旧版 Photoshop、PPT 或素材后台不支持直接导入 WebP。转为 PNG 不仅能 100% 通用打开，还能完整保留原有的透明背景。',
      useCases: [
        '将从网站或 AI 生图工具下载的透明 WebP 贴纸/素材转为 PNG 以便导入 PPT 或剪映。',
        '解决老版本设计软件、Office 套件或微信发送原图时无法预览 WebP 的困扰。',
        '需要无损保存并继续编辑网页图标与界面截图。',
      ],
      faqs: [
        {
          question: 'WebP 转 PNG 后会保留透明背景吗？',
          answer: '会的！本工具直接通过浏览器 Canvas 完整保留 Alpha 透明通道，透明区域不会被填充成白底或黑底。',
        },
        {
          question: '支持批量把几十张 WebP 一次转成 PNG 吗？',
          answer: '支持。你可以直接把多张 .webp 文件一起拖进上传框，本地秒速完成转换并支持一键全部下载。',
        },
        {
          question: '转换会损失图片清晰度吗？',
          answer: '不会。PNG 采用无损编码，会 1:1 完整保留 WebP 解码后的每一颗像素与分辨率。',
        },
      ],
    },
    en: {
      name: 'WebP to PNG',
      title: 'WebP to PNG Converter — Keep Full Transparency Locally',
      subtitle: 'Convert downloaded WebP images into universally editable PNG files while preserving alpha transparency.',
      metaTitle: 'WebP to PNG Converter Online Free — Preserve Transparency Locally',
      metaDescription: 'Convert WebP images to lossless PNG online for free with full alpha transparency preserved. 100% local browser conversion, batch support, zero uploads.',
      keywords: ['webp to png', 'convert webp to png', 'transparent webp to png', 'free webp converter', 'batch webp to png'],
      whyTitle: 'Why Convert WebP to PNG?',
      whyBody: 'Many modern websites and AI image generators serve images in WebP, which older editors, slide tools, and upload forms still reject. Converting WebP to PNG restores universal compatibility while keeping crisp edges and transparent backgrounds intact.',
      useCases: [
        'Import downloaded web graphics and transparent stickers into PowerPoint, Keynote, or video editors.',
        'Open WebP assets in legacy Photoshop versions or desktop apps that lack WebP plugins.',
        'Archive lossless transparent PNG copies of web logos and UI captures.',
      ],
      faqs: [
        {
          question: 'Does WebP to PNG preserve transparent backgrounds?',
          answer: 'Yes. Alpha channel transparency is fully preserved with no unwanted white or black background added.',
        },
        {
          question: 'Can I convert multiple WebP files to PNG at once?',
          answer: 'Yes. Drop or select multiple WebP images together for instant local batch conversion.',
        },
        {
          question: 'Will converting WebP to PNG reduce image quality?',
          answer: 'No. PNG is lossless, so every pixel from the decoded WebP is preserved at full original resolution.',
        },
      ],
    },
  },
  {
    slug: 'webp-to-jpg',
    from: 'webp',
    to: 'jpg',
    category: 'web',
    popular: true,
    zh: {
      name: 'WebP 转 JPG',
      title: 'WebP 转 JPG 在线转换器（自定义画质与底色）',
      subtitle: '将网页下载的 WebP 图片快速转为通用 JPG，支持自定义透明底色填充与压缩质量。',
      metaTitle: 'WebP 转 JPG 在线免费转换 - 批量本地秒转支持画质调节',
      metaDescription: '免费在线将 WebP 批量转换为通用 JPG 格式。纯本地运行不上传服务器，支持自定义透明背景填充颜色与画质调节，兼容所有设备与软件。',
      keywords: ['WebP转JPG', 'WebP转换JPG', 'WebP转JPEG', '在线WebP转JPG'],
      whyTitle: '什么时候适合把 WebP 转为 JPG？',
      whyBody: '如果原始 WebP 是一张实拍照片、海报或不需要透明背景的配图，转为 JPG 比转为 PNG 体积小得多，同时能在 Windows 照片查看器、手机相册、公众号与文档编辑器中零障碍使用。',
      useCases: [
        '将从电商或资讯网站保存的 WebP 商品图转为轻量 JPG 发送给客户或插入文档。',
        '向仅支持 JPG/JPEG 的表单或打印店提交图片文件。',
        '批量转换网页壁纸与摄影作品以便在各类设备查看。',
      ],
      faqs: [
        {
          question: '如果 WebP 带有透明背景，转 JPG 会变黑吗？',
          answer: '不会。本工具默认使用纯白（#FFFFFF）填充透明区域，你也可以在选项栏自由切换为黑色或任意自定义背景色。',
        },
        {
          question: 'WebP 转 JPG 建议选择多少画质？',
          answer: '推荐保持 85%–92%，既能保留接近原图的锐度，又能让文件体积保持轻巧。',
        },
      ],
    },
    en: {
      name: 'WebP to JPG',
      title: 'WebP to JPG Converter — Fast Local Batch Conversion',
      subtitle: 'Convert WebP photos to universally compatible JPG with custom quality and transparency background fill.',
      metaTitle: 'WebP to JPG Converter Online Free — Fast Private Batch Tool',
      metaDescription: 'Convert WebP images to JPG online for free in your browser. Supports batch conversion, adjustable JPEG quality, and custom background fill for transparent areas.',
      keywords: ['webp to jpg', 'convert webp to jpg', 'webp to jpeg', 'batch webp to jpg'],
      whyTitle: 'Why Convert WebP to JPG?',
      whyBody: 'For photographs and banners that do not need transparency, JPG keeps file sizes much smaller than PNG while guaranteeing 100% compatibility with print shops, office suites, social platforms, and older devices.',
      useCases: [
        'Convert web-saved product photos or wallpapers into lightweight JPGs.',
        'Submit images to portals and print services that only accept .jpg files.',
        'Batch convert WebP galleries for easy sharing via email or messaging apps.',
      ],
      faqs: [
        {
          question: 'What happens to transparent areas when converting WebP to JPG?',
          answer: 'Because JPG does not support transparency, transparent pixels are filled with a clean white background by default (or any custom color you choose).',
        },
        {
          question: 'Are my files uploaded anywhere?',
          answer: 'No. All decoding and JPEG encoding take place locally in your browser.',
        },
      ],
    },
  },
  {
    slug: 'webp-to-ico',
    from: 'webp',
    to: 'ico',
    category: 'icon',
    zh: {
      name: 'WebP 转 ICO',
      title: 'WebP 转 ICO 图标生成器（多尺寸 Favicon）',
      subtitle: '直接把 WebP Logo 或图标转为标准多尺寸 favicon.ico，保留透明边缘清晰锐利。',
      metaTitle: 'WebP 转 ICO 在线生成 - 网站 Favicon 多尺寸图标制作',
      metaDescription: '免费在线将 WebP 图片转换为标准 ICO 图标文件，支持一键打包 16×16 到 256×256 多尺寸 favicon.ico，浏览器本地生成零上传。',
      keywords: ['WebP转ICO', 'WebP生成Favicon', '在线ICO制作', '网站图标转换'],
      whyTitle: '为什么要把 WebP 转为 ICO？',
      whyBody: '网站根目录的 favicon.ico 和 Windows 快捷方式图标需要标准 ICO 容器格式。本工具可直接读取透明 WebP 并打包为多分辨率 ICO 文件。',
      useCases: [
        '将现代设计稿导出的 WebP 品牌标志制作为网站 favicon.ico。',
        '制作 Windows 桌面文件夹或软件快捷方式自定义图标。',
      ],
      faqs: [
        {
          question: '支持生成包含多个分辨率的 ICO 文件吗？',
          answer: '支持！默认会同时打包 16×16、32×32、48×48 等常用尺寸到一个 .ico 文件中，适配高分屏与传统浏览器。',
        },
      ],
    },
    en: {
      name: 'WebP to ICO',
      title: 'WebP to ICO Converter — Multi-Size Favicon Maker',
      subtitle: 'Turn transparent WebP logos into crisp multi-size favicon.ico files directly in your browser.',
      metaTitle: 'WebP to ICO Converter Online Free — Multi-Size Favicon Generator',
      metaDescription: 'Convert WebP graphics to standard multi-size ICO icons (16×16 to 256×256) online for free. 100% browser-local with alpha transparency preserved.',
      keywords: ['webp to ico', 'convert webp to ico', 'webp favicon generator', 'create ico from webp'],
      whyTitle: 'Why Convert WebP to ICO?',
      whyBody: 'Browsers and Windows desktop shortcuts expect the standard .ico format for favicons and app icons. Converting WebP directly to ICO packs multiple crisp sizes into one file.',
      useCases: [
        'Create a website favicon.ico from a modern WebP brand mark.',
        'Generate custom Windows desktop or folder icons with transparent backgrounds.',
      ],
      faqs: [
        {
          question: 'Does the generated ICO include multiple icon sizes?',
          answer: 'Yes. By default it bundles 16×16, 32×32, 48×48, and 64×64 frames into a single standard .ico file, or you can pick a single exact dimension.',
        },
      ],
    },
  },
  {
    slug: 'avif-to-jpg',
    from: 'avif',
    to: 'jpg',
    category: 'web',
    popular: true,
    zh: {
      name: 'AVIF 转 JPG',
      title: 'AVIF 转 JPG 在线转换器（解决 AVIF 打不开）',
      subtitle: '将从现代网站下载的 AVIF 图片在本地秒转为通用 JPG，彻底解决软件不识别问题。',
      metaTitle: 'AVIF 转 JPG 在线免费转换 - 解决 AVIF 图片无法打开问题',
      metaDescription: '免费在线将 AVIF 图片批量转换为通用 JPG 格式。纯浏览器本地解码，无需安装插件，零服务器上传，兼容 Windows、微信与 Office。',
      keywords: ['AVIF转JPG', 'AVIF转换JPG', 'AVIF打不开怎么办', '在线AVIF转JPEG'],
      whyTitle: '为什么要将 AVIF 转换为 JPG？',
      whyBody: '越来越多的大型网站与 CDN 自动下发 AVIF 格式以节省流量，但当你右键保存后，常常发现 Windows 旧版看图器、微信、PPT、Photoshop 或手机相册根本打不开 .avif 文件。转为 JPG 即可立即恢复全平台兼容。',
      useCases: [
        '把从国外资讯站、图库或 CDN 保存的 .avif 图片转为正常可用的 JPG。',
        '在不支持 AVIF 的办公软件、设计工具或移动应用中顺利导入素材。',
        '批量转换整组 AVIF 图片并自由控制输出画质。',
      ],
      faqs: [
        {
          question: '为什么我的电脑打不开 AVIF，但这个网页能转换？',
          answer: '现代浏览器（Chrome、Edge、Safari、Firefox）已经内置了原生 AV1 图像解码器，本工具直接利用浏览器本地解码能力将其重新编码为通用 JPG，无需安装任何系统插件。',
        },
        {
          question: 'AVIF 转 JPG 支持批量处理吗？',
          answer: '支持，一次可拖入多张 AVIF 图片并在本地并发快速导出。',
        },
      ],
    },
    en: {
      name: 'AVIF to JPG',
      title: 'AVIF to JPG Converter — Fix Unreadable AVIF Files Locally',
      subtitle: 'Convert modern AVIF images into universally compatible JPG right in your browser with zero uploads.',
      metaTitle: 'AVIF to JPG Converter Online Free — Fast Private Local Tool',
      metaDescription: 'Convert AVIF images to JPG online for free. Runs 100% locally in your browser to fix compatibility with Windows, Office, social media, and older editors.',
      keywords: ['avif to jpg', 'convert avif to jpg', 'avif to jpeg', 'open avif file', 'free avif converter'],
      whyTitle: 'Why Convert AVIF to JPG?',
      whyBody: 'Many CDNs and websites now serve AVIF by default for extreme bandwidth savings, but older photo viewers, messaging apps, CMS uploads, and desktop editors still fail to open .avif files. Converting to JPG solves compatibility immediately.',
      useCases: [
        'Make AVIF images saved from the web usable in PowerPoint, Word, and Photoshop.',
        'Upload photos to social media or e-commerce backends that reject .avif files.',
        'Batch convert AVIF folders into compact, universal JPEG files.',
      ],
      faqs: [
        {
          question: 'How does this converter decode AVIF without uploading my files?',
          answer: 'Modern browsers (Chrome, Safari, Firefox, Edge) include native AV1 decoding. This tool decodes your AVIF locally in browser memory and encodes it to JPG on your device.',
        },
        {
          question: 'Can I adjust the output JPG quality?',
          answer: 'Yes. Use the quality slider to balance crisp detail and file size before downloading.',
        },
      ],
    },
  },
  {
    slug: 'avif-to-png',
    from: 'avif',
    to: 'png',
    category: 'web',
    zh: {
      name: 'AVIF 转 PNG',
      title: 'AVIF 转 PNG 在线转换器（无损导出保留透明）',
      subtitle: '将 AVIF 图片无损转换为通用 PNG，完整保留透明通道，适合设计与二次编辑。',
      metaTitle: 'AVIF 转 PNG 在线免费转换 - 无损画质保留透明背景',
      metaDescription: '免费在线将 AVIF 图片转换为无损 PNG 格式，保留 Alpha 透明通道与原始分辨率。浏览器本地运行不上传服务器。',
      keywords: ['AVIF转PNG', 'AVIF无损转PNG', '在线AVIF转PNG', '透明AVIF转PNG'],
      whyTitle: '为什么将 AVIF 转换为 PNG？',
      whyBody: '当 AVIF 素材包含透明背景，或你需要将其导入设计工具进行无损精修时，PNG 是最稳妥、兼容性最好的无损中转格式。',
      useCases: [
        '将带透明背景的 AVIF 网页素材转为 PNG 导入 Figma 或 Photoshop。',
        '避免二次有损压缩，无损提取网页高清图像。',
      ],
      faqs: [
        {
          question: 'AVIF 转 PNG 会保留透明通道吗？',
          answer: '会的，如果原 AVIF 图像包含透明背景，导出为 PNG 时会完整保留。',
        },
      ],
    },
    en: {
      name: 'AVIF to PNG',
      title: 'AVIF to PNG Converter — Lossless & Transparent',
      subtitle: 'Convert AVIF images to lossless PNG in your browser while preserving alpha transparency and full resolution.',
      metaTitle: 'AVIF to PNG Converter Online Free — Lossless Local Conversion',
      metaDescription: 'Convert AVIF images to lossless PNG online for free with transparency preserved. 100% client-side browser conversion with zero server uploads.',
      keywords: ['avif to png', 'convert avif to png', 'transparent avif to png', 'lossless avif converter'],
      whyTitle: 'Why Convert AVIF to PNG?',
      whyBody: 'When an AVIF image contains transparency or needs to be edited without introducing another round of lossy compression, PNG is the cleanest universal format.',
      useCases: [
        'Extract transparent web assets from AVIF into design-ready PNG files.',
        'Preserve sharp graphic edges and text without JPEG compression artifacts.',
      ],
      faqs: [
        {
          question: 'Will transparent backgrounds stay transparent?',
          answer: 'Yes. Alpha transparency in the source AVIF is preserved in the exported PNG.',
        },
      ],
    },
  },
  {
    slug: 'avif-to-webp',
    from: 'avif',
    to: 'webp',
    category: 'web',
    zh: {
      name: 'AVIF 转 WebP',
      title: 'AVIF 转 WebP 在线转换器（兼顾轻量与广泛兼容）',
      subtitle: '将 AVIF 转为兼容性更广的 WebP 网页格式，保留透明背景与小体积优势。',
      metaTitle: 'AVIF 转 WebP 在线免费转换 - 轻量网页格式本地互转',
      metaDescription: '免费在线将 AVIF 图片转换为 WebP 格式。保留透明通道与高压缩率，同时获得更广泛的 CMS、小程序与浏览器兼容性。',
      keywords: ['AVIF转WebP', 'AVIF转换WebP', '网页图片格式转换'],
      whyTitle: '为什么把 AVIF 转为 WebP？',
      whyBody: '不少建站平台、微信小程序及旧版移动端系统已支持 WebP，但尚未支持 AVIF。将 AVIF 转为 WebP 可在维持轻量化体积的同时解决兼容性缺口。',
      useCases: [
        '将 AVIF 素材转为 WebP 以适配微信小程序、WordPress 或电商后台。',
        '保留透明通道的同时控制网页图片体积。',
      ],
      faqs: [
        {
          question: 'AVIF 转 WebP 会保留透明背景吗？',
          answer: '会的，WebP 同样原生支持 Alpha 透明通道。',
        },
      ],
    },
    en: {
      name: 'AVIF to WebP',
      title: 'AVIF to WebP Converter — Lightweight & Widely Supported',
      subtitle: 'Convert AVIF images to WebP for broader CMS and browser support without sacrificing small file sizes.',
      metaTitle: 'AVIF to WebP Converter Online Free — Fast Local Web Optimization',
      metaDescription: 'Convert AVIF images to WebP online for free in your browser. Keep alpha transparency and compact web file sizes with broader platform support.',
      keywords: ['avif to webp', 'convert avif to webp', 'avif webp converter'],
      whyTitle: 'Why Convert AVIF to WebP?',
      whyBody: 'While AVIF offers slightly smaller files, many CMS platforms, WordPress plugins, and mobile apps accept WebP but still reject AVIF. Converting to WebP bridges that compatibility gap cleanly.',
      useCases: [
        'Prepare AVIF assets for CMS platforms and app stores that require WebP.',
        'Maintain transparent backgrounds with compact web-friendly file sizes.',
      ],
      faqs: [
        {
          question: 'Does WebP preserve transparency from AVIF?',
          answer: 'Yes. Alpha transparency is retained when converting AVIF to WebP.',
        },
      ],
    },
  },

  // ======================== 3. SVG / VECTOR ========================
  {
    slug: 'svg-to-png',
    from: 'svg',
    to: 'png',
    category: 'vector',
    popular: true,
    zh: {
      name: 'SVG 转 PNG',
      title: 'SVG 转 PNG 在线转换器（支持 1x–4x 高清视网膜倍率）',
      subtitle: '将矢量 SVG Logo 与图标在本地无损渲染为高清透明 PNG，自由选择 1x / 2x / 3x / 4x 导出倍率。',
      metaTitle: 'SVG 转 PNG 在线免费转换 - 支持 2x/4x 高清透明背景导出',
      metaDescription: '免费在线将 SVG 矢量图转换为高清透明 PNG。支持 1x、2x、3x、4x 高分屏倍率渲染，纯浏览器本地处理不上传设计稿，边缘锐利无锯齿。',
      keywords: ['SVG转PNG', 'SVG转换PNG', '矢量图转PNG', 'SVG高清导出PNG', '透明SVG转PNG'],
      whyTitle: '为什么要将 SVG 转换为高清 PNG？',
      whyBody: 'SVG 矢量文件虽然可以无限缩放，但微信公众号、PPT、飞书文档、社交头像以及许多应用商店后台禁止直接上传 SVG。通过 2x–4x 倍率将 SVG 渲染为透明 PNG，即可在任意平台呈现视网膜级锐利效果。',
      useCases: [
        '将 Figma / Illustrator 导出的 SVG 品牌 Logo 转为 4x 高清透明 PNG 用于 PPT 与宣传海报。',
        '把开源图标库的 SVG 图标批量导出为 @2x / @3x 移动端应用切图。',
        '在不支持 SVG 的社交媒体、公众号或文档系统中插入清晰图表。',
      ],
      faqs: [
        {
          question: 'SVG 转 PNG 为什么有时会模糊？如何避免？',
          answer: '很多图标 SVG 默认画布只有 24×24 像素，按 1x 导出自然会很小。在本工具中选择 3x 或 4x 导出倍率（甚至更高分辨率），即可利用矢量特性渲染出超清锐利的 PNG。',
        },
        {
          question: '我的商业 Logo SVG 会上传到服务器吗？',
          answer: '绝对不会。SVG 解析与 Canvas 光栅化全部在你的本地浏览器完成，保护未发布的品牌设计稿隐私。',
        },
        {
          question: '导出 PNG 会保留 SVG 的透明背景吗？',
          answer: '会的，SVG 空白画布区域会自动保持为完全透明。',
        },
      ],
    },
    en: {
      name: 'SVG to PNG',
      title: 'SVG to PNG Converter — Crisp 1x–4x Retina Transparent Export',
      subtitle: 'Rasterize vector SVG logos and icons into high-DPI transparent PNGs locally with selectable 1x–4x scale.',
      metaTitle: 'SVG to PNG Converter Online Free — High-DPI 2x/4x Transparent Export',
      metaDescription: 'Convert SVG vector graphics to crisp transparent PNG online for free. Choose 1x, 2x, 3x, or 4x retina scale with 100% browser-local rendering and zero uploads.',
      keywords: ['svg to png', 'convert svg to png', 'high res svg to png', 'transparent svg to png', 'vector to png'],
      whyTitle: 'Why Convert SVG to High-DPI PNG?',
      whyBody: 'Even though SVG is infinitely scalable, social media platforms, slide decks, email clients, and app stores often reject .svg uploads. Rendering SVG at 2x–4x scale into transparent PNG gives you razor-sharp bitmap assets ready for any platform.',
      useCases: [
        'Export brand SVG logos at 4x resolution for presentations, press kits, and social avatars.',
        'Batch render UI icons into @2x and @3x PNG assets for mobile apps and email newsletters.',
        'Convert vector diagrams into transparent PNGs for Word, Notion, or Google Docs.',
      ],
      faqs: [
        {
          question: 'How do I prevent blurry PNGs when converting small SVG icons?',
          answer: 'Select 2x, 3x, or 4x scale in the converter options. Because SVG is vector-based, scaling up before rasterization produces razor-sharp edges.',
        },
        {
          question: 'Does SVG to PNG keep the background transparent?',
          answer: 'Yes. Unfilled areas of your SVG remain 100% transparent in the exported PNG.',
        },
        {
          question: 'Are my brand SVG files kept private?',
          answer: 'Yes. Everything is rendered locally inside your browser—your vector files are never sent to any server.',
        },
      ],
    },
  },
  {
    slug: 'svg-to-jpg',
    from: 'svg',
    to: 'jpg',
    category: 'vector',
    zh: {
      name: 'SVG 转 JPG',
      title: 'SVG 转 JPG 在线转换器（高清倍率与自定义底色）',
      subtitle: '将 SVG 矢量图形高清渲染为通用 JPG，自由定制背景填充颜色与输出分辨率。',
      metaTitle: 'SVG 转 JPG 在线免费转换 - 支持高清倍率与背景色自定义',
      metaDescription: '免费在线将 SVG 矢量图转换为 JPG 格式。支持 1x–4x 高清缩放、自定义纯色背景填充与画质调节，纯前端本地转换不上传。',
      keywords: ['SVG转JPG', 'SVG转换JPG', '矢量图转JPG', 'SVG转JPEG'],
      whyTitle: '什么时候需要将 SVG 转为 JPG？',
      whyBody: '当你需要把矢量海报、流程图或架构图上传到仅支持 JPG 的平台，或者希望自动给透明矢量图垫上白底/深色背景时，SVG 转 JPG 可以一步到位。',
      useCases: [
        '将透明 SVG 流程图垫上纯白背景导出为 JPG 插入 Word 或在线文档。',
        '快速生成适合朋友圈、微博或邮件正文展示的轻量矢量配图。',
      ],
      faqs: [
        {
          question: '深色或白色线条的 SVG 转 JPG 看不清怎么办？',
          answer: '你可以在转换选项中自由修改背景填充色（如切换为深黑或品牌底色），确保线条与文字清晰可见。',
        },
      ],
    },
    en: {
      name: 'SVG to JPG',
      title: 'SVG to JPG Converter — Custom Background & High-DPI Scale',
      subtitle: 'Render SVG vectors to universal JPG images locally with adjustable scale, quality, and background color.',
      metaTitle: 'SVG to JPG Converter Online Free — High-DPI & Custom Background',
      metaDescription: 'Convert SVG vector files to JPG online for free. Choose 1x–4x output scale, custom background fill color, and JPEG quality locally in your browser.',
      keywords: ['svg to jpg', 'convert svg to jpg', 'svg to jpeg', 'vector to jpg'],
      whyTitle: 'Why Convert SVG to JPG?',
      whyBody: 'Converting SVG to JPG is ideal when you need a solid background behind a vector diagram or logo and want compact file sizes for documents, emails, or upload portals that require JPEG.',
      useCases: [
        'Export transparent SVG charts with a crisp white background for Word or email.',
        'Generate compact JPEG thumbnails from vector illustrations.',
      ],
      faqs: [
        {
          question: 'Can I change the background color for light-colored SVGs?',
          answer: 'Yes. Pick white, black, or any custom hex color in the background fill setting before exporting.',
        },
      ],
    },
  },
  {
    slug: 'svg-to-webp',
    from: 'svg',
    to: 'webp',
    category: 'vector',
    zh: {
      name: 'SVG 转 WebP',
      title: 'SVG 转 WebP 在线转换器（高清透明网页配图）',
      subtitle: '将复杂 SVG 插画转为轻量透明 WebP，大幅降低页面 DOM 渲染开销。',
      metaTitle: 'SVG 转 WebP 在线免费转换 - 保留透明与高清倍率',
      metaDescription: '免费在线将复杂 SVG 矢量插画转换为轻量透明 WebP 格式。支持 1x–4x 视网膜倍率渲染，优化网站首屏加载性能。',
      keywords: ['SVG转WebP', '矢量图转WebP', 'SVG性能优化'],
      whyTitle: '为什么要把复杂 SVG 转为 WebP？',
      whyBody: '包含数千个路径节点的复杂矢量插画如果直接以 SVG 嵌入网页，文件体积大且会拖慢浏览器渲染。按 2x 倍率导出为透明 WebP 往往体积更小、绘制更快。',
      useCases: [
        '将体积超过 200KB 的复杂 SVG 插画转为轻量透明 WebP 加速首屏。',
        '生成支持透明背景的现代网页 Banner 与卡片配图。',
      ],
      faqs: [
        {
          question: 'SVG 转 WebP 支持透明背景吗？',
          answer: '支持，透明区域会被完整保留，同时支持自由调节 WebP 画质与导出倍率。',
        },
      ],
    },
    en: {
      name: 'SVG to WebP',
      title: 'SVG to WebP Converter — Lightweight Retina Web Assets',
      subtitle: 'Rasterize complex SVG illustrations into compact transparent WebP images for faster page loads.',
      metaTitle: 'SVG to WebP Converter Online Free — Transparent High-DPI Export',
      metaDescription: 'Convert complex SVG illustrations to lightweight transparent WebP online for free. Supports 1x–4x retina scaling locally in your browser.',
      keywords: ['svg to webp', 'convert svg to webp', 'vector to webp'],
      whyTitle: 'Why Convert Complex SVGs to WebP?',
      whyBody: 'Detailed vector illustrations with thousands of paths can be heavier and slower to paint than a 2x WebP bitmap. Converting them to transparent WebP keeps visuals crisp while improving web performance.',
      useCases: [
        'Replace heavy 300KB+ SVG hero illustrations with compact 2x transparent WebP.',
        'Create lightweight transparent graphics for modern web apps.',
      ],
      faqs: [
        {
          question: 'Does SVG to WebP preserve transparency?',
          answer: 'Yes. Alpha transparency is preserved alongside your chosen scale and quality.',
        },
      ],
    },
  },
  {
    slug: 'svg-to-ico',
    from: 'svg',
    to: 'ico',
    category: 'icon',
    zh: {
      name: 'SVG 转 ICO',
      title: 'SVG 转 ICO 在线生成器（矢量一键制作为多尺寸 Favicon）',
      subtitle: '直接将矢量 SVG 标志精准光栅化为 16×16 至 256×256 多尺寸标准 favicon.ico。',
      metaTitle: 'SVG 转 ICO 在线免费生成 - 矢量 Logo 一键制作 Favicon',
      metaDescription: '免费在线将 SVG 矢量图标转换为多尺寸标准 favicon.ico 文件。分别按各尺寸精准矢量渲染，比普通位图缩放更清晰锐利。',
      keywords: ['SVG转ICO', 'SVG生成Favicon', '矢量图制作ICO', '网站图标生成'],
      whyTitle: '为什么直接从 SVG 生成 ICO 效果最好？',
      whyBody: '因为 SVG 是矢量格式，本工具在打包多尺寸 ICO 时会对 16×16、32×32、48×48、64×64、128×128、256×256 逐一按目标像素精准渲染，彻底避免位图缩小产生的糊边。',
      useCases: [
        '为 Next.js、Vue、WordPress 或独立站直接生成高质量根目录 favicon.ico。',
        '将矢量应用标志转为 Windows 桌面程序图标。',
      ],
      faqs: [
        {
          question: '生成的 favicon.ico 可以直接放进网站根目录吗？',
          answer: '可以！下载后的 .ico 文件符合标准多尺寸 ICO 规范，直接重命名为 favicon.ico 放入站点根目录即可被所有浏览器识别。',
        },
      ],
    },
    en: {
      name: 'SVG to ICO',
      title: 'SVG to ICO Converter — Razor-Sharp Vector Favicon Maker',
      subtitle: 'Render your vector SVG logo directly into crisp multi-size favicon.ico frames (16×16 to 256×256).',
      metaTitle: 'SVG to ICO Converter Online Free — Crisp Multi-Size Favicon Maker',
      metaDescription: 'Convert SVG logos directly into standard multi-size favicon.ico files online for free. Each icon size is rendered cleanly from vector paths locally in your browser.',
      keywords: ['svg to ico', 'convert svg to ico', 'svg favicon generator', 'vector to favicon'],
      whyTitle: 'Why Generate ICO Directly From SVG?',
      whyBody: 'Rendering each target size (16×16, 32×32, 48×48, 64×64, 128×128, 256×256) directly from vector SVG paths produces dramatically sharper small icons than downscaling a single bitmap.',
      useCases: [
        'Generate a production-ready favicon.ico for Next.js, React, or WordPress sites.',
        'Build crisp Windows desktop application icons from a single vector source.',
      ],
      faqs: [
        {
          question: 'Is the exported ICO ready to drop into my website root?',
          answer: 'Yes. Rename the downloaded file to favicon.ico and place it in your public/root directory—it works across all browsers and Windows.',
        },
      ],
    },
  },
  {
    slug: 'png-to-svg',
    from: 'png',
    to: 'svg',
    category: 'vector',
    popular: true,
    zh: {
      name: 'PNG 转 SVG',
      title: 'PNG 转 SVG 在线转换器（免费位图矢量化 + 高清内嵌双模式）',
      subtitle: '在浏览器本地将 PNG 图标、Logo 与简笔画自动描摹为可无限缩放的真实 SVG 矢量路径，同时提供高清内嵌 SVG 封装模式。',
      metaTitle: 'PNG 转 SVG 在线免费转换 - 本地矢量描摹不上传',
      metaDescription: '免费在线将 PNG 图片转换为 SVG 矢量图。支持真实多色轮廓矢量化（2/8/16 色可选）与透明背景保留，同时支持高清内嵌封装，浏览器本地完成不上传。',
      keywords: ['PNG转SVG', 'PNG转矢量图', '图片矢量化', '在线PNG转SVG', 'Logo转SVG'],
      whyTitle: '为什么要将 PNG 转换为 SVG 矢量图？',
      whyBody: '位图 PNG 在网页高分屏或印刷物料上放大后会出现锯齿与模糊。通过前端矢量描摹将 PNG Logo、图标和扁平插画转换为真实 `<path>` 矢量路径后，即可无限放大不失真，并可直接导入 Figma、Illustrator 或直接嵌入 HTML 代码。',
      useCases: [
        '将手头只有 PNG 版本的品牌 Logo 或透明图标矢量化，导入 Figma / Illustrator 再次编辑。',
        '制作响应式网页图标与激光雕刻/贴纸所需的矢量轮廓路径。',
        '针对复杂摄影图，切换“内嵌封装”模式快速生成符合平台上传要求的标准 `.svg` 文件。',
      ],
      faqs: [
        {
          question: 'PNG 转 SVG 是真正的矢量路径还是假封装？',
          answer: '默认采用「真实矢量化」模式，通过颜色聚类与轮廓追踪算法生成标准 `<path>` 矢量节点，可无限缩放并在 Figma/AI 中编辑；若你的原图是复杂实拍照片，也可以切换为「内嵌封装」模式保留 100% 照片细节。',
        },
        {
          question: '矢量化色彩数（2色 / 8色 / 16色）该如何选择？',
          answer: '黑白图标、印章或单色 Logo 推荐选 2 色，路径最简洁；扁平风 Logo 与贴纸推荐 8 色；色彩层次丰富的插画可选 16 色。',
        },
        {
          question: '原图 PNG 的透明背景会被保留吗？',
          answer: '会的！矢量化引擎会自动忽略透明像素，只追踪有效图形轮廓，导出后的 SVG 依然保持透明背景。',
        },
      ],
    },
    en: {
      name: 'PNG to SVG',
      title: 'PNG to SVG Converter — Free Local Vectorizer & SVG Wrapper',
      subtitle: 'Trace PNG logos, icons, and flat graphics into real scalable SVG paths locally, or wrap complex images as embedded SVG.',
      metaTitle: 'PNG to SVG Converter Online Free — Browser-Local Image Vectorizer',
      metaDescription: 'Convert PNG to scalable SVG online for free. Real client-side vector tracing (2, 8, or 16 colors) with transparent background preservation and zero server uploads.',
      keywords: ['png to svg', 'convert png to svg', 'png vectorizer', 'trace png to svg', 'logo to svg'],
      whyTitle: 'Why Convert PNG to SVG?',
      whyBody: 'Raster PNG files blur when scaled up for Retina displays, hero banners, or print. Tracing PNG logos and icons into true SVG <path> vectors makes them infinitely scalable and directly editable in Figma, Illustrator, or inline HTML.',
      useCases: [
        'Vectorize transparent PNG logos and UI icons for Figma, Illustrator, or web code.',
        'Create crisp, infinitely scalable brand marks without pixelation.',
        'Switch to Embedded SVG mode for complex photos when a platform strictly requires an .svg file.',
      ],
      faqs: [
        {
          question: 'Does PNG to SVG generate real vector paths?',
          answer: 'Yes. The default Vector Trace mode quantizes colors and traces smooth <path> contours that scale infinitely. You can also switch to Embedded SVG mode for detailed photographs.',
        },
        {
          question: 'Which color count (2, 8, or 16) should I choose?',
          answer: 'Use 2 colors for monochrome logos or silhouettes, 8 colors for flat icons and brand marks, and 16 colors for richer illustrations.',
        },
        {
          question: 'Is PNG transparency preserved in the exported SVG?',
          answer: 'Yes. Transparent pixels are ignored during tracing so your exported SVG keeps a clean transparent background.',
        },
      ],
    },
  },
  {
    slug: 'jpg-to-svg',
    from: 'jpg',
    to: 'svg',
    category: 'vector',
    popular: true,
    zh: {
      name: 'JPG 转 SVG',
      title: 'JPG 转 SVG 在线转换器（智能矢量描摹本地处理）',
      subtitle: '将 JPG 标志、手绘稿或图形在浏览器本地快速转换为可缩放 SVG 矢量文件，支持调节色彩精度。',
      metaTitle: 'JPG 转 SVG 在线免费转换 - 免费图片转矢量图工具',
      metaDescription: '免费在线将 JPG / JPEG 图片转换为 SVG 矢量图。支持 2/8/16 色真实矢量描摹与高清内嵌封装双模式，纯前端本地转换不上传。',
      keywords: ['JPG转SVG', 'JPEG转SVG', 'JPG转矢量图', '图片转SVG在线'],
      whyTitle: '为什么要将 JPG 转换为 SVG？',
      whyBody: '许多从文档或旧资料里提取的标志、线条图和草图只有 JPG 格式，放大后满是噪点。通过本地矢量化描摹将其转为 SVG，可以重建平滑干净的矢量色块路径，方便排版与印刷。',
      useCases: [
        '把扫描或截图得到的 JPG 标志、徽章与简笔画转为可编辑 SVG 路径。',
        '快速将平面图形转成适用于网页与 PPT 的轻量化矢量素材。',
        '针对复杂摄影图，使用内嵌封装模式一键生成标准 `.svg` 文件。',
      ],
      faqs: [
        {
          question: 'JPG 实拍照片适合用矢量化模式吗？',
          answer: '真实矢量化最适合 Logo、文字、图标和扁平插画（复杂照片描摹会呈现艺术海报/色块风格）。如果希望完整保留实拍照片原貌，建议切换到「内嵌封装」模式。',
        },
        {
          question: 'JPG 转 SVG 需要上传图片到服务器吗？',
          answer: '完全不需要，全部颜色聚类与路径描摹计算均在你的本地浏览器完成。',
        },
      ],
    },
    en: {
      name: 'JPG to SVG',
      title: 'JPG to SVG Converter — Trace Logos & Graphics Locally',
      subtitle: 'Convert JPG logos, sketches, and graphics into scalable SVG paths right in your browser.',
      metaTitle: 'JPG to SVG Converter Online Free — Fast Local Vectorizer',
      metaDescription: 'Convert JPG and JPEG images to SVG online for free. Choose real multi-color vector tracing or embedded SVG mode with 100% browser-local processing.',
      keywords: ['jpg to svg', 'jpeg to svg', 'convert jpg to svg', 'trace jpg to svg'],
      whyTitle: 'Why Convert JPG to SVG?',
      whyBody: 'Logos, badges, and line drawings saved as JPG suffer from compression artifacts and pixelation when resized. Tracing them into SVG paths produces clean, scalable shapes ready for design tools and the web.',
      useCases: [
        'Turn scanned JPG logos, sketches, and flat badges into editable SVG paths.',
        'Generate posterized vector art from photos using 8 or 16 colors.',
        'Wrap complex JPEG photos in an Embedded SVG container when .svg is required.',
      ],
      faqs: [
        {
          question: 'Should I use Vector Trace or Embedded SVG for a photograph?',
          answer: 'Vector Trace works best for logos, icons, and flat art (on photos it creates a stylized poster effect). Choose Embedded SVG if you need photorealistic detail inside an .svg file.',
        },
        {
          question: 'Are my JPG files uploaded to any server?',
          answer: 'No. Color quantization and contour tracing happen completely locally in your browser.',
        },
      ],
    },
  },
  {
    slug: 'webp-to-svg',
    from: 'webp',
    to: 'svg',
    category: 'vector',
    zh: {
      name: 'WebP 转 SVG',
      title: 'WebP 转 SVG 在线转换器（透明图标矢量化）',
      subtitle: '将网页下载的 WebP 图标与扁平插画本地转换为可缩放 SVG 矢量路径，保留透明背景。',
      metaTitle: 'WebP 转 SVG 在线免费转换 - 本地矢量描摹保留透明',
      metaDescription: '免费在线将 WebP 图片转换为 SVG 矢量图。支持多色轮廓矢量化与透明背景保留，纯浏览器本地处理不上传。',
      keywords: ['WebP转SVG', 'WebP转矢量图', '在线WebP转SVG'],
      whyTitle: '为什么要将 WebP 转换为 SVG？',
      whyBody: '从现代网站保存的图标和贴纸往往是 WebP 位图，放大容易发虚。转为 SVG 后即可作为矢量图标自由缩放、改色或直接嵌入前端项目。',
      useCases: [
        '将透明 WebP 网页图标或贴纸矢量化为可缩放 SVG 导入 Figma。',
        '将网页扁平插画快速转为可无限放大的矢量路径。',
      ],
      faqs: [
        {
          question: '带透明背景的 WebP 转 SVG 会保留透明区域吗？',
          answer: '会的，无论是真实矢量化模式还是内嵌封装模式，透明背景都会被完整保留。',
        },
      ],
    },
    en: {
      name: 'WebP to SVG',
      title: 'WebP to SVG Converter — Vectorize Web Graphics Locally',
      subtitle: 'Trace downloaded WebP icons and flat illustrations into scalable SVG vectors with transparency preserved.',
      metaTitle: 'WebP to SVG Converter Online Free — Local Vector Tracing',
      metaDescription: 'Convert WebP images to SVG online for free. Client-side multi-color vector tracing with alpha transparency preserved and zero server uploads.',
      keywords: ['webp to svg', 'convert webp to svg', 'webp vectorizer'],
      whyTitle: 'Why Convert WebP to SVG?',
      whyBody: 'Icons and flat graphics downloaded from modern websites are frequently saved as raster WebP. Vectorizing them into SVG lets you scale, recolor, and edit them cleanly in Figma or code.',
      useCases: [
        'Trace transparent WebP web icons and stickers into scalable SVG paths.',
        'Convert flat web graphics for design systems or presentations.',
      ],
      faqs: [
        {
          question: 'Does WebP to SVG keep transparent backgrounds?',
          answer: 'Yes. Both Vector Trace and Embedded SVG modes preserve alpha transparency.',
        },
      ],
    },
  },

  // ======================== 4. PNG / ICON / WEB ========================
  {
    slug: 'png-to-ico',
    from: 'png',
    to: 'ico',
    category: 'icon',
    popular: true,
    zh: {
      name: 'PNG 转 ICO',
      title: 'PNG 转 ICO 在线生成器（免费多尺寸 Favicon 制作）',
      subtitle: '把透明 PNG 图标一键打包为包含 16×16、32×32、48×48、64×64、128×128、256×256 的标准 ICO 文件。',
      metaTitle: 'PNG 转 ICO 在线免费生成 - 多尺寸网站 Favicon 图标制作',
      metaDescription: '免费在线将 PNG 图片转换为标准 ICO 图标，支持透明背景与多尺寸（16×16 至 256×256）一键打包，纯浏览器本地生成，零上传秒下载。',
      keywords: ['PNG转ICO', 'PNG制作ICO', '在线ICO生成器', 'Favicon生成器', '透明PNG转ICO'],
      whyTitle: '为什么要将 PNG 转换为标准 ICO？',
      whyBody: '直接把 .png 后缀改成 .ico 是假图标，在 Windows 桌面、Safari 书签或旧版浏览器中经常无法正常显示。使用标准 ICO 编码器将 PNG 打包为真正的多尺寸 ICO 二进制文件，才能在全平台完美呈现透明图标。',
      useCases: [
        '为个人网站、SaaS 产品或企业官网制作根目录 favicon.ico。',
        '自定义 Windows 文件夹图标、快捷方式或 Electron / Tauri 桌面软件图标。',
        '制作浏览器书签与 PWA 应用兼容图标。',
      ],
      faqs: [
        {
          question: '直接改文件名后缀 .png 为 .ico 不行吗？',
          answer: '不行，那样只是改了扩展名而非真实 ICO 文件结构。本工具在本地构建标准的 ICONDIR + ICONDIRENTRY 二进制头并内嵌多尺寸透明 PNG 帧，100% 符合规范。',
        },
        {
          question: '原图不是正方形怎么办？会拉伸变形吗？',
          answer: '不会变形。本工具会自动保持原图纵横比居中缩放至目标正方形画布，四周留白保持完全透明。',
        },
        {
          question: '应该选择多尺寸打包还是单一尺寸？',
          answer: '网站 Favicon 推荐默认“多尺寸合集（16/32/48/64/128/256）”，系统会自动根据屏幕 DPI 选择最清晰的一帧。',
        },
      ],
    },
    en: {
      name: 'PNG to ICO',
      title: 'PNG to ICO Converter — Free Multi-Size Favicon Generator',
      subtitle: 'Pack transparent PNG images into genuine multi-size favicon.ico files (16×16 to 256×256) locally in your browser.',
      metaTitle: 'PNG to ICO Converter Online Free — Multi-Size Favicon Generator',
      metaDescription: 'Convert transparent PNG to genuine multi-size ICO icons (16×16 to 256×256) online for free. 100% client-side binary ICO encoder with zero uploads.',
      keywords: ['png to ico', 'convert png to ico', 'favicon generator', 'png to favicon', 'create ico file'],
      whyTitle: 'Why Convert PNG to a Real ICO File?',
      whyBody: 'Simply renaming .png to .ico breaks in Windows Explorer and many browsers. Our client-side binary encoder packs crisp transparent frames at multiple resolutions into a valid Windows & browser .ico container.',
      useCases: [
        'Create a standards-compliant favicon.ico for websites and web apps.',
        'Build custom icons for Windows folders, shortcuts, Electron, or Tauri apps.',
        'Convert non-square transparent logos into centered square icons without distortion.',
      ],
      faqs: [
        {
          question: 'Will my non-square PNG be stretched when converted to ICO?',
          answer: 'No. Non-square images are automatically fitted proportionally and centered on a transparent square canvas.',
        },
        {
          question: 'Should I choose the multi-size bundle or a single size?',
          answer: 'For websites and Windows apps, the default Multi-Size bundle (16, 32, 48, 64, 128, 256px) is recommended so every display picks the sharpest icon automatically.',
        },
      ],
    },
  },
  {
    slug: 'png-to-jpg',
    from: 'png',
    to: 'jpg',
    category: 'photo',
    popular: true,
    zh: {
      name: 'PNG 转 JPG',
      title: 'PNG 转 JPG 在线转换器（大幅减小体积 + 自定义底色）',
      subtitle: '将体积庞大的 PNG 截图或设计稿快速转为轻量 JPG，支持透明区域自定义背景色与画质调节。',
      metaTitle: 'PNG 转 JPG 在线免费转换 - 批量瘦身支持透明底色填充',
      metaDescription: '免费在线将 PNG 批量转换为 JPG 格式，大幅缩小图片体积。纯浏览器本地运行不上传，支持自定义透明背景填充色与画质滑块。',
      keywords: ['PNG转JPG', 'PNG转换JPG', 'PNG转JPEG', '图片体积变小', '批量PNG转JPG'],
      whyTitle: '为什么要将 PNG 转换为 JPG？',
      whyBody: '高分辨率的 PNG 截图或导出图动辄 3MB–10MB，在上传报名系统、发送邮件或发布文章时经常超出大小限制。转为 JPG 后体积通常能直接缩小 60%–85%，同时保持极佳的视觉观感。',
      useCases: [
        '将几 MB 的 Mac/Windows 高分屏 PNG 截图快速瘦身为几百 KB 的 JPG。',
        '向限制文件大小和格式（仅限 JPG）的考试报名或证件上传系统提交图片。',
        '给透明背景 PNG 自动填充纯白底色并导出为商品白底图。',
      ],
      faqs: [
        {
          question: 'PNG 透明背景转 JPG 后如何避免变成黑色？',
          answer: '本工具默认自动以纯白（#FFFFFF）填充透明像素，你也可以自由挑选任意颜色作为新背景。',
        },
        {
          question: 'PNG 转 JPG 通常能减小多少体积？',
          answer: '对于色彩丰富的截图或照片类 PNG，在 88% 画质下转为 JPG 通常可减少 60%–85% 的体积。',
        },
      ],
    },
    en: {
      name: 'PNG to JPG',
      title: 'PNG to JPG Converter — Shrink File Size With Custom Background',
      subtitle: 'Convert large PNG screenshots and graphics into compact JPG files locally with custom background fill.',
      metaTitle: 'PNG to JPG Converter Online Free — Fast Local Batch Conversion',
      metaDescription: 'Convert PNG to JPG online for free in your browser. Dramatically reduce file size with adjustable JPEG quality and custom background fill for transparent PNGs.',
      keywords: ['png to jpg', 'convert png to jpg', 'png to jpeg', 'batch png to jpg', 'shrink png to jpg'],
      whyTitle: 'Why Convert PNG to JPG?',
      whyBody: 'Retina PNG screenshots and exported graphics often weigh several megabytes. Converting them to JPG routinely cuts file size by 60–85% while staying crisp for web forms, emails, and documents.',
      useCases: [
        'Shrink heavy macOS/Windows Retina PNG screenshots for email and chat.',
        'Meet strict file size and JPG-only requirements on upload portals.',
        'Add a clean white background to transparent product PNGs in one click.',
      ],
      faqs: [
        {
          question: 'How are transparent PNG areas handled when converting to JPG?',
          answer: 'Transparent areas are automatically filled with solid white by default, or any custom background color you pick.',
        },
        {
          question: 'How much smaller will my JPG be?',
          answer: 'For detailed screenshots and photos, converting PNG to JPG at 88% quality typically reduces file size by 60–85%.',
        },
      ],
    },
  },
  {
    slug: 'png-to-webp',
    from: 'png',
    to: 'webp',
    category: 'web',
    popular: true,
    zh: {
      name: 'PNG 转 WebP',
      title: 'PNG 转 WebP 在线转换器（保留透明 + 体积直降）',
      subtitle: '将网站 PNG 素材批量转为透明 WebP，在保留透明通道的同时大幅缩减体积、提升 SEO 速度。',
      metaTitle: 'PNG 转 WebP 在线免费转换 - 保留透明背景网页提速利器',
      metaDescription: '免费在线将 PNG 批量转换为 WebP 格式，完整保留透明背景并大幅减小体积，显著优化网站加载速度与 Core Web Vitals。浏览器本地处理不上传。',
      keywords: ['PNG转WebP', 'PNG转换WebP', '透明PNG转WebP', '网站图片SEO优化'],
      whyTitle: '为什么要把网站 PNG 转换为 WebP？',
      whyBody: 'WebP 同样完整支持 Alpha 透明通道，但在相近视觉质量下比 PNG 小 30%–70%。Google PageSpeed Insights 与 Lighthouse 均强烈推荐用 WebP 替代 PNG 以提升首屏速度（LCP）。',
      useCases: [
        '优化官网、独立站与博客中的透明图标、UI 展示图与插画体积。',
        '解决 Google PageSpeed / Lighthouse 提示“采用新一代图片格式”的优化项。',
        '降低前端静态资源与 CDN 流量费用。',
      ],
      faqs: [
        {
          question: 'PNG 转 WebP 会丢失透明背景吗？',
          answer: '不会，WebP 完整支持 Alpha 透明通道，透明边缘过渡平滑自然。',
        },
        {
          question: '如何获得接近无损的清晰度？',
          answer: '将画质滑块调至 90%–100%，即可在几乎零肉眼画质损失的前提下大幅压缩体积。',
        },
      ],
    },
    en: {
      name: 'PNG to WebP',
      title: 'PNG to WebP Converter — Keep Transparency, Cut File Size',
      subtitle: 'Convert transparent PNG assets into lightweight WebP to boost Core Web Vitals and PageSpeed scores.',
      metaTitle: 'PNG to WebP Converter Online Free — Transparent Web Optimization',
      metaDescription: 'Convert PNG to WebP online for free while keeping full alpha transparency. Shrink web asset sizes by 30–70% locally in your browser with batch support.',
      keywords: ['png to webp', 'convert png to webp', 'transparent png to webp', 'optimize png for web'],
      whyTitle: 'Why Convert PNG to WebP?',
      whyBody: 'WebP supports full alpha transparency like PNG but delivers 30–70% smaller files. Switching site assets from PNG to WebP directly improves Largest Contentful Paint (LCP) and PageSpeed scores.',
      useCases: [
        'Fix “Serve images in next-gen formats” audits in Google Lighthouse.',
        'Shrink transparent UI mockups, product cutouts, and blog screenshots.',
        'Cut CDN bandwidth costs without sacrificing visual crispness.',
      ],
      faqs: [
        {
          question: 'Does PNG to WebP keep transparent backgrounds?',
          answer: 'Yes. Full alpha transparency is preserved in every exported WebP file.',
        },
        {
          question: 'What quality setting works best for UI screenshots?',
          answer: '88–95% keeps UI text and icons razor sharp while still cutting file size significantly.',
        },
      ],
    },
  },
  {
    slug: 'png-to-avif',
    from: 'png',
    to: 'avif',
    category: 'web',
    zh: {
      name: 'PNG 转 AVIF',
      title: 'PNG 转 AVIF 在线转换器（新一代极限压缩）',
      subtitle: '将透明 PNG 转为新一代 AVIF 格式，保留透明背景并实现比 WebP 更极致的压缩率。',
      metaTitle: 'PNG 转 AVIF 在线免费转换 - 保留透明通道的新一代网页格式',
      metaDescription: '免费在线将 PNG 图片转换为新一代 AVIF 格式，保留透明背景与极致压缩比。纯浏览器本地编码，助力网站极限提速。',
      keywords: ['PNG转AVIF', 'PNG转换AVIF', '新一代图片格式转换'],
      whyTitle: '为什么要将 PNG 转为 AVIF？',
      whyBody: 'AVIF 基于 AV1 编码，在支持透明通道的同时能将体积压缩到 PNG 的几分之一，适合追求极致性能的现代 Web 应用。',
      useCases: [
        '为现代 Next.js / Astro / Cloudflare 站点准备极限轻量的 `<picture>` AVIF 源图。',
        '压缩高分辨率透明插画与产品渲染图。',
      ],
      faqs: [
        {
          question: '所有浏览器都支持本地编码 AVIF 吗？',
          answer: '目前 Chrome、Edge、Opera 及最新版 Firefox 已支持浏览器原生 AVIF 编码；若当前浏览器暂不支持，页面会提示并推荐一键切换为 WebP。',
        },
      ],
    },
    en: {
      name: 'PNG to AVIF',
      title: 'PNG to AVIF Converter — Next-Gen Transparent Compression',
      subtitle: 'Encode transparent PNG assets into ultra-compact AVIF locally in modern browsers.',
      metaTitle: 'PNG to AVIF Converter Online Free — Ultra-Compact Local Tool',
      metaDescription: 'Convert PNG to AVIF online for free with transparency preserved. Next-gen browser-local compression for maximum web performance.',
      keywords: ['png to avif', 'convert png to avif', 'transparent png to avif'],
      whyTitle: 'Why Convert PNG to AVIF?',
      whyBody: 'AVIF combines alpha transparency with AV1 compression, often shrinking heavy PNG files by 70–85% for cutting-edge web performance.',
      useCases: [
        'Generate ultra-small AVIF sources for HTML <picture> elements.',
        'Compress high-resolution transparent illustrations and product renders.',
      ],
      faqs: [
        {
          question: 'Which browsers support client-side AVIF encoding?',
          answer: 'Modern Chrome, Edge, Opera, and recent Firefox versions support native Canvas AVIF encoding. If your browser does not yet support it, the tool will notify you and suggest WebP.',
        },
      ],
    },
  },

  // ======================== 5. JPG / PHOTO ========================
  {
    slug: 'jpg-to-png',
    from: 'jpg',
    to: 'png',
    category: 'photo',
    popular: true,
    zh: {
      name: 'JPG 转 PNG',
      title: 'JPG 转 PNG 在线转换器（无损封装批量本地转换）',
      subtitle: '将 JPG / JPEG 照片在浏览器本地批量转为无损 PNG 格式，方便后续设计编辑与平台上传。',
      metaTitle: 'JPG 转 PNG 在线免费转换 - 批量本地转换零上传',
      metaDescription: '免费在线将 JPG / JPEG 图片批量转换为 PNG 格式。浏览器本地即时处理不上传原图，保留完整分辨率，适合设计编辑与特定平台上传。',
      keywords: ['JPG转PNG', 'JPEG转PNG', '在线JPG转PNG', '批量JPG转PNG'],
      whyTitle: '为什么要将 JPG 转换为 PNG？',
      whyBody: '部分设计工作流、图标审核平台、贴纸制作工具或自动化脚本严格要求输入 PNG 格式。将 JPG 转为 PNG 后，后续再进行裁剪、加字或多次保存也不会产生新的有损压缩失真。',
      useCases: [
        '满足仅接受 PNG 上传的开发者后台、应用商店或打印定制平台要求。',
        '将照片转为无损格式以便导入绘图软件进行多次叠层编辑或抠图。',
        '批量统一素材库格式。',
      ],
      faqs: [
        {
          question: 'JPG 转 PNG 会自动把背景变透明吗？',
          answer: '不会。JPG 本身不含透明通道，转为 PNG 会完整保留原有画面，之后你可以在图像编辑工具中自由抠图并保存透明背景。',
        },
        {
          question: '支持同时转换 .jpg 和 .jpeg 吗？',
          answer: '完全支持，.jpg 与 .jpeg 属于同一种编码格式，均可批量拖入转换。',
        },
      ],
    },
    en: {
      name: 'JPG to PNG',
      title: 'JPG to PNG Converter — Free Local Batch Conversion',
      subtitle: 'Convert JPG / JPEG images into lossless PNG files right in your browser for editing and platform uploads.',
      metaTitle: 'JPG to PNG Converter Online Free — Fast Private Batch Tool',
      metaDescription: 'Convert JPG and JPEG photos to PNG online for free. 100% browser-local processing with batch support, zero uploads, and full original resolution.',
      keywords: ['jpg to png', 'jpeg to png', 'convert jpg to png', 'batch jpg to png'],
      whyTitle: 'Why Convert JPG to PNG?',
      whyBody: 'Converting JPG to PNG lets you meet strict PNG-only upload requirements and prevents additional lossy degradation during subsequent edits, annotations, or compositing.',
      useCases: [
        'Meet PNG-only requirements for app stores, print-on-demand, or CMS tools.',
        'Switch to a lossless format before editing, masking, or adding transparency.',
        'Standardize mixed image folders into uniform PNG files.',
      ],
      faqs: [
        {
          question: 'Does converting JPG to PNG automatically remove the background?',
          answer: 'No. It converts the image cleanly into lossless PNG format so you can then edit or add transparency in any editor without further quality loss.',
        },
        {
          question: 'Are both .jpg and .jpeg extensions supported?',
          answer: 'Yes. Both .jpg and .jpeg files are fully supported for batch conversion.',
        },
      ],
    },
  },
  {
    slug: 'jpg-to-webp',
    from: 'jpg',
    to: 'webp',
    category: 'web',
    popular: true,
    zh: {
      name: 'JPG 转 WebP',
      title: 'JPG 转 WebP 在线转换器（网页配图瘦身提速）',
      subtitle: '将 JPG 照片批量转为更轻巧的 WebP，同等肉眼画质体积立省 25%–35%，提升网站 SEO。',
      metaTitle: 'JPG 转 WebP 在线免费转换 - 网页提速与 SEO 优化必备',
      metaDescription: '免费在线将 JPG / JPEG 批量转换为 WebP 格式。浏览器本地快速编码不上传，同等画质体积减小约 30%，显著提升网站打开速度。',
      keywords: ['JPG转WebP', 'JPEG转WebP', '图片转WebP', '网页图片压缩优化'],
      whyTitle: '为什么要将 JPG 转换为 WebP？',
      whyBody: '在博客、电商和内容站点中，照片类 JPG 往往占页面总流量的 70% 以上。转换为 WebP 后，视觉观感几乎无差异，但文件体积平均减少约 30%，能明显提升页面加载速度与搜索引擎排名表现。',
      useCases: [
        '将博客封面图、商品摄影图与 Banner 批量转为 WebP 提升首屏速度。',
        '优化 Google Core Web Vitals 中的 LCP（最大内容绘制）指标。',
        '在有限的图床与服务器存储空间内保存更多高清照片。',
      ],
      faqs: [
        {
          question: 'JPG 转 WebP 应该把画质设为多少？',
          answer: '默认 85%–88% 是经过实测的甜点区间，既能保持照片细节与肤色自然，又能获得显著的体积压缩。',
        },
        {
          question: '可以一次批量转换整个文件夹的 JPG 吗？',
          answer: '支持一次性选择或拖入多张 JPG 图片，本地秒速全部转为 WebP 并支持一键批量下载。',
        },
      ],
    },
    en: {
      name: 'JPG to WebP',
      title: 'JPG to WebP Converter — Faster Websites & Better SEO',
      subtitle: 'Batch convert JPG photos into lightweight WebP images that load 25–35% faster at similar visual quality.',
      metaTitle: 'JPG to WebP Converter Online Free — Optimize Photos for Web SEO',
      metaDescription: 'Convert JPG and JPEG photos to WebP online for free. 100% browser-local batch conversion to cut image weight by ~30% and boost Core Web Vitals.',
      keywords: ['jpg to webp', 'jpeg to webp', 'convert jpg to webp', 'batch jpg to webp'],
      whyTitle: 'Why Convert JPG to WebP?',
      whyBody: 'Photos make up the majority of page weight on blogs and stores. Converting JPG to WebP cuts file size by 25–35% at comparable visual quality, speeding up page loads and improving SEO.',
      useCases: [
        'Optimize blog hero banners, portfolio galleries, and product photography.',
        'Improve Lighthouse Performance and Core Web Vitals (LCP) scores.',
        'Save storage and CDN transfer costs across image-heavy sites.',
      ],
      faqs: [
        {
          question: 'What quality setting is best for JPG to WebP?',
          answer: '82–88% is the sweet spot for photography: visually indistinguishable from the original JPG while significantly smaller.',
        },
        {
          question: 'Is batch conversion supported?',
          answer: 'Yes. Drop multiple JPG files at once and convert them all locally in seconds.',
        },
      ],
    },
  },
  {
    slug: 'jpg-to-ico',
    from: 'jpg',
    to: 'ico',
    category: 'icon',
    zh: {
      name: 'JPG 转 ICO',
      title: 'JPG 转 ICO 在线生成器（照片/Logo 制作网站图标）',
      subtitle: '将任意 JPG 标志或头像一键转为标准多尺寸 favicon.ico，自动居中裁剪不变形。',
      metaTitle: 'JPG 转 ICO 在线免费生成 - 快速制作网站 Favicon 图标',
      metaDescription: '免费在线将 JPG 图片转换为多尺寸标准 ICO 图标文件（16×16 至 256×256），纯浏览器本地生成，零上传秒速下载。',
      keywords: ['JPG转ICO', 'JPEG转ICO', 'JPG制作Favicon', '在线ICO图标生成'],
      whyTitle: '为什么用本工具将 JPG 转为 ICO？',
      whyBody: '即使你手头只有一张 JPG 格式的品牌图或个人头像，也能一键生成符合浏览器和 Windows 规范的多尺寸 .ico 图标文件。',
      useCases: [
        '将个人 JPG 头像制作为个人博客的 favicon.ico。',
        '将企业 JPG 商标快速打包为 Windows 桌面图标。',
      ],
      faqs: [
        {
          question: '长方形的 JPG 转 ICO 会被压扁吗？',
          answer: '不会，系统会自动按原始比例居中适配到正方形画布中，保持画面不变形。',
        },
      ],
    },
    en: {
      name: 'JPG to ICO',
      title: 'JPG to ICO Converter — Instant Favicon & App Icon Maker',
      subtitle: 'Turn any JPG logo or avatar into a valid multi-size favicon.ico directly in your browser.',
      metaTitle: 'JPG to ICO Converter Online Free — Multi-Size Favicon Maker',
      metaDescription: 'Convert JPG images to multi-size standard ICO files (16×16 to 256×256) online for free. 100% browser-local with proportional centering.',
      keywords: ['jpg to ico', 'convert jpg to ico', 'jpeg to ico', 'jpg favicon generator'],
      whyTitle: 'Why Convert JPG to ICO?',
      whyBody: 'Even if your logo or avatar is only available in JPG, our local ICO encoder packs it into a clean multi-resolution .ico file ready for any website or Windows desktop.',
      useCases: [
        'Turn a personal JPG headshot into a blog favicon.ico.',
        'Create quick Windows shortcut icons from existing JPEG graphics.',
      ],
      faqs: [
        {
          question: 'Will rectangular JPG photos look squashed?',
          answer: 'No. Non-square images are proportionally scaled and centered inside the square icon frame.',
        },
      ],
    },
  },
  {
    slug: 'jpg-to-avif',
    from: 'jpg',
    to: 'avif',
    category: 'web',
    zh: {
      name: 'JPG 转 AVIF',
      title: 'JPG 转 AVIF 在线转换器（新一代极限轻量化照片）',
      subtitle: '将传统 JPG 照片转为新一代 AVIF，同等观感下体积可比 JPG 缩小近一半。',
      metaTitle: 'JPG 转 AVIF 在线免费转换 - 网页照片体积减半',
      metaDescription: '免费在线将 JPG / JPEG 照片转换为新一代 AVIF 格式，体积比 JPG 更小约 50%。浏览器本地编码不上传，适合极致性能网站。',
      keywords: ['JPG转AVIF', 'JPEG转AVIF', 'AVIF在线压缩转换'],
      whyTitle: '为什么要将 JPG 升级为 AVIF？',
      whyBody: 'AVIF 是目前压缩效率最高的现代网页照片格式之一，非常适合高分辨率摄影图库、封面大图与移动端首屏加速。',
      useCases: [
        '将网站首屏大图从 JPG 升级为 AVIF，大幅降低移动端加载时间。',
        '为现代前端框架准备极致轻量的静态摄影素材。',
      ],
      faqs: [
        {
          question: '如果我的浏览器不支持 AVIF 编码怎么办？',
          answer: '请使用最新版 Chrome、Edge 或 Firefox；若当前浏览器不支持，页面会自动提示，你可以一键改用兼容性更广的 WebP。',
        },
      ],
    },
    en: {
      name: 'JPG to AVIF',
      title: 'JPG to AVIF Converter — Cut Photo File Size Nearly in Half',
      subtitle: 'Upgrade JPG photography to next-gen AVIF directly in your browser for maximum web speed.',
      metaTitle: 'JPG to AVIF Converter Online Free — Next-Gen Photo Compression',
      metaDescription: 'Convert JPG photos to AVIF online for free. Cut file sizes by up to 50% compared to JPEG locally in modern browsers.',
      keywords: ['jpg to avif', 'jpeg to avif', 'convert jpg to avif'],
      whyTitle: 'Why Upgrade JPG Photos to AVIF?',
      whyBody: 'AVIF delivers industry-leading photo compression, cutting hero banner and gallery weights dramatically for mobile visitors and modern web stacks.',
      useCases: [
        'Compress high-res hero images and photography portfolios for fast mobile loading.',
        'Generate AVIF sources for modern Next.js and Astro sites.',
      ],
      faqs: [
        {
          question: 'What if my browser does not support AVIF encoding?',
          answer: 'Use modern Chrome, Edge, or Firefox for native AVIF encoding. If unavailable, the converter notifies you so you can switch to WebP with one click.',
        },
      ],
    },
  },

  // ======================== 6. BMP & GIF ========================
  {
    slug: 'bmp-to-jpg',
    from: 'bmp',
    to: 'jpg',
    category: 'photo',
    zh: {
      name: 'BMP 转 JPG',
      title: 'BMP 转 JPG 在线转换器（超大位图瞬间瘦身）',
      subtitle: '将未压缩的超大 BMP 位图本地秒转为轻量 JPG，文件体积通常直降 90% 以上。',
      metaTitle: 'BMP 转 JPG 在线免费转换 - 超大位图体积直降 90%',
      metaDescription: '免费在线将 BMP 位图批量转换为通用 JPG 格式，大幅缩小文件体积。纯浏览器本地运行不上传，快速安全。',
      keywords: ['BMP转JPG', 'BMP转换JPG', '位图转JPG', '在线BMP转JPEG'],
      whyTitle: '为什么要将 BMP 转换为 JPG？',
      whyBody: 'BMP 是几乎不压缩的原始位图格式，一张普通截图就可能占用 5MB–15MB 空间，且大多数网页和手机应用不支持直接预览。转为 JPG 后体积瞬间减少 90% 以上，传输与存储更轻松。',
      useCases: [
        '压缩 Windows 画图、工业软件或老旧仪器导出的超大 BMP 图像。',
        '将 BMP 档案图片转为通用 JPG 以便邮件发送和网页展示。',
      ],
      faqs: [
        {
          question: 'BMP 转 JPG 需要上传超大原图吗？',
          answer: '完全不需要！因为转换在本地浏览器内存中进行，即便几十 MB 的 BMP 文件也能零等待直接处理。',
        },
      ],
    },
    en: {
      name: 'BMP to JPG',
      title: 'BMP to JPG Converter — Shrink Huge Bitmaps by 90%+',
      subtitle: 'Convert uncompressed BMP bitmaps into lightweight, universal JPG files instantly in your browser.',
      metaTitle: 'BMP to JPG Converter Online Free — Shrink Bitmap Files Locally',
      metaDescription: 'Convert large BMP bitmap images to compact JPG online for free. 100% browser-local processing with zero upload wait time.',
      keywords: ['bmp to jpg', 'convert bmp to jpg', 'bitmap to jpg', 'bmp to jpeg'],
      whyTitle: 'Why Convert BMP to JPG?',
      whyBody: 'BMP files store raw uncompressed pixels, making them huge and impractical for email or the web. Converting BMP to JPG routinely shrinks file size by over 90% with virtually no visible loss.',
      useCases: [
        'Compress massive BMP captures from legacy Windows software or lab instruments.',
        'Make bitmap images web- and email-friendly in seconds.',
      ],
      faqs: [
        {
          question: 'Do I have to wait to upload huge BMP files?',
          answer: 'No. Because conversion runs locally in your browser, even large BMP files process instantly without uploading.',
        },
      ],
    },
  },
  {
    slug: 'bmp-to-png',
    from: 'bmp',
    to: 'png',
    category: 'photo',
    zh: {
      name: 'BMP 转 PNG',
      title: 'BMP 转 PNG 在线转换器（无损压缩不丢像素）',
      subtitle: '将未压缩 BMP 无损转为更小巧且全平台通用的 PNG 格式，像素级零失真。',
      metaTitle: 'BMP 转 PNG 在线免费转换 - 无损压缩保留全部像素细节',
      metaDescription: '免费在线将 BMP 位图无损转换为 PNG 格式。零画质损失，体积显著缩小，支持浏览器本地批量转换不上传。',
      keywords: ['BMP转PNG', 'BMP无损转PNG', '位图转PNG'],
      whyTitle: '为什么要将 BMP 转换为 PNG？',
      whyBody: '如果你需要严格保留 BMP 的每一颗原始像素（如医学图像、实验数据图、像素画或 UI 原始截图），但又想显著减小文件体积并兼容所有现代软件，无损 PNG 是最佳选择。',
      useCases: [
        '无损归档老旧软件或测试设备生成的 BMP 图像。',
        '保留清晰文字与像素艺术边缘的同时缩小文件体积。',
      ],
      faqs: [
        {
          question: 'BMP 转 PNG 会有画质损失吗？',
          answer: '完全没有。PNG 采用无损压缩算法，导出画质与原 BMP 100% 像素级一致。',
        },
      ],
    },
    en: {
      name: 'BMP to PNG',
      title: 'BMP to PNG Converter — Lossless Bitmap Compression',
      subtitle: 'Convert raw BMP bitmaps into smaller, universally supported PNG files with zero pixel loss.',
      metaTitle: 'BMP to PNG Converter Online Free — Lossless Local Conversion',
      metaDescription: 'Convert BMP to lossless PNG online for free. Cut file size with zero quality loss locally in your browser.',
      keywords: ['bmp to png', 'convert bmp to png', 'lossless bmp to png'],
      whyTitle: 'Why Convert BMP to PNG?',
      whyBody: 'PNG preserves every single pixel of a raw BMP losslessly while cutting file size dramatically and adding universal web and cross-platform compatibility.',
      useCases: [
        'Losslessly archive technical diagrams, pixel art, or instrument captures.',
        'Shrink BMP screenshots without introducing JPEG blur.',
      ],
      faqs: [
        {
          question: 'Is BMP to PNG completely lossless?',
          answer: 'Yes. PNG compression is 100% lossless, preserving exact pixel fidelity.',
        },
      ],
    },
  },
  {
    slug: 'gif-to-png',
    from: 'gif',
    to: 'png',
    category: 'photo',
    zh: {
      name: 'GIF 转 PNG',
      title: 'GIF 转 PNG 在线转换器（提取高清静态透明 PNG）',
      subtitle: '将 GIF 图片快速转换为高质量静态 PNG，完整保留原有透明区域，支持批量转换。',
      metaTitle: 'GIF 转 PNG 在线免费转换 - 提取静态透明 PNG 图像',
      metaDescription: '免费在线将 GIF 图片转换为静态 PNG 格式，保留透明背景与原始尺寸。浏览器本地处理不上传，适合表情包静帧与老素材转换。',
      keywords: ['GIF转PNG', 'GIF提取静态图', 'GIF转透明PNG', '动图转静态PNG'],
      whyTitle: '为什么要将 GIF 转换为 PNG？',
      whyBody: '当你只需要 GIF 动图的第一帧作为文章封面、文档插图，或者需要将老式 256 色 GIF 图标升级为现代全彩透明 PNG 时，GIF 转 PNG 是最快捷的方式。',
      useCases: [
        '提取 GIF 动图的首帧静态图作为博客缩略图或 PPT 封面。',
        '将老旧网站的 GIF 透明图标升级为现代 PNG 素材。',
      ],
      faqs: [
        {
          question: '动态 GIF 转 PNG 会保留动画吗？',
          answer: 'PNG 是静态图像格式，转换后会精准提取 GIF 的首帧画面并保留其透明背景。',
        },
      ],
    },
    en: {
      name: 'GIF to PNG',
      title: 'GIF to PNG Converter — Extract Crisp Static PNG Frames',
      subtitle: 'Convert GIF graphics or extract the first frame of an animated GIF into a crisp transparent PNG.',
      metaTitle: 'GIF to PNG Converter Online Free — Static Transparent Frame Export',
      metaDescription: 'Convert GIF images to static PNG online for free with transparency preserved. 100% local browser processing with zero uploads.',
      keywords: ['gif to png', 'convert gif to png', 'extract png from gif', 'static gif to png'],
      whyTitle: 'Why Convert GIF to PNG?',
      whyBody: 'Converting GIF to PNG lets you grab a clean static thumbnail frame for documents or blog covers, and upgrades legacy 256-color GIF icons into modern PNG assets.',
      useCases: [
        'Extract a static cover frame from an animated GIF for slides or articles.',
        'Modernize legacy transparent GIF icons into standard PNG files.',
      ],
      faqs: [
        {
          question: 'Does GIF to PNG preserve animation?',
          answer: 'No, PNG is a static format. The converter extracts the first frame cleanly while preserving transparency.',
        },
      ],
    },
  },
];

export function getAllConversionSlugs(): string[] {
  return CONVERSION_PAIRS.map((pair) => pair.slug);
}

export function getConversionPair(slug: string): ConversionPair | undefined {
  return CONVERSION_PAIRS.find((pair) => pair.slug === slug);
}

export function findConversionPair(from: SourceFormatId, to: TargetFormatId): ConversionPair | undefined {
  return CONVERSION_PAIRS.find((pair) => pair.from === from && pair.to === to);
}

export function getRelatedConversions(current: ConversionPair, limit = 8): ConversionPair[] {
  const seen = new Set<string>([current.slug]);
  const result: ConversionPair[] = [];

  const pushUnique = (items: ConversionPair[]) => {
    for (const item of items) {
      if (result.length >= limit) break;
      if (!seen.has(item.slug)) {
        seen.add(item.slug);
        result.push(item);
      }
    }
  };

  // 1. Reverse conversion first (e.g. webp-to-png <-> png-to-webp)
  pushUnique(CONVERSION_PAIRS.filter((p) => p.from === current.to && p.to === current.from));
  // 2. Same source format (e.g. heic-to-jpg -> heic-to-png, heic-to-webp)
  pushUnique(CONVERSION_PAIRS.filter((p) => p.from === current.from));
  // 3. Same target format
  pushUnique(CONVERSION_PAIRS.filter((p) => p.to === current.to));
  // 4. Popular conversions to fill remaining slots
  pushUnique(CONVERSION_PAIRS.filter((p) => p.popular));

  return result;
}
