import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  SwitchCamera,
  Grid3X3,
  Timer,
  FlipHorizontal2,
  Mic,
  MicOff,
  Pause,
  Play,
  Image as ImageIcon,
  Square,
  SlidersHorizontal,
  Camera,
  RefreshCw,
  Upload,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  BarChart3,
  Layers,
  RotateCw,
} from 'lucide-react';
import {
  AspectRatioId,
  CameraFps,
  CaptureMode,
  FrameGuideMode,
  GalleryItemRecord,
  GalleryItemView,
  ManualAdjustments,
  SavePreferences,
  SourceMode,
  TimerOption,
} from '../types/camera';
import {
  ASPECT_RATIOS,
  LUT_PRESETS,
  SAMPLE_SCENES,
  getCanvasDimensions,
  getLutById,
  renderProcessedFrame,
  sampleCanvasHistogram,
} from '../lib/filters';
import { WebGLCameraRenderer, renderPhotoBlobWebGL } from '../lib/webglRenderer';
import { playCountdownBeep, playRecordTone, playShutterSound } from '../lib/sound';
import { useGyroStabilizer } from '../hooks/useGyroStabilizer';
import { FilterControlPanel, FilterTrayTab } from './FilterControlPanel';
import { LiveHistogram, LiveHistogramHandle } from './LiveHistogram';
import { PWAInstallButton } from './PWAInstallButton';

