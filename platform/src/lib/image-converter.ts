import { FORMAT_SPECS, type TargetFormatId } from '@/data/image-conversions';
import { extractIccFromHeic, injectIccIntoJpeg } from '@/lib/heic-icc';
import {
  vectorizeImageToSvg,
  wrapCanvasAsEmbeddedSvg,
  type SvgColorCount,
  type SvgOutputMode,
} from '@/lib/svg-vectorizer';

export type { SvgColorCount, SvgOutputMode };

export type IcoSizeOption = 'multi' | 16 | 32 | 48 | 64 | 128 | 256;

export interface ConversionOptions {
  targetFormat: TargetFormatId;
  /** 0.1 - 1.0, used for jpg / webp / avif */
  quality?: number;
  /** CSS hex color for filling transparent areas when converting to jpg or bmp */
  backgroundColor?: string;
  /** Rasterization scale multiplier for SVG inputs (1, 2, 3, 4) */
  svgScale?: number;
  /** Size mode for ICO output */
  icoSize?: IcoSizeOption;
  /** Output mode when targetFormat is 'svg': real vector trace vs embedded PNG wrapper */
  svgMode?: SvgOutputMode;
  /** Palette color count for SVG vector tracing (2, 8, 16) */
  svgColors?: SvgColorCount;
}

export interface ConversionResult {
  blob: Blob;
  url: string;
  fileName: string;
  width: number;
  height: number;
  size: number;
  mime: string;
}

export class ImageConversionError extends Error {
  code: 'HEIC_DECODE_FAILED' | 'SVG_PARSE_FAILED' | 'AVIF_ENCODE_UNSUPPORTED' | 'DECODE_FAILED' | 'ENCODE_FAILED';

  constructor(
    code: ImageConversionError['code'],
    message: string,
  ) {
    super(message);
    this.name = 'ImageConversionError';
    this.code = code;
  }
}

const MULTI_ICO_SIZES = [16, 32, 48, 64, 128, 256];
const MAX_CANVAS_DIM = 4096;

export function detectFileExtension(file: File): string {
  const name = file.name.toLowerCase();
  const dotIdx = name.lastIndexOf('.');
  return dotIdx >= 0 ? name.slice(dotIdx + 1) : '';
}

export function isHeicFile(file: File): boolean {
  const ext = detectFileExtension(file);
  return (
    file.type === 'image/heic' ||
    file.type === 'image/heif' ||
    ext === 'heic' ||
    ext === 'heif'
  );
}

export function isSvgFile(file: File): boolean {
  const ext = detectFileExtension(file);
  return file.type === 'image/svg+xml' || ext === 'svg';
}

