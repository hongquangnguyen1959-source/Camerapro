import {
  AspectRatioId,
  ColorModeId,
  ColorModePreset,
  ManualAdjustments,
  SampleScene,
  VintageFilterId,
  VintageFilterPreset,
} from '../types/camera';

export const SAMPLE_SCENES: SampleScene[] = [
  {
    id: 'saigon-cafe',
    name: 'Góc phố nắng chiều',
    location: 'Sài Gòn · Ánh sáng vàng',
    src: '/src/assets/images/sample_saigon_cafe_1797068304735.jpg',
  },
  {
    id: 'coastal-drive',
    name: 'Đường ven biển',
    location: 'Hoàng hôn · Màu rực rỡ',
    src: '/src/assets/images/sample_coastal_drive_1797068304830.jpg',
  },
];

export const DEFAULT_ADJUSTMENTS: ManualAdjustments = {
  saturation: 100,
  contrast: 100,
  brightness: 100,
  warmth: 0,
  grain: 0,
  vignette: 0,
  lightLeak: 0,
  filterIntensity: 100,
  dateStamp: false,
};

export const COLOR_MODES: ColorModePreset[] = [
  {
    id: 'natural',
    name: 'Tự nhiên',
    subtitle: 'Cân bằng màu trung thực',
    swatch: ['#D4D4D8', '#A1A1AA', '#52525B'],
    saturation: 1.0,
    contrast: 1.0,
    brightness: 1.0,
    warmth: 0,
  },
  {
    id: 'vivid',
    name: 'Sống động',
    subtitle: 'Màu sắc tươi tắn, sắc nét',
    swatch: ['#F59E0B', '#10B981', '#3B82F6'],
    saturation: 1.38,
    contrast: 1.1,
    brightness: 1.03,
    warmth: 6,
    highlightTint: 'rgba(255, 240, 210, 0.06)',
  },
  {
    id: 'vivid-hdr',
    name: 'Rực rỡ HDR',
    subtitle: 'Tương phản sâu, dải màu nổi bật',
    swatch: ['#EF4444', '#F59E0B', '#06B6D4'],
    saturation: 1.58,
    contrast: 1.2,
    brightness: 1.04,
    warmth: 4,
    highlightTint: 'rgba(255, 250, 240, 0.07)',
    shadowTint: 'rgba(10, 22, 42, 0.08)',
  },
  {
    id: 'cinematic',
    name: 'Điện ảnh',
    subtitle: 'Xanh lam vùng tối, cam ấm vùng sáng',
    swatch: ['#0F766E', '#1E3A5F', '#D97706'],
    saturation: 1.15,
    contrast: 1.16,
    brightness: 0.98,
    warmth: -4,
    highlightTint: 'rgba(255, 196, 120, 0.09)',
    shadowTint: 'rgba(12, 48, 66, 0.14)',
  },
  {
    id: 'golden-vivid',
    name: 'Nắng ấm rực rỡ',
    subtitle: 'Tôn da rạng rỡ, ánh nắng vàng',
    swatch: ['#FBBF24', '#F97316', '#E11D48'],
    saturation: 1.32,
    contrast: 1.08,
    brightness: 1.05,
    warmth: 18,
    highlightTint: 'rgba(255, 200, 115, 0.1)',
  },
];

