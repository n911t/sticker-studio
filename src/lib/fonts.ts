import type { CustomFontRecord } from '../types/sticker';
import { createId, loadCustomFonts, saveCustomFont } from './storage';

export const BUILTIN_FONTS: CustomFontRecord[] = [
  { id: 'builtin-cairo', name: 'Cairo (كايرو)', family: 'Cairo', isArabic: true, source: 'builtin', createdAt: 1 },
  { id: 'builtin-tajawal', name: 'Tajawal (تجوّل)', family: 'Tajawal', isArabic: true, source: 'builtin', createdAt: 2 },
  { id: 'builtin-changa', name: 'Changa (تشانغا)', family: 'Changa', isArabic: true, source: 'builtin', createdAt: 3 },
  { id: 'builtin-lalezar', name: 'Lalezar (لاليزار عريض)', family: 'Lalezar', isArabic: true, source: 'builtin', createdAt: 4 },
  { id: 'builtin-amiri', name: 'Amiri (أميري كلاسيكي)', family: 'Amiri', isArabic: true, source: 'builtin', createdAt: 5 },
  { id: 'builtin-reem', name: 'Reem Kufi (كوفي حديث)', family: 'Reem Kufi', isArabic: true, source: 'builtin', createdAt: 6 },
  { id: 'builtin-ruqaa', name: 'Aref Ruqaa (رقعة)', family: 'Aref Ruqaa', isArabic: true, source: 'builtin', createdAt: 7 },
  { id: 'builtin-lemonada', name: 'Lemonada (ليمونادا مرح)', family: 'Lemonada', isArabic: true, source: 'builtin', createdAt: 8 },
  { id: 'builtin-poppins', name: 'Poppins', family: 'Poppins', isArabic: false, source: 'builtin', createdAt: 9 },
  { id: 'builtin-bebas', name: 'Bebas Neue', family: 'Bebas Neue', isArabic: false, source: 'builtin', createdAt: 10 },
  { id: 'builtin-bangers', name: 'Bangers (Comic)', family: 'Bangers', isArabic: false, source: 'builtin', createdAt: 11 },
];

const registeredFamilies = new Set<string>();

export function detectArabicName(name: string): boolean {
  return /[\u0600-\u06FF]|arab|cairo|kufi|naskh|ruqaa|amiri|tajawal|changa|noto|scheherazade|readex|ibm\s?plex\s?sans\s?arabic|almarai|el\s?messiri|markazi|harmattan|lateef|mirza|rakkas|jomhuria|katibeh|qahiri|gulzar|aref|lemonada|lalezar/i.test(
    name
  );
}

