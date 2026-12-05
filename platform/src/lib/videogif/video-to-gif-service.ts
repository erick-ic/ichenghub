import {
  buildFrameTimestamps,
  computeOutputDimensions,
  MAX_CLIP_DURATION_SEC,
  MAX_TOTAL_FRAMES,
  MAX_VIDEO_FILE_SIZE,
  type VideoMetadata,
  type VideoToGifOptions,
  type VideoToGifProgress,
  type VideoToGifResult,
} from './types';

export type VideoToGifErrorCode =
  | 'FILE_TOO_LARGE'
  | 'UNSUPPORTED_FORMAT'
  | 'NO_VIDEO_TRACK'
  | 'INVALID_DURATION'
  | 'CLIP_TOO_LONG'
  | 'TOO_MANY_FRAMES'
  | 'SEEK_TIMEOUT'
  | 'ENCODE_FAILED'
  | 'ABORTED';

export class VideoToGifError extends Error {
  code: VideoToGifErrorCode;

  constructor(code: VideoToGifErrorCode, message?: string) {
    super(message || code);
    this.name = 'VideoToGifError';
    this.code = code;
  }
}

const KNOWN_VIDEO_EXTENSIONS = new Set([
  'mp4',
  'webm',
  'mov',
  'm4v',
  'ogv',
  'ogg',
  'mkv',
  'avi',
  'flv',
  'wmv',
  '3gp',
]);

export function isLikelyVideoFile(file: File): boolean {
  if (file.type && file.type.startsWith('video/')) return true;
  const parts = file.name.toLowerCase().split('.');
  const ext = parts.length > 1 ? parts[parts.length - 1] : '';
  return KNOWN_VIDEO_EXTENSIONS.has(ext);
}

function waitNextAnimationFrame(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 16);
    }
  });
}

function createHiddenVideoElement(src: string): HTMLVideoElement {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.crossOrigin = 'anonymous';
  video.src = src;
  return video;
}

/**
 * Probes a local video File to verify browser decode compatibility and extract metadata.
 * Fails fast with structured errors for unsupported containers/codecs (e.g. MKV/AVI/unsupported HEVC).
 */
export async function probeVideoFile(file: File): Promise<{ metadata: VideoMetadata; objectUrl: string }> {
  if (file.size > MAX_VIDEO_FILE_SIZE) {
    throw new VideoToGifError('FILE_TOO_LARGE', 'Video exceeds 200 MB limit');
  }

  if (!isLikelyVideoFile(file)) {
    throw new VideoToGifError('UNSUPPORTED_FORMAT', 'Not a recognized video file');
  }

  const objectUrl = URL.createObjectURL(file);
  const video = createHiddenVideoElement(objectUrl);

  try {
    await new Promise<void>((resolve, reject) => {
      const timeoutId = window.setTimeout(() => {
        cleanup();
        reject(new VideoToGifError('UNSUPPORTED_FORMAT', 'Timed out loading video metadata'));
      }, 15000);

      const onLoadedData = () => {
        cleanup();
        resolve();
      };

      const onError = () => {
        cleanup();
        reject(new VideoToGifError('UNSUPPORTED_FORMAT', 'Browser cannot decode this video format or codec'));
      };

      const cleanup = () => {
        window.clearTimeout(timeoutId);
        video.removeEventListener('loadeddata', onLoadedData);
        video.removeEventListener('error', onError);
      };

      video.addEventListener('loadeddata', onLoadedData, { once: true });
      video.addEventListener('error', onError, { once: true });
      video.load();
    });

    if (!video.videoWidth || !video.videoHeight) {
      throw new VideoToGifError('NO_VIDEO_TRACK', 'No decodable video track found (possibly unsupported codec)');
    }

    if (!Number.isFinite(video.duration) || video.duration <= 0) {
      throw new VideoToGifError('INVALID_DURATION', 'Unable to determine video duration');
    }

    const metadata: VideoMetadata = {
      duration: video.duration,
      width: video.videoWidth,
      height: video.videoHeight,
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type || 'video/mp4',
    };

    return { metadata, objectUrl };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  } finally {
    video.pause();
    video.removeAttribute('src');
    video.load();
  }
}

async function seekVideoTo(
  video: HTMLVideoElement,
  targetTime: number,
  signal?: AbortSignal
): Promise<void> {
  if (signal?.aborted) {
    throw new VideoToGifError('ABORTED');
  }

  const safeTarget = Math.max(0, Math.min(targetTime, Math.max(0, video.duration - 0.001)));

  // If already at the exact target time and frame data is ready, wait a single paint frame
  if (Math.abs(video.currentTime - safeTarget) < 0.002 && video.readyState >= 2) {
    await waitNextAnimationFrame();
    return;
  }

  await new Promise<void>((resolve, reject) => {
    const timeoutId = window.setTimeout(() => {
      cleanup();
      reject(new VideoToGifError('SEEK_TIMEOUT', `Seek timed out at ${safeTarget.toFixed(2)}s`));
    }, 8000);

    const onSeeked = () => {
      cleanup();
      resolve();
    };

    const onError = () => {
      cleanup();
      reject(new VideoToGifError('UNSUPPORTED_FORMAT', 'Video decode error while seeking'));
    };

    const onAbort = () => {
      cleanup();
      reject(new VideoToGifError('ABORTED'));
    };

    const cleanup = () => {
      window.clearTimeout(timeoutId);
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('error', onError);
      signal?.removeEventListener('abort', onAbort);
    };

    video.addEventListener('seeked', onSeeked, { once: true });
    video.addEventListener('error', onError, { once: true });
    signal?.addEventListener('abort', onAbort, { once: true });
    video.currentTime = safeTarget;
  });

  // Extra paint frame prevents black frames on Safari after seeked
  await waitNextAnimationFrame();
}