interface CameraStudioProps {
  lutId: string;
  lutEnabled: boolean;
  onSelectLut: (id: string) => void;
  onToggleLutEnabled: (enabled: boolean) => void;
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

interface ExtendedMediaTrackCapabilities extends MediaTrackCapabilities {
  focusMode?: string[];
  exposureMode?: string[];
  whiteBalanceMode?: string[];
  zoom?: { min: number; max: number; step?: number };
}

interface ImageCaptureInstance {
  takePhoto: (photoSettings?: { imageWidth?: number; imageHeight?: number }) => Promise<Blob>;
  getPhotoCapabilities?: () => Promise<{
    imageWidth?: { min: number; max: number };
    imageHeight?: { min: number; max: number };
  }>;
}

type ImageCaptureConstructor = new (track: MediaStreamTrack) => ImageCaptureInstance;

const LENS_STEPS: { zoom: number; focal: string }[] = [
  { zoom: 1, focal: '24mm' },
  { zoom: 1.5, focal: '36mm' },
  { zoom: 2, focal: '48mm' },
  { zoom: 3, focal: '72mm' },
];

const FPS_STEPS: CameraFps[] = [24, 30, 60];

function formatTimecode(elapsedMs: number, fps: number): string {
  const totalSec = Math.floor(elapsedMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const frames = Math.floor(((elapsedMs % 1000) / 1000) * fps);
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}:${String(frames).padStart(2, '0')}`;
}

function formatCameraErrorMessage(err: unknown): string {
  const name = err instanceof Error ? err.name : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Quyền Camera đang bị chặn. Hãy mở Cài đặt trình duyệt/điện thoại để cho phép Camera rồi bấm Mở lại Camera.';
  }
  if (name === 'NotReadableError' || name === 'AbortError' || name === 'TrackStartError') {
    return 'Camera đang bận hoặc chưa kịp khởi động lại. Hãy đóng app camera khác và bấm Mở lại Camera.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'Không tìm thấy camera trên thiết bị này.';
  }
  if (name === 'OverconstrainedError') {
    return 'Cấu hình camera không tương thích với cảm biến máy. Hãy bấm Mở lại Camera.';
  }
  return 'Chưa kết nối được camera. Vui lòng kiểm tra quyền Camera trên trình duyệt rồi thử lại.';
}

export const CameraStudio: React.FC<CameraStudioProps> = ({
  lutId,
  lutEnabled,
  onSelectLut,
  onToggleLutEnabled,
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
  const [captureMode, setCaptureMode] = useState<CaptureMode>('video');
  const [sourceMode, setSourceMode] = useState<SourceMode>('camera');
  const [sampleIndex, setSampleIndex] = useState<number>(0);

  const [facingMode, setFacingMode] = useState<'user' | 'environment'>(() => {
    if (typeof window !== 'undefined' && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) {
      return 'environment';
    }
    return 'user';
  });

  const [aspectRatio, setAspectRatio] = useState<AspectRatioId>('native');
  const [fps, setFps] = useState<CameraFps>(30);
  const [zoom, setZoom] = useState<number>(1);
  const [usingHardwareZoom, setUsingHardwareZoom] = useState<boolean>(false);
  const [stabilizeEnabled, setStabilizeEnabled] = useState<boolean>(true);
  const [hdrEnabled, setHdrEnabled] = useState<boolean>(false);
  const [frameGuide, setFrameGuide] = useState<FrameGuideMode>('thirds');
  const [showHistogram, setShowHistogram] = useState<boolean>(true);
  const [mirror, setMirror] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) {
      return false;
    }
    return true;
  });
  const [timerSec, setTimerSec] = useState<TimerOption>(0);
  const [micEnabled, setMicEnabled] = useState<boolean>(true);
  const [bypassHold, setBypassHold] = useState<boolean>(false);

  const [trayOpen, setTrayOpen] = useState<boolean>(false);
  const [trayTab, setTrayTab] = useState<FilterTrayTab>('lut');

  const [cameraStatus, setCameraStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isSwitchingCamera, setIsSwitchingCamera] = useState<boolean>(false);
  const [isLandscapeLocked, setIsLandscapeLocked] = useState<boolean>(false);
  const [activeResolution, setActiveResolution] = useState<{ width: number; height: number } | null>(
    null
  );
  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 390,
    height: typeof window !== 'undefined' ? window.innerHeight : 844,
  }));
  const [canvasBufferSize, setCanvasBufferSize] = useState<{ width: number; height: number }>({
    width: 1080,
    height: 1920,
  });
  const [focusPoint, setFocusPoint] = useState<{ x: number; y: number } | null>(null);

  const [countdown, setCountdown] = useState<number | null>(null);
  const [flashActive, setFlashActive] = useState<boolean>(false);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const webglRendererRef = useRef<WebGLCameraRenderer | null>(null);
  const histogramRef = useRef<LiveHistogramHandle | null>(null);
  const timecodeSpanRef = useRef<HTMLSpanElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const canvasStreamRef = useRef<MediaStream | null>(null);
  const activeCameraDeviceIdRef = useRef<string | null>(null);
  const sampleImageRef = useRef<HTMLImageElement | null>(null);
  const uploadedImageRef = useRef<HTMLImageElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const startRequestIdRef = useRef<number>(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordStartThumbRef = useRef<Blob | null>(null);
  const recordDurationRef = useRef<number>(0);
  const recordAccumMsRef = useRef<number>(0);
  const recordTickStartRef = useRef<number>(0);
  const countdownTimerRef = useRef<number | null>(null);
  const focusTimerRef = useRef<number | null>(null);
  const lastHistTimeRef = useRef<number>(0);
  const configVersionRef = useRef<number>(0);
  const lastNonOriginalLutRef = useRef<string>(lutId !== 'original' ? lutId : 'cinematic-v2-log');
  const canvasDimsRef = useRef<{ width: number; height: number }>({ width: 1080, height: 1920 });

  useEffect(() => {
    if (lutId && lutId !== 'original') {
      lastNonOriginalLutRef.current = lutId;
    }
  }, [lutId]);

  const { requestGyroPermission, sampleOffset } = useGyroStabilizer(
    captureMode === 'video' && stabilizeEnabled && sourceMode === 'camera',
    facingMode === 'user'
  );

  const renderConfigRef = useRef({
    lutId,
    lutEnabled,
    hdrEnabled,
    adjustments,
    aspectRatio,
    mirror,
    zoom,
    usingHardwareZoom,
    bypassHold,
    sourceMode,
    captureMode,
    stabilizeEnabled,
    isRecording,
    showHistogram,
  });

  useEffect(() => {
    renderConfigRef.current = {
      lutId,
      lutEnabled,
      hdrEnabled,
      adjustments,
      aspectRatio,
      mirror,
      zoom,
      usingHardwareZoom,
      bypassHold,
      sourceMode,
      captureMode,
      stabilizeEnabled,
      isRecording,
      showHistogram,
    };
    configVersionRef.current += 1;
  }, [
    lutId,
    lutEnabled,
    hdrEnabled,
    adjustments,
    aspectRatio,
    mirror,
    zoom,
    usingHardwareZoom,
    bypassHold,
    sourceMode,
    captureMode,
    stabilizeEnabled,
    isRecording,
    showHistogram,
  ]);

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = SAMPLE_SCENES[sampleIndex].src;
    img.onload = () => {
      sampleImageRef.current = img;
    };
  }, [sampleIndex]);

  // Apply native optical/hardware zoom when supported by the phone camera sensor
  useEffect(() => {
    if (sourceMode !== 'camera' || !streamRef.current) {
      setUsingHardwareZoom(false);
      return;
    }

    const videoTrack = streamRef.current.getVideoTracks()[0];
    if (!videoTrack || typeof videoTrack.getCapabilities !== 'function') {
      setUsingHardwareZoom(false);
      return;
    }

    const caps = videoTrack.getCapabilities() as ExtendedMediaTrackCapabilities;
    if (caps.zoom && typeof caps.zoom.min === 'number' && typeof caps.zoom.max === 'number') {
      const clamped = Math.min(caps.zoom.max, Math.max(caps.zoom.min, zoom));
      videoTrack
        .applyConstraints({
          advanced: [{ zoom: clamped } as MediaTrackConstraintSet],
        })
        .then(() => {
          setUsingHardwareZoom(true);
        })
        .catch(() => {
          setUsingHardwareZoom(false);
        });
    } else {
      setUsingHardwareZoom(false);
    }
  }, [zoom, sourceMode, cameraStatus]);

  // Track real-time screen resize, fullscreen state & phone orientation changes (portrait <-> landscape)
  useEffect(() => {
    const updateViewport = () => {
      setViewportSize({
        width: window.innerWidth,
        height: window.innerHeight,
      });
      const inFs = Boolean(document.fullscreenElement);
      const isLand = window.innerWidth > window.innerHeight;
      setIsLandscapeLocked(inFs && isLand);
    };
    updateViewport();
    window.addEventListener('resize', updateViewport);
    window.addEventListener('orientationchange', updateViewport);
    document.addEventListener('fullscreenchange', updateViewport);
    screen.orientation?.addEventListener?.('change', updateViewport);
    return () => {
      window.removeEventListener('resize', updateViewport);
      window.removeEventListener('orientationchange', updateViewport);
      document.removeEventListener('fullscreenchange', updateViewport);
      screen.orientation?.removeEventListener?.('change', updateViewport);
    };
  }, []);

  // Resilient camera opener with exact front/rear switching + deviceId fallback for Android Camera2 & iOS Safari
  const startCamera = useCallback(async () => {
    const reqId = ++startRequestIdRef.current;
    const prevDeviceId =
      streamRef.current?.getVideoTracks()[0]?.getSettings?.().deviceId ??
      activeCameraDeviceIdRef.current;

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      await new Promise((r) => window.setTimeout(r, 200));
    }
    if (reqId !== startRequestIdRef.current) return;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraStatus('unavailable');
      setIsSwitchingCamera(false);
      setCameraError('Trình duyệt không hỗ trợ camera trực tiếp hoặc chưa chạy qua kết nối HTTPS.');
      return;
    }

    setCameraStatus('loading');
    setCameraError(null);
    setActiveResolution(null);

    // Inspect available lenses so front/rear camera switching works even on multi-lens Android phones
    let matchedDeviceId: string | null = null;
    if (typeof navigator.mediaDevices.enumerateDevices === 'function') {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoInputs = devices.filter((d) => d.kind === 'videoinput');
        if (videoInputs.length > 1) {
          const wantFront = facingMode === 'user';
          const labelMatch = videoInputs.find((d) => {
            const lbl = d.label.toLowerCase();
            if (wantFront) {
              return lbl.includes('front') || lbl.includes('user') || lbl.includes('trước') || lbl.includes('selfie');
            }
            return (
              (lbl.includes('back') || lbl.includes('rear') || lbl.includes('environment') || lbl.includes('sau')) &&
              !lbl.includes('ultra') &&
              !lbl.includes('macro') &&
              !lbl.includes('depth')
            );
          });
          if (labelMatch && labelMatch.deviceId) {
            matchedDeviceId = labelMatch.deviceId;
          } else if (prevDeviceId) {
            const other = videoInputs.find((d) => d.deviceId && d.deviceId !== prevDeviceId);
            if (other) matchedDeviceId = other.deviceId;
          }
        }
      } catch {
        // Ignore device enumeration errors prior to permission grant
      }
    }

    const attempts: MediaStreamConstraints[] = [
      // 1. Exact facingMode + crisp 1080p 30/60fps + audio
      {
        video: {
          facingMode: { exact: facingMode },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          frameRate: { ideal: 30, max: 60 },
        },
        audio: micEnabled,
      },
      // 2. Exact facingMode + 1080p video-only
      {
        video: {
          facingMode: { exact: facingMode },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          frameRate: { ideal: 30, max: 60 },
        },
        audio: false,
      },
      // 3. Exact facingMode with sensor's native default resolution (vital for front cameras)
      {
        video: {
          facingMode: { exact: facingMode },
        },
        audio: micEnabled,
      },
      {
        video: {
          facingMode: { exact: facingMode },
        },
        audio: false,
      },
    ];

    // 4. Explicit deviceId fallback if enumerateDevices found the opposite lens
    if (matchedDeviceId) {
      attempts.push(
        {
          video: {
            deviceId: { exact: matchedDeviceId },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: micEnabled,
        },
        {
          video: {
            deviceId: { exact: matchedDeviceId },
          },
          audio: false,
        }
      );
    }

    // 5. Soft facingMode + universal fallback
    attempts.push(
      {
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: micEnabled,
      },
      {
        video: { facingMode: { ideal: facingMode } },
        audio: false,
      },
      {
        video: true,
        audio: false,
      }
    );

    let stream: MediaStream | null = null;
    let lastError: unknown = null;

    for (const constraints of attempts) {
      if (reqId !== startRequestIdRef.current) return;
      try {
        stream = await navigator.mediaDevices.getUserMedia(constraints);
        break;
      } catch (err) {
        lastError = err;
        if (
          err instanceof Error &&
          (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') &&
          !constraints.audio
        ) {
          break;
        }
      }
    }

    if (reqId !== startRequestIdRef.current) {
      if (stream) stream.getTracks().forEach((t) => t.stop());
      return;
    }

    if (!stream) {
      setCameraStatus('unavailable');
      setIsSwitchingCamera(false);
      setCameraError(formatCameraErrorMessage(lastError));
      return;
    }

    const videoTrack = stream.getVideoTracks()[0];
    activeCameraDeviceIdRef.current = videoTrack?.getSettings?.().deviceId ?? null;

    if (videoTrack && typeof videoTrack.getCapabilities === 'function') {
      try {
        const caps = videoTrack.getCapabilities() as ExtendedMediaTrackCapabilities;
        const advancedControls: Record<string, unknown> = {};
        if (caps.focusMode?.includes('continuous')) {
          advancedControls.focusMode = 'continuous';
        }
        if (caps.exposureMode?.includes('continuous')) {
          advancedControls.exposureMode = 'continuous';
        }
        if (caps.whiteBalanceMode?.includes('continuous')) {
          advancedControls.whiteBalanceMode = 'continuous';
        }
        if (Object.keys(advancedControls).length > 0) {
          await videoTrack
            .applyConstraints({ advanced: [advancedControls as MediaTrackConstraintSet] })
            .catch(() => {});
        }
      } catch {
        // Ignore unsupported advanced camera controls
      }
    }

    streamRef.current = stream;
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
      await videoRef.current.play().catch(() => {});
      if (videoRef.current.videoWidth > 0 && videoRef.current.videoHeight > 0) {
        setActiveResolution({
          width: videoRef.current.videoWidth,
          height: videoRef.current.videoHeight,
        });
      }
    }
    setCameraStatus('ready');
    setIsSwitchingCamera(false);
  }, [facingMode, micEnabled]);

  useEffect(() => {
    if (sourceMode === 'camera') {
      startCamera();
    } else if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setActiveResolution(null);
    }

    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [sourceMode, startCamera]);

  // Auto-reconnect or resume camera when returning to installed PWA from background
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && sourceMode === 'camera') {
        const track = streamRef.current?.getVideoTracks()[0];
        if (!track || track.readyState !== 'live') {
          startCamera();
        } else if (videoRef.current?.paused) {
          videoRef.current.play().catch(() => {});
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [sourceMode, startCamera]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const syncResolution = () => {
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        setActiveResolution({ width: video.videoWidth, height: video.videoHeight });
      }
    };
    video.addEventListener('loadedmetadata', syncResolution);
    video.addEventListener('resize', syncResolution);
    return () => {
      video.removeEventListener('loadedmetadata', syncResolution);
      video.removeEventListener('resize', syncResolution);
    };
  }, []);

  // Initialize single-pass GPU WebGL renderer on the live viewfinder canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const renderer = new WebGLCameraRenderer(canvas);
    if (renderer.isReady()) {
      webglRendererRef.current = renderer;
    } else {
      renderer.dispose();
      webglRendererRef.current = null;
    }
    return () => {
      renderer.dispose();
      if (webglRendererRef.current === renderer) {
        webglRendererRef.current = null;
      }
    };
  }, []);

  // Freeze-proof GPU WebGL real-time LUT, optical sharpening & zero-rerender RGB Histogram loop
  useEffect(() => {
    let cancelled = false;
    let rafId = 0;
    let lastVideoTime = -1;
    let lastRenderedConfigVersion = -1;
    let lastDrawTime = 0;
    let lastWatchdogTime = 0;

    const drawFrame = (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const cfg = renderConfigRef.current;
      const activeLut = getLutById(cfg.lutId);

      // Lightweight watchdog: if mobile camera video pauses transiently while track is still live, auto-resume
      if (cfg.sourceMode === 'camera' && now - lastWatchdogTime > 1000) {
        lastWatchdogTime = now;
        const vid = videoRef.current;
        const track = streamRef.current?.getVideoTracks()[0];
        if (vid && vid.paused && track && track.readyState === 'live') {
          vid.play().catch(() => {});
        }
      }

      let source: HTMLVideoElement | HTMLImageElement | null = null;
      let sw = 0;
      let sh = 0;
      let animateMotion = false;

      if (cfg.sourceMode === 'camera' && videoRef.current && videoRef.current.readyState >= 2) {
        source = videoRef.current;
        sw = videoRef.current.videoWidth;
        sh = videoRef.current.videoHeight;

        // CRITICAL: Deduplicate identical camera frames EVEN WHILE RECORDING so 120Hz phones
        // never choke MediaRecorder with 4x redundant GPU draws per sensor frame!
        const vt = videoRef.current.currentTime;
        const configChanged = configVersionRef.current !== lastRenderedConfigVersion;
        if (!configChanged && vt === lastVideoTime && now - lastDrawTime < 42) {
          return;
        }
        lastVideoTime = vt;
      } else if (cfg.sourceMode === 'upload' && uploadedImageRef.current?.complete) {
        source = uploadedImageRef.current;
        sw = uploadedImageRef.current.naturalWidth;
        sh = uploadedImageRef.current.naturalHeight;
        if (
          !cfg.isRecording &&
          configVersionRef.current === lastRenderedConfigVersion &&
          now - lastDrawTime < 200
        ) {
          return;
        }
      } else if (cfg.sourceMode === 'sample' && sampleImageRef.current?.complete) {
        source = sampleImageRef.current;
        sw = sampleImageRef.current.naturalWidth;
        sh = sampleImageRef.current.naturalHeight;
        animateMotion = true;
      }

      lastRenderedConfigVersion = configVersionRef.current;
      lastDrawTime = now;

      const glRenderer = webglRendererRef.current;
      const useWebGL = Boolean(glRenderer && glRenderer.isReady());

      if (source && sw > 0 && sh > 0) {
        if (!cfg.isRecording) {
          // GPU WebGL handles Full HD 1080p (< 1ms/frame) effortlessly for razor-sharp preview & video
          const previewMaxEdge = useWebGL ? 1920 : 1280;
          const targetDims = getCanvasDimensions(cfg.aspectRatio, sw, sh, previewMaxEdge);
          if (canvas.width !== targetDims.width || canvas.height !== targetDims.height) {
            canvas.width = targetDims.width;
            canvas.height = targetDims.height;
          }
          if (
            canvasDimsRef.current.width !== canvas.width ||
            canvasDimsRef.current.height !== canvas.height
          ) {
            canvasDimsRef.current = { width: canvas.width, height: canvas.height };
            setCanvasBufferSize({ width: canvas.width, height: canvas.height });
          }
        }

        const effectiveDigitalZoom =
          cfg.sourceMode === 'camera' && cfg.usingHardwareZoom ? 1 : cfg.zoom;

        const useEis =
          cfg.sourceMode === 'camera' && cfg.captureMode === 'video' && cfg.stabilizeEnabled;
        const gyro = useEis ? sampleOffset() : undefined;
        const stabilizeOffset = gyro ? { x: gyro.x, y: gyro.y, overscan: 1.08 } : undefined;

        const isOriginalRender = !cfg.lutEnabled || cfg.lutId === 'original';

        if (useWebGL && glRenderer) {
          glRenderer.render({
            source,
            sourceWidth: sw,
            sourceHeight: sh,
            canvasWidth: canvas.width,
            canvasHeight: canvas.height,
            mirror: cfg.sourceMode === 'camera' ? cfg.mirror : false,
            zoom: effectiveDigitalZoom,
            lut: activeLut,
            lutEnabled: cfg.lutEnabled,
            adjustments: cfg.adjustments,
            bypassEffects: cfg.bypassHold,
            timestampMs: now,
            animateMotion,
            stabilizeOffset,
            sharpness: 0.72,
            hdrEnabled: cfg.hdrEnabled,
            originalMode: isOriginalRender,
          });
        } else {
          const ctx = canvas.getContext('2d', { alpha: false });
          if (ctx) {
            renderProcessedFrame({
              ctx,
              source,
              sourceWidth: sw,
              sourceHeight: sh,
              canvasWidth: canvas.width,
              canvasHeight: canvas.height,
              mirror: cfg.sourceMode === 'camera' ? cfg.mirror : false,
              zoom: effectiveDigitalZoom,
              lut: activeLut,
              lutEnabled: cfg.lutEnabled,
              adjustments: cfg.adjustments,
              bypassEffects: cfg.bypassHold,
              timestampMs: now,
              animateMotion,
              stabilizeOffset,
              previewMode: !cfg.isRecording,
              hdrEnabled: cfg.hdrEnabled,
              originalMode: isOriginalRender,
            });
          }
        }

        // Update live RGB histogram ~2 times/sec imperatively (ZERO React re-renders, paused while recording)
        if (cfg.showHistogram && !cfg.isRecording && now - lastHistTimeRef.current > 500) {
          lastHistTimeRef.current = now;
          const sampled = sampleCanvasHistogram(canvas);
          if (sampled) histogramRef.current?.draw(sampled);
        }
      } else if (!useWebGL) {
        const ctx = canvas.getContext('2d', { alpha: false });
        if (ctx) {
          ctx.fillStyle = '#050506';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
      }
    };

    const onAnimFrame = (now: number) => {
      if (cancelled) return;
      drawFrame(now);
      rafId = window.requestAnimationFrame(onAnimFrame);
    };
    rafId = window.requestAnimationFrame(onAnimFrame);

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [sourceMode, cameraStatus, sampleOffset]);

  // Zero-rerender Blackmagic HH:MM:SS:FF live timecode ticker while recording
  useEffect(() => {
    if (!isRecording) {
      if (timecodeSpanRef.current) {
        timecodeSpanRef.current.textContent = formatTimecode(0, fps);
      }
      return;
    }
    if (isPaused) return;
    recordTickStartRef.current = performance.now();
    const interval = window.setInterval(() => {
      const elapsed = recordAccumMsRef.current + (performance.now() - recordTickStartRef.current);
      recordDurationRef.current = Math.max(1, Math.round(elapsed / 1000));
      if (timecodeSpanRef.current) {
        timecodeSpanRef.current.textContent = formatTimecode(elapsed, fps);
      }
    }, 80);
    return () => {
      recordAccumMsRef.current += performance.now() - recordTickStartRef.current;
      window.clearInterval(interval);
    };
  }, [isRecording, isPaused, fps]);

  const handleViewfinderTap = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (trayOpen) {
      setTrayOpen(false);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;

    setFocusPoint({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    if (focusTimerRef.current) window.clearTimeout(focusTimerRef.current);
    focusTimerRef.current = window.setTimeout(() => setFocusPoint(null), 900);

    if (sourceMode === 'camera' && streamRef.current) {
      const videoTrack = streamRef.current.getVideoTracks()[0];
      if (videoTrack && typeof videoTrack.applyConstraints === 'function') {
        const caps = (
          typeof videoTrack.getCapabilities === 'function' ? videoTrack.getCapabilities() : {}
        ) as ExtendedMediaTrackCapabilities;
        const focusConstraint: Record<string, unknown> = {
          pointsOfInterest: [
            { x: Math.min(1, Math.max(0, relX)), y: Math.min(1, Math.max(0, relY)) },
          ],
        };
        if (caps.focusMode?.includes('single-shot')) {
          focusConstraint.focusMode = 'single-shot';
        } else if (caps.focusMode?.includes('continuous')) {
          focusConstraint.focusMode = 'continuous';
        }
        videoTrack
          .applyConstraints({
            advanced: [focusConstraint as MediaTrackConstraintSet],
          })
          .catch(() => {});
      }
    }
  };

  // Full native sensor photo capture
  const executePhotoCapture = useCallback(async () => {
    const liveCanvas = canvasRef.current;
    if (!liveCanvas) return;
    if (sourceMode === 'camera' && cameraStatus !== 'ready') return;

    if (savePrefs.shutterSound) {
      playShutterSound();
    }

    setFlashActive(true);
    window.setTimeout(() => setFlashActive(false), 150);

    const cfg = renderConfigRef.current;
    const activeLut = getLutById(cfg.lutId);
    const now = Date.now();
    const effectiveDigitalZoom = cfg.sourceMode === 'camera' && cfg.usingHardwareZoom ? 1 : cfg.zoom;

    let captureBlob: Blob | null = null;
    let captureW = liveCanvas.width;
    let captureH = liveCanvas.height;

    if (sourceMode === 'camera' && streamRef.current) {
      const videoTrack = streamRef.current.getVideoTracks()[0];
      const ImageCaptureCtor = (
        window as unknown as { ImageCapture?: ImageCaptureConstructor }
      ).ImageCapture;

      if (videoTrack && ImageCaptureCtor) {
        try {
          const capturer = new ImageCaptureCtor(videoTrack);
          let photoSettings: { imageWidth?: number; imageHeight?: number } | undefined;
          if (typeof capturer.getPhotoCapabilities === 'function') {
            const photoCaps = await capturer.getPhotoCapabilities().catch(() => null);
            const maxW = photoCaps?.imageWidth?.max ?? 0;
            const maxH = photoCaps?.imageHeight?.max ?? 0;
            if (maxW > 0 && maxH > 0) {
              // Preserve exact native sensor aspect ratio when capping resolution (never squish to 4096x4096!)
              const longest = Math.max(maxW, maxH);
              const scale = longest > 4096 ? 4096 / longest : 1;
              photoSettings = {
                imageWidth: Math.round(maxW * scale),
                imageHeight: Math.round(maxH * scale),
              };
            }
          }

          const rawPhotoBlob = await capturer.takePhoto(photoSettings);
          const bitmap = await createImageBitmap(rawPhotoBlob, {
            imageOrientation: 'from-image',
          });
          try {
            const liveW = videoRef.current?.videoWidth ?? 0;
            const liveH = videoRef.current?.videoHeight ?? 0;
            const orientationMatches =
              liveW === 0 ||
              liveH === 0 ||
              (bitmap.width >= bitmap.height) === (liveW >= liveH);

            if (orientationMatches) {
              const dims = getCanvasDimensions(cfg.aspectRatio, bitmap.width, bitmap.height, 4096);
              const isOrigPhoto = !cfg.lutEnabled || cfg.lutId === 'original';
              // Try GPU WebGL first for exact WYSIWYG crystal-clear colors + optical unsharp-mask sharpness
              captureBlob = await renderPhotoBlobWebGL(
                {
                  source: bitmap,
                  sourceWidth: bitmap.width,
                  sourceHeight: bitmap.height,
                  canvasWidth: dims.width,
                  canvasHeight: dims.height,
                  mirror: cfg.mirror,
                  zoom: effectiveDigitalZoom,
                  lut: activeLut,
                  lutEnabled: cfg.lutEnabled,
                  adjustments: cfg.adjustments,
                  bypassEffects: false,
                  timestampMs: now,
                  animateMotion: false,
                  hdrEnabled: cfg.hdrEnabled,
                  originalMode: isOrigPhoto,
                },
                0.97
              );
              if (captureBlob) {
                captureW = dims.width;
                captureH = dims.height;
              } else {
                const offscreen = document.createElement('canvas');
                offscreen.width = dims.width;
                offscreen.height = dims.height;
                const octx = offscreen.getContext('2d', { alpha: false });
                if (octx) {
                  renderProcessedFrame({
                    ctx: octx,
                    source: bitmap,
                    sourceWidth: bitmap.width,
                    sourceHeight: bitmap.height,
                    canvasWidth: dims.width,
                    canvasHeight: dims.height,
                    mirror: cfg.mirror,
                    zoom: effectiveDigitalZoom,
                    lut: activeLut,
                    lutEnabled: cfg.lutEnabled,
                    adjustments: cfg.adjustments,
                    bypassEffects: false,
                    timestampMs: now,
                    animateMotion: false,
                    hdrEnabled: cfg.hdrEnabled,
                    originalMode: isOrigPhoto,
                  });
                  captureBlob = await new Promise<Blob | null>((resolve) =>
                    offscreen.toBlob((b) => resolve(b), 'image/jpeg', 0.97)
                  );
                  captureW = dims.width;
                  captureH = dims.height;
                }
              }
            }
          } finally {
            bitmap.close();
          }
        } catch {
          // Fall back to full native live video frame below
        }
      }
    }

    if (!captureBlob) {
      let src: HTMLVideoElement | HTMLImageElement | null = null;
      let sw = 0;
      let sh = 0;

      if (sourceMode === 'camera' && videoRef.current && videoRef.current.readyState >= 2) {
        src = videoRef.current;
        sw = videoRef.current.videoWidth;
        sh = videoRef.current.videoHeight;
      } else if (sourceMode === 'upload' && uploadedImageRef.current?.complete) {
        src = uploadedImageRef.current;
        sw = uploadedImageRef.current.naturalWidth;
        sh = uploadedImageRef.current.naturalHeight;
      }

      if (src && sw > 0 && sh > 0) {
        const dims = getCanvasDimensions(cfg.aspectRatio, sw, sh, 4096);
        const isOrigPhoto = !cfg.lutEnabled || cfg.lutId === 'original';
        captureBlob = await renderPhotoBlobWebGL(
          {
            source: src,
            sourceWidth: sw,
            sourceHeight: sh,
            canvasWidth: dims.width,
            canvasHeight: dims.height,
            mirror: sourceMode === 'camera' ? cfg.mirror : false,
            zoom: effectiveDigitalZoom,
            lut: activeLut,
            lutEnabled: cfg.lutEnabled,
            adjustments: cfg.adjustments,
            bypassEffects: false,
            timestampMs: now,
            animateMotion: false,
            hdrEnabled: cfg.hdrEnabled,
            originalMode: isOrigPhoto,
          },
          0.97
        );
        if (captureBlob) {
          captureW = dims.width;
          captureH = dims.height;
        } else {
          const offscreen = document.createElement('canvas');
          offscreen.width = dims.width;
          offscreen.height = dims.height;
          const octx = offscreen.getContext('2d', { alpha: false });
          if (octx) {
            renderProcessedFrame({
              ctx: octx,
              source: src,
              sourceWidth: sw,
              sourceHeight: sh,
              canvasWidth: dims.width,
              canvasHeight: dims.height,
              mirror: sourceMode === 'camera' ? cfg.mirror : false,
              zoom: effectiveDigitalZoom,
              lut: activeLut,
              lutEnabled: cfg.lutEnabled,
              adjustments: cfg.adjustments,
              bypassEffects: false,
              timestampMs: now,
              animateMotion: false,
              hdrEnabled: cfg.hdrEnabled,
              originalMode: isOrigPhoto,
            });
            captureBlob = await new Promise<Blob | null>((resolve) =>
              offscreen.toBlob((b) => resolve(b), 'image/jpeg', 0.97)
            );
            captureW = dims.width;
            captureH = dims.height;
          }
        }
      }
    }

    if (!captureBlob) {
      captureBlob = await new Promise<Blob | null>((resolve) =>
        liveCanvas.toBlob((b) => resolve(b), 'image/jpeg', 0.96)
      );
      captureW = liveCanvas.width;
      captureH = liveCanvas.height;
    }

    if (!captureBlob) return;

    const isOrigPhoto = !cfg.lutEnabled || cfg.lutId === 'original';
    const photoModeLabel = isOrigPhoto
      ? cfg.hdrEnabled
        ? 'Ảnh gốc (Không Filter) · HDR'
        : 'Ảnh gốc (Không Filter)'
      : cfg.hdrEnabled
        ? `${activeLut.code} · ${activeLut.name} + HDR`
        : `${activeLut.code} · ${activeLut.name}`;

    const stamp = new Date(now).toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const record: GalleryItemRecord = {
      id: `photo_${now}_${Math.random().toString(36).slice(2, 7)}`,
      type: 'photo',
      blob: captureBlob,
      mimeType: 'image/jpeg',
      filename: `lumina_photo_${stamp}.jpg`,
      width: captureW,
      height: captureH,
      size: captureBlob.size,
      colorModeName: photoModeLabel,
      vintageFilterName: 'Không bộ lọc',
      aspectRatio,
      createdAt: now,
    };

    await onMediaCaptured(record);
  }, [aspectRatio, cameraStatus, onMediaCaptured, savePrefs.shutterSound, sourceMode]);

  const startVideoRecording = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') return;
    if (sourceMode === 'camera' && cameraStatus !== 'ready') return;

    if (stabilizeEnabled) {
      await requestGyroPermission();
    }

    // Stop any orphaned captureStream tracks from previous clips before starting a fresh one
    if (canvasStreamRef.current) {
      canvasStreamRef.current.getTracks().forEach((t) => t.stop());
      canvasStreamRef.current = null;
    }

    // Grab a lightweight 320px thumbnail asynchronously so pressing Record never blocks or stutters
    recordStartThumbRef.current = null;
    try {
      const thumbCanvas = document.createElement('canvas');
      const thumbScale = Math.min(1, 320 / Math.max(1, canvas.width, canvas.height));
      thumbCanvas.width = Math.max(2, Math.round(canvas.width * thumbScale));
      thumbCanvas.height = Math.max(2, Math.round(canvas.height * thumbScale));
      const tctx = thumbCanvas.getContext('2d', { alpha: false });
      if (tctx) {
        tctx.drawImage(canvas, 0, 0, thumbCanvas.width, thumbCanvas.height);
        thumbCanvas.toBlob(
          (b) => {
            if (b) recordStartThumbRef.current = b;
          },
          'image/jpeg',
          0.8
        );
      }
    } catch {
      // Non-fatal thumbnail capture error
    }

    const canvasStream = canvas.captureStream(fps);
    canvasStreamRef.current = canvasStream;
    const combinedTracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

    if (sourceMode === 'camera' && micEnabled && streamRef.current) {
      streamRef.current.getAudioTracks().forEach((track) => {
        if (track.readyState === 'live') {
          combinedTracks.push(track);
        }
      });
    }

    const composedStream = new MediaStream(combinedTracks);

    // Use H.264 Level 4.0 (supports Full HD 1080p30/60 cleanly) and reliable WebM fallbacks
    // (Never use avc1.42E01E Level 3.0 which caps at 480p and freezes Android hardware encoders!)
    const preferredTypes = [
      'video/mp4;codecs=avc1.640028,mp4a.40.2',
      'video/mp4;codecs=avc1.4D4028,mp4a.40.2',
      'video/mp4;codecs=avc1',
      'video/mp4',
      'video/webm;codecs=vp8,opus',
      'video/webm;codecs=h264,opus',
      'video/webm;codecs=vp9,opus',
      'video/webm',
    ];
    const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) ?? '';
    const bitrate = 5_500_000;

    try {
      const recorder = mimeType
        ? new MediaRecorder(composedStream, { mimeType, videoBitsPerSecond: bitrate })
        : new MediaRecorder(composedStream, { videoBitsPerSecond: bitrate });

      recordedChunksRef.current = [];
      recordDurationRef.current = 0;
      recordAccumMsRef.current = 0;
      if (timecodeSpanRef.current) {
        timecodeSpanRef.current.textContent = formatTimecode(0, fps);
      }
      setIsPaused(false);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };

      recorder.onerror = () => {
        if (canvasStreamRef.current) {
          canvasStreamRef.current.getTracks().forEach((t) => t.stop());
          canvasStreamRef.current = null;
        }
        mediaRecorderRef.current = null;
        setIsRecording(false);
        setIsPaused(false);
      };

      recorder.onstop = async () => {
        if (canvasStreamRef.current) {
          canvasStreamRef.current.getTracks().forEach((t) => t.stop());
          canvasStreamRef.current = null;
        }

        const finalMime = recorder.mimeType || mimeType || 'video/webm';
        const videoBlob = new Blob(recordedChunksRef.current, { type: finalMime });
        recordedChunksRef.current = [];
        if (videoBlob.size === 0) return;

        const now = Date.now();
        const ext = finalMime.includes('mp4') ? 'mp4' : 'webm';
        const stamp = new Date(now).toISOString().replace(/[:.]/g, '-').slice(0, 19);
        const activeLut = getLutById(renderConfigRef.current.lutId);

        const isOrigVid =
          !renderConfigRef.current.lutEnabled || renderConfigRef.current.lutId === 'original';
        const videoModeLabel = isOrigVid
          ? renderConfigRef.current.hdrEnabled
            ? 'Ảnh gốc (Không Filter) · HDR'
            : 'Ảnh gốc (Không Filter)'
          : renderConfigRef.current.hdrEnabled
            ? `${activeLut.code} · ${activeLut.name} + HDR`
            : `${activeLut.code} · ${activeLut.name}`;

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
          colorModeName: videoModeLabel,
          vintageFilterName: 'Không bộ lọc',
          aspectRatio: renderConfigRef.current.aspectRatio,
          createdAt: now,
        };

        await onMediaCaptured(record);
      };

      mediaRecorderRef.current = recorder;
      recorder.start(1000);
      setIsRecording(true);
      if (savePrefs.shutterSound) {
        playRecordTone(true);
      }
    } catch {
      if (canvasStreamRef.current) {
        canvasStreamRef.current.getTracks().forEach((t) => t.stop());
        canvasStreamRef.current = null;
      }
      setIsRecording(false);
    }
  }, [
    cameraStatus,
    fps,
    micEnabled,
    onMediaCaptured,
    requestGyroPermission,
    savePrefs.shutterSound,
    sourceMode,
    stabilizeEnabled,
  ]);

  const stopVideoRecording = useCallback(() => {
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    }
    mediaRecorderRef.current = null;
    setIsRecording(false);
    setIsPaused(false);
    recordAccumMsRef.current = 0;
    if (timecodeSpanRef.current) {
      timecodeSpanRef.current.textContent = formatTimecode(0, fps);
    }
    if (savePrefs.shutterSound) {
      playRecordTone(false);
    }
  }, [fps, savePrefs.shutterSound]);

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
        setFrameGuide((prev) =>
          prev === 'off' ? 'thirds' : prev === 'thirds' ? 'cinema' : 'off'
        );
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [triggerPrimaryAction]);

  useEffect(() => {
    return () => {
      if (countdownTimerRef.current) window.clearInterval(countdownTimerRef.current);
      if (focusTimerRef.current) window.clearTimeout(focusTimerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      if (canvasStreamRef.current) {
        canvasStreamRef.current.getTracks().forEach((t) => t.stop());
        canvasStreamRef.current = null;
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

  const cycleLens = () => {
    const idx = LENS_STEPS.findIndex((l) => l.zoom === zoom);
    setZoom(LENS_STEPS[(idx + 1) % LENS_STEPS.length].zoom);
  };

  const cycleFps = () => {
    if (isRecording) return;
    const idx = FPS_STEPS.indexOf(fps);
    setFps(FPS_STEPS[(idx + 1) % FPS_STEPS.length]);
  };

  const cycleFrameGuide = () => {
    setFrameGuide((prev) => (prev === 'off' ? 'thirds' : prev === 'thirds' ? 'cinema' : 'off'));
  };

  const cycleTimer = () => {
    const order: TimerOption[] = [0, 3, 10];
    setTimerSec(order[(order.indexOf(timerSec) + 1) % order.length]);
  };

  const cycleAspectRatio = () => {
    const idx = ASPECT_RATIOS.findIndex((r) => r.id === aspectRatio);
    setAspectRatio(ASPECT_RATIOS[(idx + 1) % ASPECT_RATIOS.length].id);
  };

  const isOriginalMode = !lutEnabled || lutId === 'original';

  const toggleOriginalMode = () => {
    if (isOriginalMode) {
      const targetId =
        lastNonOriginalLutRef.current && lastNonOriginalLutRef.current !== 'original'
          ? lastNonOriginalLutRef.current
          : 'cinematic-v2-log';
      onSelectLut(targetId);
      onToggleLutEnabled(true);
    } else {
      onToggleLutEnabled(false);
    }
  };

  const stepLut = (delta: number) => {
    const currentId = isOriginalMode ? 'original' : lutId;
    const idx = LUT_PRESETS.findIndex((l) => l.id === currentId);
    const nextLut = LUT_PRESETS[(idx + delta + LUT_PRESETS.length) % LUT_PRESETS.length];
    onSelectLut(nextLut.id);
    if (nextLut.id === 'original') {
      onToggleLutEnabled(false);
    } else {
      onToggleLutEnabled(true);
    }
  };

  const handleFlipCamera = () => {
    if (isRecording || isSwitchingCamera) return;
    if (sourceMode !== 'camera') {
      setSourceMode('camera');
      return;
    }
    setIsSwitchingCamera(true);
    const next = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(next);
    setMirror(next === 'user');
    setZoom(1);
  };

  const handleSwitchMode = (mode: CaptureMode) => {
    if (isRecording) return;
    setCaptureMode(mode);
    if (mode === 'video' && stabilizeEnabled) {
      requestGyroPermission();
    }
  };

  const handleToggleStabilize = () => {
    const next = !stabilizeEnabled;
    setStabilizeEnabled(next);
    if (next) requestGyroPermission();
  };

  const openTrayAt = (tab: FilterTrayTab) => {
    if (trayOpen && trayTab === tab) {
      setTrayOpen(false);
    } else {
      setTrayTab(tab);
      setTrayOpen(true);
    }
  };

  // Clear any leftover orientation lock when opening the installed PWA
  useEffect(() => {
    const orientationApi = screen.orientation as ScreenOrientation & {
      unlock?: () => void;
    };
    try {
      orientationApi?.unlock?.();
    } catch {
      // Ignore unsupported unlock
    }
  }, []);

  const toggleLandscapeMode = async () => {
    const orientationApi = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
      unlock?: () => void;
    };

    const currentlyLandscape = window.innerWidth > window.innerHeight;

    if (currentlyLandscape || isLandscapeLocked) {
      try {
        orientationApi?.unlock?.();
      } catch {
        // Ignore unlock errors
      }
      if (document.fullscreenElement) {
        try {
          await document.exitFullscreen?.();
        } catch {
          // Ignore exit fullscreen errors
        }
      }
      setIsLandscapeLocked(false);
      return;
    }

    // 1. In installed Android PWAs (standalone), screen.orientation.lock('landscape') often works directly without fullscreen
    let locked = false;
    if (typeof orientationApi?.lock === 'function') {
      try {
        await orientationApi.lock('landscape');
        locked = true;
      } catch {
        // Needs fullscreen first in regular browser tab
      }
    }

    // 2. Request fullscreen independently, then retry orientation lock
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      try {
        await document.documentElement.requestFullscreen();
      } catch {
        // Ignore fullscreen rejection in standalone/iframe
      }
    }

    if (!locked && typeof orientationApi?.lock === 'function') {
      try {
        await orientationApi.lock('landscape');
        locked = true;
      } catch {
        // Browser does not allow programmatic orientation lock
      }
    }

    if (locked) {
      setIsLandscapeLocked(true);
    } else {
      // Graceful fallback for iOS Safari / locked WebAPKs: toggle 16:9 widescreen framing
      setAspectRatio((prev) => (prev === '16:9' ? 'native' : '16:9'));
    }
  };

  // Re-sync camera sensor orientation if the phone rotates while idle and the browser stream stays sideways
  useEffect(() => {
    if (sourceMode !== 'camera' || cameraStatus !== 'ready' || isRecording) return;
    const timer = window.setTimeout(() => {
      const v = videoRef.current;
      if (!v || v.videoWidth === 0 || v.videoHeight === 0) return;
      const screenIsLand = viewportSize.width > viewportSize.height;
      const videoIsLand = v.videoWidth > v.videoHeight;
      if (screenIsLand !== videoIsLand && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) {
        startCamera();
      }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [viewportSize.width, viewportSize.height, sourceMode, cameraStatus, isRecording, startCamera]);

  const activeLut = getLutById(lutId);
  const currentLens = LENS_STEPS.find((l) => l.zoom === zoom) ?? LENS_STEPS[0];
  const currentRatioLabel = ASPECT_RATIOS.find((r) => r.id === aspectRatio)?.label ?? aspectRatio;
  const shutterSpeedText = `1/${fps * 2}`;

  // Authentic Blackmagic landscape mode when phone is held horizontally
  const isPhoneLandscape = viewportSize.width > viewportSize.height && viewportSize.height < 600;

  // Stage dimensions (full-bleed up to right rail in landscape, full viewport in portrait)
  const rightRailWidth = isPhoneLandscape ? 80 : 0;
  const stageWidth = Math.max(1, viewportSize.width - rightRailWidth);
  const stageHeight = Math.max(1, viewportSize.height);

  // Pixel-exact 1:1 square-pixel viewfinder dimensions:
  // - 'native': Math.max (proportional edge-to-edge full-bleed cover, ZERO black bars & ZERO stretching!)
  // - custom ratio ('16:9', '4:3', '3:4', '1:1'): Math.min so exact crop frame is cleanly visible
  const safeBufW = Math.max(1, canvasBufferSize.width);
  const safeBufH = Math.max(1, canvasBufferSize.height);
  const scaleFactor =
    aspectRatio === 'native'
      ? Math.max(stageWidth / safeBufW, stageHeight / safeBufH)
      : Math.min(stageWidth / safeBufW, stageHeight / safeBufH);
  const displayWidth = Math.max(1, Math.round(safeBufW * scaleFactor));
  const displayHeight = Math.max(1, Math.round(safeBufH * scaleFactor));

  return (
    <div className="fixed inset-0 w-full h-full bg-black overflow-hidden select-none">
      {/* Active 1px video element (never display:none so mobile browsers never throttle camera decoding) */}
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        className="fixed top-0 left-0 w-px h-px opacity-0 pointer-events-none"
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleUploadImage}
        className="hidden"
      />

      {/* FULL-BLEED DISTORTION-FREE LIVE VIEWFINDER (1:1 Square Pixel Cover Lock) */}
      <div
        className={`absolute top-0 bottom-0 left-0 flex items-center justify-center bg-black overflow-hidden ${
          isPhoneLandscape ? 'right-20' : 'right-0'
        }`}
      >
        <div
          className="relative shrink-0 overflow-hidden bg-black"
          style={{ width: `${displayWidth}px`, height: `${displayHeight}px` }}
        >
          <canvas
            ref={canvasRef}
            onClick={handleViewfinderTap}
            className="block w-full h-full"
          />

          {/* Tap-to-focus Blackmagic reticle */}
          {focusPoint && (
            <div
              className="pointer-events-none absolute w-16 h-16 -ml-8 -mt-8 border-2 border-blue-400 rounded-md transition-transform duration-200"
              style={{ left: focusPoint.x, top: focusPoint.y }}
            />
          )}
        </div>

        {/* Optical Frame Guides aligned cleanly over the visible full-bleed stage */}
        {frameGuide === 'thirds' && (
          <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
            <div className="border-r border-b border-white/18" />
            <div className="border-r border-b border-white/18" />
            <div className="border-b border-white/18" />
            <div className="border-r border-b border-white/18" />
            <div className="border-r border-b border-white/18" />
            <div className="border-b border-white/18" />
            <div className="border-r border-white/18" />
            <div className="border-r border-white/18" />
            <div />
          </div>
        )}

        {frameGuide === 'cinema' && (
          <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
            <div className="h-[13%] bg-black/55 border-b border-white/35" />
            <div className="h-[13%] bg-black/55 border-t border-white/35" />
          </div>
        )}
      </div>

      {/* Camera Loading / Permission Prompt */}
      {sourceMode === 'camera' && cameraStatus === 'loading' && (
        <div className="absolute inset-0 z-10 bg-black/85 flex flex-col items-center justify-center gap-3 p-6 text-center">
          <Camera className="w-9 h-9 text-blue-400" />
          <div className="text-base font-semibold text-zinc-100">
            {isSwitchingCamera
              ? facingMode === 'user'
                ? 'Đang chuyển sang Camera trước...'
                : 'Đang chuyển sang Camera sau...'
              : 'Đang khởi động camera...'}
          </div>
          <p className="text-xs text-zinc-400 max-w-xs">
            Tự động kết nối cảm biến & hệ màu LUT Blackmagic
          </p>
        </div>
      )}

      {sourceMode === 'camera' && cameraStatus === 'unavailable' && (
        <div className="absolute inset-0 z-10 bg-[#070708]/95 flex flex-col items-center justify-center gap-4 p-6 text-center">
          <div className="w-14 h-14 rounded-2xl bg-[#141418] border border-white/10 flex items-center justify-center">
            <Camera className="w-7 h-7 text-blue-400" />
          </div>
          <div className="space-y-1.5 max-w-sm">
            <h1 className="text-lg font-semibold text-zinc-100">Chưa kết nối được Camera</h1>
            <p className="text-xs text-zinc-400 leading-relaxed">{cameraError}</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={startCamera}
              className="min-h-[44px] px-5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer"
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
            Hoặc xem thử {LUT_PRESETS.length} màu LUT với ảnh mẫu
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

      {/* =====================================================================
          BLACKMAGIC CINEMA TOP TELEMETRY BAR (Adapts seamlessly in Portrait & Landscape)
         ===================================================================== */}
      <header
        className={`absolute top-0 left-0 z-20 pt-[max(env(safe-area-inset-top,0px),0px)] ${
          isPhoneLandscape
            ? 'right-20 bg-gradient-to-b from-black/42 via-black/14 to-transparent'
            : 'right-0 bg-black/45 backdrop-blur-sm border-b border-white/8'
        }`}
      >
        {/* Row 1: Authentic Blackmagic Telemetry Readouts (LENS / FPS / SHUTTER / TIMECODE / ISO / WB / LUT) */}
        <div
          className={`max-w-5xl mx-auto px-2 sm:px-4 flex items-center justify-between gap-1 sm:gap-3 ${
            isPhoneLandscape ? 'h-11' : 'h-13'
          }`}
        >
          {/* Left Cinema Parameters */}
          <div className="flex items-center gap-1 sm:gap-2.5">
            <button
              type="button"
              onClick={cycleLens}
              className="min-h-[38px] px-1.5 sm:px-2 rounded-lg hover:bg-white/10 flex flex-col items-center justify-center leading-none cursor-pointer transition-colors"
              title="Đổi tiêu cự ống kính (Zoom)"
            >
              <span className="text-[9px] font-mono text-zinc-400 tracking-wider">LENS</span>
              <span className="text-xs font-mono font-semibold tabular-nums text-white mt-0.5">
                {currentLens.focal}
              </span>
            </button>

            <button
              type="button"
              disabled={isRecording}
              onClick={cycleFps}
              className="min-h-[38px] px-1.5 sm:px-2 rounded-lg hover:bg-white/10 flex flex-col items-center justify-center leading-none cursor-pointer transition-colors disabled:opacity-45"
              title="Tốc độ khung hình (FPS)"
            >
              <span className="text-[9px] font-mono text-zinc-400 tracking-wider">FPS</span>
              <span className="text-xs font-mono font-semibold tabular-nums text-white mt-0.5">
                {fps}
              </span>
            </button>

            <div className="hidden sm:flex flex-col items-center justify-center leading-none px-2">
              <span className="text-[9px] font-mono text-zinc-400 tracking-wider">SHUTTER</span>
              <span className="text-xs font-mono font-semibold tabular-nums text-zinc-200 mt-0.5">
                {shutterSpeedText}
              </span>
            </div>
          </div>

          {/* Center Iconic Blackmagic Cinema Timecode */}
          <div className="flex flex-col items-center justify-center min-w-0 px-1">
            <div
              className={`text-sm sm:text-base font-mono font-semibold tabular-nums tracking-tight leading-none flex items-center gap-1.5 ${
                isRecording ? 'text-rose-500' : 'text-white'
              }`}
            >
              {isRecording && (
                <span
                  className={`w-2 h-2 rounded-full bg-rose-500 shrink-0 ${
                    isPaused ? '' : 'animate-pulse'
                  }`}
                />
              )}
              <span ref={timecodeSpanRef}>{formatTimecode(0, fps)}</span>
            </div>
            <div className="text-[10px] font-mono tabular-nums text-zinc-400 mt-0.5 leading-none truncate max-w-[165px] sm:max-w-xs">
              {activeResolution
                ? `${activeResolution.width}×${activeResolution.height}`
                : currentRatioLabel}
              {captureMode === 'video' && stabilizeEnabled ? ' · EIS' : ''}
              {hdrEnabled ? ' · HDR' : ''}
            </div>
          </div>

          {/* Right Cinema Parameters + HDR + Iconic Blue LUT / GỐC Toggle */}
          <div className="flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={() => openTrayAt('iso')}
              className={`min-h-[38px] px-1.5 sm:px-2 rounded-lg flex flex-col items-center justify-center leading-none cursor-pointer transition-colors ${
                trayOpen && trayTab === 'iso' ? 'bg-blue-600/30 text-blue-300' : 'hover:bg-white/10'
              }`}
              title="Chỉnh ISO / Độ sáng"
            >
              <span className="text-[9px] font-mono text-zinc-400 tracking-wider">ISO</span>
              <span className="text-xs font-mono font-semibold tabular-nums text-white mt-0.5">
                {adjustments.iso}
              </span>
            </button>

            <button
              type="button"
              onClick={() => openTrayAt('wb')}
              className={`min-h-[38px] px-1.5 sm:px-2 rounded-lg flex flex-col items-center justify-center leading-none cursor-pointer transition-colors ${
                trayOpen && trayTab === 'wb' ? 'bg-blue-600/30 text-blue-300' : 'hover:bg-white/10'
              }`}
              title="Cân bằng trắng Kelvin (WB)"
            >
              <span className="text-[9px] font-mono text-zinc-400 tracking-wider">WB</span>
              <span className="text-xs font-mono font-semibold tabular-nums text-white mt-0.5">
                {adjustments.wbKelvin}K
              </span>
            </button>

            {/* Real-Time Optical HDR Toggle */}
            <button
              type="button"
              onClick={() => setHdrEnabled((h) => !h)}
              className={`min-h-[34px] px-2 rounded-lg text-[11px] font-mono font-bold tracking-wide transition-colors cursor-pointer shrink-0 ${
                hdrEnabled
                  ? 'bg-amber-400 hover:bg-amber-300 text-zinc-950 shadow-sm shadow-amber-400/40'
                  : 'bg-white/10 hover:bg-white/18 text-zinc-300'
              }`}
              title="Bật / Tắt HDR dải tương phản động rộng"
            >
              HDR
            </button>

            {/* Iconic Blackmagic Blue LUT / Original (GỐC) Quick Toggle */}
            <button
              type="button"
              onClick={toggleOriginalMode}
              onPointerDown={() => {
                if (!isOriginalMode) setBypassHold(false);
              }}
              className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-mono font-bold tracking-wide transition-colors cursor-pointer shrink-0 ${
                !isOriginalMode
                  ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-sm shadow-blue-600/40'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950 shadow-sm shadow-emerald-500/35'
              }`}
              title="Chuyển nhanh giữa màu LUT và Ảnh Gốc không qua filter"
            >
              {!isOriginalMode ? 'LUT' : 'GỐC'}
            </button>

