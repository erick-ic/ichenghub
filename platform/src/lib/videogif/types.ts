export type GifPlayMode = 'normal' | 'reverse' | 'pingpong';

export type GifColorDepth = 64 | 128 | 256;

export type GifPresetId = 'wechat' | 'chat' | 'social' | 'blog' | 'hd' | 'screencast';

export interface VideoMetadata {
  duration: number;
  width: number;
  height: number;
  fileName: string;
  fileSize: number;
  mimeType: string;
}

export interface VideoToGifOptions {
  /** Clip start time in seconds */
  startTime: number;
  /** Clip end time in seconds */
  endTime: number;
  /** Output width in pixels (height computed proportionally) */
  width: number;
  /** Target frames per second */
  fps: number;
  /** Playback speed multiplier (e.g. 0.5, 1, 1.5, 2) */
  speed: number;
  /** Color palette size (64, 128, 256) */
  maxColors: GifColorDepth;
  /** Apply 4x4 Bayer ordered dithering for smoother gradients */
  dither: boolean;
  /** Playback direction */
  playMode: GifPlayMode;
  /** 0 = loop forever, -1 = play once */
  repeat: 0 | -1;
}

export interface VideoToGifProgress {
  phase: 'extracting' | 'encoding' | 'finalizing';
  currentFrame: number;
  totalFrames: number;
  percent: number;
}

export interface VideoToGifResult {
  blob: Blob;
  url: string;
  fileName: string;
  width: number;
  height: number;
  frameCount: number;
  durationSec: number;
  fileSize: number;
  elapsedMs: number;
}

export interface GifEstimate {
  clipDuration: number;
  outputDuration: number;
  outputWidth: number;
  outputHeight: number;
  frameCount: number;
  estimatedBytes: number;
  riskLevel: 'safe' | 'moderate' | 'high';
  exceedsMaxFrames: boolean;
  exceedsMaxDuration: boolean;
}

export const MAX_VIDEO_FILE_SIZE = 200 * 1024 * 1024; // 200 MB local file
export const MAX_CLIP_DURATION_SEC = 30;
export const RECOMMENDED_CLIP_DURATION_SEC = 10;
export const MIN_CLIP_DURATION_SEC = 0.3;
export const MAX_OUTPUT_WIDTH = 960;
export const MIN_OUTPUT_WIDTH = 160;
export const MAX_OUTPUT_FPS = 24;
export const MIN_OUTPUT_FPS = 4;
export const MAX_TOTAL_FRAMES = 360;

export const GIF_PRESETS: Record<
  GifPresetId,
  {
    width: number;
    fps: number;
    maxColors: GifColorDepth;
    dither: boolean;
  }
> = {
  wechat: { width: 240, fps: 10, maxColors: 128, dither: true },
  chat: { width: 320, fps: 12, maxColors: 128, dither: true },
  social: { width: 480, fps: 12, maxColors: 256, dither: true },
  blog: { width: 640, fps: 12, maxColors: 256, dither: true },
  hd: { width: 800, fps: 15, maxColors: 256, dither: true },
  screencast: { width: 640, fps: 8, maxColors: 64, dither: false },
};

export function computeOutputDimensions(
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number
): { width: number; height: number } {
  const safeSrcW = Math.max(1, sourceWidth);
  const safeSrcH = Math.max(1, sourceHeight);
  const clampedW = Math.min(MAX_OUTPUT_WIDTH, Math.max(MIN_OUTPUT_WIDTH, Math.round(targetWidth)));
  const finalW = Math.min(safeSrcW, clampedW);
  // Keep even dimensions for cleaner scaling
  const evenW = Math.max(2, finalW - (finalW % 2));
  const rawH = Math.round((safeSrcH / safeSrcW) * evenW);
  const evenH = Math.max(2, rawH - (rawH % 2));
  return { width: evenW, height: evenH };
}

export function buildFrameTimestamps(options: VideoToGifOptions, videoDuration: number): number[] {
  const safeStart = Math.max(0, Math.min(options.startTime, videoDuration));
  const safeEnd = Math.max(safeStart, Math.min(options.endTime, videoDuration));
  const clipDuration = Math.max(0, safeEnd - safeStart);
  if (clipDuration <= 0.05) return [safeStart];

  const speed = Math.max(0.25, options.speed);
  const outputDuration = clipDuration / speed;
  const frameIntervalVideo = speed / Math.max(1, options.fps);
  const baseCount = Math.max(2, Math.round(outputDuration * options.fps));

  const forward: number[] = [];
  for (let i = 0; i < baseCount; i++) {
    const t = Math.min(safeEnd, safeStart + i * frameIntervalVideo);
    forward.push(Number(t.toFixed(4)));
  }

  if (options.playMode === 'reverse') {
    return [...forward].reverse();
  }

  if (options.playMode === 'pingpong') {
    if (forward.length <= 2) return forward;
    const backward = forward.slice(1, -1).reverse();
    return [...forward, ...backward];
  }

  return forward;
}

export function estimateGifOutput(
  meta: VideoMetadata,
  options: VideoToGifOptions
): GifEstimate {
  const clipDuration = Math.max(0, options.endTime - options.startTime);
  const outputDuration = clipDuration / Math.max(0.25, options.speed);
  const { width: outputWidth, height: outputHeight } = computeOutputDimensions(
    meta.width,
    meta.height,
    options.width
  );
  const timestamps = buildFrameTimestamps(options, meta.duration);
  const frameCount = timestamps.length;

  // Rough heuristic: LZW compressed GIF averages ~0.16–0.32 bytes per pixel per frame
  // depending on color count and dithering
  const colorFactor = options.maxColors === 64 ? 0.65 : options.maxColors === 128 ? 0.82 : 1.0;
  const ditherFactor = options.dither ? 1.25 : 0.92;
  const bytesPerPixel = 0.22 * colorFactor * ditherFactor;
  const estimatedBytes = Math.round(outputWidth * outputHeight * frameCount * bytesPerPixel);

  const exceedsMaxFrames = frameCount > MAX_TOTAL_FRAMES;
  const exceedsMaxDuration = clipDuration > MAX_CLIP_DURATION_SEC + 0.05;

  let riskLevel: 'safe' | 'moderate' | 'high' = 'safe';
  if (exceedsMaxFrames || exceedsMaxDuration || estimatedBytes > 15 * 1024 * 1024 || frameCount > 240) {
    riskLevel = 'high';
  } else if (estimatedBytes > 6 * 1024 * 1024 || frameCount > 150) {
    riskLevel = 'moderate';
  }

  return {
    clipDuration,
    outputDuration: options.playMode === 'pingpong' ? outputDuration * 2 : outputDuration,
    outputWidth,
    outputHeight,
    frameCount,
    estimatedBytes,
    riskLevel,
    exceedsMaxFrames,
    exceedsMaxDuration,
  };
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00.0';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const tenths = Math.floor((seconds - Math.floor(seconds)) * 10);
  return `${mins}:${secs.toString().padStart(2, '0')}.${tenths}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
