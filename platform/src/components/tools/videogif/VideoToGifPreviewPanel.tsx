'use client';

import { useRef, useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Upload,
  Play,
  Pause,
  Film,
  Scissors,
  Download,
  RefreshCw,
  X,
  AlertCircle,
  Sparkles,
  ArrowRight,
  Clock,
  Layers,
  HardDrive,
  ZoomIn,
  Minimize2,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock';
import { useEscapeKey } from '@/hooks/useEscapeKey';
import {
  formatBytes,
  formatDuration,
  MAX_CLIP_DURATION_SEC,
  MIN_CLIP_DURATION_SEC,
  type VideoMetadata,
  type VideoToGifOptions,
  type VideoToGifProgress,
  type VideoToGifResult,
} from '@/lib/videogif/types';

interface VideoToGifPreviewPanelProps {
  videoUrl: string | null;
  metadata: VideoMetadata | null;
  thumbnails: string[];
  options: VideoToGifOptions;
  isProbing: boolean;
  isConverting: boolean;
  progress: VideoToGifProgress | null;
  result: VideoToGifResult | null;
  errorMessage: string | null;
  handoffTarget: string | null;
  canCompressFurther: boolean;
  onSelectFile: (file: File) => void;
  onClearVideo: () => void;
  onChangeTimeRange: (startTime: number, endTime: number) => void;
  onCancelConvert: () => void;
  onDownloadResult: () => void;
  onCompressSmaller: () => void;
  onHandoff: (target: 'convert') => void;
}

export default function VideoToGifPreviewPanel({
  videoUrl,
  metadata,
  thumbnails,
  options,
  isProbing,
  isConverting,
  progress,
  result,
  errorMessage,
  handoffTarget,
  canCompressFurther,
  onSelectFile,
  onClearVideo,
  onChangeTimeRange,
  onCancelConvert,
  onDownloadResult,
  onCompressSmaller,
  onHandoff,
}: VideoToGifPreviewPanelProps) {
  const t = useTranslations('VideoToGif');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    mode: 'start' | 'end' | 'move';
    originX: number;
    originStart: number;
    originEnd: number;
  } | null>(null);
  const justDraggedUntilRef = useRef(0);
  const [isDragging, setIsDragging] = useState(false);
  const [activeHandle, setActiveHandle] = useState<'start' | 'end' | 'move' | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'video' | 'result'>('video');

  useBodyScrollLock(isLightboxOpen);
  useEscapeKey(isLightboxOpen, () => setIsLightboxOpen(false));

  useEffect(() => {
    if (result) {
      setActiveTab('result');
    } else {
      setIsLightboxOpen(false);
      setActiveTab('video');
    }
  }, [result]);

  useEffect(() => {
    if (isConverting) {
      setActiveTab('video');
    }
  }, [isConverting]);

  // Sync playback rate & keep video looping inside [startTime, endTime]
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.playbackRate = options.speed;
  }, [options.speed, videoUrl, activeTab]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !metadata || dragStateRef.current) return;
    if (video.currentTime < options.startTime - 0.05 || video.currentTime > options.endTime + 0.05) {
      video.currentTime = options.startTime;
      setCurrentTime(options.startTime);
    }
  }, [options.startTime, options.endTime, metadata, activeTab]);

  const handleFileList = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    onSelectFile(files[0]);
  };

  const handleTogglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      if (video.currentTime < options.startTime || video.currentTime >= options.endTime - 0.05) {
        video.currentTime = options.startTime;
      }
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  };

  const handleVideoTimeUpdate = () => {
    const video = videoRef.current;
    if (!video) return;
    const now = video.currentTime;
    setCurrentTime(now);
    // Only auto-loop back to start while actively playing, never while scrubbing/paused
    if (!video.paused && !dragStateRef.current && now >= options.endTime) {
      video.currentTime = options.startTime;
      if (options.repeat === -1) {
        video.pause();
      }
    }
  };

  const beginTimelineDrag = (
    mode: 'start' | 'end' | 'move',
    e: React.PointerEvent<HTMLElement>
  ) => {
    if (isConverting || !metadata || metadata.duration <= 0) return;
    e.preventDefault();
    e.stopPropagation();
    videoRef.current?.pause();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      mode,
      originX: e.clientX,
      originStart: options.startTime,
      originEnd: options.endTime,
    };
    setActiveHandle(mode);
  };

  const handleTimelinePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const drag = dragStateRef.current;
    const track = trackRef.current;
    if (!drag || !track || !metadata || metadata.duration <= 0) return;

    const rect = track.getBoundingClientRect();
    if (rect.width <= 0) return;

    const total = metadata.duration;
    const deltaSec = ((e.clientX - drag.originX) / rect.width) * total;

    if (drag.mode === 'start') {
      let nextStart = Math.max(
        0,
        Math.min(drag.originStart + deltaSec, total - MIN_CLIP_DURATION_SEC)
      );
      let nextEnd = drag.originEnd;
      if (nextEnd - nextStart < MIN_CLIP_DURATION_SEC) {
        nextStart = Math.max(0, nextEnd - MIN_CLIP_DURATION_SEC);
      }
      if (nextEnd - nextStart > MAX_CLIP_DURATION_SEC) {
        nextEnd = Math.min(total, nextStart + MAX_CLIP_DURATION_SEC);
      }
      const s = Number(nextStart.toFixed(1));
      const en = Number(nextEnd.toFixed(1));
      onChangeTimeRange(s, en);
      if (videoRef.current) {
        videoRef.current.currentTime = s;
        setCurrentTime(s);
      }
      return;
    }

    if (drag.mode === 'end') {
      let nextEnd = Math.min(
        total,
        Math.max(drag.originEnd + deltaSec, MIN_CLIP_DURATION_SEC)
      );
      let nextStart = drag.originStart;
      if (nextEnd - nextStart < MIN_CLIP_DURATION_SEC) {
        nextEnd = Math.min(total, nextStart + MIN_CLIP_DURATION_SEC);
      }
      if (nextEnd - nextStart > MAX_CLIP_DURATION_SEC) {
        nextStart = Math.max(0, nextEnd - MAX_CLIP_DURATION_SEC);
      }
      const s = Number(nextStart.toFixed(1));
      const en = Number(nextEnd.toFixed(1));
      onChangeTimeRange(s, en);
      if (videoRef.current) {
        videoRef.current.currentTime = en;
        setCurrentTime(en);
      }
      return;
    }

    // Move entire selected window while preserving duration
    const span = drag.originEnd - drag.originStart;
    const nextStart = Math.max(0, Math.min(drag.originStart + deltaSec, total - span));
    const nextEnd = Math.min(total, nextStart + span);
    const s = Number(nextStart.toFixed(1));
    const en = Number(nextEnd.toFixed(1));
    onChangeTimeRange(s, en);
    if (videoRef.current) {
      videoRef.current.currentTime = s;
      setCurrentTime(s);
    }
  };

  const endTimelineDrag = (e: React.PointerEvent<HTMLElement>) => {
    if (!dragStateRef.current) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragStateRef.current = null;
    justDraggedUntilRef.current = Date.now() + 200;
    setActiveHandle(null);
  };

  const handleTrackClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (Date.now() < justDraggedUntilRef.current) return;
    if (isConverting || !metadata || !trackRef.current || metadata.duration <= 0) return;
    const rect = trackRef.current.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const clickedTime = Number((ratio * metadata.duration).toFixed(1));

    // Snap nearest edge to clicked position for effortless trimming
    const distToStart = Math.abs(clickedTime - options.startTime);
    const distToEnd = Math.abs(clickedTime - options.endTime);
    if (clickedTime < options.startTime || (clickedTime <= options.endTime && distToStart < distToEnd)) {
      const nextStart = Math.max(0, Math.min(clickedTime, options.endTime - MIN_CLIP_DURATION_SEC));
      const nextEnd =
        options.endTime - nextStart > MAX_CLIP_DURATION_SEC
          ? Math.min(metadata.duration, Number((nextStart + MAX_CLIP_DURATION_SEC).toFixed(1)))
          : options.endTime;
      onChangeTimeRange(Number(nextStart.toFixed(1)), nextEnd);
      if (videoRef.current) {
        videoRef.current.currentTime = nextStart;
        setCurrentTime(nextStart);
      }
    } else {
      const nextEnd = Math.min(metadata.duration, Math.max(clickedTime, options.startTime + MIN_CLIP_DURATION_SEC));
      const nextStart =
        nextEnd - options.startTime > MAX_CLIP_DURATION_SEC
          ? Math.max(0, Number((nextEnd - MAX_CLIP_DURATION_SEC).toFixed(1)))
          : options.startTime;
      onChangeTimeRange(nextStart, Number(nextEnd.toFixed(1)));
      if (videoRef.current) {
        videoRef.current.currentTime = nextEnd;
        setCurrentTime(nextEnd);
      }
    }
  };

  const duration = metadata?.duration ?? 0;
  const startPercent = duration > 0 ? (options.startTime / duration) * 100 : 0;
  const endPercent = duration > 0 ? (options.endTime / duration) * 100 : 100;
  const playheadPercent = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  // Compute current frame index within the selected GIF clip for live scrubbing feedback
  const clipSpan = Math.max(0, options.endTime - options.startTime);
  const clipTotalFrames = Math.max(
    1,
    Math.round((clipSpan / Math.max(0.25, options.speed)) * options.fps)
  );
  const relativeSec = Math.max(0, Math.min(clipSpan, currentTime - options.startTime));
  const currentClipFrame = Math.min(
    clipTotalFrames,
    Math.max(1, Math.round((relativeSec / Math.max(0.25, options.speed)) * options.fps) + 1)
  );

  return (
    <div className="flex-1 flex flex-col gap-4">
      <input
        ref={fileInputRef}
        type="file"
        accept="video/mp4,video/webm,video/quicktime,video/*"
        className="hidden"
        onChange={(e) => {
          handleFileList(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Error Banner */}
      {errorMessage && (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50/90 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
          <p className="leading-relaxed">{errorMessage}</p>
        </div>
      )}

      {/* Upload Dropzone OR Video Workspace */}
      {!videoUrl || !metadata ? (
        <div
          role="button"
          tabIndex={0}
          onClick={() => !isProbing && fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && !isProbing) {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            if (!isProbing) setIsDragging(true);
          }}
          onDragLeave={(e) => {
            if (e.currentTarget.contains(e.relatedTarget as Node)) return;
            setIsDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (isProbing) return;
            handleFileList(e.dataTransfer.files);
          }}
          className={`group relative flex-1 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-14 sm:py-20 text-center transition-all cursor-pointer ${
            isDragging
              ? 'border-[#e52129] bg-red-50/40 scale-[1.005]'
              : 'border-zinc-200 bg-white hover:border-zinc-300 hover:bg-zinc-50/60'
          }`}
        >
          <div className="w-14 h-14 rounded-2xl bg-red-50 text-[#e52129] flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
            {isProbing ? (
              <RefreshCw className="w-7 h-7 animate-spin" />
            ) : (
              <Upload className="w-7 h-7" />
            )}
          </div>
          <h2 className="text-base sm:text-lg font-semibold text-zinc-900 mb-1.5">
            {isProbing ? t('probingVideo') : t('uploadTitle')}
          </h2>
          <p className="text-xs sm:text-sm text-zinc-500">
            {t('uploadSubtitle')}
          </p>
        </div>
      ) : (
        <div className="flex-1 flex flex-col rounded-2xl border border-zinc-200 bg-white overflow-hidden shadow-sm">
          {/* Top Bar: Segmented Switch (when result exists) or File Info + Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-zinc-100 bg-zinc-50/70">
            {result && !isConverting ? (
              <div className="inline-flex items-center rounded-xl bg-zinc-200/70 p-0.5 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setActiveTab('video')}
                  className={`px-3 py-1 rounded-[10px] transition-all ${
                    activeTab === 'video'
                      ? 'bg-white text-zinc-900 shadow-sm'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  {t('tabVideo')}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('result')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-[10px] transition-all ${
                    activeTab === 'result'
                      ? 'bg-white text-zinc-900 shadow-sm'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  {t('tabResult')}
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 min-w-0">
                <Film className="w-4 h-4 text-[#e52129] shrink-0" />
                <span className="text-sm font-medium text-zinc-900 truncate max-w-[200px] sm:max-w-[300px]">
                  {metadata.fileName}
                </span>
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md bg-zinc-200/70 text-[11px] font-medium text-zinc-700">
                  {metadata.width} × {metadata.height}
                </span>
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md bg-zinc-200/70 text-[11px] font-medium text-zinc-700">
                  {formatDuration(metadata.duration)}
                </span>
                <span className="hidden md:inline-flex items-center px-2 py-0.5 rounded-md bg-zinc-200/70 text-[11px] font-medium text-zinc-700">
                  {formatBytes(metadata.fileSize)}
                </span>
              </div>
            )}

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={isConverting}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 disabled:opacity-50 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {t('replaceVideo')}
              </button>
              <button
                type="button"
                disabled={isConverting}
                onClick={onClearVideo}
                aria-label={t('clearVideo')}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 disabled:opacity-50 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {activeTab === 'result' && result && !isConverting ? (
            /* In-place GIF Result Stage */
            <div className="flex-1 flex flex-col justify-between p-4 gap-3.5">
              <div
                role="button"
                tabIndex={0}
                onClick={() => setIsLightboxOpen(true)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setIsLightboxOpen(true);
                  }
                }}
                aria-label={t('zoomPreview')}
                className="group relative flex-1 flex items-center justify-center rounded-xl bg-zinc-100/80 border border-zinc-200/80 p-3 min-h-[220px] overflow-hidden cursor-zoom-in"
              >
                <img
                  src={result.url}
                  alt={result.fileName}
                  className="max-h-[300px] xl:max-h-[340px] w-auto max-w-full rounded-lg shadow-sm transition-transform duration-200 group-hover:scale-[1.01]"
                />
                <span className="pointer-events-none absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 px-2 py-1 sm:px-2.5 rounded-full bg-black/55 text-white text-xs font-medium backdrop-blur-sm opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                  <ZoomIn className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{t('zoomPreview')}</span>
                </span>
              </div>

              <div className="space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="rounded-xl bg-zinc-50 border border-zinc-100 px-3 py-2">
                    <div className="flex items-center gap-1 text-[11px] text-zinc-500">
                      <HardDrive className="w-3 h-3" />
                      {t('statSize')}
                    </div>
                    <div className="text-sm font-semibold text-zinc-900 mt-0.5">
                      {formatBytes(result.fileSize)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-zinc-50 border border-zinc-100 px-3 py-2">
                    <div className="flex items-center gap-1 text-[11px] text-zinc-500">
                      <Sparkles className="w-3 h-3" />
                      {t('statResolution')}
                    </div>
                    <div className="text-sm font-semibold text-zinc-900 mt-0.5">
                      {result.width} × {result.height}
                    </div>
                  </div>
                  <div className="rounded-xl bg-zinc-50 border border-zinc-100 px-3 py-2">
                    <div className="flex items-center gap-1 text-[11px] text-zinc-500">
                      <Layers className="w-3 h-3" />
                      {t('statFrames')}
                    </div>
                    <div className="text-sm font-semibold text-zinc-900 mt-0.5">
                      {result.frameCount} {t('framesUnit')}
                    </div>
                  </div>
                  <div className="rounded-xl bg-zinc-50 border border-zinc-100 px-3 py-2">
                    <div className="flex items-center gap-1 text-[11px] text-zinc-500">
                      <Clock className="w-3 h-3" />
                      {t('statElapsed')}
                    </div>
                    <div className="text-sm font-semibold text-zinc-900 mt-0.5">
                      {(result.elapsedMs / 1000).toFixed(1)}s
                    </div>
                  </div>
                </div>

                {/* Bottom Action Bar: Primary Download + Cross-tool Handoff */}
                <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-2.5 border-t border-zinc-100">
                  <div className="flex items-center gap-1.5 sm:gap-2 text-xs whitespace-nowrap">
                    <span className="text-zinc-500 shrink-0">{t('handoffLabel')}</span>
                    <button
                      type="button"
                      disabled={!canCompressFurther || isConverting || handoffTarget !== null}
                      onClick={onCompressSmaller}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-medium transition-colors disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
                    >
                      <Minimize2 className="w-3 h-3" />
                      {t('handoffCompress')}
                    </button>
                    <button
                      type="button"
                      disabled={handoffTarget !== null}
                      onClick={() => onHandoff('convert')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-medium transition-colors disabled:opacity-50 shrink-0"
                    >
                      {t('handoffConvert')}
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={onDownloadResult}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2 rounded-xl bg-[#e52129] hover:bg-[#c81c23] text-white text-sm font-semibold shadow-sm transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    {t('downloadGif')}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Video Player Stage */}
              <div className="relative flex-1 bg-zinc-950 flex items-center justify-center min-h-[260px] overflow-hidden">
                <video
                  ref={videoRef}
                  src={videoUrl}
                  muted
                  playsInline
                  preload="auto"
                  onLoadedMetadata={(e) => {
                    const video = e.currentTarget;
                    video.playbackRate = options.speed;
                    if (
                      video.currentTime < options.startTime - 0.05 ||
                      video.currentTime > options.endTime + 0.05
                    ) {
                      video.currentTime = options.startTime;
                      setCurrentTime(options.startTime);
                    }
                  }}
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onTimeUpdate={handleVideoTimeUpdate}
                  onClick={handleTogglePlay}
                  className="max-h-[360px] xl:max-h-[410px] w-auto max-w-full object-contain cursor-pointer"
                />
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  aria-label={isPlaying ? t('pause') : t('play')}
                  className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/65 hover:bg-black/80 text-white text-xs font-medium backdrop-blur-sm transition-colors"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span className="font-mono">
                    {formatDuration(currentTime)} · #{currentClipFrame}/{clipTotalFrames}
                  </span>
                </button>
                <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-black/65 text-white text-[11px] font-medium backdrop-blur-sm">
                  {t('clipSegment', {
                    start: formatDuration(options.startTime),
                    end: formatDuration(options.endTime),
                  })}
                </div>

                {/* In-place Converting Progress Overlay */}
                {isConverting && progress && (
                  <div className="absolute inset-0 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4 z-30">
                    <div className="w-full max-w-sm rounded-2xl bg-white p-4 shadow-xl space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-zinc-900">
                          <RefreshCw className="w-4 h-4 text-[#e52129] animate-spin shrink-0" />
                          <span>
                            {progress.phase === 'finalizing'
                              ? t('phaseFinalizing')
                              : t('phaseEncoding', {
                                  current: progress.currentFrame,
                                  total: progress.totalFrames,
                                })}
                          </span>
                        </div>
                        <span className="text-xs font-mono font-semibold text-[#e52129]">
                          {progress.percent}%
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-zinc-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#e52129] transition-all duration-150"
                          style={{ width: `${progress.percent}%` }}
                        />
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={onCancelConvert}
                          className="px-3 py-1 rounded-lg text-xs font-medium text-zinc-600 bg-zinc-100 hover:bg-zinc-200 transition-colors"
                        >
                          {t('cancel')}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Minimalist Interactive Timeline Trimmer */}
              <div className="px-4 py-3 space-y-2 border-t border-zinc-100">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-800">
                    <Scissors className="w-3.5 h-3.5 text-[#e52129]" />
                    <span>{t('trimTimeline')}</span>
                    <span className="text-zinc-400 font-normal">
                      ({t('selectedDuration', { sec: (options.endTime - options.startTime).toFixed(1) })})
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-mono">
                    <span className="px-2 py-0.5 rounded-md bg-red-50 text-[#e52129] font-semibold">
                      {formatDuration(options.startTime)}
                    </span>
                    <span className="text-zinc-300">—</span>
                    <span className="px-2 py-0.5 rounded-md bg-red-50 text-[#e52129] font-semibold">
                      {formatDuration(options.endTime)}
                    </span>
                  </div>
                </div>

                {/* Draggable filmstrip trimmer */}
                <div
                  ref={trackRef}
                  onClick={handleTrackClick}
                  className={`relative h-12 rounded-xl bg-zinc-900 border border-zinc-200 select-none touch-none ${
                    isConverting ? 'opacity-60 pointer-events-none' : 'cursor-pointer'
                  }`}
                >
                  {/* Thumbnails layer */}
                  <div className="absolute inset-0 flex rounded-[11px] overflow-hidden pointer-events-none">
                    {thumbnails.length > 0 ? (
                      thumbnails.map((src, idx) => (
                        <img
                          key={idx}
                          src={src}
                          alt=""
                          draggable={false}
                          className="h-full flex-1 object-cover opacity-90"
                        />
                      ))
                    ) : (
                      <div className="w-full h-full bg-gradient-to-r from-zinc-800 via-zinc-700 to-zinc-800 animate-pulse" />
                    )}
                  </div>

                  {/* Left dimmed mask */}
                  <div
                    className="absolute inset-y-0 left-0 bg-black/60 rounded-l-[11px] pointer-events-none"
                    style={{ width: `${startPercent}%` }}
                  />
                  {/* Right dimmed mask */}
                  <div
                    className="absolute inset-y-0 right-0 bg-black/60 rounded-r-[11px] pointer-events-none"
                    style={{ width: `${Math.max(0, 100 - endPercent)}%` }}
                  />

                  {/* Selected draggable window */}
                  <div
                    role="presentation"
                    onClick={(e) => e.stopPropagation()}
                    onPointerDown={(e) => beginTimelineDrag('move', e)}
                    onPointerMove={handleTimelinePointerMove}
                    onPointerUp={endTimelineDrag}
                    onPointerCancel={endTimelineDrag}
                    className={`absolute inset-y-0 border-y-[3px] border-[#e52129] ${
                      activeHandle === 'move' ? 'cursor-grabbing bg-white/10' : 'cursor-grab'
                    }`}
                    style={{
                      left: `${startPercent}%`,
                      width: `${Math.max(2, endPercent - startPercent)}%`,
                    }}
                  />

                  {/* Current playhead */}
                  <div
                    className="absolute inset-y-0.5 w-0.5 bg-white/90 shadow pointer-events-none z-10"
                    style={{ left: `${playheadPercent}%` }}
                  />

                  {/* Start drag handle */}
                  <button
                    type="button"
                    aria-label={t('startTime')}
                    onClick={(e) => e.stopPropagation()}
                    onPointerDown={(e) => beginTimelineDrag('start', e)}
                    onPointerMove={handleTimelinePointerMove}
                    onPointerUp={endTimelineDrag}
                    onPointerCancel={endTimelineDrag}
                    style={{ left: `${startPercent}%` }}
                    className={`absolute -inset-y-0.5 -translate-x-1/2 z-20 w-4 rounded-md bg-[#e52129] hover:bg-[#c81c23] shadow-md flex items-center justify-center cursor-ew-resize transition-transform ${
                      activeHandle === 'start' ? 'scale-110 ring-2 ring-red-200' : ''
                    }`}
                  >
                    {activeHandle === 'start' && (
                      <span className="pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-0.5 rounded-md bg-zinc-900 text-white text-[10px] font-mono shadow">
                        {formatDuration(options.startTime)} · #1/{clipTotalFrames}
                      </span>
                    )}
                    <span className="w-0.5 h-5 rounded-full bg-white/95" />
                  </button>

                  {/* End drag handle */}
                  <button
                    type="button"
                    aria-label={t('endTime')}
                    onClick={(e) => e.stopPropagation()}
                    onPointerDown={(e) => beginTimelineDrag('end', e)}
                    onPointerMove={handleTimelinePointerMove}
                    onPointerUp={endTimelineDrag}
                    onPointerCancel={endTimelineDrag}
                    style={{ left: `${endPercent}%` }}
                    className={`absolute -inset-y-0.5 -translate-x-1/2 z-20 w-4 rounded-md bg-[#e52129] hover:bg-[#c81c23] shadow-md flex items-center justify-center cursor-ew-resize transition-transform ${
                      activeHandle === 'end' ? 'scale-110 ring-2 ring-red-200' : ''
                    }`}
                  >
                    {activeHandle === 'end' && (
                      <span className="pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-0.5 rounded-md bg-zinc-900 text-white text-[10px] font-mono shadow">
                        {formatDuration(options.endTime)} · #{clipTotalFrames}/{clipTotalFrames}
                      </span>
                    )}
                    <span className="w-0.5 h-5 rounded-full bg-white/95" />
                  </button>
                </div>

                {/* Minimal total duration scale */}
                <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
                  <span>0:00.0</span>
                  <span>{formatDuration(duration)}</span>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Fullscreen Lightbox Preview Modal */}
      {isLightboxOpen &&
        result &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={result.fileName}
            onClick={() => setIsLightboxOpen(false)}
            className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-black/85 backdrop-blur-sm p-4 sm:p-6"
          >
            <button
              type="button"
              onClick={() => setIsLightboxOpen(false)}
              aria-label={t('closePreview')}
              className="absolute top-4 right-4 p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div
              onClick={(e) => e.stopPropagation()}
              className="flex flex-col items-center gap-4 max-w-[92vw] max-h-[88vh]"
            >
              <div className="rounded-2xl overflow-hidden bg-zinc-900/60 border border-white/10 shadow-2xl p-2 flex items-center justify-center">
                <img
                  src={result.url}
                  alt={result.fileName}
                  className="max-w-[88vw] max-h-[72vh] w-auto h-auto object-contain rounded-xl"
                />
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 px-4 py-2 rounded-2xl bg-white/10 border border-white/10 backdrop-blur-md text-xs text-white/90">
                <span className="font-mono font-medium max-w-[200px] truncate">
                  {result.fileName}
                </span>
                <span className="text-white/40">|</span>
                <span>
                  {result.width} × {result.height}
                </span>
                <span className="text-white/40">|</span>
                <span>{formatBytes(result.fileSize)}</span>
                <span className="text-white/40">|</span>
                <span>
                  {result.frameCount} {t('framesUnit')}
                </span>
                <button
                  type="button"
                  onClick={onDownloadResult}
                  className="ml-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#e52129] hover:bg-[#c81c23] text-white font-semibold transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  {t('downloadGif')}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