            {isPhoneLandscape && (
              <>
                <button
                  type="button"
                  onClick={toggleLandscapeMode}
                  className={`min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                    isLandscapeLocked
                      ? 'bg-blue-600/30 text-blue-300'
                      : 'bg-white/10 hover:bg-white/18 text-zinc-200'
                  }`}
                  title="Thoát / Khóa xoay ngang toàn màn hình"
                  aria-label="Xoay màn hình"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => openTrayAt('settings')}
                  className={`min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                    trayOpen && trayTab === 'settings'
                      ? 'bg-blue-600 text-white'
                      : 'bg-white/10 hover:bg-white/18 text-zinc-200'
                  }`}
                  aria-label="Cài đặt"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Row 2: Compact Secondary Optical Utility Strip (hidden in tight phone landscape so viewfinder stays wide) */}
        {!isPhoneLandscape && (
          <div className="max-w-5xl mx-auto px-2 sm:px-4 py-1.5 border-t border-white/8 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              <button
                type="button"
                disabled={isRecording}
                onClick={toggleLandscapeMode}
                className="min-h-[32px] px-2 rounded-md bg-blue-600/25 hover:bg-blue-600/40 text-[11px] font-medium text-blue-300 flex items-center gap-1 whitespace-nowrap cursor-pointer disabled:opacity-40"
                title="Xoay ngang toàn màn hình chuẩn Blackmagic"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>Ngang</span>
              </button>

              <button
                type="button"
                disabled={isRecording}
                onClick={cycleAspectRatio}
                className="min-h-[32px] px-2 rounded-md bg-white/6 hover:bg-white/12 text-[11px] font-mono tabular-nums text-zinc-200 whitespace-nowrap cursor-pointer disabled:opacity-40"
                title="Tỷ lệ khung hình"
              >
                {currentRatioLabel}
              </button>

              <button
                type="button"
                onClick={cycleFrameGuide}
                className={`min-h-[32px] px-2 rounded-md text-[11px] font-mono flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                  frameGuide !== 'off'
                    ? 'bg-blue-600/25 text-blue-300'
                    : 'bg-white/6 text-zinc-400 hover:text-zinc-200'
                }`}
                title="Khung căn bố cục (3×3 / 2.39:1 Điện ảnh)"
              >
                <Grid3X3 className="w-3.5 h-3.5" />
                <span>
                  {frameGuide === 'off' ? 'Lưới' : frameGuide === 'thirds' ? '3×3' : '2.39:1'}
                </span>
              </button>

              {captureMode === 'video' ? (
                <>
                  <button
                    type="button"
                    onClick={handleToggleStabilize}
                    className={`min-h-[32px] px-2 rounded-md text-[11px] font-medium flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                      stabilizeEnabled
                        ? 'bg-blue-600/25 text-blue-300'
                        : 'bg-white/6 text-zinc-400 hover:text-zinc-200'
                    }`}
                    title="Chống rung con quay điện thoại (EIS)"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>EIS</span>
                  </button>
                  <button
                    type="button"
                    disabled={isRecording}
                    onClick={() => setMicEnabled((m) => !m)}
                    className={`min-h-[32px] px-2 rounded-md flex items-center justify-center cursor-pointer transition-colors disabled:opacity-40 ${
                      micEnabled
                        ? 'bg-blue-600/25 text-blue-300'
                        : 'bg-white/6 text-zinc-400 hover:text-zinc-200'
                    }`}
                    aria-label="Bật tắt micro"
                    title="Bật tắt micro"
                  >
                    {micEnabled ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={cycleTimer}
                  className={`min-h-[32px] px-2 rounded-md text-[11px] font-mono flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                    timerSec > 0
                      ? 'bg-blue-600/25 text-blue-300'
                      : 'bg-white/6 text-zinc-400 hover:text-zinc-200'
                  }`}
                  title="Hẹn giờ chụp"
                >
                  <Timer className="w-3.5 h-3.5" />
                  <span>{timerSec > 0 ? `${timerSec}s` : 'Hẹn giờ'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowHistogram((h) => !h)}
                className={`min-h-[32px] px-2 rounded-md flex items-center justify-center cursor-pointer transition-colors ${
                  showHistogram
                    ? 'bg-blue-600/25 text-blue-300'
                    : 'bg-white/6 text-zinc-400 hover:text-zinc-200'
                }`}
                title="Hiện / Ẩn biểu đồ màu RGB Histogram"
                aria-label="Biểu đồ màu RGB"
              >
                <BarChart3 className="w-3.5 h-3.5" />
              </button>

              {sourceMode === 'camera' && (
                <button
                  type="button"
                  onClick={() => setMirror((m) => !m)}
                  className={`min-h-[32px] px-2 rounded-md hidden sm:flex items-center justify-center cursor-pointer transition-colors ${
                    mirror
                      ? 'bg-blue-600/25 text-blue-300'
                      : 'bg-white/6 text-zinc-400 hover:text-zinc-200'
                  }`}
                  title="Lật gương"
                  aria-label="Lật gương"
                >
                  <FlipHorizontal2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {!isRecording && <PWAInstallButton variant="hud" />}

              {sourceMode !== 'camera' && (
                <button
                  type="button"
                  onClick={() => setSourceMode('camera')}
                  className="min-h-[32px] px-2.5 rounded-md bg-blue-600 text-white text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                >
                  Camera
                </button>
              )}

              {sourceMode === 'sample' && (
                <button
                  type="button"
                  onClick={() => setSampleIndex((i) => (i + 1) % SAMPLE_SCENES.length)}
                  className="min-h-[32px] px-2 rounded-md bg-white/8 hover:bg-white/14 text-[11px] text-white whitespace-nowrap cursor-pointer"
                >
                  Đổi mẫu
                </button>
              )}

              <button
                type="button"
                onClick={() => openTrayAt('settings')}
                className={`min-h-[32px] min-w-[32px] px-2 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
                  trayOpen && trayTab === 'settings'
                    ? 'bg-blue-600 text-white'
                    : 'bg-white/6 hover:bg-white/12 text-zinc-200'
                }`}
                title="Cài đặt lưu trữ & tải ứng dụng"
                aria-label="Cài đặt"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </header>

      {/* =====================================================================
          LANDSCAPE BLACKMAGIC RIGHT RAIL + BOTTOM HISTOGRAM/LUT OVERLAY
         ===================================================================== */}
      {isPhoneLandscape ? (
        <>
          {/* Right Vertical Blackmagic Cinema Control Rail */}
          <aside className="absolute top-0 right-0 bottom-0 z-20 w-20 bg-[#09090C]/72 backdrop-blur-md border-l border-white/10 py-2.5 px-2 flex flex-col items-center justify-between">
            {/* Top: Flip Camera + Mode Toggle */}
            <div className="flex flex-col items-center gap-2">
              <button
                type="button"
                disabled={isRecording || isSwitchingCamera}
                onClick={handleFlipCamera}
                className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/18 text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40"
                title="Đổi camera trước / sau"
                aria-label="Đổi camera trước / sau"
              >
                <SwitchCamera className={`w-4 h-4 ${isSwitchingCamera ? 'animate-spin' : ''}`} />
              </button>

              <button
                type="button"
                disabled={isRecording}
                onClick={() => handleSwitchMode(captureMode === 'video' ? 'photo' : 'video')}
                className={`min-h-[28px] px-2 rounded-md text-[10px] font-mono font-bold tracking-wider cursor-pointer disabled:opacity-40 ${
                  captureMode === 'video'
                    ? 'bg-rose-600/25 text-rose-400 border border-rose-500/40'
                    : 'bg-blue-600/25 text-blue-300 border border-blue-500/40'
                }`}
              >
                {captureMode === 'video' ? 'VID' : 'PHO'}
              </button>
            </div>

            {/* Center: Iconic Blackmagic Red Record / White Shutter Button */}
            <div className="flex flex-col items-center gap-2">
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
                className="w-14 h-14 rounded-full border-[3px] border-zinc-200 p-1 flex items-center justify-center active:scale-95 transition-transform cursor-pointer shadow-2xl"
              >
                {captureMode === 'photo' ? (
                  <span className="w-full h-full rounded-full bg-white block" />
                ) : isRecording ? (
                  <span className="w-5 h-5 rounded-sm bg-rose-600 block" />
                ) : (
                  <span className="w-full h-full rounded-full bg-rose-600 block" />
                )}
              </button>

              {isRecording && (
                <button
                  type="button"
                  onClick={togglePauseRecording}
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
                  aria-label={isPaused ? 'Tiếp tục quay' : 'Tạm dừng quay'}
                >
                  {isPaused ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5" />}
                </button>
              )}
            </div>

            {/* Bottom: 30 LUT Drawer + Gallery Thumbnail */}
            <div className="flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={() => openTrayAt('lut')}
                className={`min-h-[30px] px-2 rounded-lg text-[10px] font-mono font-bold flex items-center gap-1 cursor-pointer ${
                  trayOpen && trayTab === 'lut'
                    ? 'bg-blue-600 text-white'
                    : 'bg-white/10 text-zinc-200'
                }`}
              >
                <Layers className="w-3 h-3" />
                <span>LUT</span>
              </button>

              <button
                type="button"
                onClick={onOpenGallery}
                className="relative w-10 h-10 rounded-lg overflow-hidden bg-zinc-900 border border-white/20 flex items-center justify-center cursor-pointer"
                aria-label="Mở thư viện"
              >
                {latestItem ? (
                  <img
                    src={latestItem.thumbnailUrl}
                    alt={latestItem.filename}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <ImageIcon className="w-4 h-4 text-zinc-400" />
                )}
              </button>
            </div>
          </aside>

          {/* Authentic Blackmagic Right-Edge Translucent Vertical LUT Wheel in Landscape */}
          {trayOpen && trayTab === 'lut' && (
            <div className="absolute top-0 bottom-0 right-20 z-20 w-56 sm:w-64 bg-gradient-to-l from-black/62 via-black/32 to-transparent flex flex-col">
              {/* Iconic Top Blue ON / GỐC Block */}
              <div className="pt-11 px-2.5 pb-2 flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={toggleOriginalMode}
                  className={`min-h-[34px] px-3.5 rounded-lg text-xs font-mono font-bold tracking-wide transition-colors cursor-pointer ${
                    !isOriginalMode
                      ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-md shadow-blue-600/40'
                      : 'bg-emerald-500 text-zinc-950 shadow-md shadow-emerald-500/35'
                  }`}
                >
                  {!isOriginalMode ? 'LUT ON' : 'ẢNH GỐC'}
                </button>
                <button
                  type="button"
                  onClick={() => setTrayOpen(false)}
                  className="min-h-[34px] px-2.5 rounded-lg bg-black/65 hover:bg-black/85 border border-white/15 text-[11px] text-zinc-200 cursor-pointer"
                >
                  Đóng
                </button>
              </div>

              {/* Vertical Scrollable LUT + Original Strip */}
              <div className="flex-1 overflow-y-auto px-2.5 py-1 space-y-1 no-scrollbar">
                {LUT_PRESETS.map((lut) => {
                  const selected =
                    lut.id === 'original' ? isOriginalMode : !isOriginalMode && lutId === lut.id;
                  return (
                    <button
                      key={lut.id}
                      type="button"
                      onClick={() => {
                        if (lut.id === 'original') {
                          onSelectLut('original');
                          onToggleLutEnabled(false);
                        } else {
                          onSelectLut(lut.id);
                          onToggleLutEnabled(true);
                        }
                      }}
                      className={`w-full min-h-[36px] px-2.5 py-1.5 rounded-lg flex items-center justify-end gap-2 text-right transition-all cursor-pointer ${
                        selected
                          ? lut.id === 'original'
                            ? 'bg-emerald-950/85 text-white border border-emerald-400/80 shadow-lg'
                            : 'bg-black/85 text-white border border-blue-400/80 shadow-lg'
                          : 'text-zinc-300/90 hover:text-white hover:bg-black/45 border border-transparent'
                      }`}
                    >
                      <span className="text-[11px] font-medium truncate">
                        {lut.code} · {lut.name}
                      </span>
                      <span
                        className="w-4 h-4 rounded-sm shrink-0 border border-white/25"
                        style={{
                          background: `linear-gradient(135deg, ${lut.swatch[0]}, ${lut.swatch[1]}, ${lut.swatch[2]})`,
                        }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Landscape Bottom Overlay (Histogram + Quick LUT Switcher OR Non-LUT Settings/ISO/WB Tray) */}
          <div className="absolute left-3 right-24 bottom-2.5 z-20 pointer-events-none">
            <div className="pointer-events-auto">
              {trayOpen && trayTab !== 'lut' ? (
                <FilterControlPanel
                  activeTab={trayTab}
                  onChangeTab={setTrayTab}
                  onClose={() => setTrayOpen(false)}
                  lutId={lutId}
                  lutEnabled={lutEnabled}
                  onSelectLut={onSelectLut}
                  onToggleLutEnabled={onToggleLutEnabled}
                  adjustments={adjustments}
                  onChangeAdjustments={onChangeAdjustments}
                  savePrefs={savePrefs}
                  onChangeSavePrefs={onChangeSavePrefs}
                  galleryCount={galleryCount}
                  galleryTotalBytes={galleryTotalBytes}
                />
              ) : (
                <div className="flex items-end justify-between gap-2">
                  {showHistogram ? <LiveHistogram ref={histogramRef} /> : <div />}

                  {!trayOpen && (
                    <div className="flex items-center gap-1 p-1 rounded-xl bg-black/60 backdrop-blur-md border border-white/12 max-w-[65%]">
                      <button
                        type="button"
                        onClick={() => stepLut(-1)}
                        className="min-h-[32px] min-w-[30px] rounded-lg hover:bg-white/12 text-zinc-300 flex items-center justify-center cursor-pointer shrink-0"
                        aria-label="LUT trước"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openTrayAt('lut')}
                        className="min-h-[32px] px-2 rounded-lg hover:bg-white/10 flex items-center gap-2 min-w-0 cursor-pointer"
                      >
                        <div className="flex flex-col w-1.5 h-4 rounded-xs overflow-hidden shrink-0">
                          <span className="flex-1" style={{ backgroundColor: isOriginalMode ? '#F4F4F5' : activeLut.swatch[0] }} />
                          <span className="flex-1" style={{ backgroundColor: isOriginalMode ? '#A1A1AA' : activeLut.swatch[1] }} />
                          <span className="flex-1" style={{ backgroundColor: isOriginalMode ? '#27272A' : activeLut.swatch[2] }} />
                        </div>
                        <span className="text-[11px] font-semibold text-white truncate">
                          {isOriginalMode
                            ? '00 · Ảnh Gốc (Không Filter)'
                            : `${activeLut.code} · ${activeLut.name}`}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => stepLut(1)}
                        className="min-h-[32px] min-w-[30px] rounded-lg hover:bg-white/12 text-zinc-300 flex items-center justify-center cursor-pointer shrink-0"
                        aria-label="LUT tiếp theo"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </>
      ) : (
        /* =====================================================================
            PORTRAIT & DESKTOP BLACKMAGIC CINEMA BOTTOM CONTROL DECK
           ===================================================================== */
        <div className="absolute bottom-0 left-0 right-0 z-20 px-3 sm:px-5 pt-4 pb-[calc(env(safe-area-inset-bottom,0px)+28px)] sm:pb-7 bg-gradient-to-t from-black/48 via-black/14 to-transparent pointer-events-none">
          <div className="max-w-2xl mx-auto space-y-2.5 pointer-events-auto">
            {/* Live RGB Histogram + Quick Active LUT Bar (only when tray is collapsed for unobstructed framing) */}
            {!trayOpen && (
              <div className="flex items-end justify-between gap-2">
                {showHistogram ? <LiveHistogram ref={histogramRef} /> : <div />}

                {/* Blackmagic Floating Quick LUT Switcher (< 01 · Trời Xanh Rực Rỡ >) */}
                <div className="flex items-center gap-1 p-1 rounded-xl bg-black/65 backdrop-blur-md border border-white/12 max-w-[70%] sm:max-w-sm">
                  <button
                    type="button"
                    onClick={() => stepLut(-1)}
                    className="min-h-[34px] min-w-[32px] rounded-lg hover:bg-white/12 text-zinc-300 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
                    aria-label="LUT trước"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => openTrayAt('lut')}
                    className="min-h-[34px] px-2 rounded-lg hover:bg-white/10 flex items-center gap-2 min-w-0 cursor-pointer"
                    title={`Mở danh sách đầy đủ ${LUT_PRESETS.length} màu LUT`}
                  >
                    <div className="flex flex-col w-1.5 h-5 rounded-xs overflow-hidden shrink-0">
                      <span className="flex-1" style={{ backgroundColor: isOriginalMode ? '#F4F4F5' : activeLut.swatch[0] }} />
                      <span className="flex-1" style={{ backgroundColor: isOriginalMode ? '#A1A1AA' : activeLut.swatch[1] }} />
                      <span className="flex-1" style={{ backgroundColor: isOriginalMode ? '#27272A' : activeLut.swatch[2] }} />
                    </div>
                    <div className="text-left min-w-0">
                      <div className="text-[11px] font-semibold text-white truncate">
                        {isOriginalMode
                          ? '00 · Ảnh Gốc (Không Filter)'
                          : `${activeLut.code} · ${activeLut.name}`}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => stepLut(1)}
                    className="min-h-[34px] min-w-[32px] rounded-lg hover:bg-white/12 text-zinc-300 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
                    aria-label="LUT tiếp theo"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Expandable Blackmagic LUT / ISO / WB / Tune / Settings Panel */}
            {trayOpen && (
              <FilterControlPanel
                activeTab={trayTab}
                onChangeTab={setTrayTab}
                onClose={() => setTrayOpen(false)}
                lutId={lutId}
                lutEnabled={lutEnabled}
                onSelectLut={onSelectLut}
                onToggleLutEnabled={onToggleLutEnabled}
                adjustments={adjustments}
                onChangeAdjustments={onChangeAdjustments}
                savePrefs={savePrefs}
                onChangeSavePrefs={onChangeSavePrefs}
                galleryCount={galleryCount}
                galleryTotalBytes={galleryTotalBytes}
              />
            )}

            {/* Lens Steps + Quick Original / LUT / Tune Bar */}
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-0.5 p-1 rounded-xl bg-black/55 backdrop-blur-md border border-white/8">
                {LENS_STEPS.map((l) => (
                  <button
                    key={l.zoom}
                    type="button"
                    onClick={() => setZoom(l.zoom)}
                    className={`min-h-[32px] min-w-[34px] px-1.5 rounded-lg text-[11px] font-mono tabular-nums transition-colors cursor-pointer ${
                      zoom === l.zoom
                        ? 'bg-zinc-100 text-zinc-950 font-semibold'
                        : 'text-zinc-300 hover:text-white'
                    }`}
                  >
                    {l.zoom}×
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 p-1 rounded-xl bg-black/55 backdrop-blur-md border border-white/8">
                <button
                  type="button"
                  onClick={toggleOriginalMode}
                  className={`min-h-[32px] px-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    isOriginalMode
                      ? 'bg-emerald-500 text-zinc-950'
                      : 'text-zinc-200 hover:bg-white/10'
                  }`}
                  title="Chụp / quay hình gốc không qua filter"
                >
                  Ảnh gốc
                </button>
                <button
                  type="button"
                  onClick={() => openTrayAt('lut')}
                  className={`min-h-[32px] px-2 rounded-lg text-xs font-semibold flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
                    trayOpen && trayTab === 'lut'
                      ? 'bg-blue-600 text-white'
                      : 'text-zinc-100 hover:bg-white/10'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>LUT</span>
                </button>
                <button
                  type="button"
                  onClick={() => openTrayAt('tune')}
                  className={`min-h-[32px] px-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    trayOpen && trayTab === 'tune'
                      ? 'bg-blue-600 text-white'
                      : 'text-zinc-200 hover:bg-white/10'
                  }`}
                >
                  Chỉnh
                </button>
              </div>
            </div>

            {/* VIDEO / PHOTO Cinema Mode Switch */}
            <div className="flex items-center justify-center gap-7">
              <button
                type="button"
                disabled={isRecording}
                onClick={() => handleSwitchMode('video')}
                className={`min-h-[30px] px-2 text-xs font-mono font-semibold tracking-wider transition-colors cursor-pointer disabled:opacity-40 relative ${
                  captureMode === 'video' ? 'text-rose-400' : 'text-zinc-400 hover:text-white'
                }`}
              >
                VIDEO
                {captureMode === 'video' && (
                  <span className="absolute left-1 right-1 bottom-0 h-[2px] bg-rose-500 rounded-full" />
                )}
              </button>
              <button
                type="button"
                disabled={isRecording}
                onClick={() => handleSwitchMode('photo')}
                className={`min-h-[30px] px-2 text-xs font-mono font-semibold tracking-wider transition-colors cursor-pointer disabled:opacity-40 relative ${
                  captureMode === 'photo' ? 'text-blue-400' : 'text-zinc-400 hover:text-white'
                }`}
              >
                PHOTO
                {captureMode === 'photo' && (
                  <span className="absolute left-1 right-1 bottom-0 h-[2px] bg-blue-500 rounded-full" />
                )}
              </button>
            </div>

            {/* Iconic 3-Column Blackmagic Shutter / Record Bar */}
            <div className="grid grid-cols-3 items-center pt-0.5">
              {/* Left: Media Clips / Gallery Thumbnail */}
              <div className="flex items-center justify-start gap-2.5">
                <button
                  type="button"
                  onClick={onOpenGallery}
                  className="relative w-12 h-12 rounded-xl overflow-hidden bg-zinc-900/90 border border-white/20 hover:border-blue-400 transition-colors flex items-center justify-center shrink-0 cursor-pointer shadow-lg"
                  title="Mở thư viện Media Clips"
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
                  <span className="text-[11px] font-mono tabular-nums text-zinc-400">
                    {galleryCount} clips
                  </span>
                </button>
              </div>

              {/* Center: Iconic Blackmagic Red Record / White Shutter Button */}
              <div className="flex items-center justify-center gap-3">
                {isRecording && (
                  <button
                    type="button"
                    onClick={togglePauseRecording}
                    className="w-11 h-11 rounded-full bg-black/70 hover:bg-black/90 border border-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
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
                  className="w-[70px] h-[70px] rounded-full border-[3.5px] border-zinc-200 p-1.5 flex items-center justify-center active:scale-95 transition-transform cursor-pointer shadow-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-500"
                >
                  {captureMode === 'photo' ? (
                    <span className="w-full h-full rounded-full bg-white hover:bg-zinc-100 block transition-colors" />
                  ) : isRecording ? (
                    <span className="w-6 h-6 rounded-md bg-rose-600 flex items-center justify-center">
                      <Square className="w-3.5 h-3.5 text-rose-600 fill-rose-600" />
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
                  disabled={isRecording || isSwitchingCamera}
                  onClick={handleFlipCamera}
                  className="w-12 h-12 rounded-full bg-black/60 hover:bg-black/80 backdrop-blur-md border border-white/18 text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40"
                  title="Đổi camera trước / sau"
                  aria-label="Đổi camera trước / sau"
                >
                  <SwitchCamera className={`w-5 h-5 ${isSwitchingCamera ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
