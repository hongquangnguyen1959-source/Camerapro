import {
  AspectRatioId,
  HistogramData,
  LutCategory,
  LutPreset,
  ManualAdjustments,
  SampleScene,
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
  iso: 400,
  wbKelvin: 5600,
  tint: 0,
  saturation: 100,
  contrast: 100,
  grain: 0,
  vignette: 0,
  lightLeak: 0,
  lutIntensity: 100,
  dateStamp: false,
};

export const LUT_CATEGORIES: { id: LutCategory; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'featured', label: 'Ưu tiên' },
  { id: 'special', label: 'Đặc biệt' },
  { id: 'film', label: 'Film cổ' },
  { id: 'cinematic', label: 'Cinematic' },
  { id: 'nature', label: 'Thiên nhiên' },
];

export const LUT_PRESETS: LutPreset[] = [
  // =========================================================================
  // 00 · ẢNH GỐC NGUYÊN BẢN — KHÔNG QUA FILTER MÀU
  // =========================================================================
  {
    id: 'original',
    code: '00',
    name: 'Ảnh Gốc (Không Filter)',
    category: 'featured',
    subtitle: 'Giữ nguyên 100% màu sắc tự nhiên từ cảm biến camera, không qua bộ lọc',
    swatch: ['#F4F4F5', '#A1A1AA', '#27272A'],
    saturation: 1,
    contrast: 1,
    brightness: 1,
    sepia: 0,
    grayscale: 0,
    hueRotate: 0,
    fade: 0,
    grain: 0,
    vignette: 0,
    lightLeak: 0,
  },

  // =========================================================================
  // ƯU TIÊN ĐẦU DANH SÁCH — BỘ LUT BLACKMAGIC NỔI BẬT (01 - 12)
  // Tinh chỉnh trong trẻo, sáng rõ, giữ trắng tinh khiết, KHÔNG tối viền
  // =========================================================================
  {
    id: 'cinematic-v2-log',
    code: '01',
    name: 'Cinematic Lut V2 for Log',
    category: 'featured',
    subtitle: 'Trong veo, xanh lá ngọc sâu và ánh đèn vàng rực nổi khối',
    swatch: ['#16A34A', '#F59E0B', '#EC4899'],
    saturation: 1.36,
    contrast: 1.15,
    brightness: 1.07,
    sepia: 0,
    grayscale: 0,
    hueRotate: -2,
    fade: 0,
    highlightTint: 'rgba(255, 232, 192, 0.1)',
    highlightBlend: 'soft-light',
    tintColor: 'rgba(22, 178, 134, 0.07)',
    tintBlend: 'soft-light',
    grain: 0,
    vignette: 0,
    lightLeak: 0,
  },
  {
    id: 'blue-hd',
    code: '02',
    name: 'BLUE HD',
    category: 'featured',
    subtitle: 'Bầu trời xanh coban trong vắt, mây trắng tinh, lá cây tươi rực',
    swatch: ['#1D4ED8', '#0EA5E9', '#22C55E'],
    saturation: 1.44,
    contrast: 1.14,
    brightness: 1.08,
    sepia: 0,
    grayscale: 0,
    hueRotate: -4,
    fade: 0,
    highlightTint: 'rgba(232, 248, 255, 0.12)',
    highlightBlend: 'screen',
    tintColor: 'rgba(37, 118, 245, 0.08)',
    tintBlend: 'soft-light',
    grain: 0,
    vignette: 0,
    lightLeak: 0,
  },
  {
    id: 'cinematic-v2-rec709',
    code: '03',
    name: 'Cinematic Lut V2 for rec709',
    category: 'featured',
    subtitle: 'Trong trẻo chuẩn Rec.709 tối ưu cho cảm biến điện thoại',
    swatch: ['#16A34A', '#FBBF24', '#38BDF8'],
    saturation: 1.28,
    contrast: 1.13,
    brightness: 1.07,
    sepia: 0,
    grayscale: 0,
    hueRotate: -1,
    fade: 0,
    highlightTint: 'rgba(255, 244, 224, 0.09)',
    highlightBlend: 'soft-light',
    grain: 0,
    vignette: 0,
    lightLeak: 0,
  },
  {
    id: 'cinema-teal',
    code: '04',
    name: 'Cinema Teal',
    category: 'featured',
    subtitle: 'Ánh xanh teal điện ảnh trong trẻo hòa cùng sắc cam ấm',
    swatch: ['#0F766E', '#06B6D4', '#FB923C'],
    saturation: 1.24,
    contrast: 1.14,
    brightness: 1.06,
    sepia: 0,
    grayscale: 0,
    hueRotate: 4,
    fade: 0,
    shadowTint: 'rgba(14, 132, 152, 0.12)',
    shadowBlend: 'soft-light',
    highlightTint: 'rgba(255, 212, 158, 0.1)',
    highlightBlend: 'soft-light',
    grain: 0,
    vignette: 0,
    lightLeak: 0,
  },
  {
    id: 'cinelike-d-rec709',
    code: '05',
    name: 'Cinelike D to Rec709',
    category: 'featured',
    subtitle: 'Sáng rõ trung thực, cân bằng màu tự nhiên và cực trong',
    swatch: ['#2563EB', '#16A34A', '#F59E0B'],
    saturation: 1.24,
    contrast: 1.12,
    brightness: 1.08,
    sepia: 0,
    grayscale: 0,
    hueRotate: 0,
    fade: 0,
    highlightTint: 'rgba(255, 253, 248, 0.08)',
    highlightBlend: 'screen',
    grain: 0,
    vignette: 0,
    lightLeak: 0,
  },
  {
    id: 'cream-lut',
    code: '06',
    name: 'CREAM',
    category: 'featured',
    subtitle: 'Sáng mịn tông kem sữa trong veo, hợp quán cafe & chân dung',
    swatch: ['#FEF3C7', '#FDBA74', '#E5E7EB'],
    saturation: 1.12,
    contrast: 1.05,
    brightness: 1.1,
    sepia: 0.03,
    grayscale: 0,
    hueRotate: -2,
    fade: 0,
    highlightTint: 'rgba(255, 245, 226, 0.14)',
    highlightBlend: 'screen',
    grain: 0,
    vignette: 0,
    lightLeak: 0,
  },
  {
    id: 'cine-1',
    code: '07',
    name: 'CINE1',
    category: 'featured',
    subtitle: 'Sắc nét kiểu phim rạp, trong trẻo và giàu chiều sâu màu',
    swatch: ['#38BDF8', '#D97706', '#1E293B'],
    saturation: 1.22,
    contrast: 1.15,
    brightness: 1.06,
    sepia: 0,
    grayscale: 0,
    hueRotate: -2,
    fade: 0,
    highlightTint: 'rgba(255, 232, 192, 0.1)',
    highlightBlend: 'soft-light',
    grain: 0,
    vignette: 0,
    lightLeak: 0,
  },
  {
    id: 'portrait-stunning',
    code: '08',
    name: 'Chân Dung Cực Đẹp',
    category: 'featured',
    subtitle: 'Da sáng hồng trong veo, ánh sáng mềm mại tự nhiên',
    swatch: ['#FDA4AF', '#FED7AA', '#93C5FD'],
    saturation: 1.16,
    contrast: 1.06,
    brightness: 1.09,
    sepia: 0,
    grayscale: 0,
    hueRotate: -2,
    fade: 0,
    highlightTint: 'rgba(255, 240, 236, 0.13)',
    highlightBlend: 'screen',
    grain: 0,
    vignette: 0,
    lightLeak: 0,
  },
  {
    id: 'coastal-sunset-pro',
    code: '09',
    name: 'Hoàng Hôn Du Biển',
    category: 'featured',
    subtitle: 'Nắng biển vàng cam rực rỡ hòa cùng nền nước xanh trong',
    swatch: ['#F97316', '#FACC15', '#0284C7'],
    saturation: 1.38,
    contrast: 1.12,
    brightness: 1.07,
    sepia: 0.02,
    grayscale: 0,
    hueRotate: -4,
    fade: 0,
    highlightTint: 'rgba(255, 206, 138, 0.14)',
    highlightBlend: 'soft-light',
    grain: 0,
    vignette: 0,
    lightLeak: 0,
  },
  {
    id: 'night-portrait-glow',
    code: '10',
    name: 'Chân Dung Buổi Tối',
    category: 'featured',
    subtitle: 'Sáng da rõ nét ban đêm, đèn phố vàng ấm sạch và trong',
    swatch: ['#F59E0B', '#FDE68A', '#38BDF8'],
    saturation: 1.22,
    contrast: 1.11,
    brightness: 1.1,
    sepia: 0,
    grayscale: 0,
    hueRotate: -2,
    fade: 0,
    highlightTint: 'rgba(255, 232, 186, 0.13)',
    highlightBlend: 'soft-light',
    grain: 0,
    vignette: 0,
    lightLeak: 0,
  },
  {
    id: 'old-quarter-light',
    code: '11',
    name: 'Ánh Sáng Phố Cổ',
    category: 'featured',
    subtitle: 'Nắng chiều phố cổ vàng trong, sắc nét hoài niệm',
    swatch: ['#F59E0B', '#FDE68A', '#B45309'],
    saturation: 1.24,
    contrast: 1.1,
    brightness: 1.08,
    sepia: 0.04,
    grayscale: 0,
    hueRotate: -3,
    fade: 0,
    highlightTint: 'rgba(255, 234, 188, 0.13)',
    highlightBlend: 'soft-light',
    grain: 0,
    vignette: 0,
    lightLeak: 0,
  },
  {
    id: 'night-cinema-blue',
    code: '12',
    name: 'Buổi Đêm',
    category: 'featured',
    subtitle: 'Phố đêm trong trẻo, đèn vàng nổi bật trên nền xanh sâu',
    swatch: ['#1D4ED8', '#0EA5E9', '#F59E0B'],
    saturation: 1.26,
    contrast: 1.15,
    brightness: 1.06,
    sepia: 0,
    grayscale: 0,
    hueRotate: -4,
    fade: 0,
    shadowTint: 'rgba(24, 78, 198, 0.14)',
    shadowBlend: 'soft-light',
    highlightTint: 'rgba(255, 220, 142, 0.1)',
    highlightBlend: 'screen',
    grain: 0,
    vignette: 0,
    lightLeak: 0,
  },

  // =========================================================================
  // GÓI ĐẶC BIỆT — MÀU SÁNG, TRỜI XANH, ĐƯỜNG PHỐ (13 - 17)
  // =========================================================================
  {
    id: 'sky-vivid',
    code: '13',
    name: 'Trời Xanh Rực Rỡ',
    category: 'special',
    subtitle: 'Trời xanh sâu, lá cây tươi rực chuẩn Blackmagic',
    swatch: ['#2563EB', '#10B981', '#FACC15'],
    saturation: 1.52,
    contrast: 1.14,
    brightness: 1.06,
    sepia: 0,
    grayscale: 0,
    hueRotate: -4,
    fade: 0,
    highlightTint: 'rgba(235, 248, 255, 0.09)',
    highlightBlend: 'screen',
    grain: 0,
    vignette: 0,
    lightLeak: 0,
  },
  {
    id: 'vivid-pro',
    code: '14',
    name: 'Sống Động Pro',
    category: 'special',
    subtitle: 'Màu sắc trung thực, rực rỡ và trong trẻo',
    swatch: ['#F97316', '#22C55E', '#3B82F6'],
    saturation: 1.4,
    contrast: 1.12,
    brightness: 1.06,
    sepia: 0,
    grayscale: 0,
    hueRotate: 0,
    fade: 0,
    highlightTint: 'rgba(255, 250, 240, 0.07)',
    highlightBlend: 'screen',
    grain: 0,
    vignette: 0,
    lightLeak: 0,
  },
  {
    id: 'danang-sunset',
    code: '15',
    name: 'Nắng Chiều Đà Nẵng',
    category: 'special',
    subtitle: 'Ánh nắng chiều trong veo, vàng dịu ven biển',
    swatch: ['#FB923C', '#38BDF8', '#FEF08A'],
    saturation: 1.34,
    contrast: 1.1,
    brightness: 1.06,
    sepia: 0.06,
    grayscale: 0,
    hueRotate: -4,
    fade: 0,
    highlightTint: 'rgba(255, 208, 142, 0.12)',
    highlightBlend: 'soft-light',
    grain: 0,
    vignette: 0,
    lightLeak: 0,
  },
  {
    id: 'tokyo-airy',
    code: '16',
    name: 'Trong Trẻo Nhật Bản',
    category: 'special',
    subtitle: 'Ánh sáng nhẹ, xanh dịu kiểu phim điện ảnh Nhật',
    swatch: ['#BAE6FD', '#99F6E4', '#E4E4E7'],
    saturation: 1.14,
    contrast: 1.04,
    brightness: 1.09,
    sepia: 0,
    grayscale: 0,
    hueRotate: 3,
    fade: 0.03,
    tintColor: 'rgba(198, 238, 248, 0.1)',
    tintBlend: 'soft-light',
    grain: 0,
    vignette: 0,
    lightLeak: 0,
  },
  {
    id: 'summer-emerald',
    code: '17',
    name: 'Xanh Ngọc Mùa Hè',
    category: 'special',
    subtitle: 'Tôn sắc xanh thiên nhiên, trời mây tươi mát',
    swatch: ['#06B6D4', '#10B981', '#A7F3D0'],
    saturation: 1.38,
    contrast: 1.1,
    brightness: 1.06,
    sepia: 0,
    grayscale: 0,
    hueRotate: 5,
    fade: 0,
    tintColor: 'rgba(34, 211, 238, 0.08)',
    tintBlend: 'soft-light',
    grain: 0,
    vignette: 0,
    lightLeak: 0,
  },

  // =========================================================================
  // GÓI FILM CỔ ĐIỂN — VINTAGE, QUÁN CAFE CỔ, HOÀI NIỆM (18 - 25)
  // =========================================================================
  {
    id: 'kodak-gold',
    code: '18',
    name: 'Kodak Gold 200',
    category: 'film',
    subtitle: 'Tông vàng hoài niệm, hạt phim mịn ấm áp',
    swatch: ['#F59E0B', '#D97706', '#78350F'],
    saturation: 1.2,
    contrast: 1.08,
    brightness: 1.06,
    sepia: 0.14,
    grayscale: 0,
    hueRotate: -4,
    fade: 0.03,
    tintColor: 'rgba(255, 202, 102, 0.12)',
    tintBlend: 'soft-light',
    grain: 12,
    vignette: 6,
    lightLeak: 10,
    lightLeakColor: ['rgba(255, 136, 48, 0.28)', 'rgba(255, 206, 98, 0.1)'],
  },
  {
    id: 'kodak-portra',
    code: '19',
    name: 'Kodak Portra 400',
    category: 'film',
    subtitle: 'Tôn da tự nhiên, vùng sáng kem mịn cao cấp',
    swatch: ['#FDBA74', '#E7E5E4', '#A8A29E'],
    saturation: 1.1,
    contrast: 1.05,
    brightness: 1.08,
    sepia: 0.08,
    grayscale: 0,
    hueRotate: -2,
    fade: 0.04,
    highlightTint: 'rgba(255, 228, 198, 0.12)',
    highlightBlend: 'soft-light',
    grain: 8,
    vignette: 0,
    lightLeak: 0,
  },
  {
    id: 'fuji-superia',
    code: '20',
    name: 'Fuji Superia 400',
    category: 'film',
    subtitle: 'Vùng tối ánh xanh ngọc, màu phim đường phố Nhật',
    swatch: ['#10B981', '#0D9488', '#1E293B'],
    saturation: 1.18,
    contrast: 1.1,
    brightness: 1.05,
    sepia: 0.05,
    grayscale: 0,
    hueRotate: 5,
    fade: 0.03,
    tintColor: 'rgba(32, 182, 146, 0.12)',
    tintBlend: 'soft-light',
    grain: 12,
    vignette: 6,
    lightLeak: 0,
  },
  {
    id: 'fuji-classic-chrome',
    code: '21',
    name: 'Fuji Classic Chrome',
    category: 'film',
    subtitle: 'Sắc độ trầm tinh tế, tương phản phóng sự tài liệu',
    swatch: ['#64748B', '#92400E', '#1E293B'],
    saturation: 0.92,
    contrast: 1.16,
    brightness: 1.04,
    sepia: 0.07,
    grayscale: 0,
    hueRotate: 2,
    fade: 0.03,
    tintColor: 'rgba(56, 86, 112, 0.08)',
    tintBlend: 'soft-light',
    grain: 10,
    vignette: 8,
    lightLeak: 0,
  },
  {
    id: 'vintage-cafe',
    code: '22',
    name: 'Quán Cafe Cổ',
    category: 'film',
    subtitle: 'Tông nâu gỗ trầm ấm, đậm chất quán cafe xưa',
    swatch: ['#92400E', '#B45309', '#451A03'],
    saturation: 1.0,
    contrast: 1.12,
    brightness: 1.02,
    sepia: 0.24,
    grayscale: 0,
    hueRotate: -5,
    fade: 0.06,
    tintColor: 'rgba(186, 118, 54, 0.16)',
    tintBlend: 'soft-light',
    grain: 14,
    vignette: 12,
    lightLeak: 12,
    lightLeakColor: ['rgba(232, 128, 48, 0.28)', 'rgba(250, 198, 106, 0.12)'],
  },
  {
    id: 'polaroid-600',
    code: '23',
    name: 'Polaroid 600',
    category: 'film',
    subtitle: 'Màu kem dịu, đen mờ cổ điển máy ảnh lấy liền',
    swatch: ['#FDE68A', '#93C5FD', '#78716C'],
    saturation: 0.96,
    contrast: 0.98,
    brightness: 1.08,
    sepia: 0.18,
    grayscale: 0,
    hueRotate: -5,
    fade: 0.1,
    tintColor: 'rgba(238, 220, 186, 0.14)',
    tintBlend: 'screen',
    grain: 10,
    vignette: 10,
    lightLeak: 10,
    lightLeakColor: ['rgba(255, 184, 110, 0.24)', 'rgba(130, 196, 224, 0.1)'],
  },
  {
    id: 'retro-70s',
    code: '24',
    name: 'Thập Niên 70',
    category: 'film',
    subtitle: 'Ánh nắng phai màu cổ, rò sáng cạnh phim ấm',
    swatch: ['#EA580C', '#CA8A04', '#92400E'],
    saturation: 1.04,
    contrast: 1.02,
    brightness: 1.06,
    sepia: 0.28,
    grayscale: 0,
    hueRotate: -7,
    fade: 0.09,
    tintColor: 'rgba(236, 152, 68, 0.16)',
    tintBlend: 'soft-light',
    grain: 18,
    vignette: 14,
    lightLeak: 32,
    lightLeakColor: ['rgba(255, 96, 36, 0.36)', 'rgba(255, 194, 72, 0.16)'],
  },
  {
    id: 'ilford-hp5',
    code: '25',
    name: 'Ilford HP5 B&W',
    category: 'film',
    subtitle: 'Đen trắng tương phản cao, hạt bạc 400-ISO',
    swatch: ['#F4F4F5', '#71717A', '#09090B'],
    saturation: 0,
    contrast: 1.24,
    brightness: 1.05,
    sepia: 0.02,
    grayscale: 1,
    hueRotate: 0,
    fade: 0.04,
    grain: 18,
    vignette: 10,
    lightLeak: 0,
  },

  // =========================================================================
  // GÓI CINEMATIC — ĐIỆN ẢNH, BAN ĐÊM, ĐƯỜNG PHỐ, XE CỘ (26 - 32)
  // =========================================================================
  {
    id: 'teal-orange',
    code: '26',
    name: 'Teal & Orange Pro',
    category: 'cinematic',
    subtitle: 'Chuẩn phim rạp trong trẻo: xanh lam & cam ấm nổi khối',
    swatch: ['#0D9488', '#1E3A5F', '#F97316'],
    saturation: 1.3,
    contrast: 1.15,
    brightness: 1.05,
    sepia: 0.03,
    grayscale: 0,
    hueRotate: -3,
    fade: 0,
    tintColor: 'rgba(14, 165, 196, 0.08)',
    tintBlend: 'soft-light',
    highlightTint: 'rgba(255, 186, 112, 0.1)',
    highlightBlend: 'soft-light',
    grain: 0,
    vignette: 0,
    lightLeak: 0,
  },
  {
    id: 'cinestill-800t',
    code: '27',
    name: 'Cinestill 800T',
    category: 'cinematic',
    subtitle: 'Phim đêm tungsten xanh lạnh trong nét, ánh đèn viền đỏ',
    swatch: ['#38BDF8', '#1D4ED8', '#E11D48'],
    saturation: 1.24,
    contrast: 1.14,
    brightness: 1.04,
    sepia: 0,
    grayscale: 0,
    hueRotate: -8,
    fade: 0.02,
    tintColor: 'rgba(46, 136, 212, 0.14)',
    tintBlend: 'soft-light',
    grain: 10,
    vignette: 8,
    lightLeak: 16,
    lightLeakColor: ['rgba(232, 54, 68, 0.26)', 'rgba(42, 132, 210, 0.12)'],
  },
  {
    id: 'cyber-neon',
    code: '28',
    name: 'Neon Đêm Xe Cộ',
    category: 'cinematic',
    subtitle: 'Đèn xe rực sắc tím hồng & xanh lam ban đêm sắc nét',
    swatch: ['#06B6D4', '#A855F7', '#F43F5E'],
    saturation: 1.46,
    contrast: 1.18,
    brightness: 1.04,
    sepia: 0,
    grayscale: 0,
    hueRotate: 10,
    fade: 0,
    tintColor: 'rgba(182, 72, 212, 0.1)',
    tintBlend: 'soft-light',
    grain: 6,
    vignette: 6,
    lightLeak: 12,
    lightLeakColor: ['rgba(244, 63, 94, 0.26)', 'rgba(6, 182, 212, 0.16)'],
  },
  {
    id: 'moody-dark',
    code: '29',
    name: 'Moody Dark Cinema',
    category: 'cinematic',
    subtitle: 'Tông trầm điện ảnh tinh tế, giữ vùng sáng sạch sẽ',
    swatch: ['#27272A', '#3F3F46', '#78716C'],
    saturation: 0.86,
    contrast: 1.18,
    brightness: 0.98,
    sepia: 0.04,
    grayscale: 0,
    hueRotate: 0,
    fade: 0.03,
    tintColor: 'rgba(28, 36, 48, 0.1)',
    tintBlend: 'soft-light',
    grain: 8,
    vignette: 12,
    lightLeak: 0,
  },
  {
    id: 'hongkong-cinema',
    code: '30',
    name: 'Điện Ảnh Hồng Kông',
    category: 'cinematic',
    subtitle: 'Xanh lục bảo & hổ phách kiểu phim Vương Gia Vệ',
    swatch: ['#047857', '#D97706', '#991B1B'],
    saturation: 1.24,
    contrast: 1.14,
    brightness: 1.03,
    sepia: 0.08,
    grayscale: 0,
    hueRotate: 12,
    fade: 0.04,
    tintColor: 'rgba(18, 148, 104, 0.14)',
    tintBlend: 'soft-light',
    grain: 12,
    vignette: 10,
    lightLeak: 14,
    lightLeakColor: ['rgba(220, 68, 42, 0.26)', 'rgba(245, 180, 48, 0.12)'],
  },
  {
    id: 'urban-asphalt',
    code: '31',
    name: 'Đường Phố Xe Cộ',
    category: 'cinematic',
    subtitle: 'Sắc kim loại lạnh trong nét, tương phản mạnh quay xe & phố',
    swatch: ['#475569', '#0284C7', '#E11D48'],
    saturation: 1.16,
    contrast: 1.2,
    brightness: 1.05,
    sepia: 0,
    grayscale: 0,
    hueRotate: -2,
    fade: 0,
    tintColor: 'rgba(38, 112, 168, 0.08)',
    tintBlend: 'soft-light',
    grain: 0,
    vignette: 0,
    lightLeak: 0,
  },
  {
    id: 'cinema-noir',
    code: '32',
    name: 'Trắng Đen Noir',
    category: 'cinematic',
    subtitle: 'Đen sâu điện ảnh, vùng sáng sắc kịch tính',
    swatch: ['#FAFAFA', '#52525B', '#09090B'],
    saturation: 0,
    contrast: 1.34,
    brightness: 1.04,
    sepia: 0,
    grayscale: 1,
    hueRotate: 0,
    fade: 0,
    grain: 10,
    vignette: 12,
    lightLeak: 0,
  },

  // =========================================================================
  // GÓI THIÊN NHIÊN — HOÀNG HÔN, BÌNH MINH, BIỂN, RỪNG, VLOG (33 - 40)
  // =========================================================================
  {
    id: 'fiery-sunset',
    code: '33',
    name: 'Hoàng Hôn Rực Lửa',
    category: 'nature',
    subtitle: 'Cam đỏ hoàng hôn bùng nổ, ánh chiều vàng rực trong trẻo',
    swatch: ['#EF4444', '#F97316', '#FACC15'],
    saturation: 1.48,
    contrast: 1.12,
    brightness: 1.06,
    sepia: 0.06,
    grayscale: 0,
    hueRotate: -6,
    fade: 0,
    highlightTint: 'rgba(255, 146, 72, 0.14)',
    highlightBlend: 'soft-light',
    grain: 0,
    vignette: 0,
    lightLeak: 12,
    lightLeakColor: ['rgba(255, 112, 48, 0.28)', 'rgba(255, 198, 72, 0.12)'],
  },
  {
    id: 'soft-sunrise',
    code: '34',
    name: 'Bình Minh Dịu Nhẹ',
    category: 'nature',
    subtitle: 'Ánh hồng đào bình minh nhẹ nhàng, trong trẻo',
    swatch: ['#FDA4AF', '#FDE68A', '#93C5FD'],
    saturation: 1.22,
    contrast: 1.04,
    brightness: 1.09,
    sepia: 0.03,
    grayscale: 0,
    hueRotate: -4,
    fade: 0.02,
    highlightTint: 'rgba(255, 206, 218, 0.14)',
    highlightBlend: 'screen',
    grain: 0,
    vignette: 0,
    lightLeak: 6,
    lightLeakColor: ['rgba(255, 182, 196, 0.2)', 'rgba(255, 224, 152, 0.1)'],
  },
  {
    id: 'tropical-ocean',
    code: '35',
    name: 'Biển Xanh Nhiệt Đới',
    category: 'nature',
    subtitle: 'Nước biển xanh ngọc bích, bầu trời trong vắt',
    swatch: ['#0284C7', '#06B6D4', '#FDE047'],
    saturation: 1.48,
    contrast: 1.12,
    brightness: 1.07,
    sepia: 0,
    grayscale: 0,
    hueRotate: 4,
    fade: 0,
    tintColor: 'rgba(14, 175, 240, 0.1)',
    tintBlend: 'soft-light',
    grain: 0,
    vignette: 0,
    lightLeak: 0,
  },
  {
    id: 'dalat-pine',
    code: '36',
    name: 'Rừng Thông Đà Lạt',
    category: 'nature',
    subtitle: 'Xanh thông dịu trong trẻo, chất lãng mạn cao nguyên',
    swatch: ['#15803D', '#0F766E', '#334155'],
    saturation: 1.08,
    contrast: 1.1,
    brightness: 1.04,
    sepia: 0.03,
    grayscale: 0,
    hueRotate: 8,
    fade: 0.03,
    tintColor: 'rgba(22, 132, 98, 0.1)',
    tintBlend: 'soft-light',
    grain: 0,
    vignette: 0,
    lightLeak: 0,
  },
  {
    id: 'autumn-copper',
    code: '37',
    name: 'Chiều Nắng Mùa Thu',
    category: 'nature',
    subtitle: 'Tông lá vàng cam đất, ấm áp trong sáng giàu cảm xúc',
    swatch: ['#C2410C', '#D97706', '#713F12'],
    saturation: 1.28,
    contrast: 1.1,
    brightness: 1.06,
    sepia: 0.1,
    grayscale: 0,
    hueRotate: -8,
    fade: 0,
    tintColor: 'rgba(228, 136, 52, 0.12)',
    tintBlend: 'soft-light',
    grain: 0,
    vignette: 0,
    lightLeak: 8,
    lightLeakColor: ['rgba(234, 124, 48, 0.24)', 'rgba(250, 198, 92, 0.1)'],
  },
  {
    id: 'vlog-radiant',
    code: '38',
    name: 'Vlog Rạng Rỡ',
    category: 'nature',
    subtitle: 'Sáng trong, da tươi hồng cho quay vlog hằng ngày',
    swatch: ['#FDE68A', '#FB7185', '#38BDF8'],
    saturation: 1.24,
    contrast: 1.05,
    brightness: 1.09,
    sepia: 0.02,
    grayscale: 0,
    hueRotate: -2,
    fade: 0,
    highlightTint: 'rgba(255, 240, 230, 0.1)',
    highlightBlend: 'screen',
    grain: 0,
    vignette: 0,
    lightLeak: 0,
  },
  {
    id: 'vivid-hdr',
    code: '39',
    name: 'Rực Rỡ HDR',
    category: 'nature',
    subtitle: 'Dải màu cực rộng, sáng trong & nổi khối sắc nét',
    swatch: ['#EF4444', '#F59E0B', '#06B6D4'],
    saturation: 1.56,
    contrast: 1.18,
    brightness: 1.07,
    sepia: 0,
    grayscale: 0,
    hueRotate: 0,
    fade: 0,
    highlightTint: 'rgba(255, 252, 244, 0.08)',
    highlightBlend: 'screen',
    grain: 0,
    vignette: 0,
    lightLeak: 0,
  },
  {
    id: 'lomo-lca',
    code: '40',
    name: 'Lomo LC-A Cross',
    category: 'nature',
    subtitle: 'Màu chéo cá tính, phong cách máy phim nghệ thuật',
    swatch: ['#EC4899', '#8B5CF6', '#14B8A6'],
    saturation: 1.38,
    contrast: 1.18,
    brightness: 1.04,
    sepia: 0.08,
    grayscale: 0,
    hueRotate: 8,
    fade: 0.03,
    tintColor: 'rgba(184, 82, 146, 0.12)',
    tintBlend: 'soft-light',
    grain: 14,
    vignette: 20,
    lightLeak: 14,
    lightLeakColor: ['rgba(244, 63, 94, 0.28)', 'rgba(250, 204, 21, 0.12)'],
  },
];

