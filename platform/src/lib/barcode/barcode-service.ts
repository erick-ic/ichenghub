import JsBarcode from 'jsbarcode';

export type BarcodeFormat =
  | 'CODE128'
  | 'CODE128A'
  | 'CODE128B'
  | 'CODE128C'
  | 'CODE39'
  | 'EAN13'
  | 'EAN8'
  | 'EAN5'
  | 'EAN2'
  | 'UPC'
  | 'UPCE'
  | 'ITF14'
  | 'ITF'
  | 'MSI'
  | 'MSI10'
  | 'MSI11'
  | 'MSI1010'
  | 'MSI1110'
  | 'pharmacode'
  | 'codabar';

export interface BarcodeFormatMeta {
  id: BarcodeFormat;
  label: string;
  sample: string;
  ruleZh: string;
  ruleEn: string;
  quickExample?: boolean;
}

export const BARCODE_FORMATS: BarcodeFormatMeta[] = [
  {
    id: 'CODE128',
    label: 'CODE128',
    sample: '123456789012',
    ruleZh: '支持所有标准 ASCII 字符，高密度通用编码',
    ruleEn: 'Supports all standard ASCII characters with high density',
    quickExample: true,
  },
  {
    id: 'CODE128A',
    label: 'CODE128A',
    sample: 'ORDER-2026',
    ruleZh: '支持数字、大写字母与控制字符',
    ruleEn: 'Supports digits, uppercase letters, and control characters',
  },
  {
    id: 'CODE128B',
    label: 'CODE128B',
    sample: 'iChengHub-01',
    ruleZh: '支持标准可打印 ASCII 字符（含大小写字母与符号）',
    ruleEn: 'Supports printable ASCII characters (upper/lowercase and symbols)',
  },
  {
    id: 'CODE128C',
    label: 'CODE128C',
    sample: '202612050012',
    ruleZh: '仅支持偶数位纯数字，压缩密度最高',
    ruleEn: 'Even-length numeric digits only for maximum density',
  },
  {
    id: 'EAN13',
    label: 'EAN-13',
    sample: '6901234567892',
    ruleZh: '需输入 12 或 13 位数字（12 位时自动计算校验位）',
    ruleEn: 'Requires 12 or 13 digits (auto-calculates check digit for 12 digits)',
    quickExample: true,
  },
  {
    id: 'EAN8',
    label: 'EAN-8',
    sample: '96385074',
    ruleZh: '需输入 7 或 8 位数字，常用于小型零售包装',
    ruleEn: 'Requires 7 or 8 digits for small retail packaging',
  },
  {
    id: 'EAN5',
    label: 'EAN-5',
    sample: '54495',
    ruleZh: '需输入 5 位数字，常用于图书定价附加码',
    ruleEn: 'Requires 5 digits, commonly used as book price add-on',
  },
  {
    id: 'EAN2',
    label: 'EAN-2',
    sample: '53',
    ruleZh: '需输入 2 位数字，常用于期刊期号附加码',
    ruleEn: 'Requires 2 digits, commonly used for periodical issues',
  },
  {
    id: 'UPC',
    label: 'UPC-A',
    sample: '036000291452',
    ruleZh: '需输入 11 或 12 位数字（北美零售商品标准）',
    ruleEn: 'Requires 11 or 12 digits (North American retail standard)',
    quickExample: true,
  },
  {
    id: 'UPCE',
    label: 'UPC-E',
    sample: '01234565',
    ruleZh: '需输入 6 位或以 0/1 开头的 7-8 位压缩 UPC 数字',
    ruleEn: 'Requires 6 digits, or 7–8 digits starting with 0 or 1',
  },
  {
    id: 'CODE39',
    label: 'CODE39',
    sample: 'CODE39-2026',
    ruleZh: '支持数字、大写字母 A-Z 及符号 - . $ / + % 与空格',
    ruleEn: 'Supports digits, uppercase A-Z, space, and - . $ / + %',
    quickExample: true,
  },
  {
    id: 'ITF14',
    label: 'ITF-14',
    sample: '10012345678902',
    ruleZh: '需输入 13 或 14 位数字（物流外箱与运输包装标准）',
    ruleEn: 'Requires 13 or 14 digits (logistics & shipping cartons)',
    quickExample: true,
  },
  {
    id: 'ITF',
    label: 'ITF (Interleaved 2 of 5)',
    sample: '12345678',
    ruleZh: '需输入偶数位纯数字（至少 2 位）',
    ruleEn: 'Requires an even number of digits (at least 2)',
  },
  {
    id: 'MSI',
    label: 'MSI',
    sample: '12345678',
    ruleZh: '仅支持纯数字，常用于仓储与货架标签',
    ruleEn: 'Numeric digits only, used for warehouse & shelf labels',
  },
  {
    id: 'MSI10',
    label: 'MSI Mod 10',
    sample: '12345678',
    ruleZh: '纯数字，自动附加 Mod 10 校验位',
    ruleEn: 'Digits only with automatic Mod 10 check digit',
  },
  {
    id: 'MSI11',
    label: 'MSI Mod 11',
    sample: '12345678',
    ruleZh: '纯数字，自动附加 Mod 11 校验位',
    ruleEn: 'Digits only with automatic Mod 11 check digit',
  },
  {
    id: 'MSI1010',
    label: 'MSI Mod 1010',
    sample: '12345678',
    ruleZh: '纯数字，自动附加双 Mod 10 校验位',
    ruleEn: 'Digits only with double Mod 10 check digits',
  },
  {
    id: 'MSI1110',
    label: 'MSI Mod 1110',
    sample: '12345678',
    ruleZh: '纯数字，自动附加 Mod 11 + Mod 10 校验位',
    ruleEn: 'Digits only with Mod 11 + Mod 10 check digits',
  },
  {
    id: 'pharmacode',
    label: 'Pharmacode',
    sample: '12345',
    ruleZh: '需输入 3 到 131070 之间的整数（医药包装专用）',
    ruleEn: 'Requires an integer between 3 and 131070 (pharmaceutical packaging)',
  },
  {
    id: 'codabar',
    label: 'Codabar',
    sample: 'A12345678B',
    ruleZh: '支持数字与 - $ : / . +，起止符可选 A-D',
    ruleEn: 'Supports digits and - $ : / . +, optional A-D start/stop characters',
  },
];