export function buildOutputFileName(originalName: string, targetFormat: TargetFormatId): string {
  const ext = FORMAT_SPECS[targetFormat].extension;
  const base = originalName.replace(/\.[^/.]+$/, '') || 'converted-image';
  return `${base}.${ext}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

function loadImageFromBlob(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new ImageConversionError('DECODE_FAILED', 'Failed to decode image in browser.'));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new ImageConversionError('ENCODE_FAILED', `Canvas failed to encode ${mime}`));
          return;
        }
        resolve(blob);
      },
      mime,
      quality,
    );
  });
}

/**
 * Prepares an SVG string with explicit xmlns and scaled width/height so browsers
 * rasterize it sharply at the desired retina multiplier.
 */
async function prepareScaledSvg(
  file: File,
  scale: number,
): Promise<{ blob: Blob; width: number; height: number }> {
  const rawText = await file.text();
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawText, 'image/svg+xml');
  const svgEl = doc.documentElement;

  if (!svgEl || svgEl.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) {
    throw new ImageConversionError('SVG_PARSE_FAILED', 'Invalid SVG document.');
  }

  if (!svgEl.getAttribute('xmlns')) {
    svgEl.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  }

  let baseWidth = 0;
  let baseHeight = 0;

  const viewBox = svgEl.getAttribute('viewBox');
  if (viewBox) {
    const parts = viewBox
      .trim()
      .split(/[\s,]+/)
      .map((n) => parseFloat(n));
    if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
      baseWidth = parts[2];
      baseHeight = parts[3];
    }
  }

  const attrW = parseFloat(svgEl.getAttribute('width') || '');
  const attrH = parseFloat(svgEl.getAttribute('height') || '');
  if (!Number.isNaN(attrW) && attrW > 0 && !Number.isNaN(attrH) && attrH > 0) {
    baseWidth = attrW;
    baseHeight = attrH;
  }

  if (baseWidth <= 0 || baseHeight <= 0) {
    baseWidth = 512;
    baseHeight = 512;
  }

  let targetWidth = Math.round(baseWidth * scale);
  let targetHeight = Math.round(baseHeight * scale);

  if (targetWidth > MAX_CANVAS_DIM || targetHeight > MAX_CANVAS_DIM) {
    const ratio = Math.min(MAX_CANVAS_DIM / targetWidth, MAX_CANVAS_DIM / targetHeight);
    targetWidth = Math.max(1, Math.round(targetWidth * ratio));
    targetHeight = Math.max(1, Math.round(targetHeight * ratio));
  }

  svgEl.setAttribute('width', String(targetWidth));
  svgEl.setAttribute('height', String(targetHeight));

  const serialized = new XMLSerializer().serializeToString(svgEl);
  return {
    blob: new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' }),
    width: targetWidth,
    height: targetHeight,
  };
}

/**
 * Encodes an HTMLImageElement into a genuine multi-size or single-size .ico binary
 * using PNG-in-ICO frames (supported by all modern browsers and Windows).
 */
async function encodeIcoFromImage(
  img: HTMLImageElement,
  icoSize: IcoSizeOption,
): Promise<{ blob: Blob; width: number; height: number }> {
  const sizes = icoSize === 'multi' ? MULTI_ICO_SIZES : [icoSize];
  const pngBuffers: { size: number; data: Uint8Array }[] = [];

  for (const size of sizes) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new ImageConversionError('ENCODE_FAILED', 'Canvas 2D context unavailable.');
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const srcW = img.naturalWidth || img.width || size;
    const srcH = img.naturalHeight || img.height || size;
    const ratio = Math.min(size / srcW, size / srcH);
    const drawW = Math.round(srcW * ratio);
    const drawH = Math.round(srcH * ratio);
    const offsetX = Math.floor((size - drawW) / 2);
    const offsetY = Math.floor((size - drawH) / 2);

    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(img, offsetX, offsetY, drawW, drawH);

    const pngBlob = await canvasToBlob(canvas, 'image/png');
    const arrayBuffer = await pngBlob.arrayBuffer();
    pngBuffers.push({ size, data: new Uint8Array(arrayBuffer) });
  }

  const headerSize = 6;
  const entrySize = 16;
  const directorySize = entrySize * pngBuffers.length;
  const totalPayloadSize = pngBuffers.reduce((sum, item) => sum + item.data.byteLength, 0);
  const totalSize = headerSize + directorySize + totalPayloadSize;

  const buffer = new ArrayBuffer(totalSize);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  // ICONDIR header
  view.setUint16(0, 0, true); // Reserved
  view.setUint16(2, 1, true); // Type: 1 = ICO
  view.setUint16(4, pngBuffers.length, true); // Count

  let currentOffset = headerSize + directorySize;

  pngBuffers.forEach((item, index) => {
    const entryOffset = headerSize + index * entrySize;
    const dimByte = item.size >= 256 ? 0 : item.size;

    view.setUint8(entryOffset + 0, dimByte); // Width
    view.setUint8(entryOffset + 1, dimByte); // Height
    view.setUint8(entryOffset + 2, 0); // Color count
    view.setUint8(entryOffset + 3, 0); // Reserved
    view.setUint16(entryOffset + 4, 1, true); // Color planes
    view.setUint16(entryOffset + 6, 32, true); // Bits per pixel
    view.setUint32(entryOffset + 8, item.data.byteLength, true); // Image size
    view.setUint32(entryOffset + 12, currentOffset, true); // Image offset

    bytes.set(item.data, currentOffset);
    currentOffset += item.data.byteLength;
  });

  const maxDim = Math.max(...sizes);
  return {
    blob: new Blob([buffer], { type: 'image/x-icon' }),
    width: maxDim,
    height: maxDim,
  };
}

/**
 * Pure TypeScript 24-bit BMP encoder from a 2D Canvas.
 */
function encodeBmpFromCanvas(canvas: HTMLCanvasElement): Blob {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new ImageConversionError('ENCODE_FAILED', 'Canvas 2D context unavailable.');
  }
  const { width, height } = canvas;
  const imageData = ctx.getImageData(0, 0, width, height);
  const pixels = imageData.data;

  const rowStride = Math.ceil((width * 3) / 4) * 4;
  const pixelArraySize = rowStride * height;
  const fileSize = 54 + pixelArraySize;

  const buffer = new ArrayBuffer(fileSize);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  // BITMAPFILEHEADER (14 bytes)
  view.setUint8(0, 0x42); // 'B'
  view.setUint8(1, 0x4d); // 'M'
  view.setUint32(2, fileSize, true);
  view.setUint32(6, 0, true);
  view.setUint32(10, 54, true); // Pixel data offset

  // BITMAPINFOHEADER (40 bytes)
  view.setUint32(14, 40, true); // Header size
  view.setInt32(18, width, true);
  view.setInt32(22, height, true); // Positive = bottom-up
  view.setUint16(26, 1, true); // Planes
  view.setUint16(28, 24, true); // 24-bit RGB
  view.setUint32(30, 0, true); // BI_RGB (uncompressed)
  view.setUint32(34, pixelArraySize, true);
  view.setInt32(38, 2835, true); // ~72 DPI
  view.setInt32(42, 2835, true);
  view.setUint32(46, 0, true);
  view.setUint32(50, 0, true);

  for (let y = 0; y < height; y++) {
    const srcRow = (height - 1 - y) * width * 4;
    const dstRow = 54 + y * rowStride;
    for (let x = 0; x < width; x++) {
      const s = srcRow + x * 4;
      const d = dstRow + x * 3;
      bytes[d + 0] = pixels[s + 2]; // B
      bytes[d + 1] = pixels[s + 1]; // G
      bytes[d + 2] = pixels[s + 0]; // R
    }
  }

  return new Blob([buffer], { type: 'image/bmp' });
}

/**
 * Converts any supported image File locally in the browser into the requested TargetFormatId.
 */
export async function convertImageFile(
  file: File,
  options: ConversionOptions,
): Promise<ConversionResult> {
  const {
    targetFormat,
    quality = 0.88,
    backgroundColor = '#ffffff',
    svgScale = 2,
    icoSize = 'multi',
    svgMode = 'trace',
    svgColors = 8,
  } = options;

  const fileName = buildOutputFileName(file.name, targetFormat);
  let sourceBlob: Blob = file;
  let explicitWidth: number | null = null;
  let explicitHeight: number | null = null;

  // 1. Handle HEIC/HEIF with 3-tier resilient decoding:
  //    Tier 1: Native browser decode (instant on Safari or browser-readable files)
  //    Tier 2: heic-to/next (modern libheif WASM supporting iOS 18+ / 48MP / HDR HEIC)
  //    Tier 3: heic2any fallback for legacy HEIF edge cases
  if (isHeicFile(file)) {
    let decodedNatively = false;
    try {
      await loadImageFromBlob(file);
      decodedNatively = true;
    } catch {
      decodedNatively = false;
    }

    if (!decodedNatively) {
      const directMime = targetFormat === 'jpg' ? 'image/jpeg' : 'image/png';
      let convertedBlob: Blob | null = null;
      let lastError: unknown = null;

      try {
        const { heicTo } = await import('heic-to/next');
        convertedBlob = await heicTo({
          blob: file,
          type: directMime,
          quality: targetFormat === 'jpg' ? quality : undefined,
        });
      } catch (err) {
        lastError = err;
        try {
          const heic2any = (await import('heic2any')).default;
          const converted = await heic2any({
            blob: file,
            toType: directMime,
            quality: targetFormat === 'jpg' ? quality : 1,
          });
          convertedBlob = Array.isArray(converted) ? converted[0] : converted;
        } catch (fallbackErr) {
          lastError = fallbackErr;
        }
      }

      if (!convertedBlob) {
        throw new ImageConversionError(
          'HEIC_DECODE_FAILED',
          lastError instanceof Error ? lastError.message : 'HEIC decoding failed.',
        );
      }

      // Fast-path when target is directly JPG or PNG
      if (targetFormat === 'jpg' || targetFormat === 'png') {
        let finalBlob = convertedBlob;
        // Preserve Apple Display P3 / original ICC color profile in JPEG output
        // so wide-gamut iPhone photos do not look desaturated or grayish.
        if (targetFormat === 'jpg') {
          try {
            const iccProfile = await extractIccFromHeic(file);
            if (iccProfile) {
              finalBlob = await injectIccIntoJpeg(convertedBlob, iccProfile);
            }
          } catch {
            // Non-fatal: fall back to standard JPEG if ICC extraction fails
          }
        }

        const img = await loadImageFromBlob(finalBlob);
        const url = URL.createObjectURL(finalBlob);
        return {
          blob: finalBlob,
          url,
          fileName,
          width: img.naturalWidth || img.width,
          height: img.naturalHeight || img.height,
          size: finalBlob.size,
          mime: directMime,
        };
      }

      sourceBlob = convertedBlob;
    }
  }

  // 2. Handle SVG scaling before rasterization
  if (isSvgFile(file)) {
    const effectiveScale = targetFormat === 'ico' ? 4 : svgScale;
    const prepared = await prepareScaledSvg(file, effectiveScale);
    sourceBlob = prepared.blob;
    explicitWidth = prepared.width;
    explicitHeight = prepared.height;
  }

  // 3. Decode into HTMLImageElement
  const img = await loadImageFromBlob(sourceBlob);
  const width = explicitWidth ?? (img.naturalWidth || img.width);
  const height = explicitHeight ?? (img.naturalHeight || img.height);

  // 4. ICO output
  if (targetFormat === 'ico') {
    const { blob, width: icoW, height: icoH } = await encodeIcoFromImage(img, icoSize);
    return {
      blob,
      url: URL.createObjectURL(blob),
      fileName,
      width: icoW,
      height: icoH,
      size: blob.size,
      mime: 'image/x-icon',
    };
  }

  // 4b. SVG output (vector trace or embedded wrapper)
  if (targetFormat === 'svg') {
    if (svgMode === 'trace') {
      const blob = vectorizeImageToSvg(img, width, height, svgColors);
      return {
        blob,
        url: URL.createObjectURL(blob),
        fileName,
        width,
        height,
        size: blob.size,
        mime: 'image/svg+xml',
      };
    }

    const embedCanvas = document.createElement('canvas');
    embedCanvas.width = width;
    embedCanvas.height = height;
    const embedCtx = embedCanvas.getContext('2d');
    if (!embedCtx) {
      throw new ImageConversionError('ENCODE_FAILED', 'Canvas 2D context unavailable.');
    }
    embedCtx.clearRect(0, 0, width, height);
    embedCtx.drawImage(img, 0, 0, width, height);
    const blob = wrapCanvasAsEmbeddedSvg(embedCanvas);
    return {
      blob,
      url: URL.createObjectURL(blob),
      fileName,
      width,
      height,
      size: blob.size,
      mime: 'image/svg+xml',
    };
  }

  // 5. Render to Canvas
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new ImageConversionError('ENCODE_FAILED', 'Canvas 2D context unavailable.');
  }

  const targetSupportsAlpha = FORMAT_SPECS[targetFormat].supportsTransparency;
  if (!targetSupportsAlpha) {
    ctx.fillStyle = backgroundColor;
    ctx.fillRect(0, 0, width, height);
  } else {
    ctx.clearRect(0, 0, width, height);
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);

  // 6. BMP output
  if (targetFormat === 'bmp') {
    const blob = encodeBmpFromCanvas(canvas);
    return {
      blob,
      url: URL.createObjectURL(blob),
      fileName,
      width,
      height,
      size: blob.size,
      mime: 'image/bmp',
    };
  }

  // 7. Standard Canvas MIME outputs (jpg, png, webp, avif)
  const targetMime = FORMAT_SPECS[targetFormat].mime;
  const needsQuality = targetFormat === 'jpg' || targetFormat === 'webp' || targetFormat === 'avif';
  const blob = await canvasToBlob(canvas, targetMime, needsQuality ? quality : undefined);

  if (targetFormat === 'avif' && blob.type !== 'image/avif') {
    throw new ImageConversionError(
      'AVIF_ENCODE_UNSUPPORTED',
      'Current browser does not support native AVIF encoding.',
    );
  }

  return {
    blob,
    url: URL.createObjectURL(blob),
    fileName,
    width,
    height,
    size: blob.size,
    mime: blob.type || targetMime,
  };
}