export function cleanFontName(filename: string): string {
  return filename
    .replace(/\.(ttf|otf|woff2?|eot)$/i, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function registerFontBuffer(family: string, buffer: ArrayBuffer): Promise<void> {
  if (registeredFamilies.has(family)) return;
  const copy = buffer.slice(0);
  const face = new FontFace(family, copy);
  const loaded = await face.load();
  document.fonts.add(loaded);
  registeredFamilies.add(family);
}

export async function loadGoogleStylesheet(url: string): Promise<void> {
  const existing = document.querySelector(`link[data-font-url="${url}"]`);
  if (existing) return;
  await new Promise<void>((resolve, reject) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = url;
    link.setAttribute('data-font-url', url);
    link.onload = () => resolve();
    link.onerror = () => reject(new Error('تعذر تحميل رابط الخط من المصدر'));
    document.head.appendChild(link);
  });
}

export async function importFontFile(file: File): Promise<CustomFontRecord> {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  if (!['ttf', 'otf', 'woff', 'woff2'].includes(ext)) {
    throw new Error('صيغة الخط غير مدعومة. استخدم: TTF أو OTF أو WOFF أو WOFF2');
  }
  const buffer = await file.arrayBuffer();
  const baseName = cleanFontName(file.name) || 'CustomFont';
  const uniqueFamily = `UserFont_${baseName.replace(/[^a-zA-Z0-9\u0600-\u06FF]/g, '_')}_${Date.now().toString(36).slice(-4)}`;
  await registerFontBuffer(uniqueFamily, buffer);
  const record: CustomFontRecord = {
    id: createId('font'),
    name: baseName,
    family: uniqueFamily,
    isArabic: detectArabicName(file.name),
    source: 'upload',
    format: ext.toUpperCase(),
    data: buffer,
    createdAt: Date.now(),
  };
  await saveCustomFont(record);
  return record;
}

export async function importFontFromUrl(input: string): Promise<CustomFontRecord> {
  const trimmed = input.trim();
  if (!trimmed) throw new Error('أدخل رابط الخط أو اسم خط من Google Fonts');

  // Direct font file URL (.ttf/.otf/.woff/.woff2) — enforce HTTPS only
  if (/\.(ttf|otf|woff2?)(\?.*)?$/i.test(trimmed)) {
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      throw new Error('الرابط غير صالح');
    }
    if (parsed.protocol !== 'https:') {
      throw new Error('لحمايتك، يُسمح فقط بروابط الخطوط الآمنة التي تبدأ بـ https://');
    }
    const resp = await fetch(parsed.toString());
    if (!resp.ok) throw new Error('تعذر تنزيل ملف الخط (قد يمنع الموقع التنزيل المباشر CORS — نزّل الملف وارفعه يدوياً)');
    const buffer = await resp.arrayBuffer();
    if (buffer.byteLength > 15 * 1024 * 1024) {
      throw new Error('حجم ملف الخط كبير جداً (الحد الأقصى 15MB)');
    }
    const rawName = parsed.pathname.split('/').pop() || 'WebFont';
    const baseName = cleanFontName(rawName) || 'WebFont';
    const family = `WebFont_${baseName.replace(/[^a-zA-Z0-9]/g, '_')}_${Date.now().toString(36).slice(-4)}`;
    await registerFontBuffer(family, buffer);
    const record: CustomFontRecord = {
      id: createId('font'),
      name: baseName,
      family,
      isArabic: detectArabicName(rawName),
      source: 'upload',
      format: rawName.split('.').pop()?.toUpperCase() || 'FONT',
      data: buffer,
      url: parsed.toString(),
      createdAt: Date.now(),
    };
    await saveCustomFont(record);
    return record;
  }

  // Google Fonts CSS URL or family name (strictly allow fonts.googleapis.com only)
  let cssUrl = trimmed;
  let familyName = trimmed;

  if (/^https?:\/\//i.test(trimmed)) {
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      throw new Error('الرابط غير صالح');
    }
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'fonts.googleapis.com') {
      throw new Error('لحمايتك، روابط CSS مسموحة فقط من fonts.googleapis.com أو ارفع ملف الخط مباشرة (TTF/OTF/WOFF).');
    }
    const match = parsed.search.match(/family=([^:&]+)/);
    familyName = match ? decodeURIComponent(match[1].replace(/\+/g, ' ')) : 'Google Font';
    cssUrl = parsed.toString();
  } else {
    // User typed a font name like "Readex Pro" or "IBM Plex Sans Arabic"
    familyName = trimmed.replace(/[<>"';]/g, '').trim();
    const encoded = encodeURIComponent(familyName).replace(/%20/g, '+');
    cssUrl = `https://fonts.googleapis.com/css2?family=${encoded}:wght@400;600;700&display=swap`;
  }

  await loadGoogleStylesheet(cssUrl);
  // Trigger font load gracefully
  try {
    await document.fonts.load(`700 28px "${familyName}"`, 'أهلا ABC');
  } catch {
    // ignore if browser defers load
  }

  const record: CustomFontRecord = {
    id: createId('font'),
    name: familyName,
    family: familyName,
    isArabic: detectArabicName(familyName),
    source: 'google',
    url: cssUrl,
    createdAt: Date.now(),
  };
  await saveCustomFont(record);
  return record;
}

export async function restoreSavedFonts(): Promise<CustomFontRecord[]> {
  const saved = await loadCustomFonts();
  const ready: CustomFontRecord[] = [];
  for (const font of saved) {
    try {
      if (font.source === 'upload' && font.data) {
        await registerFontBuffer(font.family, font.data);
      } else if (font.source === 'google' && font.url) {
        await loadGoogleStylesheet(font.url);
      }
      ready.push(font);
    } catch {
      // keep record so user can see/delete it
      ready.push(font);
    }
  }
  return [...ready, ...BUILTIN_FONTS];
}
