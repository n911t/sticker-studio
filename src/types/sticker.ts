export type ToolMode =
  | 'select'
  | 'transform'
  | 'crop'
  | 'bgremove'
  | 'adjust'
  | 'filters'
  | 'brush'
  | 'eraser'
  | 'restore'
  | 'wand'
  | 'text'
  | 'elements'
  | 'border';

export type PreviewBackdrop =
  | 'checker-dark'
  | 'checker-light'
  | 'telegram'
  | 'whatsapp'
  | 'instagram'
  | 'solid-dark'
  | 'solid-light';

export type ExportPlatform =
  | 'telegram-static'
  | 'telegram-video'
  | 'whatsapp-static'
  | 'whatsapp-animated'
  | 'instagram-png';

export type ShapeMask =
  | 'none'
  | 'circle'
  | 'rounded'
  | 'squircle'
  | 'heart'
  | 'star'
  | 'hexagon'
  | 'bubble'
  | 'burst';

export interface Adjustments {
  brightness: number; // -100 to 100
  contrast: number; // -100 to 100
  exposure: number; // -100 to 100
  saturation: number; // -100 to 100
  vibrance: number; // -100 to 100
  warmth: number; // -100 to 100 (temperature)
  tint: number; // -100 to 100 (green/magenta)
  hue: number; // -180 to 180
  highlights: number; // -100 to 100
  shadows: number; // -100 to 100
  clarity: number; // 0 to 100
  sharpen: number; // 0 to 100
  blur: number; // 0 to 20
  vignette: number; // 0 to 100
  grain: number; // 0 to 100
  fade: number; // 0 to 100
  sepia: number; // 0 to 100
  grayscale: number; // 0 to 100
  invert: number; // 0 to 100
}

export interface TransformState {
  scaleX: number; // 0.1 to 4 (independent stretch!)
  scaleY: number; // 0.1 to 4 (independent stretch!)
  rotate: number; // -180 to 180
  skewX: number; // -45 to 45 (perspective tilt)
  skewY: number; // -45 to 45
  offsetX: number; // -400 to 400
  offsetY: number; // -400 to 400
  flipX: boolean;
  flipY: boolean;
  shapeMask: ShapeMask;
  cornerRadius: number; // 0 to 180
}

export interface CropRect {
  x: number; // 0..1 normalized
  y: number;
  w: number;
  h: number;
}

export interface StickerBorder {
  enabled: boolean;
  color: string;
  width: number; // 0 to 32
  shadowEnabled: boolean;
  shadowColor: string;
  shadowBlur: number; // 0 to 40
  shadowOffsetX: number;
  shadowOffsetY: number;
}

export interface TextLayer {
  id: string;
  type: 'text';
  text: string;
  x: number; // normalized canvas coordinates 0..512
  y: number;
  fontFamily: string;
  fontSize: number;
  fontWeight: '400' | '600' | '700' | '800' | '900';
  italic: boolean;
  color: string;
  strokeColor: string;
  strokeWidth: number;
  shadowColor: string;
  shadowBlur: number;
  bgEnabled: boolean;
  bgColor: string;
  bgPadding: number;
  bgRadius: number;
  align: 'right' | 'center' | 'left';
  direction: 'rtl' | 'ltr' | 'auto';
  rotate: number;
  scaleX: number;
  scaleY: number;
  opacity: number;
  letterSpacing: number;
}

export interface EmojiLayer {
  id: string;
  type: 'emoji';
  content: string;
  x: number;
  y: number;
  size: number;
  rotate: number;
  scaleX: number;
  scaleY: number;
  opacity: number;
  flipX: boolean;
}

export type OverlayLayer = TextLayer | EmojiLayer;

export interface CustomFontRecord {
  id: string;
  name: string;
  family: string;
  isArabic?: boolean;
  source: 'builtin' | 'upload' | 'google';
  format?: string;
  data?: ArrayBuffer; // stored in IndexedDB for uploaded fonts
  url?: string; // for Google Fonts stylesheet
  createdAt: number;
}

export interface StickerItem {
  id: string;
  name: string;
  emoji: string;
  dataUrl: string; // PNG/WebP data URL preview & static export source
  isAnimated?: boolean;
  animatedBlob?: Blob; // WebM or animated WebP blob when converted from GIF
  animatedMime?: string;
  originalDataUrl?: string; // original image before BG removal/edits
  width: number;
  height: number;
  createdAt: number;
  updatedAt: number;
  tags?: string[];
  platformHint?: ExportPlatform;
  sourceNote?: string;
}

export interface StickerPack {
  id: string;
  name: string;
  author: string;
  shortName: string; // telegram/export slug
  description?: string;
  trayIconUrl?: string;
  stickers: StickerItem[];
  createdAt: number;
  updatedAt: number;
  source?: string; // e.g., Telegram link or zip filename
}

export interface FilterPreset {
  id: string;
  name: string;
  nameEn: string;
  adjustments: Partial<Adjustments>;
}

export interface EditorSettings {
  telegramBotToken: string;
  corsProxyUrl: string;
  defaultPlatform: ExportPlatform;
}

