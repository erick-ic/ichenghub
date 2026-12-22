export type TrafficType = 'HUMAN' | 'BOT' | 'SUSPECTED_BOT';
export type TrafficFilter = 'human' | 'all' | 'bot';

export interface ClientTrafficSignals {
  webdriver?: boolean;
  visible?: boolean;
  interacted?: boolean;
  languagesCount?: number;
  headlessScreen?: boolean;
}

/**
 * 常见搜索引擎渲染爬虫、AI 抓取器、无头浏览器、监控拨测与命令行客户端特征。
 * 刻意排除微信/QQ/微博等正常 App 内置浏览器，避免误杀国内真实用户。
 */
const KNOWN_BOT_UA_PATTERN = new RegExp(
  [
    // 搜索引擎与主流爬虫
    'googlebot',
    'google-inspectiontool',
    'googleother',
    'adsbot-google',
    'mediapartners-google',
    'bingbot',
    'bingpreview',
    'msnbot',
    'baiduspider',
    'bytespider',
    'bytedance',
    'sogou',
    '360spider',
    'haosouspider',
    'yisouspider',
    'shenmaspider',
    'yandexbot',
    'duckduckbot',
    'applebot',
    'petalbot',
    'slurp',
    'exabot',
    'ia_archiver',
    // AI 抓取器与 SEO 爬虫
    'gptbot',
    'oai-searchbot',
    'chatgpt-user',
    'claudebot',
    'anthropic-ai',
    'perplexitybot',
    'ccbot',
    'diffbot',
    'ahrefsbot',
    'semrushbot',
    'mj12bot',
    'dotbot',
    'rogerbot',
    'screaming frog',
    'dataforseobot',
    'barkrowler',
    'blexbot',
    'megaindex',
    // 社交预览与监控拨测
    'facebookexternalhit',
    'facebot',
    'twitterbot',
    'linkedinbot',
    'slackbot',
    'discordbot',
    'telegrambot',
    'whatsapp',
    'pinterestbot',
    'uptimerobot',
    'pingdom',
    'statuscake',
    'datadog',
    'newrelicpinger',
    'site24x7',
    'aliyun',
    'gtmetrix',
    'pagespeed',
    'chrome-lighthouse',
    'lighthouse',
    // 无头浏览器与自动化框架
    'headlesschrome',
    'headless',
    'playwright',
    'puppeteer',
    'phantomjs',
    'selenium',
    'webdriver',
    'cypress',
    // 脚本与 HTTP 客户端
    'curl/',
    'wget/',
    'python-requests',
    'python-urllib',
    'aiohttp',
    'httpx',
    'scrapy',
    'go-http-client',
    'java/',
    'okhttp',
    'axios/',
    'node-fetch',
    'undici',
    'postmanruntime',
    'insomnia/',
    'apache-httpclient',
    'libwww-perl',
    'zgrab',
    'masscan',
    'nikto',
    'sqlmap',
    'nuclei',
    'nmap',
  ].join('|'),
  'i'
);

/**
 * 泛化 bot/spider/crawler 词边界匹配（覆盖未穷举的新爬虫，同时避免误伤普通词）。
 */
const GENERIC_BOT_TOKEN_PATTERN = /(?:^|[\s/(_;-])(?:bot|spider|crawler|scraper|fetcher|monitor)(?:$|[\s/);_.-])/i;

/**
 * 明确由用户主动触发的深度交互动作（非被动页面浏览）。
 */
const HIGH_CONFIDENCE_HUMAN_ACTIONS = new Set([
  'CLICK',
  'COPY',
  'LIKE',
  'FAVORITE',
  'SUBMIT_TOOL',
  'SUBMIT_DEMAND',
  'REGISTER',
  'SIGN_IN',
  'LINK_PROVIDER',
  'UNLINK_PROVIDER',
  'MERGE_ACCOUNT',
  'DELETE_ACCOUNT',
]);

export function isKnownBotUserAgent(userAgent: string | null | undefined): boolean {
  if (!userAgent) return false;
  const trimmed = userAgent.trim();
  if (!trimmed) return false;
  return KNOWN_BOT_UA_PATTERN.test(trimmed) || GENERIC_BOT_TOKEN_PATTERN.test(trimmed);
}