export interface BarcodeOptions {
  format: BarcodeFormat;
  width: number;
  height: number;
  displayValue: boolean;
  fontSize: number;
  margin: number;
  background: string;
  lineColor: string;
}

export const DEFAULT_BARCODE_OPTIONS: BarcodeOptions = {
  format: 'CODE128',
  width: 2,
  height: 100,
  displayValue: true,
  fontSize: 20,
  margin: 10,
  background: '#ffffff',
  lineColor: '#000000',
};

export interface BarcodeRenderResult {
  svgString: string;
  width: number;
  height: number;
}

const PNG_SCALE = 2;

export function getFormatMeta(format: BarcodeFormat): BarcodeFormatMeta {
  return BARCODE_FORMATS.find((item) => item.id === format) ?? BARCODE_FORMATS[0];
}

/**
 * 浏览器本地将文本和配置渲染为标准 SVG 字符串。
 * 失败时返回 null（例如字符集或长度不符合当前条码规范）。
 */
export function renderBarcodeSvg(
  value: string,
  options: BarcodeOptions
): BarcodeRenderResult | null {
  if (typeof document === 'undefined') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  const svgNode = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  let valid = true;

  try {
    JsBarcode(svgNode, trimmed, {
      format: options.format,
      width: options.width,
      height: options.height,
      displayValue: options.displayValue,
      fontSize: options.fontSize,
      margin: options.margin,
      background: options.background,
      lineColor: options.lineColor,
      font: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
      textMargin: 6,
      valid: (isValid) => {
        valid = isValid;
      },
    });
  } catch {
    return null;
  }

  if (!valid) return null;

  svgNode.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  svgNode.setAttribute('shape-rendering', 'crispEdges');

  const rawWidth = Number.parseFloat(svgNode.getAttribute('width') || '0');
  const rawHeight = Number.parseFloat(svgNode.getAttribute('height') || '0');
  const width = Number.isFinite(rawWidth) && rawWidth > 0 ? Math.ceil(rawWidth) : 320;
  const height = Number.isFinite(rawHeight) && rawHeight > 0 ? Math.ceil(rawHeight) : 140;

  if (!svgNode.getAttribute('viewBox')) {
    svgNode.setAttribute('viewBox', `0 0 ${width} ${height}`);
  }

  const serializer = new XMLSerializer();
  const svgString = serializer.serializeToString(svgNode);

  return { svgString, width, height };
}

/**
 * 将同源 SVG 栅格化为 2x 高清 PNG Blob，保持条纹边缘锐利。
 */
async function barcodeSvgToPngBlob(
  result: BarcodeRenderResult,
  backgroundColor: string
): Promise<Blob> {
  const svgBlob = new Blob([result.svgString], {
    type: 'image/svg+xml;charset=utf-8',
  });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const img = new Image();
    img.decoding = 'async';

    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('SVG_LOAD_FAILED'));
      img.src = svgUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(result.width * PNG_SCALE));
    canvas.height = Math.max(1, Math.round(result.height * PNG_SCALE));

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('CANVAS_UNAVAILABLE');
    }

    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = backgroundColor || '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png')
    );
    if (!blob) {
      throw new Error('PNG_ENCODE_FAILED');
    }
    return blob;
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function downloadBarcodeSvg(svgString: string, format: BarcodeFormat): void {
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  triggerDownload(blob, `ichenghub-barcode-${format.toLowerCase()}.svg`);
}

export async function downloadBarcodePng(
  result: BarcodeRenderResult,
  backgroundColor: string,
  format: BarcodeFormat
): Promise<void> {
  const blob = await barcodeSvgToPngBlob(result, backgroundColor);
  triggerDownload(blob, `ichenghub-barcode-${format.toLowerCase()}.png`);
}

export async function copyBarcodePngToClipboard(
  result: BarcodeRenderResult,
  backgroundColor: string
): Promise<boolean> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.clipboard ||
    typeof window === 'undefined' ||
    typeof ClipboardItem === 'undefined'
  ) {
    return false;
  }

  const blob = await barcodeSvgToPngBlob(result, backgroundColor);
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
  return true;
}

/**
 * 计算两种十六进制颜色的 WCAG 相对亮度对比度，提醒用户避免低对比度导致难以扫码。
 */
export function getContrastRatio(hex1: string, hex2: string): number {
  const parse = (hex: string): [number, number, number] | null => {
    const clean = hex.replace('#', '').trim();
    if (clean.length !== 6) return null;
    const r = Number.parseInt(clean.slice(0, 2), 16);
    const g = Number.parseInt(clean.slice(2, 4), 16);
    const b = Number.parseInt(clean.slice(4, 6), 16);
    if ([r, g, b].some(Number.isNaN)) return null;
    return [r, g, b];
  };

  const c1 = parse(hex1);
  const c2 = parse(hex2);
  if (!c1 || !c2) return 21;

  const luminance = ([r, g, b]: [number, number, number]) => {
    const [rs, gs, bs] = [r, g, b].map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
  };

  const l1 = luminance(c1);
  const l2 = luminance(c2);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}