export const DEFAULT_ADJUSTMENTS: Adjustments = {
  brightness: 0,
  contrast: 0,
  exposure: 0,
  saturation: 0,
  vibrance: 0,
  warmth: 0,
  tint: 0,
  hue: 0,
  highlights: 0,
  shadows: 0,
  clarity: 0,
  sharpen: 0,
  blur: 0,
  vignette: 0,
  grain: 0,
  fade: 0,
  sepia: 0,
  grayscale: 0,
  invert: 0,
};

export const DEFAULT_TRANSFORM: TransformState = {
  scaleX: 1,
  scaleY: 1,
  rotate: 0,
  skewX: 0,
  skewY: 0,
  offsetX: 0,
  offsetY: 0,
  flipX: false,
  flipY: false,
  shapeMask: 'none',
  cornerRadius: 48,
};

export const DEFAULT_BORDER: StickerBorder = {
  enabled: false,
  color: '#ffffff',
  width: 10,
  shadowEnabled: true,
  shadowColor: 'rgba(0,0,0,0.45)',
  shadowBlur: 12,
  shadowOffsetX: 0,
  shadowOffsetY: 4,
};

export const FILTER_PRESETS: FilterPreset[] = [
  { id: 'original', name: 'أصلي', nameEn: 'Original', adjustments: {} },
  { id: 'vivid', name: 'حيوي', nameEn: 'Vivid', adjustments: { contrast: 18, saturation: 32, vibrance: 24, clarity: 20 } },
  { id: 'pop', name: 'بوب ستيكر', nameEn: 'Pop', adjustments: { brightness: 8, contrast: 28, saturation: 40, sharpen: 35 } },
  { id: 'moody', name: 'مودي سينمائي', nameEn: 'Moody', adjustments: { contrast: 22, saturation: -20, shadows: -25, highlights: -15, fade: 18, warmth: -12, vignette: 35 } },
  { id: 'warm', name: 'دافئ ذهبي', nameEn: 'Golden', adjustments: { warmth: 35, brightness: 6, saturation: 18, highlights: 12, shadows: 10 } },
  { id: 'cool', name: 'بارد أزرق', nameEn: 'Cool Film', adjustments: { warmth: -32, tint: 8, contrast: 12, fade: 14, saturation: -8 } },
  { id: 'bw', name: 'أبيض وأسود', nameEn: 'Dramatic B&W', adjustments: { grayscale: 100, contrast: 38, clarity: 35, vignette: 30 } },
  { id: 'vintage', name: 'فينتاج', nameEn: 'Vintage', adjustments: { sepia: 38, fade: 25, contrast: -8, warmth: 20, grain: 22, vignette: 28 } },
  { id: 'meme', name: 'ميم عميق', nameEn: 'Deep Meme', adjustments: { contrast: 65, saturation: 85, sharpen: 80, warmth: 25, grain: 18 } },
  { id: 'pastel', name: 'باستيل ناعم', nameEn: 'Pastel', adjustments: { brightness: 14, contrast: -14, fade: 26, saturation: -12, highlights: 15, tint: 12 } },
  { id: 'cyber', name: 'سايبر نيون', nameEn: 'Cyberpunk', adjustments: { hue: 24, contrast: 32, saturation: 48, tint: 35, clarity: 25 } },
  { id: 'negative', name: 'نيغاتيف', nameEn: 'Invert', adjustments: { invert: 100 } },
];

export const PLATFORM_SPECS: Record<
  ExportPlatform,
  {
    label: string;
    short: string;
    size: number;
    maxKB: number;
    format: string;
    animated: boolean;
    note: string;
    color: string;
  }
> = {
  'telegram-static': {
    label: 'تلجرام (ثابت)',
    short: 'Telegram',
    size: 512,
    maxKB: 512,
    format: 'PNG',
    animated: false,
    note: 'أبعاد 512px بأعلى ضلع • شفاف • حد أقصى 512KB',
    color: '#229ED9',
  },
  'telegram-video': {
    label: 'تلجرام (متحرك WebM)',
    short: 'TG Video',
    size: 512,
    maxKB: 256,
    format: 'WebM',
    animated: true,
    note: 'WebM VP9 • حتى 3 ثواني • 30fps • حد 256KB',
    color: '#38bdf8',
  },
  'whatsapp-static': {
    label: 'واتساب (ثابت WebP)',
    short: 'WhatsApp',
    size: 512,
    maxKB: 100,
    format: 'WebP',
    animated: false,
    note: 'مربع 512×512 WebP • حد أقصى 100KB تلقائياً',
    color: '#25D366',
  },
  'whatsapp-animated': {
    label: 'واتساب (متحرك WebP)',
    short: 'WA Anim',
    size: 512,
    maxKB: 500,
    format: 'WebP',
    animated: true,
    note: 'Animated WebP شفاف • 512×512 • حد 500KB',
    color: '#10b981',
  },
  'instagram-png': {
    label: 'إنستغرام ستوري (PNG)',
    short: 'Instagram',
    size: 1080,
    maxKB: 2048,
    format: 'PNG',
    animated: false,
    note: 'دقة عالية 1080×1080 شفافة جاهزة للنسخ واللصق بالستوري',
    color: '#E1306C',
  },
};
