import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Video,
  SwitchCamera,
  Grid3X3,
  Timer,
  FlipHorizontal2,
  Mic,
  MicOff,
  Eye,
  Upload,
  Pause,
  Play,
  Image as ImageIcon,
  Square,
  AlertCircle,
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

interface CameraStudioProps {
  colorModeId: ColorModeId;
  vintageFilterId: VintageFilterId;
  adjustments: ManualAdjustments;
  savePrefs: SavePreferences;
  latestItem: GalleryItemView | null;
  onMediaCaptured: (record: GalleryItemRecord) => Promise<void>;
  onOpenGallery: () => void;
  onOpenLatestLightbox: () => void;
}

const ZOOM_LEVELS = [1, 1.5, 2, 3];

export const CameraStudio: React.FC<CameraStudioProps> = ({
  colorModeId,
  vintageFilterId,
  adjustments,
  savePrefs,
  latestItem,
  onMediaCaptured,
  onOpenGallery,
  onOpenLatestLightbox,
}) => {
  const [captureMode, setCaptureMode] = useState<CaptureMode>('photo');
  const [sourceMode, setSourceMode] = useState<SourceMode>('camera');
  const [sampleIndex, setSampleIndex] = useState<number>(0);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [aspectRatio, setAspectRatio] = useState<AspectRatioId>('16:9');
  const [zoom, setZoom] = useState<number>(1);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [mirror, setMirror] = useState<boolean>(true);
  const [timerSec, setTimerSec] = useState<TimerOption>(0);
  const [micEnabled, setMicEnabled] = useState<boolean>(true);
  const [bypassEffects, setBypassEffects] = useState<boolean>(false);

  const [cameraStatus, setCameraStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);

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

  // Refs synced with latest filter state for zero-restart rAF loop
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

  // Load current studio sample scene into offscreen Image
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = SAMPLE_SCENES[sampleIndex].src;
    img.onload = () => {
      sampleImageRef.current = img;
    };
  }, [sampleIndex]);

  // Start / restart webcam when in live camera mode
  const startCamera = useCallback(async () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraStatus('unavailable');
      setCameraError('Trình duyệt không hỗ trợ truy cập camera trực tiếp. Đã chuyển sang Ảnh mẫu studio.');
      setSourceMode('sample');
      return;
    }

    setCameraStatus('loading');
    setCameraError(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: micEnabled,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setCameraStatus('ready');
    } catch {
      // Fallback gracefully to Studio Sample mode if no physical camera / permission denied
      setCameraStatus('unavailable');
      setCameraError('Không tìm thấy camera hoặc chưa cấp quyền. Bạn có thể thử ngay mọi bộ lọc với Ảnh mẫu.');
      setSourceMode('sample');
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

  // Sync canvas dimensions whenever aspect ratio changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { width, height } = getCanvasDimensions(aspectRatio);
    canvas.width = width;
    canvas.height = height;
  }, [aspectRatio]);

  // Real-time 60fps canvas rendering pipeline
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
          } else if (sampleImageRef.current?.complete) {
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
            ctx.fillStyle = '#0B0B0D';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
          }
        }
      }

      frameId = window.requestAnimationFrame(loop);
    };

    frameId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(frameId);
  }, []);

  // Recording elapsed timer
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

    if (savePrefs.shutterSound) {
      playShutterSound();
    }

    setFlashActive(true);
    window.setTimeout(() => setFlashActive(false), 160);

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
  }, [aspectRatio, colorModeId, onMediaCaptured, savePrefs.shutterSound, vintageFilterId]);

  const startVideoRecording = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') return;

    // Capture a thumbnail frame right as recording begins
    recordStartThumbRef.current = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.8)
    );

    const canvasStream = canvas.captureStream(30);
    const combinedTracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

    // Attach live mic audio if available & enabled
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
  }, [micEnabled, onMediaCaptured, savePrefs.shutterSound, sourceMode]);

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

    // Photo capture (with optional countdown timer)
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
    captureMode,
    countdown,
    executePhotoCapture,
    isRecording,
    savePrefs.shutterSound,
    startVideoRecording,
    stopVideoRecording,
    timerSec,
  ]);

  // Keyboard shortcuts: Space to capture/record, G for grid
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

  // Cleanup timer on unmount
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
      setUploadedFileName(file.name);
      setSourceMode('upload');
    };
    img.src = url;
    e.target.value = '';
  };

  const cycleTimer = () => {
    const order: TimerOption[] = [0, 3, 10];
    const next = order[(order.indexOf(timerSec) + 1) % order.length];
    setTimerSec(next);
  };

  const cycleAspectRatio = () => {
    const idx = ASPECT_RATIOS.findIndex((r) => r.id === aspectRatio);
    const next = ASPECT_RATIOS[(idx + 1) % ASPECT_RATIOS.length];
    setAspectRatio(next.id);
  };

  const activeColorMode = getColorModeById(colorModeId);
  const activeVintage = getVintageFilterById(vintageFilterId);

  return (
    <section className="flex-1 flex flex-col min-w-0 bg-[#070708] overflow-hidden">
      {/* Hidden source video element & file uploader */}
      <video ref={videoRef} playsInline muted className="hidden" />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleUploadImage}
        className="hidden"
      />

      {/* Top Viewfinder Utility Bar */}
      <div className="px-4 py-2.5 border-b border-white/8 flex flex-wrap items-center justify-between gap-2 bg-[#0B0B0D] shrink-0">
        {/* Source Switcher (Camera / Studio Sample / Upload) */}
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#16161A]">
          <button
            type="button"
            disabled={isRecording}
            onClick={() => setSourceMode('camera')}
            className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer disabled:opacity-40 ${
              sourceMode === 'camera'
                ? 'bg-zinc-100 text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            Camera trực tiếp
          </button>
          <button
            type="button"
            disabled={isRecording}
            onClick={() => setSourceMode('sample')}
            className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer disabled:opacity-40 ${
              sourceMode === 'sample'
                ? 'bg-zinc-100 text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            Ảnh mẫu
          </button>
          <button
            type="button"
            disabled={isRecording}
            onClick={() => fileInputRef.current?.click()}
            className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 ${
              sourceMode === 'upload'
                ? 'bg-zinc-100 text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Tải ảnh</span>
          </button>
        </div>

        {/* Optical Quick Toggles */}
        <div className="flex items-center gap-1.5">
          {sourceMode === 'sample' && (
            <button
              type="button"
              onClick={() => setSampleIndex((i) => (i + 1) % SAMPLE_SCENES.length)}
              className="min-h-[36px] px-3 rounded-lg bg-[#16161A] hover:bg-[#202026] text-xs font-medium text-zinc-200 flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
              title="Đổi khung cảnh mẫu"
            >
              <ImageIcon className="w-3.5 h-3.5 text-amber-400" />
              <span>{SAMPLE_SCENES[sampleIndex].name}</span>
            </button>
          )}

          <button
            type="button"
            disabled={isRecording}
            onClick={cycleAspectRatio}
            className="min-h-[36px] min-w-[48px] px-2.5 rounded-lg bg-[#16161A] hover:bg-[#202026] text-xs font-mono tabular-nums text-zinc-200 transition-colors cursor-pointer disabled:opacity-40"
            title="Tỷ lệ khung hình"
          >
            {aspectRatio}
          </button>

          <button
            type="button"
            onClick={() => setShowGrid((g) => !g)}
            className={`min-h-[36px] min-w-[36px] px-2 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
              showGrid
                ? 'bg-amber-400/15 text-amber-400'
                : 'bg-[#16161A] text-zinc-400 hover:text-zinc-200'
            }`}
            title="Lưới bố cục 3×3 (G)"
            aria-label="Bật tắt lưới bố cục 3×3"
          >
            <Grid3X3 className="w-4 h-4" />
          </button>

          {sourceMode === 'camera' && (
            <button
              type="button"
              onClick={() => setMirror((m) => !m)}
              className={`min-h-[36px] min-w-[36px] px-2 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                mirror
                  ? 'bg-amber-400/15 text-amber-400'
                  : 'bg-[#16161A] text-zinc-400 hover:text-zinc-200'
              }`}
              title="Lật gương"
              aria-label="Lật gương camera"
            >
              <FlipHorizontal2 className="w-4 h-4" />
            </button>
          )}

          {captureMode === 'photo' ? (
            <button
              type="button"
              onClick={cycleTimer}
              className={`min-h-[36px] px-2.5 rounded-lg flex items-center gap-1 text-xs font-mono tabular-nums transition-colors cursor-pointer ${
                timerSec > 0
                  ? 'bg-amber-400/15 text-amber-400'
                  : 'bg-[#16161A] text-zinc-400 hover:text-zinc-200'
              }`}
              title="Hẹn giờ chụp"
            >
              <Timer className="w-3.5 h-3.5" />
              <span>{timerSec > 0 ? `${timerSec}s` : 'Tắt'}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isRecording}
              onClick={() => setMicEnabled((m) => !m)}
              className={`min-h-[36px] min-w-[36px] px-2 rounded-lg flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 ${
                micEnabled
                  ? 'bg-amber-400/15 text-amber-400'
                  : 'bg-[#16161A] text-zinc-400 hover:text-zinc-200'
              }`}
              title={micEnabled ? 'Tắt micro khi quay' : 'Bật micro khi quay'}
              aria-label="Bật tắt micro"
            >
              {micEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            </button>
          )}

          {/* Press & hold to compare Original vs Graded */}
          <button
            type="button"
            onPointerDown={() => setBypassEffects(true)}
            onPointerUp={() => setBypassEffects(false)}
            onPointerLeave={() => setBypassEffects(false)}
            onPointerCancel={() => setBypassEffects(false)}
            className={`min-h-[36px] px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-medium whitespace-nowrap transition-colors select-none cursor-pointer ${
              bypassEffects
                ? 'bg-zinc-100 text-zinc-950'
                : 'bg-[#16161A] text-zinc-300 hover:bg-[#202026]'
            }`}
            title="Nhấn giữ để xem ảnh gốc trước khi chỉnh màu"
          >
            <Eye className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Giữ xem gốc</span>
          </button>
        </div>
      </div>

      {/* Camera fallback notice when webcam isn't available */}
      {cameraError && sourceMode === 'sample' && (
        <div className="px-4 py-2 bg-[#141418] border-b border-white/8 flex items-center justify-between gap-3 text-xs text-zinc-300">
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="truncate">{cameraError}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setCameraError(null);
              setSourceMode('camera');
            }}
            className="text-amber-400 hover:text-amber-300 font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            Thử lại camera
          </button>
        </div>
      )}

      {/* Primary Live Viewfinder Stage */}
      <div className="flex-1 relative flex items-center justify-center p-3 sm:p-5 overflow-hidden bg-[#050506]">
        <div className="relative max-w-full max-h-full flex items-center justify-center rounded-2xl overflow-hidden border border-white/12 bg-black shadow-2xl">
          <canvas
            ref={canvasRef}
            className="block max-w-full max-h-[52vh] lg:max-h-[calc(100vh-270px)] w-auto h-auto object-contain"
          />

          {/* Rule of Thirds Grid Overlay */}
          {showGrid && (
            <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
              <div className="border-r border-b border-white/20" />
              <div className="border-r border-b border-white/20" />
              <div className="border-b border-white/20" />
              <div className="border-r border-b border-white/20" />
              <div className="border-r border-b border-white/20" />
              <div className="border-b border-white/20" />
              <div className="border-r border-white/20" />
              <div className="border-r border-white/20" />
              <div />
            </div>
          )}

          {/* Top-left clean scrim readout: active mode & filter (unboxed text, zero pills) */}
          <div className="pointer-events-none absolute top-0 left-0 right-0 px-4 py-3 bg-gradient-to-b from-black/75 via-black/30 to-transparent flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs text-zinc-200 min-w-0">
              <span className="font-medium truncate">
                {bypassEffects ? 'Ảnh gốc (Chưa lọc)' : activeColorMode.name}
              </span>
              {!bypassEffects && activeVintage.id !== 'none' && (
                <>
                  <span aria-hidden="true" className="text-zinc-400">
                    ·
                  </span>
                  <span className="text-amber-300 font-medium truncate">{activeVintage.name}</span>
                </>
              )}
              {sourceMode === 'upload' && uploadedFileName && (
                <>
                  <span aria-hidden="true" className="text-zinc-400">
                    ·
                  </span>
                  <span className="text-zinc-400 truncate max-w-[140px]">{uploadedFileName}</span>
                </>
              )}
            </div>

            {/* Live Recording Timer Indicator (real live state only) */}
            {isRecording ? (
              <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-white shrink-0">
                <span
                  className={`w-2 h-2 rounded-full bg-rose-500 ${isPaused ? '' : 'animate-pulse'}`}
                />
                <span className="font-sans font-semibold text-rose-400">
                  {isPaused ? 'Tạm dừng' : 'Đang quay'}
                </span>
                <span>{formatDuration(recordSeconds)}</span>
              </div>
            ) : (
              <div className="text-xs font-mono tabular-nums text-zinc-300 shrink-0">
                {aspectRatio} · {zoom.toFixed(1)}×
              </div>
            )}
          </div>

          {/* Loading camera veil */}
          {sourceMode === 'camera' && cameraStatus === 'loading' && (
            <div className="absolute inset-0 bg-black/75 flex flex-col items-center justify-center gap-2 text-center p-6">
              <Camera className="w-7 h-7 text-amber-400" />
              <div className="text-sm font-medium text-zinc-100">Đang khởi động camera...</div>
              <div className="text-xs text-zinc-400">
                Vui lòng cho phép trình duyệt truy cập máy ảnh
              </div>
            </div>
          )}

          {/* Countdown overlay */}
          {countdown !== null && (
            <div className="pointer-events-none absolute inset-0 bg-black/35 flex items-center justify-center">
              <span className="text-7xl font-bold font-mono tabular-nums text-white drop-shadow-lg">
                {countdown}
              </span>
            </div>
          )}

          {/* Crisp optical shutter flash */}
          {flashActive && (
            <div className="pointer-events-none absolute inset-0 bg-white/85 transition-opacity duration-150" />
          )}
        </div>
      </div>

      {/* Bottom Camera Shutter & Zoom Ergonomic Deck */}
      <div className="px-4 sm:px-6 py-4 bg-[#0B0B0D] border-t border-white/10 shrink-0">
        {/* Zoom & Capture Mode Row */}
        <div className="flex items-center justify-between gap-4 mb-4 max-w-xl mx-auto">
          {/* Capture Mode Segmented Switch */}
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#16161A]">
            <button
              type="button"
              disabled={isRecording}
              onClick={() => setCaptureMode('photo')}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer disabled:opacity-40 ${
                captureMode === 'photo'
                  ? 'bg-amber-400 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Chụp ảnh</span>
            </button>
            <button
              type="button"
              disabled={isRecording}
              onClick={() => setCaptureMode('video')}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer disabled:opacity-40 ${
                captureMode === 'video'
                  ? 'bg-rose-600 text-white'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              <Video className="w-3.5 h-3.5" />
              <span>Quay video</span>
            </button>
          </div>

          {/* Optical Zoom Steps */}
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#16161A]">
            {ZOOM_LEVELS.map((z) => (
              <button
                key={z}
                type="button"
                onClick={() => setZoom(z)}
                className={`min-h-[36px] min-w-[38px] px-2 rounded-md text-xs font-mono tabular-nums transition-colors cursor-pointer ${
                  zoom === z
                    ? 'bg-zinc-100 text-zinc-950 font-semibold'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {z}×
              </button>
            ))}
          </div>
        </div>

        {/* Main 3-Column Trigger Deck */}
        <div className="grid grid-cols-3 items-center max-w-xl mx-auto">
          {/* Left: Latest Saved Thumbnail Shortcut */}
          <div className="flex items-center justify-start gap-3">
            <button
              type="button"
              onClick={latestItem ? onOpenLatestLightbox : onOpenGallery}
              className="group relative w-12 h-12 rounded-xl overflow-hidden bg-[#17171B] border border-white/15 hover:border-amber-400/70 transition-colors flex items-center justify-center shrink-0 cursor-pointer"
              title={latestItem ? 'Xem tệp vừa lưu' : 'Mở thư viện'}
              aria-label="Mở ảnh hoặc video vừa lưu"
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
                <ImageIcon className="w-5 h-5 text-zinc-500 group-hover:text-zinc-300" />
              )}
            </button>
            <div className="hidden sm:block text-xs leading-snug min-w-0">
              <div className="text-zinc-300 font-medium truncate">
                {savePrefs.autoSaveToGallery ? 'Tự động lưu' : 'Lưu thủ công'}
              </div>
              <button
                type="button"
                onClick={onOpenGallery}
                className="text-zinc-400 hover:text-amber-400 transition-colors cursor-pointer"
              >
                Mở thư viện
              </button>
            </div>
          </div>

          {/* Center: Iconic Tactile Shutter / Record Trigger */}
          <div className="flex items-center justify-center gap-3">
            {isRecording && (
              <button
                type="button"
                onClick={togglePauseRecording}
                className="w-11 h-11 rounded-full bg-[#1C1C22] hover:bg-[#27272F] border border-white/15 flex items-center justify-center text-zinc-100 transition-colors cursor-pointer"
                title={isPaused ? 'Tiếp tục quay' : 'Tạm dừng quay'}
                aria-label={isPaused ? 'Tiếp tục quay' : 'Tạm dừng quay'}
              >
                {isPaused ? <Play className="w-4 h-4 fill-current" /> : <Pause className="w-4 h-4" />}
              </button>
            )}

            <button
              type="button"
              onClick={triggerPrimaryAction}
              aria-label={
                captureMode === 'photo'
                  ? 'Chụp ảnh'
                  : isRecording
                    ? 'Dừng quay video và lưu'
                    : 'Bắt đầu quay video'
              }
              className="w-[70px] h-[70px] rounded-full border-[3px] border-white/90 p-1.5 flex items-center justify-center active:scale-95 transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-400"
            >
              {captureMode === 'photo' ? (
                <span className="w-full h-full rounded-full bg-white hover:bg-amber-50 transition-colors block" />
              ) : isRecording ? (
                <span className="w-6 h-6 rounded-md bg-rose-500 flex items-center justify-center transition-all">
                  <Square className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
                </span>
              ) : (
                <span className="w-full h-full rounded-full bg-rose-600 hover:bg-rose-500 transition-colors block" />
              )}
            </button>
          </div>

          {/* Right: Flip Camera or Switch Sample Scene */}
          <div className="flex items-center justify-end">
            {sourceMode === 'camera' ? (
              <button
                type="button"
                disabled={isRecording}
                onClick={() => {
                  const next = facingMode === 'user' ? 'environment' : 'user';
                  setFacingMode(next);
                  setMirror(next === 'user');
                }}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#17171B] hover:bg-[#222229] border border-white/10 text-zinc-200 flex items-center gap-2 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer disabled:opacity-40"
                title="Chuyển camera trước / sau"
              >
                <SwitchCamera className="w-4 h-4" />
                <span className="hidden sm:inline">Đổi camera</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={isRecording}
                onClick={() => {
                  if (sourceMode === 'sample') {
                    setSampleIndex((i) => (i + 1) % SAMPLE_SCENES.length);
                  } else {
                    fileInputRef.current?.click();
                  }
                }}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#17171B] hover:bg-[#222229] border border-white/10 text-zinc-200 flex items-center gap-2 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer disabled:opacity-40"
              >
                <ImageIcon className="w-4 h-4 text-amber-400" />
                <span className="hidden sm:inline">
                  {sourceMode === 'sample' ? 'Đổi ảnh mẫu' : 'Chọn ảnh khác'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
