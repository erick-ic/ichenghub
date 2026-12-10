import dns from 'dns/promises';
import net from 'net';

export type BacklinkStatus = 'UNCHECKED' | 'VERIFIED' | 'NOT_FOUND' | 'FETCH_FAILED';

export interface BacklinkCheckResult {
  status: BacklinkStatus;
  detail: string;
  checkedUrl: string;
  matchedHref?: string;
  isDofollow?: boolean;
  hasBadgeImage?: boolean;
}

const TARGET_DOMAINS = ['ichenghub.cn', 'www.ichenghub.cn'];
const FETCH_TIMEOUT_MS = 8000;
const MAX_HTML_BYTES = 2 * 1024 * 1024; // 2MB，避免 Next.js / WordPress 大页面把页脚 <footer> 截断
const MAX_REDIRECTS = 3;

function isPrivateIPv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // Multicast / reserved
  return false;
}

function isPrivateIPv6(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized === '::' || normalized === '::1') return true;
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // ULA fc00::/7
  if (normalized.startsWith('fe8') || normalized.startsWith('fe9') || normalized.startsWith('fea') || normalized.startsWith('feb')) {
    return true; // Link-local fe80::/10
  }
  if (normalized.startsWith('::ffff:')) {
    const mappedV4 = normalized.slice(7);
    if (net.isIPv4(mappedV4)) return isPrivateIPv4(mappedV4);
  }
  return false;
}

function isPrivateIp(ip: string): boolean {
  const version = net.isIP(ip);
  if (version === 4) return isPrivateIPv4(ip);
  if (version === 6) return isPrivateIPv6(ip);
  return true;
}

async function assertPublicHttpUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('无效 URL');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('仅支持 http/https 协议');
  }

  const host = parsed.hostname.toLowerCase();
  if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Error('不允许检测内网地址');
  }

  if (net.isIP(host)) {
    if (isPrivateIp(host)) {
      throw new Error('不允许检测私有 IP 地址');
    }
    return parsed;
  }

  const records = await dns.lookup(host, { all: true });
  if (!records.length || records.some((record) => isPrivateIp(record.address))) {
    throw new Error('目标域名解析到了不可访问的内网地址');
  }

  return parsed;
}

async function readLimitedText(response: Response, maxBytes: number): Promise<string> {
  if (!response.body) {
    return (await response.text()).slice(0, maxBytes);
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (total < maxBytes) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      const remaining = maxBytes - total;
      if (value.byteLength > remaining) {
        chunks.push(value.subarray(0, remaining));
        total += remaining;
        break;
      }
      chunks.push(value);
      total += value.byteLength;
    }
  } finally {
    reader.cancel().catch(() => {});
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(merged);
}

function isTargetHref(rawHref: string): string | null {
  try {
    const cleaned = rawHref.trim().replace(/&amp;/gi, '&');
    if (!cleaned) return null;
    const normalized = cleaned.startsWith('//') ? `https:${cleaned}` : cleaned;
    const url = new URL(normalized);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    const host = url.hostname.toLowerCase();
    if (TARGET_DOMAINS.includes(host)) {
      return url.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function parseBacklinkFromHtml(html: string): {
  found: boolean;
  matchedHref?: string;
  isDofollow?: boolean;
  hasBadgeImage: boolean;
} {
  // 移除 HTML 注释、script 和 style，避免注释掉的链接或 JS 字符串造成误判
  const sanitizedHtml = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');

  const hasBadgeImage = /(?:https?:)?\/\/(?:www\.)?ichenghub\.cn\/api\/badge/i.test(sanitizedHtml);
  const anchorRegex = /<a\b([^>]*)>/gi;
  let match: RegExpExecArray | null;
  let fallbackMatch: { href: string; isDofollow: boolean } | null = null;

  while ((match = anchorRegex.exec(sanitizedHtml)) !== null) {
    const attrs = match[1] || '';
    const hrefMatch = attrs.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i);
    const rawHref = hrefMatch?.[1] ?? hrefMatch?.[2] ?? hrefMatch?.[3] ?? '';
    const targetHref = isTargetHref(rawHref);
    if (!targetHref) continue;

    const relMatch = attrs.match(/\brel\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i);
    const relValue = (relMatch?.[1] ?? relMatch?.[2] ?? relMatch?.[3] ?? '').toLowerCase();
    const relTokens = relValue.split(/\s+/).filter(Boolean);
    const isDofollow = !relTokens.some((token) => token === 'nofollow' || token === 'ugc' || token === 'sponsored');

    if (isDofollow) {
      return { found: true, matchedHref: targetHref, isDofollow: true, hasBadgeImage };
    }
    if (!fallbackMatch) {
      fallbackMatch = { href: targetHref, isDofollow: false };
    }
  }

  if (fallbackMatch) {
    return {
      found: true,
      matchedHref: fallbackMatch.href,
      isDofollow: false,
      hasBadgeImage,
    };
  }

  return { found: false, hasBadgeImage };
}

export async function verifyBacklinkOnPage(targetUrl: string): Promise<BacklinkCheckResult> {
  const checkedUrl = targetUrl.trim();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    let currentUrl = await assertPublicHttpUrl(checkedUrl);
    let response: Response | null = null;

    for (let redirectCount = 0; redirectCount <= MAX_REDIRECTS; redirectCount++) {
      response = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        },
        cache: 'no-store',
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location) break;
        const nextUrl = new URL(location, currentUrl).toString();
        currentUrl = await assertPublicHttpUrl(nextUrl);
        continue;
      }

      break;
    }

    if (!response) {
      return { status: 'FETCH_FAILED', detail: '未收到页面响应', checkedUrl };
    }

    if (!response.ok) {
      return {
        status: 'FETCH_FAILED',
        detail: `HTTP ${response.status}`,
        checkedUrl: currentUrl.toString(),
      };
    }

    const contentType = response.headers.get('content-type') || '';
    if (contentType && !/text\/html|application\/xhtml\+xml|text\/plain/i.test(contentType)) {
      return {
        status: 'FETCH_FAILED',
        detail: `非 HTML 页面 (${contentType.split(';')[0]})`,
        checkedUrl: currentUrl.toString(),
      };
    }

    const html = await readLimitedText(response, MAX_HTML_BYTES);
    const parsed = parseBacklinkFromHtml(html);

    if (parsed.found) {
      const linkType = parsed.isDofollow ? 'Dofollow' : 'Nofollow';
      const badgeTag = parsed.hasBadgeImage ? ' · 含官方徽章' : '';
      return {
        status: 'VERIFIED',
        detail: `${linkType}${badgeTag} (${parsed.matchedHref})`,
        checkedUrl: currentUrl.toString(),
        matchedHref: parsed.matchedHref,
        isDofollow: parsed.isDofollow,
        hasBadgeImage: parsed.hasBadgeImage,
      };
    }

    return {
      status: 'NOT_FOUND',
      detail: '页面可访问，但未检测到指向 ichenghub.cn 的链接',
      checkedUrl: currentUrl.toString(),
      hasBadgeImage: parsed.hasBadgeImage,
    };
  } catch (error) {
    const isAbort = error instanceof Error && error.name === 'AbortError';
    const message = isAbort
      ? '抓取超时（8s）'
      : error instanceof Error
        ? error.message.slice(0, 120)
        : '页面抓取失败';
    return {
      status: 'FETCH_FAILED',
      detail: message,
      checkedUrl,
    };
  } finally {
    clearTimeout(timeout);
  }
}
