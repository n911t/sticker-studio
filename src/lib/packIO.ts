import JSZip from 'jszip';
import type { EditorSettings, StickerItem, StickerPack } from '../types/sticker';
import { createId } from './storage';
import {
  canvasToBlob,
  createCanvasFromImage,
  exportWebPUnderSize,
  fileToDataUrl,
  loadImage,
} from './imageUtils';

export interface ImportedPackResult {
  packName: string;
  author: string;
  shortName: string;
  source: string;
  stickers: StickerItem[];
  warnings: string[];
}

function sanitizeSlug(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48) || 'sticker_pack'
  );
}

/** Extract Telegram pack short name from share link or raw identifier */
export function parseTelegramPackName(input: string): string | null {
  const s = input.trim();
  const m = s.match(/t\.me\/(?:addstickers|addemoji)\/([A-Za-z0-9_]+)/i);
  if (m) return m[1];
  if (/^[A-Za-z][A-Za-z0-9_]{2,63}$/.test(s)) return s;
  return null;
}

/** Build a 96x96 tray icon PNG for WhatsApp packs */
export async function buildTrayIcon(firstStickerDataUrl?: string): Promise<Blob> {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  if (firstStickerDataUrl) {
    try {
      const img = await loadImage(firstStickerDataUrl);
      const scale = Math.min(90 / img.width, 90 / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, (96 - dw) / 2, (96 - dh) / 2, dw, dh);
      return canvasToBlob(c, 'image/png', 0.92);
    } catch {
      // fall through to badge
    }
  }
  ctx.fillStyle = '#7c3aed';
  ctx.beginPath();
  ctx.roundRect(4, 4, 88, 88, 22);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★', 48, 50);
  return canvasToBlob(c, 'image/png', 0.92);
}

