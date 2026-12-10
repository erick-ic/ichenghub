import fs from 'fs';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

type BadgeTheme = 'light' | 'dark';
type BadgeLang = 'en' | 'zh';

let cachedBrandIconDataUri: string | null | undefined;

function getBrandIconDataUri(): string | null {
  if (cachedBrandIconDataUri !== undefined) return cachedBrandIconDataUri;
  try {
    const iconPath = path.join(process.cwd(), 'public', 'favicon-96x96.png');
    const base64 = fs.readFileSync(iconPath).toString('base64');
    cachedBrandIconDataUri = `data:image/png;base64,${base64}`;
  } catch {
    cachedBrandIconDataUri = null;
  }
  return cachedBrandIconDataUri;
}

function buildFallbackIconMarkup(): string {
  return `<rect x="11" y="10" width="34" height="34" rx="8.5" fill="url(#ich-icon-bg)" />
  <path d="M33.2 21.8a7.4 7.4 0 1 0 0 10.4" stroke="#ffffff" stroke-width="4.6" stroke-linecap="round" fill="none" />
  <rect x="31.5" y="24.2" width="5.6" height="5.6" rx="1.6" fill="#ffffff" />`;
}

function buildBadgeSvg(theme: BadgeTheme, lang: BadgeLang): string {
  const isDark = theme === 'dark';
  const bgStart = isDark ? '#18181b' : '#ffffff';
  const bgEnd = isDark ? '#111113' : '#fafafa';
  const border = isDark ? '#2e2e32' : '#e4e4e7';
  const innerStroke = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.9)';
  const subtitleColor = isDark ? '#a1a1aa' : '#71717a';
  const titleColor = isDark ? '#fafafa' : '#09090b';
  const arrowBg = isDark ? '#27272a' : '#f4f4f5';
  const arrowColor = isDark ? '#a1a1aa' : '#71717a';
  const accentColor = '#e52129';

  const subtitle = lang === 'zh' ? '精选收录于' : 'FEATURED ON';
  const width = lang === 'zh' ? 208 : 220;
  const height = 54;
  const arrowCenterX = width - 22;

  const iconDataUri = getBrandIconDataUri();
  const iconMarkup = iconDataUri
    ? `<image x="11" y="10" width="34" height="34" href="${iconDataUri}" preserveAspectRatio="xMidYMid meet" />`
    : buildFallbackIconMarkup();

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none" role="img" aria-label="Featured on iChengHub">
  <defs>
    <linearGradient id="ich-card-bg" x1="0" y1="0" x2="0" y2="${height}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${bgStart}" />
      <stop offset="100%" stop-color="${bgEnd}" />
    </linearGradient>
    <linearGradient id="ich-icon-bg" x1="11" y1="10" x2="45" y2="44" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#f43f46" />
      <stop offset="100%" stop-color="#d41920" />
    </linearGradient>
  </defs>

  <!-- Card container -->
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="13" fill="url(#ich-card-bg)" stroke="${border}" stroke-width="1.25" />
  <rect x="2" y="2" width="${width - 4}" height="${height - 4}" rx="11.75" stroke="${innerStroke}" stroke-width="0.75" />

  <!-- Official iChengHub app icon -->
  ${iconMarkup}

  <!-- Text stack -->
  <text
    x="55"
    y="21"
    fill="${subtitleColor}"
    font-family="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'PingFang SC', 'Microsoft YaHei', sans-serif"
    font-size="${lang === 'zh' ? '10' : '9.5'}"
    font-weight="600"
    letter-spacing="${lang === 'zh' ? '0.6' : '0.95'}"
  >${subtitle}</text>
  <text
    x="55"
    y="39.5"
    fill="${titleColor}"
    font-family="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
    font-size="17"
    font-weight="800"
    font-style="italic"
    letter-spacing="-0.45"
  >iCheng<tspan fill="${accentColor}">Hub</tspan></text>

  <!-- Subtle external arrow to balance right edge -->
  <circle cx="${arrowCenterX}" cy="27" r="10.5" fill="${arrowBg}" />
  <path
    d="M${arrowCenterX - 3} 30 L${arrowCenterX + 3} 24 M${arrowCenterX - 1.5} 24 H${arrowCenterX + 3} V28.5"
    stroke="${arrowColor}"
    stroke-width="1.6"
    stroke-linecap="round"
    stroke-linejoin="round"
  />
</svg>`;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const theme: BadgeTheme = searchParams.get('theme') === 'dark' ? 'dark' : 'light';
  const lang: BadgeLang = searchParams.get('lang') === 'zh' ? 'zh' : 'en';

  const svg = buildBadgeSvg(theme, lang);
  const cacheControl =
    process.env.NODE_ENV === 'production'
      ? 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800'
      : 'no-store';

  return new NextResponse(svg, {
    status: 200,
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': cacheControl,
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