export const VINTAGE_FILTERS: VintageFilterPreset[] = [
  {
    id: 'none',
    name: 'Không bộ lọc',
    filmCode: 'RAW',
    description: 'Giữ nguyên chế độ màu sắc đã chọn',
    swatch: ['#71717A', '#3F3F46', '#18181B'],
    saturation: 1.0,
    contrast: 1.0,
    brightness: 1.0,
    sepia: 0,
    grayscale: 0,
    hueRotate: 0,
    fade: 0,
    tintColor: 'rgba(0,0,0,0)',
    tintBlend: 'source-over',
    grain: 0,
    vignette: 0,
    lightLeak: 0,
  },
  {
    id: 'kodak-gold',
    name: 'Kodak Gold',
    filmCode: 'GOLD 200',
    description: 'Tông vàng hoài niệm, hạt mịn ấm áp',
    swatch: ['#F59E0B', '#D97706', '#78350F'],
    saturation: 1.12,
    contrast: 1.06,
    brightness: 1.03,
    sepia: 0.24,
    grayscale: 0,
    hueRotate: -4,
    fade: 0.08,
    tintColor: 'rgba(255, 198, 92, 0.14)',
    tintBlend: 'soft-light',
    grain: 26,
    vignette: 22,
    lightLeak: 14,
    lightLeakColor: ['rgba(255, 136, 48, 0.34)', 'rgba(255, 206, 98, 0.12)'],
  },
  {
    id: 'fuji-superia',
    name: 'Fuji Superia',
    filmCode: 'X-TRA 400',
    description: 'Vùng tối ánh xanh ngọc, màu phim Nhật',
    swatch: ['#10B981', '#0D9488', '#1E293B'],
    saturation: 1.08,
    contrast: 1.1,
    brightness: 1.01,
    sepia: 0.1,
    grayscale: 0,
    hueRotate: 6,
    fade: 0.1,
    tintColor: 'rgba(32, 168, 134, 0.13)',
    tintBlend: 'soft-light',
    grain: 32,
    vignette: 24,
    lightLeak: 0,
  },
  {
    id: 'polaroid-600',
    name: 'Polaroid 600',
    filmCode: 'INSTANT',
    description: 'Màu kem dịu, đen mờ cổ điển, nhẹ mắt',
    swatch: ['#FDE68A', '#93C5FD', '#78716C'],
    saturation: 0.88,
    contrast: 0.94,
    brightness: 1.07,
    sepia: 0.28,
    grayscale: 0,
    hueRotate: -6,
    fade: 0.2,
    tintColor: 'rgba(235, 214, 178, 0.18)',
    tintBlend: 'screen',
    grain: 22,
    vignette: 34,
    lightLeak: 12,
    lightLeakColor: ['rgba(255, 184, 110, 0.28)', 'rgba(130, 196, 224, 0.12)'],
  },
  {
    id: 'cinestill-800t',
    name: 'Cinestill 800T',
    filmCode: 'TUNGSTEN',
    description: 'Ánh xanh đêm điện ảnh, viền đỏ nhẹ',
    swatch: ['#38BDF8', '#1D4ED8', '#E11D48'],
    saturation: 1.14,
    contrast: 1.16,
    brightness: 0.96,
    sepia: 0.06,
    grayscale: 0,
    hueRotate: -10,
    fade: 0.09,
    tintColor: 'rgba(38, 118, 186, 0.18)',
    tintBlend: 'soft-light',
    grain: 38,
    vignette: 32,
    lightLeak: 24,
    lightLeakColor: ['rgba(232, 54, 68, 0.32)', 'rgba(42, 132, 210, 0.15)'],
  },
  {
    id: 'retro-70s',
    name: 'Thập niên 70',
    filmCode: '1974 SUN',
    description: 'Ánh nắng phai màu, rò sáng cạnh phim',
    swatch: ['#EA580C', '#CA8A04', '#92400E'],
    saturation: 0.96,
    contrast: 0.98,
    brightness: 1.04,
    sepia: 0.44,
    grayscale: 0,
    hueRotate: -8,
    fade: 0.18,
    tintColor: 'rgba(236, 148, 62, 0.2)',
    tintBlend: 'soft-light',
    grain: 42,
    vignette: 38,
    lightLeak: 48,
    lightLeakColor: ['rgba(255, 96, 36, 0.46)', 'rgba(255, 194, 72, 0.2)'],
  },
  {
    id: 'ilford-hp5',
    name: 'Ilford HP5',
    filmCode: 'B&W 400',
    description: 'Đen trắng tương phản cao, hạt bạc cổ điển',
    swatch: ['#F4F4F5', '#71717A', '#09090B'],
    saturation: 0.0,
    contrast: 1.28,
    brightness: 1.02,
    sepia: 0.04,
    grayscale: 1,
    hueRotate: 0,
    fade: 0.1,
    tintColor: 'rgba(220, 218, 212, 0.06)',
    tintBlend: 'soft-light',
    grain: 48,
    vignette: 36,
    lightLeak: 0,
  },
  {
    id: 'lomo-lca',
    name: 'Lomo LC-A',
    filmCode: 'CROSS PRO',
    description: 'Màu chéo rực cá tính, viền tối đậm',
    swatch: ['#EC4899', '#8B5CF6', '#14B8A6'],
    saturation: 1.34,
    contrast: 1.24,
    brightness: 1.0,
    sepia: 0.14,
    grayscale: 0,
    hueRotate: 10,
    fade: 0.06,
    tintColor: 'rgba(180, 72, 134, 0.13)',
    tintBlend: 'overlay',
    grain: 34,
    vignette: 62,
    lightLeak: 22,
    lightLeakColor: ['rgba(244, 63, 94, 0.36)', 'rgba(250, 204, 21, 0.16)'],
  },
];