/**
 * Generates lightweight filmstrip thumbnails for the timeline trimmer.
 */
export async function extractFilmstripThumbnails(
  objectUrl: string,
  duration: number,
  count = 8,
  signal?: AbortSignal
): Promise<string[]> {
  const video = createHiddenVideoElement(objectUrl);
  const thumbnails: string[] = [];

  try {
    await new Promise<void>((resolve, reject) => {
      const onLoaded = () => {
        cleanup();
        resolve();
      };
      const onError = () => {
        cleanup();
        reject(new Error('Failed to load video for thumbnails'));
      };
      const onAbort = () => {
        cleanup();
        reject(new VideoToGifError('ABORTED'));
      };
      const cleanup = () => {
        video.removeEventListener('loadeddata', onLoaded);
        video.removeEventListener('error', onError);
        signal?.removeEventListener('abort', onAbort);
      };
      video.addEventListener('loadeddata', onLoaded, { once: true });
      video.addEventListener('error', onError, { once: true });
      signal?.addEventListener('abort', onAbort, { once: true });
      video.load();
    });

    const thumbHeight = 54;
    const aspect = video.videoWidth / Math.max(1, video.videoHeight);
    const thumbWidth = Math.max(40, Math.min(120, Math.round(thumbHeight * aspect)));

    const canvas = document.createElement('canvas');
    canvas.width = thumbWidth;
    canvas.height = thumbHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return thumbnails;

    for (let i = 0; i < count; i++) {
      if (signal?.aborted) break;
      const ratio = count === 1 ? 0 : i / (count - 1);
      const t = Math.min(Math.max(0, duration - 0.05), ratio * duration);
      try {
        await seekVideoTo(video, t, signal);
        ctx.drawImage(video, 0, 0, thumbWidth, thumbHeight);
        thumbnails.push(canvas.toDataURL('image/jpeg', 0.65));
      } catch {
        // Ignore single thumbnail failure so UI stays resilient
      }
    }

    return thumbnails;
  } finally {
    video.pause();
    video.removeAttribute('src');
    video.load();
  }
}

interface WorkerClient {
  init(params: {
    width: number;
    height: number;
    maxColors: number;
    dither: boolean;
    delayMs: number;
    repeat: number;
  }): Promise<void>;
  encodeFrame(frameIndex: number, rgbaBuffer: ArrayBuffer): Promise<void>;
  finish(): Promise<Uint8Array>;
  terminate(): void;
}

function createWorkerClient(): WorkerClient {
  const worker = new Worker(new URL('./gif-encoder.worker.ts', import.meta.url));
  let pendingResolve: ((value: unknown) => void) | null = null;
  let pendingReject: ((reason?: unknown) => void) | null = null;

  const failPending = (err: Error) => {
    if (pendingReject) {
      const reject = pendingReject;
      pendingResolve = null;
      pendingReject = null;
      reject(err);
    }
  };

  worker.onmessage = (event: MessageEvent) => {
    const data = event.data;
    if (data?.type === 'error') {
      failPending(new VideoToGifError('ENCODE_FAILED', data.message || 'GIF encoding failed'));
      return;
    }
    if (pendingResolve) {
      const resolve = pendingResolve;
      pendingResolve = null;
      pendingReject = null;
      resolve(data);
    }
  };

  worker.onerror = (err) => {
    failPending(new VideoToGifError('ENCODE_FAILED', err.message || 'Worker runtime error'));
  };

  const sendAndWait = <T>(payload: unknown, transfer?: Transferable[]): Promise<T> => {
    return new Promise<T>((resolve, reject) => {
      pendingResolve = resolve as (value: unknown) => void;
      pendingReject = reject;
      if (transfer && transfer.length > 0) {
        worker.postMessage(payload, transfer);
      } else {
        worker.postMessage(payload);
      }
    });
  };

  return {
    async init(params) {
      await sendAndWait({ type: 'init', ...params });
    },
    async encodeFrame(frameIndex, rgbaBuffer) {
      await sendAndWait({ type: 'frame', frameIndex, buffer: rgbaBuffer }, [rgbaBuffer]);
    },
    async finish() {
      const res = await sendAndWait<{ type: 'done'; buffer: ArrayBuffer }>({ type: 'finish' });
      return new Uint8Array(res.buffer);
    },
    terminate() {
      failPending(new VideoToGifError('ABORTED'));
      worker.terminate();
    },
  };
}

