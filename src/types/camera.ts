export type CaptureMode = 'photo' | 'video';

export type AspectRatioId = 'native' | '16:9' | '4:3' | '1:1' | '3:4';

export type TimerOption = 0 | 3 | 10;

export type SourceMode = 'camera' | 'sample' | 'upload';

export type ColorModeId =
  | 'natural'
  | 'vivid'
  | 'vivid-hdr'
  | 'cinematic'
  | 'golden-vivid';

export type VintageFilterId =
  | 'none'
  | 'kodak-gold'
  | 'fuji-superia'
  | 'polaroid-600'
  | 'cinestill-800t'
  | 'retro-70s'
  | 'ilford-hp5'
  | 'lomo-lca';

export interface ColorModePreset {
  id: ColorModeId;
  name: string;
  subtitle: string;
  swatch: [string, string, string];
  saturation: number; // multiplier around 1.0
  contrast: number; // multiplier around 1.0
  brightness: number; // multiplier around 1.0
  warmth: number; // -50 to +50
  highlightTint?: string; // CSS rgba
  shadowTint?: string; // CSS rgba
}

export interface VintageFilterPreset {
  id: VintageFilterId;
  name: string;
  filmCode: string;
  description: string;
  swatch: [string, string, string];
  saturation: number; // multiplier
  contrast: number; // multiplier
  brightness: number; // multiplier
  sepia: number; // 0 to 1
  grayscale: number; // 0 to 1
  hueRotate: number; // degrees
  fade: number; // 0 to 0.35 (lifted blacks)
  tintColor: string; // rgba color wash
  tintBlend: GlobalCompositeOperation;
  grain: number; // 0 to 100 default contribution
  vignette: number; // 0 to 100 default contribution
  lightLeak: number; // 0 to 100 default contribution
  lightLeakColor?: [string, string];
}

export interface ManualAdjustments {
  saturation: number; // 0 to 200 (100 = neutral)
  contrast: number; // 50 to 160 (100 = neutral)
  brightness: number; // 60 to 150 (100 = neutral)
  warmth: number; // -50 to 50 (0 = neutral)
  grain: number; // 0 to 100 (added grain)
  vignette: number; // 0 to 100 (added vignette)
  lightLeak: number; // 0 to 100 (added light leak)
  filterIntensity: number; // 0 to 100 (vintage strength)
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