export const ASPECT_RATIOS: { id: AspectRatioId; label: string; ratio: number }[] = [
  { id: 'native', label: 'Gốc', ratio: 0 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
  { id: '3:4', label: '3:4', ratio: 3 / 4 },
  { id: '1:1', label: '1:1', ratio: 1 },
];

export function getColorModeById(id: ColorModeId): ColorModePreset {
  return COLOR_MODES.find((m) => m.id === id) ?? COLOR_MODES[0];
}

export function getVintageFilterById(id: VintageFilterId): VintageFilterPreset {
  return VINTAGE_FILTERS.find((f) => f.id === id) ?? VINTAGE_FILTERS[0];
}

export function getCanvasDimensions(
  aspectRatio: AspectRatioId,
  sourceWidth = 0,
  sourceHeight = 0,
  maxEdge = 2560
): { width: number; height: number } {
  // When live camera or photo source dimensions are available, match the device's native sensor resolution
  if (sourceWidth > 0 && sourceHeight > 0) {
    let targetW = sourceWidth;
    let targetH = sourceHeight;

    if (aspectRatio !== 'native') {
      const preset = ASPECT_RATIOS.find((r) => r.id === aspectRatio);
      const targetRatio = preset?.ratio || sourceWidth / sourceHeight;
      const sourceRatio = sourceWidth / sourceHeight;

      if (sourceRatio > targetRatio) {
        targetH = sourceHeight;
        targetW = Math.round(sourceHeight * targetRatio);
      } else {
        targetW = sourceWidth;
        targetH = Math.round(sourceWidth / targetRatio);
      }
    }

    // Clamp only if sensor exceeds maxEdge while preserving exact aspect ratio
    const longest = Math.max(targetW, targetH);
    if (longest > maxEdge) {
      const scale = maxEdge / longest;
      targetW = Math.round(targetW * scale);
      targetH = Math.round(targetH * scale);
    }

    // Ensure even pixel dimensions for crisp video encoding (VP9/H.264)
    targetW = Math.max(2, targetW - (targetW % 2));
    targetH = Math.max(2, targetH - (targetH % 2));
    return { width: targetW, height: targetH };
  }

  // High-resolution fallback before stream metadata arrives
  switch (aspectRatio) {
    case '16:9':
      return { width: 1920, height: 1080 };
    case '4:3':
      return { width: 1920, height: 1440 };
    case '1:1':
      return { width: 1440, height: 1440 };
    case '3:4':
      return { width: 1440, height: 1920 };
    case 'native':
    default:
      return { width: 1920, height: 1080 };
  }
}

// Fast cached procedural film grain pattern tile (256x256)
let cachedGrainTiles: HTMLCanvasElement[] | null = null;

function getGrainTiles(): HTMLCanvasElement[] {
  if (cachedGrainTiles) return cachedGrainTiles;
  const tiles: HTMLCanvasElement[] = [];
  for (let t = 0; t < 4; t++) {
    const c = document.createElement('canvas');
    c.width = 220;
    c.height = 220;
    const ctx = c.getContext('2d');
    if (ctx) {
      const img = ctx.createImageData(c.width, c.height);
      const data = img.data;
      for (let i = 0; i < data.length; i += 4) {
        const v = Math.random() * 255;
        data[i] = v;
        data[i + 1] = v;
        data[i + 2] = v;
        data[i + 3] = 46;
      }
      ctx.putImageData(img, 0, 0);
    }
    tiles.push(c);
  }
  cachedGrainTiles = tiles;
  return tiles;
}

export interface RenderFrameParams {
  ctx: CanvasRenderingContext2D;
  source: HTMLVideoElement | HTMLImageElement | ImageBitmap;
  sourceWidth: number;
  sourceHeight: number;
  canvasWidth: number;
  canvasHeight: number;
  mirror: boolean;
  zoom: number;
  colorMode: ColorModePreset;
  vintageFilter: VintageFilterPreset;
  adjustments: ManualAdjustments;
  bypassEffects: boolean;
  timestampMs: number;
  animateMotion?: boolean;
  stabilizeOffset?: { x: number; y: number; overscan: number };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function renderProcessedFrame(params: RenderFrameParams): void {
  const {
    ctx,
    source,
    sourceWidth,
    sourceHeight,
    canvasWidth,
    canvasHeight,
    mirror,
    zoom,
    colorMode,
    vintageFilter,
    adjustments,
    bypassEffects,
    timestampMs,
    animateMotion = false,
    stabilizeOffset,
  } = params;

  if (sourceWidth === 0 || sourceHeight === 0) return;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.clearRect(0, 0, canvasWidth, canvasHeight);

  // Subtle Ken Burns gentle drift when rendering still sample scenes (makes sample videos feel alive)
  const motionZoom = animateMotion ? 1.04 + Math.sin(timestampMs * 0.00055) * 0.025 : 1;
  const eisOverscan = stabilizeOffset ? Math.max(1, stabilizeOffset.overscan) : 1;
  const effectiveZoom = Math.max(1, zoom * motionZoom * eisOverscan);

  // Center-crop source to match target canvas aspect ratio
  const targetRatio = canvasWidth / canvasHeight;
  const sourceRatio = sourceWidth / sourceHeight;

  let cropW = sourceWidth;
  let cropH = sourceHeight;

  if (sourceRatio > targetRatio) {
    cropW = sourceHeight * targetRatio;
  } else {
    cropH = sourceWidth / targetRatio;
  }

  const baseCropW = cropW / Math.max(1, zoom * motionZoom);
  const baseCropH = cropH / Math.max(1, zoom * motionZoom);

  cropW = cropW / effectiveZoom;
  cropH = cropH / effectiveZoom;

  const maxShiftX = Math.max(0, (baseCropW - cropW) / 2);
  const maxShiftY = Math.max(0, (baseCropH - cropH) / 2);

  const eisPanX = stabilizeOffset ? stabilizeOffset.x * maxShiftX : 0;
  const eisPanY = stabilizeOffset ? stabilizeOffset.y * maxShiftY : 0;

  const panX = animateMotion
    ? Math.sin(timestampMs * 0.00042) * ((sourceWidth - cropW) * 0.16)
    : eisPanX;
  const panY = animateMotion
    ? Math.cos(timestampMs * 0.00037) * ((sourceHeight - cropH) * 0.12)
    : eisPanY;

  const sx = Math.max(0, Math.min(sourceWidth - cropW, (sourceWidth - cropW) / 2 + panX));
  const sy = Math.max(0, Math.min(sourceHeight - cropH, (sourceHeight - cropH) / 2 + panY));

  const intensity = bypassEffects ? 0 : adjustments.filterIntensity / 100;

  // Build composite Canvas 2D filter
  if (!bypassEffects) {
    const vfSat = lerp(1, vintageFilter.saturation, intensity);
    const vfCon = lerp(1, vintageFilter.contrast, intensity);
    const vfBri = lerp(1, vintageFilter.brightness, intensity);
    const vfSepia = lerp(0, vintageFilter.sepia, intensity);
    const vfGray = lerp(0, vintageFilter.grayscale, intensity);
    const vfHue = lerp(0, vintageFilter.hueRotate, intensity);

    const sat = Math.max(0, colorMode.saturation * vfSat * (adjustments.saturation / 100));
    const con = Math.max(0.4, colorMode.contrast * vfCon * (adjustments.contrast / 100));
    const bri = Math.max(0.4, colorMode.brightness * vfBri * (adjustments.brightness / 100));
    const totalWarmth = colorMode.warmth + adjustments.warmth;
    const warmthSepia = totalWarmth > 0 ? Math.min(0.45, totalWarmth * 0.0045) : 0;
    const totalSepia = Math.min(1, vfSepia + warmthSepia);
    const warmthHue = totalWarmth < 0 ? totalWarmth * 0.35 : -totalWarmth * 0.12;
    const totalHue = vfHue + warmthHue;

    ctx.filter = [
      `brightness(${bri.toFixed(3)})`,
      `contrast(${con.toFixed(3)})`,
      `saturate(${sat.toFixed(3)})`,
      totalSepia > 0.005 ? `sepia(${totalSepia.toFixed(3)})` : '',
      vfGray > 0.005 ? `grayscale(${vfGray.toFixed(3)})` : '',
      Math.abs(totalHue) > 0.2 ? `hue-rotate(${totalHue.toFixed(1)}deg)` : '',
    ]
      .filter(Boolean)
      .join(' ');
  } else {
    ctx.filter = 'none';
  }

  // Draw source with optional horizontal mirror
  ctx.save();
  if (mirror) {
    ctx.translate(canvasWidth, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, sx, sy, cropW, cropH, 0, 0, canvasWidth, canvasHeight);
  ctx.restore();

  // Reset filter before tonal overlays
  ctx.filter = 'none';

  if (!bypassEffects) {
    // 1. Color mode shadow & highlight tonal casts
    if (colorMode.highlightTint) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = colorMode.highlightTint;
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);
      ctx.restore();
    }
    if (colorMode.shadowTint) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = colorMode.shadowTint;
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);
      ctx.restore();
    }

    // 2. Warmth/Coolness color temperature wash
    const totalWarmth = colorMode.warmth + adjustments.warmth;
    if (Math.abs(totalWarmth) > 2) {
      ctx.save();
      ctx.globalCompositeOperation = 'soft-light';
      if (totalWarmth > 0) {
        ctx.fillStyle = `rgba(255, 166, 68, ${Math.min(0.28, totalWarmth * 0.0045)})`;
      } else {
        ctx.fillStyle = `rgba(72, 148, 255, ${Math.min(0.28, Math.abs(totalWarmth) * 0.0045)})`;
      }
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);
      ctx.restore();
    }

    // 3. Vintage film lifted blacks (fade) & color wash
    if (vintageFilter.id !== 'none' && intensity > 0.01) {
      if (vintageFilter.fade > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighten';
        const fadeVal = Math.round(28 + vintageFilter.fade * 140);
        ctx.fillStyle = `rgba(${fadeVal}, ${Math.max(0, fadeVal - 4)}, ${Math.max(0, fadeVal - 10)}, ${(
          vintageFilter.fade * intensity
        ).toFixed(3)})`;
        ctx.fillRect(0, 0, canvasWidth, canvasHeight);
        ctx.restore();
      }

      if (vintageFilter.tintColor !== 'rgba(0,0,0,0)') {
        ctx.save();
        ctx.globalCompositeOperation = vintageFilter.tintBlend;
        ctx.globalAlpha = intensity;
        ctx.fillStyle = vintageFilter.tintColor;
        ctx.fillRect(0, 0, canvasWidth, canvasHeight);
        ctx.restore();
      }
    }

    // 4. Vintage light leak bloom
    const totalLightLeak = Math.min(100, vintageFilter.lightLeak * intensity + adjustments.lightLeak);
    if (totalLightLeak > 1) {
      const leakAlpha = totalLightLeak / 100;
      const [c1, c2] = vintageFilter.lightLeakColor ?? [
        'rgba(255, 114, 42, 0.42)',
        'rgba(255, 198, 92, 0.16)',
      ];
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = leakAlpha;

      const drift = Math.sin(timestampMs * 0.0009) * (canvasWidth * 0.03);
      const grad1 = ctx.createRadialGradient(
        canvasWidth * 0.06 + drift,
        canvasHeight * 0.15,
        canvasWidth * 0.02,
        canvasWidth * 0.1,
        canvasHeight * 0.25,
        canvasWidth * 0.58
      );
      grad1.addColorStop(0, c1);
      grad1.addColorStop(0.55, c2);
      grad1.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad1;
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);

      const grad2 = ctx.createRadialGradient(
        canvasWidth * 0.96,
        canvasHeight * 0.85,
        canvasWidth * 0.01,
        canvasWidth * 0.92,
        canvasHeight * 0.8,
        canvasWidth * 0.36
      );
      grad2.addColorStop(0, c2);
      grad2.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad2;
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);
      ctx.restore();
    }

    // 5. Film grain overlay (animated across cached noise tiles)
    const totalGrain = Math.min(100, vintageFilter.grain * intensity + adjustments.grain);
    if (totalGrain > 1) {
      const tiles = getGrainTiles();
      const tileIdx = Math.floor(timestampMs / 85) % tiles.length;
      const pattern = ctx.createPattern(tiles[tileIdx], 'repeat');
      if (pattern) {
        ctx.save();
        ctx.globalCompositeOperation = 'overlay';
        ctx.globalAlpha = Math.min(0.85, (totalGrain / 100) * 0.72);
        const jitterX = (timestampMs * 0.17) % 120;
        const jitterY = (timestampMs * 0.23) % 120;
        ctx.translate(-jitterX, -jitterY);
        ctx.fillStyle = pattern;
        ctx.fillRect(jitterX, jitterY, canvasWidth + 120, canvasHeight + 120);
        ctx.restore();
      }
    }

    // 6. Optical Vignette
    const totalVignette = Math.min(100, vintageFilter.vignette * intensity + adjustments.vignette);
    if (totalVignette > 1) {
      const vigStrength = (totalVignette / 100) * 0.78;
      const cx = canvasWidth / 2;
      const cy = canvasHeight / 2;
      const outerRadius = Math.hypot(cx, cy);
      const grad = ctx.createRadialGradient(cx, cy, outerRadius * 0.42, cx, cy, outerRadius);
      grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      grad.addColorStop(0.7, `rgba(0, 0, 0, ${(vigStrength * 0.32).toFixed(3)})`);
      grad.addColorStop(1, `rgba(0, 0, 0, ${vigStrength.toFixed(3)})`);
      ctx.save();
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);
      ctx.restore();
    }

    // 7. Authentic Quartz Film Date Stamp ('26 12 12)
    if (adjustments.dateStamp) {
      const now = new Date();
      const yy = String(now.getFullYear()).slice(-2);
      const mm = String(now.getMonth() + 1).padStart(2, '0');
      const dd = String(now.getDate()).padStart(2, '0');
      const dateStr = `'${yy} ${mm} ${dd}`;
      const fontSize = Math.max(18, Math.round(Math.min(canvasWidth, canvasHeight) * 0.036));
      const padX = Math.round(canvasWidth * 0.045);
      const padY = Math.round(canvasHeight * 0.045);

      ctx.save();
      ctx.font = `600 ${fontSize}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.shadowColor = 'rgba(255, 76, 16, 0.85)';
      ctx.shadowBlur = Math.round(fontSize * 0.45);
      ctx.fillStyle = 'rgba(255, 138, 42, 0.94)';
      ctx.fillText(dateStr, canvasWidth - padX, canvasHeight - padY);
      ctx.restore();
    }
  }

  ctx.restore();
}