/** Import stickers from a .zip, .wastickers, or single/multiple image files */
export async function importPackFromFiles(files: FileList | File[]): Promise<ImportedPackResult> {
  const list = Array.from(files);
  const stickers: StickerItem[] = [];
  const warnings: string[] = [];
  let packName = 'بكج مستورد';
  let author = 'Imported';
  let source = list.map((f) => f.name).join(', ');

  const MAX_ARCHIVE_BYTES = 80 * 1024 * 1024;
  const MAX_ENTRY_BYTES = 15 * 1024 * 1024;

  for (const file of list) {
    const lower = file.name.toLowerCase();
    if (lower.endsWith('.zip') || lower.endsWith('.wastickers')) {
      if (file.size > MAX_ARCHIVE_BYTES) {
        warnings.push(`الملف ${file.name} أكبر من الحد الآمن (80MB)`);
        continue;
      }
      const zip = await JSZip.loadAsync(file);
      packName = file.name.replace(/\.(zip|wastickers)$/i, '') || packName;
      source = file.name;

      // Optional manifest.json reading
      const manifestEntry = zip.file(/manifest\.json$/i)[0];
      if (manifestEntry) {
        try {
          const json = JSON.parse(await manifestEntry.async('text'));
          if (json.name || json.title) packName = json.name || json.title;
          if (json.author || json.publisher) author = json.author || json.publisher;
        } catch {
          // ignore malformed manifest
        }
      }

      // Check title.txt / author.txt used by .wastickers
      const titleTxt = zip.file(/title\.txt$/i)[0];
      if (titleTxt) packName = (await titleTxt.async('text')).trim() || packName;
      const authorTxt = zip.file(/author\.txt$/i)[0];
      if (authorTxt) author = (await authorTxt.async('text')).trim() || author;

      const entries = Object.values(zip.files).filter(
        (e) =>
          !e.dir &&
          /\.(png|webp|jpg|jpeg|gif|svg)$/i.test(e.name) &&
          !e.name.toLowerCase().includes('tray') &&
          !e.name.toLowerCase().includes('__macosx')
      );

      entries.sort((a, b) => a.name.localeCompare(b.name));
      for (const entry of entries.slice(0, 60)) {
        try {
          const raw = await entry.async('blob');
          if (raw.size > MAX_ENTRY_BYTES) {
            warnings.push(`تجاوز الملف كبير الحجم (>15MB): ${entry.name}`);
            continue;
          }
          const mime = entry.name.toLowerCase().endsWith('.webp')
            ? 'image/webp'
            : entry.name.toLowerCase().endsWith('.gif')
              ? 'image/gif'
              : entry.name.toLowerCase().endsWith('.svg')
                ? 'image/svg+xml'
                : 'image/png';
          if (mime === 'image/svg+xml') {
            const svgText = await raw.text();
            if (/<script|on\w+\s*=|javascript:|<foreignObject/i.test(svgText)) {
              warnings.push(`تم حظر ملف SVG غير آمن: ${entry.name}`);
              continue;
            }
          }
          const blob = new Blob([raw], { type: mime });
          const dataUrl = await fileToDataUrl(blob);
          const img = await loadImage(dataUrl);
          const clean = createCanvasFromImage(img, 512);
          const pngUrl = clean.toDataURL('image/png');
          stickers.push({
            id: createId('stk'),
            name: entry.name.split('/').pop()?.replace(/\.[^.]+$/, '') || `sticker_${stickers.length + 1}`,
            emoji: '😄',
            dataUrl: pngUrl,
            originalDataUrl: pngUrl,
            width: clean.width,
            height: clean.height,
            isAnimated: mime === 'image/gif',
            animatedBlob: mime === 'image/gif' ? blob : undefined,
            animatedMime: mime === 'image/gif' ? 'image/gif' : undefined,
            createdAt: Date.now(),
            updatedAt: Date.now(),
            sourceNote: file.name,
          });
        } catch {
          warnings.push(`تجاوز الملف غير القابل للقراءة: ${entry.name}`);
        }
      }

      const tgsCount = Object.keys(zip.files).filter((n) => n.toLowerCase().endsWith('.tgs')).length;
      if (tgsCount > 0) {
        warnings.push(`يحتوي البكج على ${tgsCount} ملف .tgs (Lottie متجه) — يمكن تعديل الصور الثابتة و GIF/WebP مباشرة.`);
      }
    } else if (/\.(png|webp|jpg|jpeg|gif|svg)$/i.test(lower)) {
      if (lower.endsWith('.svg')) {
        const svgText = await file.text();
        if (/<script|on\w+\s*=|javascript:|<foreignObject/i.test(svgText)) {
          warnings.push(`تم حظر ملف SVG غير آمن: ${file.name}`);
          continue;
        }
      }
      const dataUrl = await fileToDataUrl(file);
      const img = await loadImage(dataUrl);
      const clean = createCanvasFromImage(img, 512);
      const pngUrl = clean.toDataURL('image/png');
      stickers.push({
        id: createId('stk'),
        name: file.name.replace(/\.[^.]+$/, ''),
        emoji: '✨',
        dataUrl: pngUrl,
        originalDataUrl: pngUrl,
        width: clean.width,
        height: clean.height,
        isAnimated: lower.endsWith('.gif'),
        animatedBlob: lower.endsWith('.gif') ? file : undefined,
        animatedMime: lower.endsWith('.gif') ? 'image/gif' : undefined,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        sourceNote: file.name,
      });
    } else {
      warnings.push(`صيغة غير مدعومة: ${file.name}`);
    }
  }

  if (stickers.length === 0) {
    throw new Error('لم يتم العثور على ستيكرات صالحة داخل الملفات المختارة');
  }

  return {
    packName,
    author,
    shortName: sanitizeSlug(packName),
    source,
    stickers,
    warnings,
  };
}

function withProxy(url: string, proxyBase: string): string {
  const clean = proxyBase.trim();
  if (!clean) return url;
  if (clean.includes('{url}')) return clean.replace('{url}', encodeURIComponent(url));
  const sep = clean.includes('?') ? '&' : '?';
  return `${clean}${sep}url=${encodeURIComponent(url)}`;
}