export const ASPECT_RATIOS: { id: AspectRatioId; label: string; ratio: number }[] = [
  { id: 'native', label: 'Gốc', ratio: 0 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
  { id: '3:4', label: '3:4', ratio: 3 / 4 },
  { id: '1:1', label: '1:1', ratio: 1 },
];

export function getLutById(id: string): LutPreset {
  return LUT_PRESETS.find((l) => l.id === id) ?? LUT_PRESETS[0];
}

export function getCanvasDimensions(
  aspectRatio: AspectRatioId,
  sourceWidth = 0,
  sourceHeight = 0,
  maxEdge = 2560
): { width: number; height: number } {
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

    const longest = Math.max(targetW, targetH);
    if (longest > maxEdge) {
      const scale = maxEdge / longest;
      targetW = Math.round(targetW * scale);
      targetH = Math.round(targetH * scale);
    }

    targetW = Math.max(2, targetW - (targetW % 2));
    targetH = Math.max(2, targetH - (targetH % 2));
    return { width: targetW, height: targetH };
  }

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

// Cached procedural film grain tiles (fast zero-lag analog texture)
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

// Ultra-lightweight offscreen histogram sampler (48x27 = 1296 pixels)
let histCanvas: HTMLCanvasElement | null = null;
let histCtx: CanvasRenderingContext2D | null = null;

export function sampleCanvasHistogram(sourceCanvas: HTMLCanvasElement): HistogramData | null {
  if (sourceCanvas.width === 0 || sourceCanvas.height === 0) return null;
  if (!histCanvas) {
    histCanvas = document.createElement('canvas');
    histCanvas.width = 48;
    histCanvas.height = 27;
    histCtx = histCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (!histCtx) return null;

  histCtx.drawImage(sourceCanvas, 0, 0, 48, 27);
  const data = histCtx.getImageData(0, 0, 48, 27).data;

  const bins = 48;
  const r = new Uint16Array(bins);
  const g = new Uint16Array(bins);
  const b = new Uint16Array(bins);
  let maxVal = 1;

  for (let i = 0; i < data.length; i += 4) {
    const ri = (data[i] * (bins - 1)) >> 8;
    const gi = (data[i + 1] * (bins - 1)) >> 8;
    const bi = (data[i + 2] * (bins - 1)) >> 8;
    r[ri]++;
    g[gi]++;
    b[bi]++;
    if (r[ri] > maxVal) maxVal = r[ri];
    if (g[gi] > maxVal) maxVal = g[gi];
    if (b[bi] > maxVal) maxVal = b[bi];
  }

  return { r, g, b, maxVal };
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
  lut: LutPreset;
  lutEnabled: boolean;
  adjustments: ManualAdjustments;
  bypassEffects: boolean;
  timestampMs: number;
  animateMotion?: boolean;
  stabilizeOffset?: { x: number; y: number; overscan: number };
  previewMode?: boolean;
  hdrEnabled?: boolean;
  originalMode?: boolean;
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
    lut,
    lutEnabled,
    adjustments,
    bypassEffects,
    timestampMs,
    animateMotion = false,
    stabilizeOffset,
    previewMode = false,
    hdrEnabled = false,
    originalMode = false,
  } = params;

  if (sourceWidth === 0 || sourceHeight === 0) return;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = previewMode ? 'medium' : 'high';
  ctx.clearRect(0, 0, canvasWidth, canvasHeight);

  const motionZoom = animateMotion ? 1.04 + Math.sin(timestampMs * 0.00055) * 0.025 : 1;
  const eisOverscan = stabilizeOffset ? Math.max(1, stabilizeOffset.overscan) : 1;
  const effectiveZoom = Math.max(1, zoom * motionZoom * eisOverscan);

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

  const isPureOriginal = originalMode || !lutEnabled || lut.id === 'original';
  const activeLutIntensity = bypassEffects || isPureOriginal ? 0 : adjustments.lutIntensity / 100;

  // Map ISO (50..1600, neutral 400) to smooth exposure brightness multiplier (0.70..1.42)
  const isoBrightness = bypassEffects
    ? 1
    : Math.max(0.65, Math.min(1.48, 1 + Math.log2(adjustments.iso / 400) * 0.18));

  // Map White Balance Kelvin (2800K..8500K, neutral 5600K) to warmth (-50..+50)
  const wbDelta = bypassEffects || isPureOriginal ? 0 : (adjustments.wbKelvin - 5600) / 58;

  if (!bypassEffects && !isPureOriginal) {
    const lutSat = lerp(1, lut.saturation, activeLutIntensity);
    const lutCon = lerp(1, lut.contrast, activeLutIntensity);
    const lutBri = lerp(1, lut.brightness, activeLutIntensity);
    const lutSepia = lerp(0, lut.sepia, activeLutIntensity);
    const lutGray = lerp(0, lut.grayscale, activeLutIntensity);
    const lutHue = lerp(0, lut.hueRotate, activeLutIntensity);

    const hdrBoostCon = hdrEnabled ? 1.08 : 1;
    const hdrBoostSat = hdrEnabled ? 1.12 : 1;
    const hdrBoostBri = hdrEnabled ? 1.04 : 1;

    const sat = Math.max(0, lutSat * (adjustments.saturation / 100) * hdrBoostSat);
    const con = Math.max(0.4, lutCon * (adjustments.contrast / 100) * hdrBoostCon);
    const bri = Math.max(0.4, lutBri * isoBrightness * hdrBoostBri);
    const wbSepia = wbDelta > 0 ? Math.min(0.4, wbDelta * 0.0045) : 0;
    const totalSepia = Math.min(1, lutSepia + wbSepia);
    const wbHue = wbDelta < 0 ? wbDelta * 0.32 : -wbDelta * 0.1;
    const tintHue = adjustments.tint * 0.35;
    const totalHue = lutHue + wbHue + tintHue;

    ctx.filter = [
      `brightness(${bri.toFixed(3)})`,
      `contrast(${con.toFixed(3)})`,
      `saturate(${sat.toFixed(3)})`,
      totalSepia > 0.005 ? `sepia(${totalSepia.toFixed(3)})` : '',
      lutGray > 0.005 ? `grayscale(${lutGray.toFixed(3)})` : '',
      Math.abs(totalHue) > 0.2 ? `hue-rotate(${totalHue.toFixed(1)}deg)` : '',
    ]
      .filter(Boolean)
      .join(' ');
  } else if (!bypassEffects && hdrEnabled) {
    ctx.filter = 'brightness(1.05) contrast(1.09) saturate(1.14)';
  } else {
    ctx.filter = 'none';
  }

  ctx.save();
  if (mirror) {
    ctx.translate(canvasWidth, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, sx, sy, cropW, cropH, 0, 0, canvasWidth, canvasHeight);
  ctx.restore();

  ctx.filter = 'none';

  if (!bypassEffects && !isPureOriginal) {
    // 1. Kelvin White Balance temperature shift
    if (Math.abs(wbDelta) > 2) {
      ctx.save();
      ctx.globalCompositeOperation = 'soft-light';
      if (wbDelta > 0) {
        ctx.fillStyle = `rgba(255, 166, 68, ${Math.min(0.28, wbDelta * 0.0045)})`;
      } else {
        ctx.fillStyle = `rgba(64, 146, 255, ${Math.min(0.28, Math.abs(wbDelta) * 0.0045)})`;
      }
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);
      ctx.restore();
    }

    // 2. Green-Magenta Tint compensation
    if (Math.abs(adjustments.tint) > 2) {
      ctx.save();
      ctx.globalCompositeOperation = 'soft-light';
      if (adjustments.tint > 0) {
        ctx.fillStyle = `rgba(232, 74, 168, ${Math.min(0.2, adjustments.tint * 0.0032)})`;
      } else {
        ctx.fillStyle = `rgba(48, 212, 128, ${Math.min(0.2, Math.abs(adjustments.tint) * 0.0032)})`;
      }
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);
      ctx.restore();
    }

    // 3. Cinema LUT 3-way Shadow / Highlight / Midtone grading
    if (activeLutIntensity > 0.01) {
      if (lut.shadowTint) {
        ctx.save();
        ctx.globalCompositeOperation = lut.shadowBlend ?? 'multiply';
        ctx.globalAlpha = activeLutIntensity;
        ctx.fillStyle = lut.shadowTint;
        ctx.fillRect(0, 0, canvasWidth, canvasHeight);
        ctx.restore();
      }

      if (lut.highlightTint) {
        ctx.save();
        ctx.globalCompositeOperation = lut.highlightBlend ?? 'screen';
        ctx.globalAlpha = activeLutIntensity;
        ctx.fillStyle = lut.highlightTint;
        ctx.fillRect(0, 0, canvasWidth, canvasHeight);
        ctx.restore();
      }

      if (lut.fade > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighten';
        const fadeVal = Math.round(28 + lut.fade * 140);
        ctx.fillStyle = `rgba(${fadeVal}, ${Math.max(0, fadeVal - 4)}, ${Math.max(0, fadeVal - 10)}, ${(
          lut.fade * activeLutIntensity
        ).toFixed(3)})`;
        ctx.fillRect(0, 0, canvasWidth, canvasHeight);
        ctx.restore();
      }

      if (lut.tintColor) {
        ctx.save();
        ctx.globalCompositeOperation = lut.tintBlend ?? 'soft-light';
        ctx.globalAlpha = activeLutIntensity;
        ctx.fillStyle = lut.tintColor;
        ctx.fillRect(0, 0, canvasWidth, canvasHeight);
        ctx.restore();
      }
    }

    // 4. Organic Light Leak
    const totalLightLeak = Math.min(100, lut.lightLeak * activeLutIntensity + adjustments.lightLeak);
    if (totalLightLeak > 1) {
      const leakAlpha = totalLightLeak / 100;
      const [c1, c2] = lut.lightLeakColor ?? [
        'rgba(255, 114, 42, 0.4)',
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
      ctx.restore();
    }

    // 5. Film Grain
    const totalGrain = Math.min(100, lut.grain * activeLutIntensity + adjustments.grain);
    if (totalGrain > 1) {
      const tiles = getGrainTiles();
      const tileIdx = Math.floor(timestampMs / 85) % tiles.length;
      const pattern = ctx.createPattern(tiles[tileIdx], 'repeat');
      if (pattern) {
        ctx.save();
        ctx.globalCompositeOperation = 'overlay';
        ctx.globalAlpha = Math.min(0.82, (totalGrain / 100) * 0.68);
        const jitterX = (timestampMs * 0.17) % 120;
        const jitterY = (timestampMs * 0.23) % 120;
        ctx.translate(-jitterX, -jitterY);
        ctx.fillStyle = pattern;
        ctx.fillRect(jitterX, jitterY, canvasWidth + 120, canvasHeight + 120);
        ctx.restore();
      }
    }

    // 6. Optical Vignette (gentle wide edge falloff so frame corners never look tunnel-dark)
    const totalVignette = Math.min(100, lut.vignette * activeLutIntensity + adjustments.vignette);
    if (totalVignette > 1) {
      const vigStrength = (totalVignette / 100) * 0.48;
      const cx = canvasWidth / 2;
      const cy = canvasHeight / 2;
      const outerRadius = Math.hypot(cx, cy);
      const grad = ctx.createRadialGradient(cx, cy, outerRadius * 0.62, cx, cy, outerRadius);
      grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      grad.addColorStop(0.76, `rgba(0, 0, 0, ${(vigStrength * 0.25).toFixed(3)})`);
      grad.addColorStop(1, `rgba(0, 0, 0, ${vigStrength.toFixed(3)})`);
      ctx.save();
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);
      ctx.restore();
    }

    // 7. Classic Quartz Date Stamp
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
