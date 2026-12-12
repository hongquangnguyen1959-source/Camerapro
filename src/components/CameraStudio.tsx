import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  SwitchCamera,
  Grid3X3,
  Timer,
  FlipHorizontal2,
  Mic,
  MicOff,
  Eye,
  Pause,
  Play,
  Image as ImageIcon,
  Square,
  SlidersHorizontal,
  Camera,
  RefreshCw,
  Upload,
} from 'lucide-react';
import {
  AspectRatioId,
  CaptureMode,
  ColorModeId,
  GalleryItemRecord,
  GalleryItemView,
  ManualAdjustments,
  SavePreferences,
  SourceMode,
  TimerOption,
  VintageFilterId,
} from '../types/camera';
import {
  ASPECT_RATIOS,
  SAMPLE_SCENES,
  getCanvasDimensions,
  getColorModeById,
  getVintageFilterById,
  renderProcessedFrame,
} from '../lib/filters';
import { formatDuration } from '../lib/galleryDb';
import { playCountdownBeep, playRecordTone, playShutterSound } from '../lib/sound';
import { FilterControlPanel, FilterTrayTab } from './FilterControlPanel';

interface CameraStudioProps {
  colorModeId: ColorModeId;
  onSelectColorMode: (id: ColorModeId) => void;
  vintageFilterId: VintageFilterId;
  onSelectVintageFilter: (id: VintageFilterId) => void;
  adjustments: ManualAdjustments;
  onChangeAdjustments: (next: ManualAdjustments) => void;
  savePrefs: SavePreferences;
  onChangeSavePrefs: (next: SavePreferences) => void;
  latestItem: GalleryItemView | null;
  galleryCount: number;
  galleryTotalBytes: number;
  onMediaCaptured: (record: GalleryItemRecord) => Promise<void>;
  onOpenGallery: () => void;
}

const ZOOM_LEVELS = [1, 1.5, 2, 3];

