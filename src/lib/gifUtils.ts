import { decompressFrames, parseGIF } from 'gifuct-js';
import type { StickerBorder } from '../types/sticker';
import { applyStickerBorder, canvasToBlob } from './imageUtils';

export interface DecodedGifFrame {
  canvas: HTMLCanvasElement;
  delay: number; // ms
}

export interface DecodedGif {
  width: number;
  height: number;
  frames: DecodedGifFrame[];
  totalDuration: number;
}

/** Decode any animated GIF into individual RGBA canvases using gifuct-js (100% client-side) */
export async function decodeGifFile(file: Blob): Promise<DecodedGif> {
  const buffer = await file.arrayBuffer();
  const gif = parseGIF(buffer);
  const rawFrames = decompressFrames(gif, true);
  if (!rawFrames || rawFrames.length === 0) {
    throw new Error('لم يتم العثور على إطارات داخل ملف GIF');
  }

  const width = gif.lsd.width;
  const height = gif.lsd.height;

  const compCanvas = document.createElement('canvas');
  compCanvas.width = width;
  compCanvas.height = height;
  const compCtx = compCanvas.getContext('2d', { willReadFrequently: true })!;

  const patchCanvas = document.createElement('canvas');
  const patchCtx = patchCanvas.getContext('2d')!;

  const frames: DecodedGifFrame[] = [];
  let totalDuration = 0;

  for (const frame of rawFrames) {
    const { dims, patch, disposalType, delay } = frame;
    const saved =
      disposalType === 3 ? compCtx.getImageData(0, 0, width, height) : null;

    patchCanvas.width = dims.width;
    patchCanvas.height = dims.height;
    const imgData = new ImageData(new Uint8ClampedArray(patch), dims.width, dims.height);
    patchCtx.putImageData(imgData, 0, 0);
    compCtx.drawImage(patchCanvas, dims.left, dims.top);

    const frameCanvas = document.createElement('canvas');
    frameCanvas.width = width;
    frameCanvas.height = height;
    frameCanvas.getContext('2d')!.drawImage(compCanvas, 0, 0);

    const safeDelay = Math.max(20, delay || 100);
    frames.push({ canvas: frameCanvas, delay: safeDelay });
    totalDuration += safeDelay;

    if (disposalType === 2) {
      compCtx.clearRect(dims.left, dims.top, dims.width, dims.height);
    } else if (disposalType === 3 && saved) {
      compCtx.putImageData(saved, 0, 0);
    }
  }

  return { width, height, frames, totalDuration };
}