/** Import sticker pack from a share URL (Telegram t.me/addstickers/... OR direct zip/image URL) */
export async function importPackFromUrl(
  rawUrl: string,
  settings: EditorSettings,
  onProgress?: (label: string, pct: number) => void
): Promise<ImportedPackResult> {
  const url = rawUrl.trim();
  if (!url) throw new Error('أدخل رابط مشاركة البكج أولاً');

  const tgName = parseTelegramPackName(url);
  if (tgName) {
    onProgress?.(`جاري الاتصال ببكج تلجرام: ${tgName}`, 10);
    const proxy = settings.corsProxyUrl.trim();
    const token = settings.telegramBotToken.trim();

    if (!token && !proxy) {
      throw new Error(
        'لاستيراد رابط تلجرام مباشرة داخل المتصفح، أدخل Telegram Bot Token المجاني (من @BotFather) في الإعدادات أدناه، أو أضف رابط Cloudflare Worker المرفق بالمشروع. يمكنك أيضاً رفع ملف .zip أو .wastickers مباشرة!'
      );
    }

    let stickersMeta: Array<{ file_id: string; emoji?: string; is_animated?: boolean; is_video?: boolean }> = [];
    let title = tgName;
    let fileBaseBuilder: (filePath: string) => string;

    if (token) {
      const apiBase = `https://api.telegram.org/bot${token}`;
      const setResp = await fetch(`${apiBase}/getStickerSet?name=${encodeURIComponent(tgName)}`);
      const setJson = await setResp.json();
      if (!setJson.ok) {
        throw new Error(setJson.description || 'تعذر جلب بكج تلجرام — تأكد من اسم البكج و Bot Token');
      }
      title = setJson.result.title || tgName;
      stickersMeta = setJson.result.stickers || [];
      fileBaseBuilder = (fp) => `https://api.telegram.org/file/bot${token}/${fp}`;
    } else {
      // Proxy worker endpoint handles /api/telegram?name=...
      const workerUrl = `${proxy.replace(/\/$/, '')}/?pack=${encodeURIComponent(tgName)}`;
      const resp = await fetch(workerUrl);
      if (!resp.ok) throw new Error('تعذر جلب البكج عبر الـ Proxy Worker');
      const data = await resp.json();
      title = data.title || tgName;
      stickersMeta = data.stickers || [];
      fileBaseBuilder = (fp) => fp;
    }

    const stickers: StickerItem[] = [];
    const warnings: string[] = [];
    const slice = stickersMeta.slice(0, 40);

    for (let i = 0; i < slice.length; i++) {
      const meta = slice[i];
      onProgress?.(`جاري فك الستيكر ${i + 1} من ${slice.length}`, 15 + Math.round((i / slice.length) * 80));

      if (meta.is_animated) {
        warnings.push(`الستيكر #${i + 1} بصيغة TGS متجهة — تم تجاوزه.`);
        continue;
      }

      try {
        let downloadUrl: string;
        if (token) {
          const gf = await fetch(
            `https://api.telegram.org/bot${token}/getFile?file_id=${encodeURIComponent(meta.file_id)}`
          );
          const gfj = await gf.json();
          if (!gfj.ok || !gfj.result?.file_path) continue;
          downloadUrl = fileBaseBuilder(gfj.result.file_path);
        } else {
          downloadUrl = (meta as unknown as { url: string }).url;
        }

        const fResp = await fetch(downloadUrl);
        if (!fResp.ok) continue;
        const blob = await fResp.blob();

        if (meta.is_video) {
          stickers.push({
            id: createId('stk'),
            name: `${tgName}_${i + 1}`,
            emoji: meta.emoji || '🎬',
            dataUrl: '',
            width: 512,
            height: 512,
            isAnimated: true,
            animatedBlob: blob,
            animatedMime: 'video/webm',
            createdAt: Date.now(),
            updatedAt: Date.now(),
            sourceNote: `t.me/addstickers/${tgName}`,
          });
          continue;
        }

        const dataUrl = await fileToDataUrl(blob);
        const img = await loadImage(dataUrl);
        const c = createCanvasFromImage(img, 512);
        const pngUrl = c.toDataURL('image/png');
        stickers.push({
          id: createId('stk'),
          name: `${tgName}_${i + 1}`,
          emoji: meta.emoji || '😄',
          dataUrl: pngUrl,
          originalDataUrl: pngUrl,
          width: c.width,
          height: c.height,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          sourceNote: `t.me/addstickers/${tgName}`,
        });
      } catch {
        warnings.push(`تعذر تحميل الستيكر #${i + 1} (قد يمنع المتصفح تنزيل الملف بدون CORS Proxy)`);
      }
    }

    if (stickers.length === 0) {
      throw new Error(
        'تم قراءة بيانات البكج لكن المتصفح منع تحميل الصور مباشرة (CORS). فعّل رابط Cloudflare Worker المرفق في مجلد cloudflare-worker لحل المشكلة بالكامل!'
      );
    }

    onProgress?.('تم استيراد البكج بنجاح!', 100);
    return {
      packName: title,
      author: 'Telegram',
      shortName: sanitizeSlug(tgName),
      source: `https://t.me/addstickers/${tgName}`,
      stickers,
      warnings,
    };
  }

  // Direct URL (.zip, .wastickers, or single image/GIF) — HTTPS only
  if (!/^https:\/\//i.test(url)) {
    throw new Error('لحمايتك، أدخل رابطاً آمناً يبدأ بـ https:// أو رابط بكج تلجرام t.me/addstickers/...');
  }

  onProgress?.('جاري تنزيل الملف من الرابط...', 25);
  const fetchUrl = withProxy(url, settings.corsProxyUrl);
  let resp: Response;
  try {
    resp = await fetch(fetchUrl);
  } catch {
    throw new Error(
      'الموقع يمنع الاستيراد المباشر من المتصفح (سياسة CORS). جرّب إضافة رابط Cloudflare Worker في الإعدادات، أو نزّل الملف وارفعه من زر "رفع ملفات / ZIP".'
    );
  }
  if (!resp.ok) {
    throw new Error(`فشل التحميل من الرابط (HTTP ${resp.status})`);
  }

  const blob = await resp.blob();
  const filename = url.split('/').pop()?.split('?')[0] || 'imported_pack';
  const ext = blob.type.includes('zip') || /\.zip$/i.test(filename)
    ? '.zip'
    : /\.wastickers$/i.test(filename)
      ? '.wastickers'
      : blob.type.includes('gif')
        ? '.gif'
        : blob.type.includes('webp')
          ? '.webp'
          : '.png';
  const file = new File([blob], filename.includes('.') ? filename : `${filename}${ext}`, {
    type: blob.type,
  });
  onProgress?.('جاري فك الملفات...', 70);
  return importPackFromFiles([file]);
}