function buildOutputFileName(originalName: string): string {
  const base = originalName.replace(/\.[^/.]+$/, '').trim() || 'video';
  return `${base}.gif`;
}

/**
 * Streaming single-frame-in-memory Video -> GIF converter.
 * Extracts frames via native <video> + Canvas and encodes in a dedicated Web Worker with Transferable ArrayBuffers.
 */
export async function convertVideoToGif(params: {
  objectUrl: string;
  metadata: VideoMetadata;
  options: VideoToGifOptions;
  onProgress?: (progress: VideoToGifProgress) => void;
  signal?: AbortSignal;
}): Promise<VideoToGifResult> {
  const { objectUrl, metadata, options, onProgress, signal } = params;
  const startedAt = performance.now();

  const clipDuration = Math.max(0, options.endTime - options.startTime);
  if (clipDuration > MAX_CLIP_DURATION_SEC + 0.05) {
    throw new VideoToGifError('CLIP_TOO_LONG', `Clip exceeds ${MAX_CLIP_DURATION_SEC}s limit`);
  }

  const timestamps = buildFrameTimestamps(options, metadata.duration);
  if (timestamps.length > MAX_TOTAL_FRAMES) {
    throw new VideoToGifError('TOO_MANY_FRAMES', `Exceeds maximum ${MAX_TOTAL_FRAMES} frames`);
  }

  const { width, height } = computeOutputDimensions(metadata.width, metadata.height, options.width);
  const delayMs = Math.max(20, Math.round(1000 / Math.max(1, options.fps)));

  const video = createHiddenVideoElement(objectUrl);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new VideoToGifError('ENCODE_FAILED', 'Canvas 2D context unavailable');
  }

  const workerClient = createWorkerClient();
  const onAbort = () => {
    workerClient.terminate();
  };
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    // Load video ready for seeking
    await new Promise<void>((resolve, reject) => {
      const onLoaded = () => {
        cleanup();
        resolve();
      };
      const onError = () => {
        cleanup();
        reject(new VideoToGifError('UNSUPPORTED_FORMAT', 'Failed to decode video'));
      };
      const onCancel = () => {
        cleanup();
        reject(new VideoToGifError('ABORTED'));
      };
      const cleanup = () => {
        video.removeEventListener('loadeddata', onLoaded);
        video.removeEventListener('error', onError);
        signal?.removeEventListener('abort', onCancel);
      };
      video.addEventListener('loadeddata', onLoaded, { once: true });
      video.addEventListener('error', onError, { once: true });
      signal?.addEventListener('abort', onCancel, { once: true });
      video.load();
    });

    if (signal?.aborted) {
      throw new VideoToGifError('ABORTED');
    }

    await workerClient.init({
      width,
      height,
      maxColors: options.maxColors,
      dither: options.dither,
      delayMs,
      repeat: options.repeat,
    });

    const totalFrames = timestamps.length;
    for (let i = 0; i < totalFrames; i++) {
      if (signal?.aborted) {
        throw new VideoToGifError('ABORTED');
      }

      onProgress?.({
        phase: 'extracting',
        currentFrame: i + 1,
        totalFrames,
        percent: Math.round((i / totalFrames) * 92),
      });

      await seekVideoTo(video, timestamps[i], signal);

      ctx.drawImage(video, 0, 0, width, height);
      const imageData = ctx.getImageData(0, 0, width, height);

      onProgress?.({
        phase: 'encoding',
        currentFrame: i + 1,
        totalFrames,
        percent: Math.round(((i + 0.5) / totalFrames) * 92),
      });

      // Transfer buffer zero-copy to Worker; only 1 frame sits in memory at a time
      await workerClient.encodeFrame(i, imageData.data.buffer);
    }

    if (signal?.aborted) {
      throw new VideoToGifError('ABORTED');
    }

    onProgress?.({
      phase: 'finalizing',
      currentFrame: totalFrames,
      totalFrames,
      percent: 96,
    });

    const gifBytes = await workerClient.finish();
    const blob = new Blob([gifBytes.buffer as ArrayBuffer], { type: 'image/gif' });
    const url = URL.createObjectURL(blob);

    onProgress?.({
      phase: 'finalizing',
      currentFrame: totalFrames,
      totalFrames,
      percent: 100,
    });

    const outputDuration =
      (clipDuration / Math.max(0.25, options.speed)) * (options.playMode === 'pingpong' ? 2 : 1);

    return {
      blob,
      url,
      fileName: buildOutputFileName(metadata.fileName),
      width,
      height,
      frameCount: totalFrames,
      durationSec: Number(outputDuration.toFixed(2)),
      fileSize: blob.size,
      elapsedMs: Math.round(performance.now() - startedAt),
    };
  } finally {
    signal?.removeEventListener('abort', onAbort);
    workerClient.terminate();
    video.pause();
    video.removeAttribute('src');
    video.load();
    canvas.width = 0;
    canvas.height = 0;
  }
}