/** Render a processed 512x512 sticker frame (scale, crop-fit, chroma-key bg removal, border) */
export function renderAnimatedFrame(
  source: HTMLCanvasElement,
  size: number,
  options: {
    fit: 'contain' | 'cover';
    removeBgColor?: string | null;
    tolerance?: number;
    border?: StickerBorder;
    padding?: number;
  }
): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = size;
  out.height = size;
  const ctx = out.getContext('2d', { willReadFrequently: true })!;
  const pad = options.padding ?? (options.border?.enabled ? Math.min(options.border.width * 1.4, 36) : 8);
  const avail = size - pad * 2;

  const scale =
    options.fit === 'cover'
      ? Math.max(avail / source.width, avail / source.height)
      : Math.min(avail / source.width, avail / source.height);
  const dw = source.width * scale;
  const dh = source.height * scale;
  const dx = (size - dw) / 2;
  const dy = (size - dh) / 2;

  ctx.drawImage(source, dx, dy, dw, dh);

  // Optional chroma-key removal per frame
  if (options.removeBgColor) {
    const hex = options.removeBgColor.replace('#', '');
    const tr = parseInt(hex.slice(0, 2), 16) || 255;
    const tg = parseInt(hex.slice(2, 4), 16) || 255;
    const tb = parseInt(hex.slice(4, 6), 16) || 255;
    const tol = (options.tolerance ?? 38) * 2.55;
    const imgData = ctx.getImageData(0, 0, size, size);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      const dist = Math.sqrt(
        (d[i] - tr) ** 2 * 0.3 + (d[i + 1] - tg) ** 2 * 0.59 + (d[i + 2] - tb) ** 2 * 0.11
      ) * 1.85;
      if (dist <= tol) {
        d[i + 3] = 0;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  if (options.border?.enabled || options.border?.shadowEnabled) {
    return applyStickerBorder(out, options.border);
  }
  return out;
}

/**
 * Pure-JS Animated WebP RIFF Muxer for WhatsApp Animated Stickers!
 * Combines individual WebP frame blobs from canvas.toBlob('image/webp') into a single
 * looping ANIMATED WebP with full alpha channel — zero WASM or COOP/COEP headers needed!
 */
function writeUint32LE(arr: Uint8Array, offset: number, val: number) {
  arr[offset] = val & 0xff;
  arr[offset + 1] = (val >>> 8) & 0xff;
  arr[offset + 2] = (val >>> 16) & 0xff;
  arr[offset + 3] = (val >>> 24) & 0xff;
}

function writeUint24LE(arr: Uint8Array, offset: number, val: number) {
  arr[offset] = val & 0xff;
  arr[offset + 1] = (val >>> 8) & 0xff;
  arr[offset + 2] = (val >>> 16) & 0xff;
}

function extractWebPChunks(bytes: Uint8Array): { vp8Chunk: Uint8Array; alphaChunk: Uint8Array | null } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let pos = 12; // skip 'RIFF' + size + 'WEBP'
  let vp8Chunk: Uint8Array | null = null;
  let alphaChunk: Uint8Array | null = null;

  while (pos + 8 <= bytes.length) {
    const fourcc = String.fromCharCode(bytes[pos], bytes[pos + 1], bytes[pos + 2], bytes[pos + 3]);
    const size = view.getUint32(pos + 4, true);
    const paddedSize = size + (size % 2);
    const chunkBytes = bytes.slice(pos, pos + 8 + paddedSize);
    if (fourcc === 'ALPH') alphaChunk = chunkBytes;
    if (fourcc === 'VP8 ' || fourcc === 'VP8L') vp8Chunk = chunkBytes;
    pos += 8 + paddedSize;
  }

  if (!vp8Chunk) {
    throw new Error('المتصفح لم يُخرج إطار WebP صالح');
  }
  return { vp8Chunk, alphaChunk };
}