export const CameraStudio: React.FC<CameraStudioProps> = ({
  colorModeId,
  onSelectColorMode,
  vintageFilterId,
  onSelectVintageFilter,
  adjustments,
  onChangeAdjustments,
  savePrefs,
  onChangeSavePrefs,
  latestItem,
  galleryCount,
  galleryTotalBytes,
  onMediaCaptured,
  onOpenGallery,
}) => {
  const [captureMode, setCaptureMode] = useState<CaptureMode>('photo');
  const [sourceMode, setSourceMode] = useState<SourceMode>('camera');
  const [sampleIndex, setSampleIndex] = useState<number>(0);

  // Default rear camera on mobile phones, front camera on laptops/desktops
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>(() => {
    if (typeof window !== 'undefined' && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) {
      return 'environment';
    }
    return 'user';
  });
  const [aspectRatio, setAspectRatio] = useState<AspectRatioId>(() => {
    if (typeof window !== 'undefined' && window.innerHeight > window.innerWidth) {
      return '3:4';
    }
    return '16:9';
  });
  const [zoom, setZoom] = useState<number>(1);
  const [showGrid, setShowGrid] = useState<boolean>(false);
  const [mirror, setMirror] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) {
      return false;
    }
    return true;
  });
  const [timerSec, setTimerSec] = useState<TimerOption>(0);
  const [micEnabled, setMicEnabled] = useState<boolean>(true);
  const [bypassEffects, setBypassEffects] = useState<boolean>(false);

  // Floating filter tray state (compact, toggleable so camera viewfinder stays 100% dominant)
  const [trayOpen, setTrayOpen] = useState<boolean>(false);
  const [trayTab, setTrayTab] = useState<FilterTrayTab>('vintage');

  const [cameraStatus, setCameraStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const [cameraError, setCameraError] = useState<string | null>(null);

  const [countdown, setCountdown] = useState<number | null>(null);
  const [flashActive, setFlashActive] = useState<boolean>(false);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [recordSeconds, setRecordSeconds] = useState<number>(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const sampleImageRef = useRef<HTMLImageElement | null>(null);
  const uploadedImageRef = useRef<HTMLImageElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordStartThumbRef = useRef<Blob | null>(null);
  const recordDurationRef = useRef<number>(0);
  const countdownTimerRef = useRef<number | null>(null);

  const renderConfigRef = useRef({
    colorModeId,
    vintageFilterId,
    adjustments,
    aspectRatio,
    mirror,
    zoom,
    bypassEffects,
    sourceMode,
  });

  useEffect(() => {
    renderConfigRef.current = {
      colorModeId,
      vintageFilterId,
      adjustments,
      aspectRatio,
      mirror,
      zoom,
      bypassEffects,
      sourceMode,
    };
  }, [colorModeId, vintageFilterId, adjustments, aspectRatio, mirror, zoom, bypassEffects, sourceMode]);

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = SAMPLE_SCENES[sampleIndex].src;
    img.onload = () => {
      sampleImageRef.current = img;
    };
  }, [sampleIndex]);

  // Immediately open live camera on startup!
  const startCamera = useCallback(async () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraStatus('unavailable');
      setCameraError('Trình duyệt không hỗ trợ camera trực tiếp hoặc chưa chạy qua HTTPS.');
      return;
    }

    setCameraStatus('loading');
    setCameraError(null);

    try {
      // Request video + audio when mic is enabled; gracefully retry video-only if mic is denied
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: micEnabled,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        });
      }

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setCameraStatus('ready');
    } catch {
      setCameraStatus('unavailable');
      setCameraError('Vui lòng cấp quyền truy cập Camera cho trình duyệt để chụp ảnh và quay phim.');
    }
  }, [facingMode, micEnabled]);

  useEffect(() => {
    if (sourceMode === 'camera') {
      startCamera();
    } else if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }

    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [sourceMode, startCamera]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { width, height } = getCanvasDimensions(aspectRatio);
    canvas.width = width;
    canvas.height = height;
  }, [aspectRatio]);

  // 60fps real-time canvas viewfinder pipeline
  useEffect(() => {
    let frameId = 0;

    const loop = (now: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d', { alpha: false });
        if (ctx) {
          const cfg = renderConfigRef.current;
          const colorMode = getColorModeById(cfg.colorModeId);
          const vintageFilter = getVintageFilterById(cfg.vintageFilterId);

          let source: HTMLVideoElement | HTMLImageElement | null = null;
          let sw = 0;
          let sh = 0;
          let animateMotion = false;

          if (cfg.sourceMode === 'camera' && videoRef.current && videoRef.current.readyState >= 2) {
            source = videoRef.current;
            sw = videoRef.current.videoWidth;
            sh = videoRef.current.videoHeight;
          } else if (cfg.sourceMode === 'upload' && uploadedImageRef.current?.complete) {
            source = uploadedImageRef.current;
            sw = uploadedImageRef.current.naturalWidth;
            sh = uploadedImageRef.current.naturalHeight;
          } else if (cfg.sourceMode === 'sample' && sampleImageRef.current?.complete) {
            source = sampleImageRef.current;
            sw = sampleImageRef.current.naturalWidth;
            sh = sampleImageRef.current.naturalHeight;
            animateMotion = true;
          }

          if (source && sw > 0 && sh > 0) {
            renderProcessedFrame({
              ctx,
              source,
              sourceWidth: sw,
              sourceHeight: sh,
              canvasWidth: canvas.width,
              canvasHeight: canvas.height,
              mirror: cfg.sourceMode === 'camera' ? cfg.mirror : false,
              zoom: cfg.zoom,
              colorMode,
              vintageFilter,
              adjustments: cfg.adjustments,
              bypassEffects: cfg.bypassEffects,
              timestampMs: now,
              animateMotion,
            });
          } else {
            ctx.fillStyle = '#050506';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
          }
        }
      }

      frameId = window.requestAnimationFrame(loop);
    };

    frameId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(frameId);
  }, []);

  useEffect(() => {
    if (!isRecording || isPaused) return;
    const interval = window.setInterval(() => {
      setRecordSeconds((prev) => {
        const next = prev + 1;
        recordDurationRef.current = next;
        return next;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isRecording, isPaused]);

  const executePhotoCapture = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (sourceMode === 'camera' && cameraStatus !== 'ready') return;

    if (savePrefs.shutterSound) {
      playShutterSound();
    }

    setFlashActive(true);
    window.setTimeout(() => setFlashActive(false), 150);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.94)
    );
    if (!blob) return;

    const now = Date.now();
    const colorMode = getColorModeById(colorModeId);
    const vintageFilter = getVintageFilterById(vintageFilterId);
    const stamp = new Date(now).toISOString().replace(/[:.]/g, '-').slice(0, 19);

    const record: GalleryItemRecord = {
      id: `photo_${now}_${Math.random().toString(36).slice(2, 7)}`,
      type: 'photo',
      blob,
      mimeType: 'image/jpeg',
      filename: `lumina_photo_${stamp}.jpg`,
      width: canvas.width,
      height: canvas.height,
      size: blob.size,
      colorModeName: colorMode.name,
      vintageFilterName: vintageFilter.name,
      aspectRatio,
      createdAt: now,
    };

    await onMediaCaptured(record);
  }, [
    aspectRatio,
    cameraStatus,
    colorModeId,
    onMediaCaptured,
    savePrefs.shutterSound,
    sourceMode,
    vintageFilterId,
  ]);

  const startVideoRecording = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') return;
    if (sourceMode === 'camera' && cameraStatus !== 'ready') return;

    recordStartThumbRef.current = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.8)
    );

    const canvasStream = canvas.captureStream(30);
    const combinedTracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

    if (sourceMode === 'camera' && micEnabled && streamRef.current) {
      streamRef.current.getAudioTracks().forEach((track) => {
        if (track.readyState === 'live') {
          combinedTracks.push(track);
        }
      });
    }

    const composedStream = new MediaStream(combinedTracks);
    const preferredTypes = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
      'video/mp4',
    ];
    const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) ?? '';

    try {
      const recorder = mimeType
        ? new MediaRecorder(composedStream, { mimeType, videoBitsPerSecond: 5_000_000 })
        : new MediaRecorder(composedStream);

      recordedChunksRef.current = [];
      recordDurationRef.current = 0;
      setRecordSeconds(0);
      setIsPaused(false);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const finalMime = recorder.mimeType || mimeType || 'video/webm';
        const videoBlob = new Blob(recordedChunksRef.current, { type: finalMime });
        if (videoBlob.size === 0) return;

        const now = Date.now();
        const ext = finalMime.includes('mp4') ? 'mp4' : 'webm';
        const stamp = new Date(now).toISOString().replace(/[:.]/g, '-').slice(0, 19);
        const colorMode = getColorModeById(renderConfigRef.current.colorModeId);
        const vintageFilter = getVintageFilterById(renderConfigRef.current.vintageFilterId);

        const record: GalleryItemRecord = {
          id: `video_${now}_${Math.random().toString(36).slice(2, 7)}`,
          type: 'video',
          blob: videoBlob,
          thumbnailBlob: recordStartThumbRef.current ?? undefined,
          mimeType: finalMime,
          filename: `lumina_video_${stamp}.${ext}`,
          width: canvas.width,
          height: canvas.height,
          size: videoBlob.size,
          durationSec: Math.max(1, recordDurationRef.current),
          colorModeName: colorMode.name,
          vintageFilterName: vintageFilter.name,
          aspectRatio: renderConfigRef.current.aspectRatio,
          createdAt: now,
        };

        await onMediaCaptured(record);
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);
      if (savePrefs.shutterSound) {
        playRecordTone(true);
      }
    } catch {
      setIsRecording(false);
    }
  }, [cameraStatus, micEnabled, onMediaCaptured, savePrefs.shutterSound, sourceMode]);

  const stopVideoRecording = useCallback(() => {
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    }
    mediaRecorderRef.current = null;
    setIsRecording(false);
    setIsPaused(false);
    if (savePrefs.shutterSound) {
      playRecordTone(false);
    }
  }, [savePrefs.shutterSound]);

  const togglePauseRecording = useCallback(() => {
    const rec = mediaRecorderRef.current;
    if (!rec) return;
    if (rec.state === 'recording') {
      rec.pause();
      setIsPaused(true);
    } else if (rec.state === 'paused') {
      rec.resume();
      setIsPaused(false);
    }
  }, []);

  const triggerPrimaryAction = useCallback(() => {
    if (sourceMode === 'camera' && cameraStatus !== 'ready') {
      startCamera();
      return;
    }

    if (countdown !== null) {
      if (countdownTimerRef.current) {
        window.clearInterval(countdownTimerRef.current);
        countdownTimerRef.current = null;
      }
      setCountdown(null);
      return;
    }

    if (captureMode === 'video') {
      if (isRecording) {
        stopVideoRecording();
      } else {
        startVideoRecording();
      }
      return;
    }

    if (timerSec > 0) {
      let remaining = timerSec;
      setCountdown(remaining);
      if (savePrefs.shutterSound) playCountdownBeep(false);

      countdownTimerRef.current = window.setInterval(() => {
        remaining -= 1;
        if (remaining > 0) {
          setCountdown(remaining);
          if (savePrefs.shutterSound) playCountdownBeep(false);
        } else {
          if (countdownTimerRef.current) {
            window.clearInterval(countdownTimerRef.current);
            countdownTimerRef.current = null;
          }
          setCountdown(null);
          if (savePrefs.shutterSound) playCountdownBeep(true);
          executePhotoCapture();
        }
      }, 1000);
    } else {
      executePhotoCapture();
    }
  }, [
    cameraStatus,
    captureMode,
    countdown,
    executePhotoCapture,
    isRecording,
    savePrefs.shutterSound,
    sourceMode,
    startCamera,
    startVideoRecording,
    stopVideoRecording,
    timerSec,
  ]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(target.tagName)) return;

      if (e.code === 'Space') {
        e.preventDefault();
        triggerPrimaryAction();
      } else if (e.key.toLowerCase() === 'g') {
        setShowGrid((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [triggerPrimaryAction]);

  useEffect(() => {
    return () => {
      if (countdownTimerRef.current) {
        window.clearInterval(countdownTimerRef.current);
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      uploadedImageRef.current = img;
      setSourceMode('upload');
    };
    img.src = url;
    e.target.value = '';
  };

  const cycleTimer = () => {
    const order: TimerOption[] = [0, 3, 10];
    setTimerSec(order[(order.indexOf(timerSec) + 1) % order.length]);
  };

  const cycleAspectRatio = () => {
    const idx = ASPECT_RATIOS.findIndex((r) => r.id === aspectRatio);
    setAspectRatio(ASPECT_RATIOS[(idx + 1) % ASPECT_RATIOS.length].id);
  };

  const handleFlipCamera = () => {
    if (sourceMode !== 'camera') {
      setSourceMode('camera');
      return;
    }
    const next = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(next);
    setMirror(next === 'user');
  };

  const openTrayAt = (tab: FilterTrayTab) => {
    if (trayOpen && trayTab === tab) {
      setTrayOpen(false);
    } else {
      setTrayTab(tab);
      setTrayOpen(true);
    }
  };

  const activeColorMode = getColorModeById(colorModeId);
  const activeVintage = getVintageFilterById(vintageFilterId);

  return (
    <div className="relative w-full h-dvh bg-black overflow-hidden select-none">
      {/* Hidden video feed & optional local image input */}
      <video ref={videoRef} playsInline muted className="hidden" />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleUploadImage}
        className="hidden"
      />

      {/* Full-Screen Live Camera Viewfinder */}
      <div className="absolute inset-0 flex items-center justify-center bg-black">
        <canvas
          ref={canvasRef}
          onClick={() => {
            if (trayOpen) setTrayOpen(false);
          }}
          className="w-full h-full object-cover"
        />

        {/* Rule of Thirds Optical Grid */}
        {showGrid && (
          <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
            <div className="border-r border-b border-white/25" />
            <div className="border-r border-b border-white/25" />
            <div className="border-b border-white/25" />
            <div className="border-r border-b border-white/25" />
            <div className="border-r border-b border-white/25" />
            <div className="border-b border-white/25" />
            <div className="border-r border-white/25" />
            <div className="border-r border-white/25" />
            <div />
          </div>
        )}
      </div>

      {/* Camera Loading / Permission Prompt Overlay */}
      {sourceMode === 'camera' && cameraStatus === 'loading' && (
        <div className="absolute inset-0 z-10 bg-black/85 flex flex-col items-center justify-center gap-3 p-6 text-center">
          <Camera className="w-9 h-9 text-amber-400" />
          <div className="text-base font-semibold text-zinc-100">Đang mở camera...</div>
          <p className="text-xs text-zinc-400 max-w-xs">
            Cho phép quyền truy cập máy ảnh để chụp và quay phim ngay lập tức
          </p>
        </div>
      )}

      {sourceMode === 'camera' && cameraStatus === 'unavailable' && (
        <div className="absolute inset-0 z-10 bg-[#070708]/95 flex flex-col items-center justify-center gap-4 p-6 text-center">
          <div className="w-14 h-14 rounded-2xl bg-[#141418] border border-white/10 flex items-center justify-center">
            <Camera className="w-7 h-7 text-amber-400" />
          </div>
          <div className="space-y-1.5 max-w-sm">
            <h1 className="text-lg font-semibold text-zinc-100">Chưa kết nối được Camera</h1>
            <p className="text-xs text-zinc-400 leading-relaxed">{cameraError}</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={startCamera}
              className="min-h-[44px] px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Mở lại Camera</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px] px-4 rounded-xl bg-white/10 hover:bg-white/16 text-zinc-100 text-sm font-medium flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Chọn ảnh từ máy</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => setSourceMode('sample')}
            className="text-xs text-zinc-400 hover:text-zinc-200 underline underline-offset-4 cursor-pointer"
          >
            Hoặc xem thử bộ lọc với ảnh mẫu
          </button>
        </div>
      )}

      {/* Countdown Overlay */}
      {countdown !== null && (
        <div className="pointer-events-none absolute inset-0 z-20 bg-black/30 flex items-center justify-center">
          <span className="text-8xl font-bold font-mono tabular-nums text-white drop-shadow-2xl">
            {countdown}
          </span>
        </div>
      )}

      {/* Shutter Optical Flash */}
      {flashActive && (
        <div className="pointer-events-none absolute inset-0 z-30 bg-white/90 transition-opacity duration-150" />
      )}

      {/* TOP FLOATING CAMERA HUD */}
      <header className="absolute top-0 left-0 right-0 z-20 px-3 sm:px-5 pt-3 pb-8 bg-gradient-to-b from-black/80 via-black/40 to-transparent pointer-events-none">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-2 pointer-events-auto">
          {/* Left Quick Controls */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={isRecording}
              onClick={cycleAspectRatio}
              className="min-h-[40px] min-w-[46px] px-2.5 rounded-xl bg-black/45 hover:bg-black/65 backdrop-blur-md text-xs font-mono tabular-nums text-white transition-colors cursor-pointer disabled:opacity-40"
              title="Đổi tỷ lệ khung hình"
            >
              {aspectRatio}
            </button>

            <button
              type="button"
              onClick={() => setShowGrid((g) => !g)}
              className={`min-h-[40px] min-w-[40px] rounded-xl backdrop-blur-md flex items-center justify-center transition-colors cursor-pointer ${
                showGrid
                  ? 'bg-amber-400/25 text-amber-300'
                  : 'bg-black/45 hover:bg-black/65 text-white/90'
              }`}
              title="Lưới 3×3"
              aria-label="Bật tắt lưới bố cục 3×3"
            >
              <Grid3X3 className="w-4 h-4" />
            </button>

            {captureMode === 'photo' ? (
              <button
                type="button"
                onClick={cycleTimer}
                className={`min-h-[40px] px-2.5 rounded-xl backdrop-blur-md flex items-center gap-1 text-xs font-mono tabular-nums transition-colors cursor-pointer ${
                  timerSec > 0
                    ? 'bg-amber-400/25 text-amber-300'
                    : 'bg-black/45 hover:bg-black/65 text-white/90'
                }`}
                title="Hẹn giờ chụp"
              >
                <Timer className="w-4 h-4" />
                {timerSec > 0 && <span>{timerSec}s</span>}
              </button>
            ) : (
              <button
                type="button"
                disabled={isRecording}
                onClick={() => setMicEnabled((m) => !m)}
                className={`min-h-[40px] min-w-[40px] rounded-xl backdrop-blur-md flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 ${
                  micEnabled
                    ? 'bg-amber-400/25 text-amber-300'
                    : 'bg-black/45 hover:bg-black/65 text-white/70'
                }`}
                title={micEnabled ? 'Tắt micro' : 'Bật micro'}
                aria-label="Bật tắt micro"
              >
                {micEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
              </button>
            )}

            {sourceMode === 'camera' && (
              <button
                type="button"
                onClick={() => setMirror((m) => !m)}
                className={`min-h-[40px] min-w-[40px] rounded-xl backdrop-blur-md hidden sm:flex items-center justify-center transition-colors cursor-pointer ${
                  mirror
                    ? 'bg-amber-400/25 text-amber-300'
                    : 'bg-black/45 hover:bg-black/65 text-white/90'
                }`}
                title="Lật gương"
                aria-label="Lật gương"
              >
                <FlipHorizontal2 className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Center Live Status (Recording Timer OR Clean Active Filter Text) */}
          <div className="flex items-center justify-center min-w-0 px-2">
            {isRecording ? (
              <div className="flex items-center gap-2 text-xs sm:text-sm font-mono tabular-nums text-white drop-shadow">
                <span
                  className={`w-2.5 h-2.5 rounded-full bg-rose-500 ${isPaused ? '' : 'animate-pulse'}`}
                />
                <span className="font-sans font-semibold text-rose-400">
                  {isPaused ? 'Tạm dừng' : 'Đang quay'}
                </span>
                <span>{formatDuration(recordSeconds)}</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-xs text-white/90 drop-shadow truncate">
                <span className="font-semibold truncate">
                  {bypassEffects ? 'Ảnh gốc' : activeColorMode.name}
                </span>
                {!bypassEffects && activeVintage.id !== 'none' && (
                  <>
                    <span aria-hidden="true" className="text-white/50">
                      ·
                    </span>
                    <span className="text-amber-300 font-semibold truncate">
                      {activeVintage.name}
                    </span>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Right Quick Actions */}
          <div className="flex items-center gap-1.5">
            {sourceMode !== 'camera' && (
              <button
                type="button"
                onClick={() => setSourceMode('camera')}
                className="min-h-[40px] px-3 rounded-xl bg-amber-400 text-zinc-950 text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                Mở Camera
              </button>
            )}

            {sourceMode === 'sample' && (
              <button
                type="button"
                onClick={() => setSampleIndex((i) => (i + 1) % SAMPLE_SCENES.length)}
                className="min-h-[40px] px-2.5 rounded-xl bg-black/45 hover:bg-black/65 backdrop-blur-md text-xs text-white whitespace-nowrap cursor-pointer"
              >
                Đổi mẫu
              </button>
            )}

            <button
              type="button"
              onPointerDown={() => setBypassEffects(true)}
              onPointerUp={() => setBypassEffects(false)}
              onPointerLeave={() => setBypassEffects(false)}
              onPointerCancel={() => setBypassEffects(false)}
              className={`min-h-[40px] min-w-[40px] sm:px-3 rounded-xl backdrop-blur-md flex items-center justify-center gap-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                bypassEffects
                  ? 'bg-white text-zinc-950'
                  : 'bg-black/45 hover:bg-black/65 text-white/90'
              }`}
              title="Nhấn giữ để xem ảnh gốc"
              aria-label="Nhấn giữ xem ảnh gốc"
            >
              <Eye className="w-4 h-4" />
              <span className="hidden sm:inline">Gốc</span>
            </button>

            <button
              type="button"
              onClick={() => openTrayAt('settings')}
              className={`min-h-[40px] min-w-[40px] rounded-xl backdrop-blur-md flex items-center justify-center transition-colors cursor-pointer ${
                trayOpen && trayTab === 'settings'
                  ? 'bg-amber-400 text-zinc-950'
                  : 'bg-black/45 hover:bg-black/65 text-white/90'
              }`}
              title="Cài đặt tự động lưu & âm thanh"
              aria-label="Cài đặt"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* BOTTOM ERGONOMIC CAMERA DECK */}
      <div className="absolute bottom-0 left-0 right-0 z-20 px-3 sm:px-5 pt-10 pb-5 sm:pb-6 bg-gradient-to-t from-black/92 via-black/65 to-transparent pointer-events-none">
        <div className="max-w-2xl mx-auto space-y-3 pointer-events-auto">
          {/* Expandable Floating Filter & Color Tray */}
          {trayOpen && (
            <FilterControlPanel
              activeTab={trayTab}
              onChangeTab={setTrayTab}
              onClose={() => setTrayOpen(false)}
              colorModeId={colorModeId}
              onSelectColorMode={onSelectColorMode}
              vintageFilterId={vintageFilterId}
              onSelectVintageFilter={onSelectVintageFilter}
              adjustments={adjustments}
              onChangeAdjustments={onChangeAdjustments}
              savePrefs={savePrefs}
              onChangeSavePrefs={onChangeSavePrefs}
              galleryCount={galleryCount}
              galleryTotalBytes={galleryTotalBytes}
            />
          )}

          {/* Quick Zoom + Color/Vintage Pill-free Action Strip */}
          <div className="flex items-center justify-between gap-2">
            {/* Optical Zoom Selector */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-black/50 backdrop-blur-md">
              {ZOOM_LEVELS.map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() => setZoom(z)}
                  className={`min-h-[34px] min-w-[36px] px-2 rounded-lg text-xs font-mono tabular-nums transition-colors cursor-pointer ${
                    zoom === z
                      ? 'bg-amber-400 text-zinc-950 font-semibold'
                      : 'text-white/80 hover:text-white'
                  }`}
                >
                  {z}×
                </button>
              ))}
            </div>

            {/* 1-Tap Color / Vintage / Tune Triggers */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-black/50 backdrop-blur-md">
              <button
                type="button"
                onClick={() => openTrayAt('color')}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  trayOpen && trayTab === 'color'
                    ? 'bg-amber-400 text-zinc-950'
                    : 'text-white/90 hover:bg-white/10'
                }`}
              >
                Màu sắc
              </button>
              <button
                type="button"
                onClick={() => openTrayAt('vintage')}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  trayOpen && trayTab === 'vintage'
                    ? 'bg-amber-400 text-zinc-950'
                    : activeVintage.id !== 'none'
                      ? 'text-amber-300 hover:bg-white/10'
                      : 'text-white/90 hover:bg-white/10'
                }`}
              >
                Vintage
              </button>
              <button
                type="button"
                onClick={() => openTrayAt('tune')}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  trayOpen && trayTab === 'tune'
                    ? 'bg-amber-400 text-zinc-950'
                    : 'text-white/90 hover:bg-white/10'
                }`}
              >
                Chỉnh
              </button>
            </div>
          </div>

          {/* Photo / Video Mode Selector */}
          <div className="flex items-center justify-center gap-6">
            <button
              type="button"
              disabled={isRecording}
              onClick={() => setCaptureMode('photo')}
              className={`min-h-[34px] px-2 text-xs font-semibold tracking-wide transition-colors cursor-pointer disabled:opacity-40 relative ${
                captureMode === 'photo' ? 'text-amber-400' : 'text-white/65 hover:text-white'
              }`}
            >
              ẢNH
              {captureMode === 'photo' && (
                <span className="absolute left-1 right-1 bottom-0 h-[2px] bg-amber-400 rounded-full" />
              )}
            </button>
            <button
              type="button"
              disabled={isRecording}
              onClick={() => setCaptureMode('video')}
              className={`min-h-[34px] px-2 text-xs font-semibold tracking-wide transition-colors cursor-pointer disabled:opacity-40 relative ${
                captureMode === 'video' ? 'text-rose-400' : 'text-white/65 hover:text-white'
              }`}
            >
              VIDEO
              {captureMode === 'video' && (
                <span className="absolute left-1 right-1 bottom-0 h-[2px] bg-rose-500 rounded-full" />
              )}
            </button>
          </div>

          {/* Iconic 3-Column Native Camera Shutter Bar */}
          <div className="grid grid-cols-3 items-center pt-1">
            {/* Left: Gallery Thumbnail Shortcut */}
            <div className="flex items-center justify-start gap-2.5">
              <button
                type="button"
                onClick={onOpenGallery}
                className="relative w-13 h-13 rounded-2xl overflow-hidden bg-zinc-900/90 border border-white/25 hover:border-amber-400 transition-colors flex items-center justify-center shrink-0 cursor-pointer shadow-lg"
                title="Mở thư viện ảnh & video"
                aria-label="Mở thư viện"
              >
                {latestItem ? (
                  <>
                    <img
                      src={latestItem.thumbnailUrl}
                      alt={latestItem.filename}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    {latestItem.type === 'video' && (
                      <span className="absolute inset-0 bg-black/35 flex items-center justify-center">
                        <Play className="w-4 h-4 text-white fill-white" />
                      </span>
                    )}
                  </>
                ) : (
                  <ImageIcon className="w-5 h-5 text-zinc-400" />
                )}
              </button>
              <button
                type="button"
                onClick={onOpenGallery}
                className="hidden sm:flex flex-col items-start text-left cursor-pointer"
              >
                <span className="text-xs font-semibold text-white">Thư viện</span>
                <span className="text-[11px] font-mono tabular-nums text-white/65">
                  {galleryCount} tệp
                </span>
              </button>
            </div>

            {/* Center: Tactile Shutter / Video Trigger */}
            <div className="flex items-center justify-center gap-3">
              {isRecording && (
                <button
                  type="button"
                  onClick={togglePauseRecording}
                  className="w-11 h-11 rounded-full bg-black/60 hover:bg-black/80 border border-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
                  aria-label={isPaused ? 'Tiếp tục quay' : 'Tạm dừng quay'}
                >
                  {isPaused ? (
                    <Play className="w-4 h-4 fill-current" />
                  ) : (
                    <Pause className="w-4 h-4" />
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={triggerPrimaryAction}
                aria-label={
                  captureMode === 'photo'
                    ? 'Chụp ảnh ngay'
                    : isRecording
                      ? 'Dừng quay video và lưu'
                      : 'Bắt đầu quay video'
                }
                className="w-[76px] h-[76px] rounded-full border-[4px] border-white p-1.5 flex items-center justify-center active:scale-95 transition-transform cursor-pointer shadow-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-400"
              >
                {captureMode === 'photo' ? (
                  <span className="w-full h-full rounded-full bg-white hover:bg-zinc-100 block transition-colors" />
                ) : isRecording ? (
                  <span className="w-7 h-7 rounded-md bg-rose-500 flex items-center justify-center">
                    <Square className="w-4 h-4 text-rose-500 fill-rose-500" />
                  </span>
                ) : (
                  <span className="w-full h-full rounded-full bg-rose-600 hover:bg-rose-500 block transition-colors" />
                )}
              </button>
            </div>

            {/* Right: Flip Front / Rear Camera */}
            <div className="flex items-center justify-end">
              <button
                type="button"
                disabled={isRecording}
                onClick={handleFlipCamera}
                className="w-13 h-13 rounded-full bg-black/55 hover:bg-black/75 backdrop-blur-md border border-white/20 text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40"
                title="Đổi camera trước / sau"
                aria-label="Đổi camera trước / sau"
              >
                <SwitchCamera className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