/** Export complete Sticker Pack as ZIP ready for Telegram, WhatsApp, and Instagram */
export async function exportPackAsZip(
  pack: StickerPack,
  mode: 'all' | 'telegram' | 'whatsapp' | 'instagram' | 'wastickers' = 'all',
  onProgress?: (pct: number) => void
): Promise<Blob> {
  if (pack.stickers.length === 0) throw new Error('البكج فارغ! أضف ستيكر واحد على الأقل.');

  const zip = new JSZip();
  const safeName = sanitizeSlug(pack.shortName || pack.name);

  if (mode === 'wastickers') {
    zip.file('title.txt', pack.name);
    zip.file('author.txt', pack.author || 'Sticker Studio');
    const tray = await buildTrayIcon(pack.stickers[0]?.dataUrl);
    zip.file('tray.png', tray);

    for (let i = 0; i < pack.stickers.length; i++) {
      const s = pack.stickers[i];
      if (s.dataUrl) {
        const img = await loadImage(s.dataUrl);
        const c = document.createElement('canvas');
        c.width = 512;
        c.height = 512;
        const ctx = c.getContext('2d')!;
        const scale = Math.min(500 / img.width, 500 / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, (512 - dw) / 2, (512 - dh) / 2, dw, dh);
        const { blob } = await exportWebPUnderSize(c, 100);
        zip.file(`${String(i + 1).padStart(2, '0')}.webp`, blob);
      }
      onProgress?.(Math.round(((i + 1) / pack.stickers.length) * 95));
    }
    return zip.generateAsync({ type: 'blob' });
  }

  const manifest = {
    name: pack.name,
    shortName: safeName,
    author: pack.author || 'Sticker Studio',
    description: pack.description || '',
    count: pack.stickers.length,
    exportedAt: new Date().toISOString(),
    stickers: pack.stickers.map((s, i) => ({
      index: i + 1,
      name: s.name,
      emoji: s.emoji,
      animated: Boolean(s.isAnimated),
    })),
  };
  zip.file('manifest.json', JSON.stringify(manifest, null, 2));

  const tray = await buildTrayIcon(pack.stickers[0]?.dataUrl);
  zip.file('tray_icon_96x96.png', tray);

  const tgFolder = mode === 'all' || mode === 'telegram' ? zip.folder('telegram_512px') : null;
  const waFolder = mode === 'all' || mode === 'whatsapp' ? zip.folder('whatsapp_webp_100kb') : null;
  const igFolder = mode === 'all' || mode === 'instagram' ? zip.folder('instagram_1080px') : null;

  for (let i = 0; i < pack.stickers.length; i++) {
    const s = pack.stickers[i];
    const num = String(i + 1).padStart(2, '0');

    if (s.animatedBlob && s.isAnimated) {
      const ext = s.animatedMime?.includes('webm')
        ? 'webm'
        : s.animatedMime?.includes('webp')
          ? 'webp'
          : 'gif';
      if (tgFolder) tgFolder.file(`${num}_${sanitizeSlug(s.name)}.${ext}`, s.animatedBlob);
      if (waFolder && ext === 'webp') waFolder.file(`${num}.webp`, s.animatedBlob);
    }

    if (s.dataUrl) {
      const img = await loadImage(s.dataUrl);

      if (tgFolder) {
        const c = createCanvasFromImage(img, 512);
        tgFolder.file(`${num}_${sanitizeSlug(s.name)}.png`, await canvasToBlob(c, 'image/png', 1));
      }
      if (waFolder) {
        const c = document.createElement('canvas');
        c.width = 512;
        c.height = 512;
        const ctx = c.getContext('2d')!;
        const scale = Math.min(504 / img.width, 504 / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, (512 - dw) / 2, (512 - dh) / 2, dw, dh);
        const { blob } = await exportWebPUnderSize(c, 100);
        waFolder.file(`${num}.webp`, blob);
      }
      if (igFolder) {
        const c = document.createElement('canvas');
        c.width = 1080;
        c.height = 1080;
        const ctx = c.getContext('2d')!;
        const scale = Math.min(1040 / img.width, 1040 / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, (1080 - dw) / 2, (1080 - dh) / 2, dw, dh);
        igFolder.file(`${num}_${sanitizeSlug(s.name)}_1080.png`, await canvasToBlob(c, 'image/png', 1));
      }
    }
    onProgress?.(Math.round(((i + 1) / pack.stickers.length) * 95));
  }

  return zip.generateAsync({ type: 'blob' });
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function copyCanvasPngToClipboard(canvas: HTMLCanvasElement): Promise<void> {
  if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
    throw new Error('المتصفح لا يدعم نسخ الصور مباشرة — استخدم زر التحميل PNG.');
  }
  const blob = await canvasToBlob(canvas, 'image/png', 1);
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
}
