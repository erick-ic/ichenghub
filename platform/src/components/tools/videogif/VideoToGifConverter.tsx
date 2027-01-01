'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from '@/navigation';
import { trackResourceAction } from '@/app/actions/statsActions';
import { ensureLocaleAnalyticsPath } from '@/lib/analytics-path';
import { saveHandoffFile } from '@/lib/tool-file-handoff';
import {
  estimateGifOutput,
  GIF_PRESETS,
  MAX_OUTPUT_WIDTH,
  MIN_OUTPUT_WIDTH,
  RECOMMENDED_CLIP_DURATION_SEC,
  type GifPresetId,
  type VideoMetadata,
  type VideoToGifOptions,
  type VideoToGifProgress,
  type VideoToGifResult,
} from '@/lib/videogif/types';
import {
  convertVideoToGif,
  extractFilmstripThumbnails,
  probeVideoFile,
  VideoToGifError,
} from '@/lib/videogif/video-to-gif-service';
import VideoToGifPreviewPanel from './VideoToGifPreviewPanel';
import VideoToGifConfigPanel from './VideoToGifConfigPanel';

const DEFAULT_OPTIONS: VideoToGifOptions = {
  startTime: 0,
  endTime: 5,
  width: 480,
  fps: 12,
  speed: 1,
  maxColors: 256,
  dither: true,
  playMode: 'normal',
  repeat: 0,
};