export function sanitizeClientSignals(input: unknown): ClientTrafficSignals | undefined {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return undefined;
  const obj = input as Record<string, unknown>;
  const signals: ClientTrafficSignals = {};
  if (typeof obj.webdriver === 'boolean') signals.webdriver = obj.webdriver;
  if (typeof obj.visible === 'boolean') signals.visible = obj.visible;
  if (typeof obj.interacted === 'boolean') signals.interacted = obj.interacted;
  if (typeof obj.headlessScreen === 'boolean') signals.headlessScreen = obj.headlessScreen;
  if (typeof obj.languagesCount === 'number' && Number.isFinite(obj.languagesCount) && obj.languagesCount >= 0) {
    signals.languagesCount = Math.min(20, Math.floor(obj.languagesCount));
  }
  return Object.keys(signals).length > 0 ? signals : undefined;
}

export interface ClassifyIncomingTrafficParams {
  userAgent?: string | null;
  headers?: Pick<Headers, 'get'> | null;
  userId?: string | null;
  actionType?: string;
  clientSignals?: ClientTrafficSignals;
  /** 是否期望同源浏览器请求（如 POST /api/blog/view） */
  expectSameOrigin?: boolean;
}

/**
 * 入库时判定流量类型（零额外 I/O，单次耗时 < 0.1ms）。
 */
export function classifyIncomingTraffic({
  userAgent,
  headers,
  userId,
  actionType,
  clientSignals,
  expectSameOrigin = false,
}: ClassifyIncomingTrafficParams): TrafficType {
  // 1. 已通过 OAuth 登录的站内用户直接视为真实用户
  if (userId) {
    return 'HUMAN';
  }

  const ua = (userAgent || '').trim();
  const secChUa = headers?.get('sec-ch-ua') || '';
  const acceptLanguage = (headers?.get('accept-language') || '').trim();
  const secFetchSite = (headers?.get('sec-fetch-site') || '').trim().toLowerCase();

  // 2. 强特征直接判定为 BOT
  if (isKnownBotUserAgent(ua)) {
    return 'BOT';
  }
  if (/headlesschrome/i.test(secChUa)) {
    return 'BOT';
  }
  if (clientSignals?.webdriver === true) {
    return 'BOT';
  }

  // 3. 非被动浏览的明确交互行为，在未命中强 BOT 特征时归为真实用户
  if (actionType && HIGH_CONFIDENCE_HUMAN_ACTIONS.has(actionType)) {
    return 'HUMAN';
  }

  // 4. 缺失/异常 UA、缺失语言头、无头窗口尺寸或绕过同源的脚本请求 → 疑似爬虫
  if (!ua || ua.length < 15) {
    return 'SUSPECTED_BOT';
  }
  if (headers && !acceptLanguage) {
    return 'SUSPECTED_BOT';
  }
  if (clientSignals?.headlessScreen === true || clientSignals?.languagesCount === 0) {
    return 'SUSPECTED_BOT';
  }
  if (expectSameOrigin && headers && secFetchSite && secFetchSite !== 'same-origin') {
    return 'SUSPECTED_BOT';
  }
  if (expectSameOrigin && headers && !secFetchSite && !clientSignals) {
    return 'SUSPECTED_BOT';
  }

  return 'HUMAN';
}

/**
 * 统一读取日志的有效流量类型：
 * - 新数据优先使用落库的 trafficType；
 * - 历史数据（默认 HUMAN）结合 userAgent 进行即时回溯分类，无需跑迁移脚本即可在看板生效。
 */
export function resolveEffectiveTrafficType(log: {
  trafficType?: string | null;
  userAgent?: string | null;
  userId?: string | null;
  actionType?: string;
}): TrafficType {
  if (log.trafficType === 'BOT' || log.trafficType === 'SUSPECTED_BOT') {
    return log.trafficType;
  }
  if (log.userId) {
    return 'HUMAN';
  }
  const ua = (log.userAgent || '').trim();
  if (isKnownBotUserAgent(ua)) {
    return 'BOT';
  }
  if ((!ua || ua.length < 15) && (!log.actionType || !HIGH_CONFIDENCE_HUMAN_ACTIONS.has(log.actionType))) {
    return 'SUSPECTED_BOT';
  }
  return 'HUMAN';
}

export function normalizeTrafficFilter(raw: string | null | undefined): TrafficFilter {
  if (raw === 'all' || raw === 'bot' || raw === 'human') return raw;
  return 'all';
}

export function matchesTrafficFilter(type: TrafficType, filter: TrafficFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'human') return type === 'HUMAN';
  return type === 'BOT' || type === 'SUSPECTED_BOT';
}