export async function encodeAnimatedWebP(
  frames: { canvas: HTMLCanvasElement; delay: number }[],
  width: number,
  height: number,
  quality = 0.72,
  maxBytes = 500 * 1024,
  onProgress?: (pct: number) => void
): Promise<Blob> {
  const buildWithQuality = async (q: number): Promise<Blob> => {
    const anmfChunks: Uint8Array[] = [];
    for (let i = 0; i < frames.length; i++) {
      const f = frames[i];
      const blob = await canvasToBlob(f.canvas, 'image/webp', q);
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const { vp8Chunk, alphaChunk } = extractWebPChunks(bytes);

      const payloadSize = (alphaChunk ? alphaChunk.length : 0) + vp8Chunk.length;
      const anmfPayloadLen = 16 + payloadSize;
      const paddedAnmf = anmfPayloadLen + (anmfPayloadLen % 2);
      const chunk = new Uint8Array(8 + paddedAnmf);
      chunk.set([0x41, 0x4e, 0x4d, 0x46], 0); // 'ANMF'
      writeUint32LE(chunk, 4, anmfPayloadLen);
      writeUint24LE(chunk, 8, 0); // Frame X / 2
      writeUint24LE(chunk, 11, 0); // Frame Y / 2
      writeUint24LE(chunk, 14, width - 1); // Frame width - 1
      writeUint24LE(chunk, 17, height - 1); // Frame height - 1
      writeUint24LE(chunk, 20, Math.max(20, Math.round(f.delay))); // Duration ms
      // Disposal = 1 (dispose to background), Blending = 1 (do not blend) -> 0b00000011 = 0x03
      chunk[23] = 0x03;

      let cursor = 24;
      if (alphaChunk) {
        chunk.set(alphaChunk, cursor);
        cursor += alphaChunk.length;
      }
      chunk.set(vp8Chunk, cursor);
      anmfChunks.push(chunk);
      onProgress?.(Math.round(((i + 1) / frames.length) * 85));
    }

    // VP8X header chunk (10 bytes payload, flags: Animation + Alpha)
    const vp8x = new Uint8Array(18);
    vp8x.set([0x56, 0x50, 0x38, 0x58], 0); // 'VP8X'
    writeUint32LE(vp8x, 4, 10);
    vp8x[8] = 0x12; // bit 1 = Animation (0x02), bit 4 = Alpha (0x10)
    writeUint24LE(vp8x, 12, width - 1);
    writeUint24LE(vp8x, 15, height - 1);

    // ANIM chunk (6 bytes payload)
    const anim = new Uint8Array(14);
    anim.set([0x41, 0x4e, 0x49, 0x4d], 0); // 'ANIM'
    writeUint32LE(anim, 4, 6);
    // Background BGRA = transparent (0,0,0,0)
    // Loop count = 0 (infinite)

    const bodySize =
      4 + vp8x.length + anim.length + anmfChunks.reduce((acc, c) => acc + c.length, 0);
    const out = new Uint8Array(8 + bodySize);
    out.set([0x52, 0x49, 0x46, 0x46], 0); // 'RIFF'
    writeUint32LE(out, 4, bodySize);
    out.set([0x57, 0x45, 0x42, 0x50], 8); // 'WEBP'
    let off = 12;
    out.set(vp8x, off);
    off += vp8x.length;
    out.set(anim, off);
    off += anim.length;
    for (const c of anmfChunks) {
      out.set(c, off);
      off += c.length;
    }
    return new Blob([out], { type: 'image/webp' });
  };

  let q = quality;
  let result = await buildWithQuality(q);
  while (result.size > maxBytes && q > 0.25) {
    q -= 0.14;
    result = await buildWithQuality(q);
  }
  onProgress?.(100);
  return result;
}

/**
 * Record processed animated frames as a Telegram-compatible WebM (VP9/VP8) sticker (≤ 3s!)
 */
export async function encodeFramesToWebM(
  frames: { canvas: HTMLCanvasElement; delay: number }[],
  size = 512,
  speed = 1,
  maxDurationMs = 3000,
  onProgress?: (pct: number) => void
): Promise<Blob> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('المتصفح لا يدعم تسجيل WebM. جرّب Chrome أو Edge أو التصدير كـ Animated WebP.');
  }

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
      ? 'video/webm;codecs=vp8'
      : 'video/webm';

  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, {
    mimeType: mime,
    videoBitsPerSecond: 580_000, // balanced so 3s stays under ~256KB!
  });

  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const done = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
    recorder.onerror = () => reject(new Error('حدث خطأ أثناء تحويل GIF إلى WebM'));
  });

  recorder.start();
  let elapsed = 0;
  let i = 0;
  const safeSpeed = Math.max(0.25, Math.min(4, speed));

  // Play at least once, capped strictly at 3s for Telegram video stickers
  const totalSingle = frames.reduce((s, f) => s + f.delay / safeSpeed, 0);
  const targetDuration = Math.min(maxDurationMs, Math.max(600, totalSingle));

  while (elapsed < targetDuration) {
    const f = frames[i % frames.length];
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(f.canvas, 0, 0, size, size);
    const wait = Math.max(20, Math.min(f.delay / safeSpeed, targetDuration - elapsed));
    await new Promise((r) => setTimeout(r, wait));
    elapsed += wait;
    i++;
    onProgress?.(Math.min(98, Math.round((elapsed / targetDuration) * 100)));
  }

  recorder.stop();
  const blob = await done;
  onProgress?.(100);
  return blob;
}
