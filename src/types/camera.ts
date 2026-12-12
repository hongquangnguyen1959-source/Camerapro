export type CaptureMode = 'photo' | 'video';

export type AspectRatioId = 'native' | '16:9' | '4:3' | '1:1' | '3:4';

export type FrameGuideMode = 'off' | 'thirds' | 'cinema';

export type CameraFps = 24 | 30 | 60;

export type TimerOption = 0 | 3 | 10;

export type SourceMode = 'camera' | 'sample' | 'upload';

export type LutCategory = 'all' | 'featured' | 'special' | 'film' | 'cinematic' | 'nature';

export interface LutPreset {
  id: string;
  code: string; // e.g. "01", "02" like Blackmagic LUT lists
  name: string;
  category: Exclude<LutCategory, 'all'>;
  subtitle: string;
  swatch: [string, string, string];
  saturation: number; // multiplier around 1.0
  contrast: number; // multiplier around 1.0
  brightness: number; // multiplier around 1.0
  sepia: number; // 0 to 1
  grayscale: number; // 0 to 1
  hueRotate: number; // degrees
  fade: number; // 0 to 0.35 (lifted matte blacks)
  shadowTint?: string; // CSS rgba
  shadowBlend?: GlobalCompositeOperation;
  highlightTint?: string; // CSS rgba
  highlightBlend?: GlobalCompositeOperation;
  tintColor?: string; // CSS rgba overall wash
  tintBlend?: GlobalCompositeOperation;
  grain: number; // 0 to 100
  vignette: number; // 0 to 100
  lightLeak: number; // 0 to 100
  lightLeakColor?: [string, string];
}

export interface ManualAdjustments {
  iso: number; // 50 to 1600 (400 = neutral exposure)
  wbKelvin: number; // 2800K to 8500K (5600K = neutral daylight)
  tint: number; // -50 (green) to +50 (magenta)
  saturation: number; // 0 to 200 (100 = neutral)
  contrast: number; // 50 to 160 (100 = neutral)
  grain: number; // 0 to 100 (added grain)
  vignette: number; // 0 to 100 (added vignette)
  lightLeak: number; // 0 to 100 (added light leak)
  lutIntensity: number; // 0 to 100
  dateStamp: boolean;
}

export interface SavePreferences {
  autoSaveToGallery: boolean;
  autoDownloadToDevice: boolean;
  shutterSound: boolean;
}

export interface GalleryItemRecord {
  id: string;
  type: CaptureMode;
  blob: Blob;
  thumbnailBlob?: Blob;
  mimeType: string;
  filename: string;
  width: number;
  height: number;
  size: number;
  durationSec?: number;
  colorModeName: string;
  vintageFilterName: string;
  aspectRatio: AspectRatioId;
  createdAt: number;
}

export interface GalleryItemView extends GalleryItemRecord {
  url: string;
  thumbnailUrl: string;
}

export interface SampleScene {
  id: string;
  name: string;
  location: string;
  src: string;
}

export interface HistogramData {
  r: Uint16Array;
  g: Uint16Array;
  b: Uint16Array;
  maxVal: number;
}