export default function VideoToGifConverter() {
  const t = useTranslations('VideoToGif');
  const locale = useLocale();
  const router = useRouter();
  const analyticsPath = ensureLocaleAnalyticsPath('/videogif', locale);

  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [metadata, setMetadata] = useState<VideoMetadata | null>(null);
  const [thumbnails, setThumbnails] = useState<string[]>([]);
  const [options, setOptions] = useState<VideoToGifOptions>(DEFAULT_OPTIONS);
  const [isProbing, setIsProbing] = useState(false);
  const [isConverting, setIsConverting] = useState(false);
  const [progress, setProgress] = useState<VideoToGifProgress | null>(null);
  const [result, setResult] = useState<VideoToGifResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [handoffTarget, setHandoffTarget] = useState<string | null>(null);

  const convertAbortRef = useRef<AbortController | null>(null);
  const thumbAbortRef = useRef<AbortController | null>(null);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);
  const videoUrlRef = useRef<string | null>(null);
  const resultUrlRef = useRef<string | null>(null);
  const probeIdRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    videoUrlRef.current = videoUrl;
  }, [videoUrl]);

  useEffect(() => {
    resultUrlRef.current = result?.url ?? null;
  }, [result]);

  // Clean up object URLs & active tasks on unmount
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      probeIdRef.current += 1;
      convertAbortRef.current?.abort();
      thumbAbortRef.current?.abort();
      if (videoUrlRef.current) URL.revokeObjectURL(videoUrlRef.current);
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    };
  }, []);

  const mapErrorToMessage = useCallback(
    (err: unknown): string => {
      if (err instanceof VideoToGifError) {
        switch (err.code) {
          case 'FILE_TOO_LARGE':
            return t('errFileTooLarge');
          case 'UNSUPPORTED_FORMAT':
          case 'NO_VIDEO_TRACK':
            return t('errUnsupportedFormat');
          case 'INVALID_DURATION':
            return t('errInvalidDuration');
          case 'CLIP_TOO_LONG':
            return t('errClipTooLong');
          case 'TOO_MANY_FRAMES':
            return t('errTooManyFrames');
          case 'SEEK_TIMEOUT':
            return t('errSeekTimeout');
          case 'ABORTED':
            return '';
          default:
            return t('errEncodeFailed');
        }
      }
      return t('errEncodeFailed');
    },
    [t]
  );

  const handleSelectFile = useCallback(
    async (file: File) => {
      const probeId = ++probeIdRef.current;
      convertAbortRef.current?.abort();
      thumbAbortRef.current?.abort();
      setErrorMessage(null);
      setIsProbing(true);

      try {
        const { metadata: nextMeta, objectUrl } = await probeVideoFile(file);

        if (!mountedRef.current || probeId !== probeIdRef.current) {
          URL.revokeObjectURL(objectUrl);
          return;
        }

        // Revoke previous URLs only after new video probes successfully
        if (videoUrlRef.current) URL.revokeObjectURL(videoUrlRef.current);
        if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);

        setResult(null);
        setProgress(null);
        setThumbnails([]);
        setVideoUrl(objectUrl);
        setMetadata(nextMeta);

        const defaultEnd = Number(
          Math.min(nextMeta.duration, RECOMMENDED_CLIP_DURATION_SEC).toFixed(1)
        );
        const defaultWidth = Math.max(
          MIN_OUTPUT_WIDTH,
          Math.min(480, MAX_OUTPUT_WIDTH, nextMeta.width)
        );
        setOptions((prev) => ({
          ...prev,
          startTime: 0,
          endTime: Math.max(0.3, defaultEnd),
          width: defaultWidth,
        }));

        // Extract filmstrip thumbnails asynchronously without blocking interaction
        const thumbController = new AbortController();
        thumbAbortRef.current = thumbController;
        extractFilmstripThumbnails(objectUrl, nextMeta.duration, 8, thumbController.signal)
          .then((thumbs) => {
            if (mountedRef.current && !thumbController.signal.aborted && probeId === probeIdRef.current) {
              setThumbnails(thumbs);
            }
          })
          .catch(() => {});
      } catch (err) {
        if (!mountedRef.current || probeId !== probeIdRef.current) return;
        const msg = mapErrorToMessage(err);
        if (msg) setErrorMessage(msg);
      } finally {
        if (mountedRef.current && probeId === probeIdRef.current) {
          setIsProbing(false);
        }
      }
    },
    [mapErrorToMessage]
  );

  const handleClearVideo = useCallback(() => {
    probeIdRef.current += 1;
    convertAbortRef.current?.abort();
    thumbAbortRef.current?.abort();
    if (videoUrlRef.current) URL.revokeObjectURL(videoUrlRef.current);
    if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    setIsProbing(false);
    setVideoUrl(null);
    setMetadata(null);
    setThumbnails([]);
    setResult(null);
    setProgress(null);
    setErrorMessage(null);
  }, []);

  const handleChangeOptions = useCallback((patch: Partial<VideoToGifOptions>) => {
    setOptions((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleChangeTimeRange = useCallback((startTime: number, endTime: number) => {
    setOptions((prev) => ({ ...prev, startTime, endTime }));
  }, []);

  const handleApplyPreset = useCallback(
    (presetId: GifPresetId) => {
      const preset = GIF_PRESETS[presetId];
      const cappedWidth = metadata
        ? Math.max(MIN_OUTPUT_WIDTH, Math.min(preset.width, metadata.width, MAX_OUTPUT_WIDTH))
        : preset.width;
      setOptions((prev) => ({
        ...prev,
        width: cappedWidth,
        fps: preset.fps,
        maxColors: preset.maxColors,
        dither: preset.dither,
      }));
    },
    [metadata]
  );

  const runConvertWithOptions = useCallback(
    async (targetOptions: VideoToGifOptions) => {
      if (!videoUrl || !metadata) return;
      convertAbortRef.current?.abort();
      const controller = new AbortController();
      convertAbortRef.current = controller;

      setErrorMessage(null);
      setIsConverting(true);
      setProgress({ phase: 'extracting', currentFrame: 0, totalFrames: 1, percent: 0 });

      try {
        const nextResult = await convertVideoToGif({
          objectUrl: videoUrl,
          metadata,
          options: targetOptions,
          onProgress: setProgress,
          signal: controller.signal,
        });

        if (!mountedRef.current || controller.signal.aborted) {
          URL.revokeObjectURL(nextResult.url);
          return;
        }

        if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
        setResult(nextResult);
        trackResourceAction('/videogif', 'TOOL', 'VIDEOGIF_GENERATE_SUCCESS', analyticsPath).catch(() => {});
        // On mobile/tablet stacked layout, scroll smoothly back up to reveal the generated GIF
        if (typeof window !== 'undefined' && window.innerWidth < 1024) {
          window.requestAnimationFrame(() => {
            previewContainerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          });
        }
      } catch (err) {
        const msg = mapErrorToMessage(err);
        if (msg) setErrorMessage(msg);
      } finally {
        if (convertAbortRef.current === controller) {
          setIsConverting(false);
        }
      }
    },
    [videoUrl, metadata, mapErrorToMessage, analyticsPath]
  );

  const handleConvert = useCallback(() => {
    void runConvertWithOptions(options);
  }, [options, runConvertWithOptions]);

  const canCompressFurther =
    options.width > MIN_OUTPUT_WIDTH || options.fps > 8 || options.maxColors > 64;

  const handleCompressSmaller = useCallback(() => {
    if (!canCompressFurther || isConverting) return;
    const nextWidth = Math.max(
      MIN_OUTPUT_WIDTH,
      Math.round((options.width * 0.8) / 16) * 16
    );
    const nextFps = options.fps > 10 ? Math.max(8, options.fps - 2) : Math.max(8, options.fps - 1);
    const nextColors = options.maxColors === 256 ? 128 : 64;
    const nextOptions: VideoToGifOptions = {
      ...options,
      width: nextWidth,
      fps: nextFps,
      maxColors: nextColors,
    };
    setOptions(nextOptions);
    trackResourceAction('/videogif', 'TOOL', 'VIDEOGIF_COMPRESS_SMALLER', analyticsPath).catch(() => {});
    void runConvertWithOptions(nextOptions);
  }, [canCompressFurther, isConverting, options, runConvertWithOptions, analyticsPath]);

  const handleCancelConvert = useCallback(() => {
    convertAbortRef.current?.abort();
    setIsConverting(false);
    setProgress(null);
  }, []);

  const handleDownloadResult = useCallback(() => {
    if (!result) return;
    const link = document.createElement('a');
    link.href = result.url;
    link.download = result.fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    trackResourceAction('/videogif', 'TOOL', 'VIDEOGIF_DOWNLOAD_GIF', analyticsPath).catch(() => {});
  }, [result, analyticsPath]);

  const handleHandoff = useCallback(
    async (target: 'convert') => {
      if (!result) return;
      setHandoffTarget(target);
      try {
        const gifFile = new File([result.blob], result.fileName, { type: 'image/gif' });
        const handoffId = await saveHandoffFile(gifFile);
        trackResourceAction('/videogif', 'TOOL', 'VIDEOGIF_TO_CONVERT', analyticsPath).catch(() => {});
        router.push(`/${target}?handoff=${encodeURIComponent(handoffId)}`);
      } catch {
        setErrorMessage(t('errHandoffFailed'));
      } finally {
        setHandoffTarget(null);
      }
    },
    [result, router, t, analyticsPath]
  );

  const estimate = useMemo(() => {
    if (!metadata) return null;
    return estimateGifOutput(metadata, options);
  }, [metadata, options]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      <div ref={previewContainerRef} className="lg:col-span-7 xl:col-span-8 flex flex-col scroll-mt-20">
        <VideoToGifPreviewPanel
          videoUrl={videoUrl}
          metadata={metadata}
          thumbnails={thumbnails}
          options={options}
          isProbing={isProbing}
          isConverting={isConverting}
          progress={progress}
          result={result}
          errorMessage={errorMessage}
          handoffTarget={handoffTarget}
          canCompressFurther={canCompressFurther}
          onSelectFile={handleSelectFile}
          onClearVideo={handleClearVideo}
          onChangeTimeRange={handleChangeTimeRange}
          onCancelConvert={handleCancelConvert}
          onDownloadResult={handleDownloadResult}
          onCompressSmaller={handleCompressSmaller}
          onHandoff={handleHandoff}
        />
      </div>

      <div className="lg:col-span-5 xl:col-span-4">
        <VideoToGifConfigPanel
          metadata={metadata}
          options={options}
          estimate={estimate}
          isConverting={isConverting}
          progress={progress}
          onChangeOptions={handleChangeOptions}
          onApplyPreset={handleApplyPreset}
          onConvert={handleConvert}
          onCancel={handleCancelConvert}
        />
      </div>
    </div>
  );
}
