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
  ShieldCheck,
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
import { useGyroStabilizer } from '../hooks/useGyroStabilizer';
import { FilterControlPanel, FilterTrayTab } from './FilterControlPanel';
import { PWAInstallButton } from './PWAInstallButton';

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

const ZOOM_LEVELS = [1, 1.5, 2, 3];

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

  // Default to rear main camera on phones, front camera on laptops/desktops
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>(() => {
    if (typeof window !== 'undefined' && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) {
      return 'environment';
    }
    return 'user';
  });

  // Default to 'native' to match phone camera sensor without wasteful cropping
  const [aspectRatio, setAspectRatio] = useState<AspectRatioId>('native');
  const [zoom, setZoom] = useState<number>(1);
  const [usingHardwareZoom, setUsingHardwareZoom] = useState<boolean>(false);
  const [stabilizeEnabled, setStabilizeEnabled] = useState<boolean>(true);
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

  const [trayOpen, setTrayOpen] = useState<boolean>(false);
  const [trayTab, setTrayTab] = useState<FilterTrayTab>('vintage');

  const [cameraStatus, setCameraStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [activeResolution, setActiveResolution] = useState<{ width: number; height: number } | null>(
    null
  );
  const [focusPoint, setFocusPoint] = useState<{ x: number; y: number } | null>(null);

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
  const startRequestIdRef = useRef<number>(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordStartThumbRef = useRef<Blob | null>(null);
  const recordDurationRef = useRef<number>(0);
  const countdownTimerRef = useRef<number | null>(null);
  const focusTimerRef = useRef<number | null>(null);

  // Real-time phone IMU gyroscope stabilization (active during video mode)
  const { requestGyroPermission, sampleOffset } = useGyroStabilizer(
    captureMode === 'video' && stabilizeEnabled && sourceMode === 'camera',
    facingMode === 'user'
  );

  const renderConfigRef = useRef({
    colorModeId,
    vintageFilterId,
    adjustments,
    aspectRatio,
    mirror,
    zoom,
    usingHardwareZoom,
    bypassEffects,
    sourceMode,
    captureMode,
    stabilizeEnabled,
    isRecording,
  });

  useEffect(() => {
    renderConfigRef.current = {
      colorModeId,
      vintageFilterId,
      adjustments,
      aspectRatio,
      mirror,
      zoom,
      usingHardwareZoom,
      bypassEffects,
      sourceMode,
      captureMode,
      stabilizeEnabled,
      isRecording,
    };
  }, [
    colorModeId,
    vintageFilterId,
    adjustments,
    aspectRatio,
    mirror,
    zoom,
    usingHardwareZoom,
    bypassEffects,
    sourceMode,
    captureMode,
    stabilizeEnabled,
    isRecording,
  ]);

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = SAMPLE_SCENES[sampleIndex].src;
    img.onload = () => {
      sampleImageRef.current = img;
    };
  }, [sampleIndex]);

  // Apply native hardware/optical zoom on the phone camera track whenever supported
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

  // Resilient multi-stage camera opener designed for Android Camera2 HAL + iOS Safari
  const startCamera = useCallback(async () => {
    const reqId = ++startRequestIdRef.current;

    // Release existing tracks first and give Android Camera2 HAL a brief moment to unlock hardware
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      await new Promise((r) => window.setTimeout(r, 140));
    }
    if (reqId !== startRequestIdRef.current) return;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraStatus('unavailable');
      setCameraError('Trình duyệt không hỗ trợ camera trực tiếp hoặc chưa chạy qua kết nối HTTPS.');
      return;
    }

    setCameraStatus('loading');
    setCameraError(null);
    setActiveResolution(null);

    // Progressive fallback chain so Samsung/Pixel/Xiaomi/iPhone ALWAYS connect reliably:
    // 1) Full HD 1080p + requested facingMode (activates phone hardware OIS/EIS smoothly)
    // 2) Full HD 1080p video-only (in case mic permission was denied)
    // 3) Basic facingMode video-only (if device rejects 1080p constraints)
    // 4) Universal bare `{ video: true }` fallback
    const attempts: MediaStreamConstraints[] = [
      {
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: micEnabled,
      },
      {
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      },
      {
        video: { facingMode },
        audio: false,
      },
      {
        video: true,
        audio: false,
      },
    ];

    let stream: MediaStream | null = null;
    let lastError: unknown = null;

    for (const constraints of attempts) {
      if (reqId !== startRequestIdRef.current) return;
      try {
        stream = await navigator.mediaDevices.getUserMedia(constraints);
        break;
      } catch (err) {
        lastError = err;
        // If user explicitly denied camera permission, stop immediately without spamming prompts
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
      setCameraError(formatCameraErrorMessage(lastError));
      return;
    }

    // Safely enable continuous autofocus / exposure / white balance without ever risking track failure
    const videoTrack = stream.getVideoTracks()[0];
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

  // Automatically reconnect camera when returning to the installed PWA from background/lock screen
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && sourceMode === 'camera') {
        const track = streamRef.current?.getVideoTracks()[0];
        if (!track || track.readyState !== 'live') {
          startCamera();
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

  // Frame-synced real-time rendering loop: uses requestVideoFrameCallback on live phone camera
  // so every frame is drawn exactly 1:1 with the sensor (eliminating stutter & duplicate-frame judder)
  useEffect(() => {
    let cancelled = false;
    let rafId = 0;
    let vfcId = 0;

    const drawFrame = (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;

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
        if (!cfg.isRecording) {
          const previewMaxEdge = cfg.captureMode === 'video' ? 1920 : 2560;
          const targetDims = getCanvasDimensions(cfg.aspectRatio, sw, sh, previewMaxEdge);
          if (canvas.width !== targetDims.width || canvas.height !== targetDims.height) {
            canvas.width = targetDims.width;
            canvas.height = targetDims.height;
          }
        }

        const effectiveDigitalZoom =
          cfg.sourceMode === 'camera' && cfg.usingHardwareZoom ? 1 : cfg.zoom;

        const useEis =
          cfg.sourceMode === 'camera' && cfg.captureMode === 'video' && cfg.stabilizeEnabled;
        const gyro = useEis ? sampleOffset() : undefined;

        renderProcessedFrame({
          ctx,
          source,
          sourceWidth: sw,
          sourceHeight: sh,
          canvasWidth: canvas.width,
          canvasHeight: canvas.height,
          mirror: cfg.sourceMode === 'camera' ? cfg.mirror : false,
          zoom: effectiveDigitalZoom,
          colorMode,
          vintageFilter,
          adjustments: cfg.adjustments,
          bypassEffects: cfg.bypassEffects,
          timestampMs: now,
          animateMotion,
          stabilizeOffset: gyro ? { x: gyro.x, y: gyro.y, overscan: 1.08 } : undefined,
        });
      } else {
        ctx.fillStyle = '#050506';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
    };

    const videoEl = videoRef.current;
    const canUseVfc =
      sourceMode === 'camera' &&
      cameraStatus === 'ready' &&
      videoEl !== null &&
      typeof videoEl.requestVideoFrameCallback === 'function';

    if (canUseVfc && videoEl) {
      const onVideoFrame = (now: number) => {
        if (cancelled) return;
        drawFrame(now);
        vfcId = videoEl.requestVideoFrameCallback(onVideoFrame);
      };
      vfcId = videoEl.requestVideoFrameCallback(onVideoFrame);
    } else {
      const onAnimFrame = (now: number) => {
        if (cancelled) return;
        drawFrame(now);
        rafId = window.requestAnimationFrame(onAnimFrame);
      };
      rafId = window.requestAnimationFrame(onAnimFrame);
    }

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (vfcId && videoEl && typeof videoEl.cancelVideoFrameCallback === 'function') {
        videoEl.cancelVideoFrameCallback(vfcId);
      }
    };
  }, [sourceMode, cameraStatus, sampleOffset]);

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

  // Full native sensor photo capture (uses phone hardware ImageCapture.takePhoto() for crisp full-MP stills!)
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
    const colorMode = getColorModeById(cfg.colorModeId);
    const vintageFilter = getVintageFilterById(cfg.vintageFilterId);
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
            if (photoCaps?.imageWidth?.max && photoCaps?.imageHeight?.max) {
              photoSettings = {
                imageWidth: Math.min(photoCaps.imageWidth.max, 4096),
                imageHeight: Math.min(photoCaps.imageHeight.max, 4096),
              };
            }
          }

          const rawPhotoBlob = await capturer.takePhoto(photoSettings);
          const bitmap = await createImageBitmap(rawPhotoBlob);
          try {
            const dims = getCanvasDimensions(cfg.aspectRatio, bitmap.width, bitmap.height, 4096);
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
                colorMode,
                vintageFilter,
                adjustments: cfg.adjustments,
                bypassEffects: false,
                timestampMs: now,
                animateMotion: false,
              });
              captureBlob = await new Promise<Blob | null>((resolve) =>
                offscreen.toBlob((b) => resolve(b), 'image/jpeg', 0.97)
              );
              captureW = dims.width;
              captureH = dims.height;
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
            colorMode,
            vintageFilter,
            adjustments: cfg.adjustments,
            bypassEffects: false,
            timestampMs: now,
            animateMotion: false,
          });
          captureBlob = await new Promise<Blob | null>((resolve) =>
            offscreen.toBlob((b) => resolve(b), 'image/jpeg', 0.97)
          );
          captureW = dims.width;
          captureH = dims.height;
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
      colorModeName: colorMode.name,
      vintageFilterName: vintageFilter.name,
      aspectRatio,
      createdAt: now,
    };

    await onMediaCaptured(record);
  }, [aspectRatio, cameraStatus, onMediaCaptured, savePrefs.shutterSound, sourceMode]);

  // Stabilized, hardware-accelerated mobile video recording
  const startVideoRecording = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') return;
    if (sourceMode === 'camera' && cameraStatus !== 'ready') return;

    if (stabilizeEnabled) {
      await requestGyroPermission();
    }

    recordStartThumbRef.current = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.85)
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
      'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      'video/mp4',
      'video/webm;codecs=h264,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm;codecs=vp9,opus',
      'video/webm',
    ];
    const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) ?? '';

    const bitrate = 7_500_000;

    try {
      const recorder = mimeType
        ? new MediaRecorder(composedStream, { mimeType, videoBitsPerSecond: bitrate })
        : new MediaRecorder(composedStream, { videoBitsPerSecond: bitrate });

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
      recorder.start(500);
      setIsRecording(true);
      if (savePrefs.shutterSound) {
        playRecordTone(true);
      }
    } catch {
      setIsRecording(false);
    }
  }, [
    cameraStatus,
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
      if (focusTimerRef.current) {
        window.clearTimeout(focusTimerRef.current);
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
    if (next) {
      requestGyroPermission();
    }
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
  const currentRatioLabel =
    ASPECT_RATIOS.find((r) => r.id === aspectRatio)?.label ?? aspectRatio;

  return (
    <div className="fixed inset-0 w-full h-full bg-black overflow-hidden select-none">
      {/* Hidden native camera video stream & optional file picker */}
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
          onClick={handleViewfinderTap}
          className={`w-full h-full ${aspectRatio === 'native' ? 'object-cover' : 'object-contain'}`}
        />

        {/* Tap-to-focus optical reticle */}
        {focusPoint && (
          <div
            className="pointer-events-none absolute w-16 h-16 -ml-8 -mt-8 border-2 border-amber-400 rounded-lg transition-transform duration-200"
            style={{ left: focusPoint.x, top: focusPoint.y }}
          />
        )}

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
            Tự động kết nối cảm biến & chống rung camera điện thoại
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

      {/* TOP FLOATING CAMERA HUD (safe-area aware for notch & Android status bar) */}
      <header className="absolute top-0 left-0 right-0 z-20 px-3 sm:px-5 pt-[max(env(safe-area-inset-top,12px),12px)] pb-8 bg-gradient-to-b from-black/80 via-black/40 to-transparent pointer-events-none">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-2 pointer-events-auto">
          {/* Left Quick Controls */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={isRecording}
              onClick={cycleAspectRatio}
              className="min-h-[40px] min-w-[44px] px-2.5 rounded-xl bg-black/45 hover:bg-black/65 backdrop-blur-md text-xs font-mono tabular-nums text-white transition-colors cursor-pointer disabled:opacity-40"
              title="Tỷ lệ khung hình (Gốc = toàn cảm biến camera)"
            >
              {currentRatioLabel}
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
              <>
                <button
                  type="button"
                  onClick={handleToggleStabilize}
                  className={`min-h-[40px] px-2.5 rounded-xl backdrop-blur-md flex items-center gap-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    stabilizeEnabled
                      ? 'bg-amber-400/25 text-amber-300'
                      : 'bg-black/45 hover:bg-black/65 text-white/75'
                  }`}
                  title="Chống rung điện tử theo cảm biến con quay điện thoại (EIS)"
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline">Chống rung</span>
                </button>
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
              </>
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

          {/* Center Live Status: Recording Timer OR Active Filter + Native Resolution */}
          <div className="flex flex-col items-center justify-center min-w-0 px-1 text-center">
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
              <>
                <div className="flex items-center gap-1.5 text-xs text-white/95 drop-shadow truncate max-w-[155px] sm:max-w-xs">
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
                {sourceMode === 'camera' && activeResolution && (
                  <div className="text-[10px] font-mono tabular-nums text-white/65 leading-tight mt-0.5">
                    {activeResolution.width}×{activeResolution.height}
                    {captureMode === 'video' && stabilizeEnabled ? ' · EIS' : ''}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Right Quick Actions + In-App Phone Install Button */}
          <div className="flex items-center gap-1.5">
            {!isRecording && <PWAInstallButton variant="hud" />}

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
              title="Cài đặt tự động lưu & tải app về điện thoại"
              aria-label="Cài đặt"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* BOTTOM ERGONOMIC CAMERA DECK (generous safe-area clearance above Android nav bar & iOS home indicator) */}
      <div className="absolute bottom-0 left-0 right-0 z-20 px-3 sm:px-5 pt-8 pb-[calc(env(safe-area-inset-bottom,0px)+28px)] sm:pb-7 bg-gradient-to-t from-black/95 via-black/70 to-transparent pointer-events-none">
        <div className="max-w-2xl mx-auto space-y-2.5 pointer-events-auto">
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

          {/* Quick Zoom + Color/Vintage Action Strip */}
          <div className="flex items-center justify-between gap-2">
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
              onClick={() => handleSwitchMode('photo')}
              className={`min-h-[32px] px-2 text-xs font-semibold tracking-wide transition-colors cursor-pointer disabled:opacity-40 relative ${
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
              onClick={() => handleSwitchMode('video')}
              className={`min-h-[32px] px-2 text-xs font-semibold tracking-wide transition-colors cursor-pointer disabled:opacity-40 relative ${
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
          <div className="grid grid-cols-3 items-center pt-0.5">
            {/* Left: Gallery Thumbnail Shortcut */}
            <div className="flex items-center justify-start gap-2.5">
              <button
                type="button"
                onClick={onOpenGallery}
                className="relative w-12 h-12 rounded-2xl overflow-hidden bg-zinc-900/90 border border-white/25 hover:border-amber-400 transition-colors flex items-center justify-center shrink-0 cursor-pointer shadow-lg"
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
                className="w-[70px] h-[70px] rounded-full border-[4px] border-white p-1.5 flex items-center justify-center active:scale-95 transition-transform cursor-pointer shadow-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-400"
              >
                {captureMode === 'photo' ? (
                  <span className="w-full h-full rounded-full bg-white hover:bg-zinc-100 block transition-colors" />
                ) : isRecording ? (
                  <span className="w-6 h-6 rounded-md bg-rose-500 flex items-center justify-center">
                    <Square className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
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
                className="w-12 h-12 rounded-full bg-black/55 hover:bg-black/75 backdrop-blur-md border border-white/20 text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40"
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
