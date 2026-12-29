import type {
  Adjustments,
  CropRect,
  OverlayLayer,
  ShapeMask,
  StickerBorder,
  TextLayer,
  TransformState,
} from '../types/sticker';

export const CANVAS_SIZE = 512;

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('تعذر تحميل الصورة'));
    img.src = src;
  });
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  type = 'image/png',
  quality = 0.92
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('فشل تحويل الصورة إلى ملف'));
      },
      type,
      quality
    );
  });
}

export function fileToDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('تعذر قراءة الملف'));
    reader.readAsDataURL(file);
  });
}

export function createCanvasFromImage(img: HTMLImageElement, maxDim = 1024): HTMLCanvasElement {
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
  const w = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
  const h = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, w, h);
  return canvas;
}

export function cloneCanvas(source: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = source.width;
  c.height = source.height;
  c.getContext('2d')!.drawImage(source, 0, 0);
  return c;
}

/** Draw shape clipping path centered at (0,0) with bounding width w, height h */
export function buildShapePath(
  ctx: CanvasRenderingContext2D,
  shape: ShapeMask,
  w: number,
  h: number,
  cornerRadius = 48
): void {
  const hw = w / 2;
  const hh = h / 2;
  ctx.beginPath();

  if (shape === 'circle') {
    ctx.ellipse(0, 0, hw, hh, 0, 0, Math.PI * 2);
  } else if (shape === 'rounded' || shape === 'squircle') {
    const r = Math.min(shape === 'squircle' ? Math.min(w, h) * 0.28 : cornerRadius, hw, hh);
    ctx.moveTo(-hw + r, -hh);
    ctx.lineTo(hw - r, -hh);
    ctx.quadraticCurveTo(hw, -hh, hw, -hh + r);
    ctx.lineTo(hw, hh - r);
    ctx.quadraticCurveTo(hw, hh, hw - r, hh);
    ctx.lineTo(-hw + r, hh);
    ctx.quadraticCurveTo(-hw, hh, -hw, hh - r);
    ctx.lineTo(-hw, -hh + r);
    ctx.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  } else if (shape === 'hexagon') {
    const rx = hw * 0.98;
    const ry = hh * 0.98;
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      const x = Math.cos(a) * rx;
      const y = Math.sin(a) * ry;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  } else if (shape === 'star') {
    const spikes = 5;
    const outerR = Math.min(hw, hh) * 0.98;
    const innerR = outerR * 0.48;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (Math.PI / spikes) * i - Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  } else if (shape === 'burst') {
    const spikes = 14;
    const outerR = Math.min(hw, hh) * 0.99;
    const innerR = outerR * 0.78;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (Math.PI / spikes) * i;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  } else if (shape === 'heart') {
    const s = Math.min(w, h) * 0.95;
    ctx.moveTo(0, s * 0.38);
    ctx.bezierCurveTo(-s * 0.52, s * 0.05, -s * 0.52, -s * 0.42, 0, -s * 0.14);
    ctx.bezierCurveTo(s * 0.52, -s * 0.42, s * 0.52, s * 0.05, 0, s * 0.38);
  } else if (shape === 'bubble') {
    const bw = hw * 0.96;
    const bh = hh * 0.76;
    const r = Math.min(bw, bh) * 0.32;
    const top = -hh * 0.92;
    const bot = top + bh * 2;
    ctx.moveTo(-bw + r, top);
    ctx.lineTo(bw - r, top);
    ctx.quadraticCurveTo(bw, top, bw, top + r);
    ctx.lineTo(bw, bot - r);
    ctx.quadraticCurveTo(bw, bot, bw - r, bot);
    ctx.lineTo(-bw * 0.12, bot);
    ctx.lineTo(-bw * 0.42, hh * 0.92);
    ctx.lineTo(-bw * 0.38, bot);
    ctx.lineTo(-bw + r, bot);
    ctx.quadraticCurveTo(-bw, bot, -bw, bot - r);
    ctx.lineTo(-bw, top + r);
    ctx.quadraticCurveTo(-bw, top, -bw + r, top);
  } else {
    ctx.rect(-hw, -hh, w, h);
  }
  ctx.closePath();
}

/** Check if adjustments have any non-default pixel effect */
export function hasPixelAdjustments(adj: Adjustments): boolean {
  return (
    adj.exposure !== 0 ||
    adj.vibrance !== 0 ||
    adj.warmth !== 0 ||
    adj.tint !== 0 ||
    adj.highlights !== 0 ||
    adj.shadows !== 0 ||
    adj.clarity !== 0 ||
    adj.sharpen !== 0 ||
    adj.vignette !== 0 ||
    adj.grain !== 0 ||
    adj.fade !== 0
  );
}

/** Build fast CSS filter string for real-time preview */
export function buildCssFilter(adj: Adjustments): string {
  const b = Math.max(0, 1 + adj.brightness / 100 + adj.exposure / 160);
  const c = Math.max(0, 1 + adj.contrast / 100 + adj.clarity / 220);
  const s = Math.max(0, 1 + adj.saturation / 100 + adj.vibrance / 180);
  const parts: string[] = [];
  if (b !== 1) parts.push(`brightness(${b.toFixed(3)})`);
  if (c !== 1) parts.push(`contrast(${c.toFixed(3)})`);
  if (s !== 1) parts.push(`saturate(${s.toFixed(3)})`);
  if (adj.hue !== 0) parts.push(`hue-rotate(${adj.hue}deg)`);
  if (adj.sepia > 0) parts.push(`sepia(${(adj.sepia / 100).toFixed(2)})`);
  if (adj.grayscale > 0) parts.push(`grayscale(${(adj.grayscale / 100).toFixed(2)})`);
  if (adj.invert > 0) parts.push(`invert(${(adj.invert / 100).toFixed(2)})`);
  if (adj.blur > 0) parts.push(`blur(${adj.blur.toFixed(1)}px)`);
  return parts.length > 0 ? parts.join(' ') : 'none';
}

function clamp(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

/** Apply Snapseed/Photoshop grade pixel adjustments in-place on an offscreen canvas */
export function applyAdvancedPixelAdjustments(
  canvas: HTMLCanvasElement,
  adj: Adjustments
): void {
  const { width, height } = canvas;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;

  const needPixels =
    adj.exposure !== 0 ||
    adj.vibrance !== 0 ||
    adj.warmth !== 0 ||
    adj.tint !== 0 ||
    adj.highlights !== 0 ||
    adj.shadows !== 0 ||
    adj.fade !== 0 ||
    adj.grain !== 0 ||
    adj.sharpen > 0 ||
    adj.clarity > 0;

  if (needPixels) {
    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;

    // Optional unsharp-mask clarity/sharpen buffer
    let blurCopy: Uint8ClampedArray | null = null;
    const sharpAmount = (adj.sharpen * 0.75 + adj.clarity * 0.45) / 100;
    if (sharpAmount > 0.02) {
      blurCopy = new Uint8ClampedArray(data);
    }

    const expMult = Math.pow(2, adj.exposure / 100);
    const warmR = adj.warmth * 0.55;
    const warmB = -adj.warmth * 0.55;
    const tintG = -adj.tint * 0.45;
    const tintRB = adj.tint * 0.22;
    const vib = adj.vibrance / 100;
    const hl = adj.highlights / 100;
    const sh = adj.shadows / 100;
    const fadeAmt = (adj.fade / 100) * 38;
    const grainAmt = (adj.grain / 100) * 42;

    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a === 0) continue;

      let r = data[i];
      let g = data[i + 1];
      let b = data[i + 2];

      // Exposure
      if (adj.exposure !== 0) {
        r *= expMult;
        g *= expMult;
        b *= expMult;
      }

      // Warmth & Tint
      if (adj.warmth !== 0 || adj.tint !== 0) {
        r += warmR + tintRB;
        g += tintG;
        b += warmB + tintRB;
      }

      // Highlights & Shadows (luminance targeted)
      if (hl !== 0 || sh !== 0) {
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const shadowWeight = Math.pow(Math.max(0, 1 - lum), 1.8);
        const highlightWeight = Math.pow(Math.max(0, lum), 1.8);
        const delta = sh * 65 * shadowWeight + hl * 65 * highlightWeight;
        r += delta;
        g += delta;
        b += delta;
      }

      // Vibrance (boosts less-saturated colors more gently than saturation)
      if (vib !== 0) {
        const avg = (r + g + b) / 3;
        const maxC = Math.max(r, g, b);
        const satEst = (Math.abs(maxC - avg) * 2) / 255;
        const amt = vib * (1 - Math.min(1, satEst)) * 0.9;
        r += (r - avg) * amt;
        g += (g - avg) * amt;
        b += (b - avg) * amt;
      }

      // Fade (lift blacks like film)
      if (fadeAmt > 0) {
        const factor = 1 - adj.fade / 340;
        r = r * factor + fadeAmt;
        g = g * factor + fadeAmt;
        b = b * factor + fadeAmt;
      }

      // Grain (deterministic pseudo-random speckle)
      if (grainAmt > 0) {
        const noise = (Math.sin(i * 12.9898) * 43758.5453) % 1;
        const n = (noise - Math.floor(noise) - 0.5) * grainAmt;
        r += n;
        g += n;
        b += n;
      }

      data[i] = clamp(r);
      data[i + 1] = clamp(g);
      data[i + 2] = clamp(b);
    }

    // Lightweight 3x3 sharpening pass
    if (blurCopy && sharpAmount > 0.02) {
      const s = sharpAmount * 0.65;
      const stride = width * 4;
      for (let y = 1; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          const idx = y * stride + x * 4;
          if (data[idx + 3] === 0) continue;
          for (let c = 0; c < 3; c++) {
            const center = data[idx + c];
            const neighbors =
              (data[idx - 4 + c] +
                data[idx + 4 + c] +
                data[idx - stride + c] +
                data[idx + stride + c]) *
              0.25;
            data[idx + c] = clamp(center + (center - neighbors) * s);
          }
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }

  // Vignette overlay masked cleanly to existing alpha!
  if (adj.vignette > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    const rOuter = Math.hypot(width, height) * 0.58;
    const grad = ctx.createRadialGradient(
      width / 2,
      height / 2,
      rOuter * 0.32,
      width / 2,
      height / 2,
      rOuter
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(0,0,0,${Math.min(0.85, (adj.vignette / 100) * 0.85).toFixed(2)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}

/** Generate a sticker cutout outline border around transparent PNG alpha silhouette */
export function applyStickerBorder(
  sourceCanvas: HTMLCanvasElement,
  border: StickerBorder
): HTMLCanvasElement {
  const { width, height } = sourceCanvas;
  const out = document.createElement('canvas');
  out.width = width;
  out.height = height;
  const ctx = out.getContext('2d')!;

  if (border.enabled && border.width > 0) {
    const r = border.width;
    const steps = Math.max(16, Math.round(r * 2.2));
    // Build solid silhouette in border color
    const sil = document.createElement('canvas');
    sil.width = width;
    sil.height = height;
    const sCtx = sil.getContext('2d')!;
    sCtx.drawImage(sourceCanvas, 0, 0);
    sCtx.globalCompositeOperation = 'source-in';
    sCtx.fillStyle = border.color;
    sCtx.fillRect(0, 0, width, height);

    ctx.save();
    if (border.shadowEnabled) {
      ctx.shadowColor = border.shadowColor;
      ctx.shadowBlur = border.shadowBlur;
      ctx.shadowOffsetX = border.shadowOffsetX;
      ctx.shadowOffsetY = border.shadowOffsetY;
    }
    // Paint radial outline stamp
    const layer = document.createElement('canvas');
    layer.width = width;
    layer.height = height;
    const lCtx = layer.getContext('2d')!;
    for (let i = 0; i < steps; i++) {
      const angle = (Math.PI * 2 * i) / steps;
      lCtx.drawImage(sil, Math.cos(angle) * r, Math.sin(angle) * r);
    }
    // Inner ring fill for thick borders so no tiny pinholes appear
    if (r > 10) {
      for (let i = 0; i < steps; i += 2) {
        const angle = (Math.PI * 2 * i) / steps;
        lCtx.drawImage(sil, Math.cos(angle) * (r * 0.55), Math.sin(angle) * (r * 0.55));
      }
    }
    ctx.drawImage(layer, 0, 0);
    ctx.restore();
  } else if (border.shadowEnabled) {
    ctx.save();
    ctx.shadowColor = border.shadowColor;
    ctx.shadowBlur = border.shadowBlur;
    ctx.shadowOffsetX = border.shadowOffsetX;
    ctx.shadowOffsetY = border.shadowOffsetY;
    ctx.drawImage(sourceCanvas, 0, 0);
    ctx.restore();
    return out;
  }

  ctx.drawImage(sourceCanvas, 0, 0);
  return out;
}

/** Render a text layer with Arabic RTL support, stroke, shadow, and background pill */
export function drawTextLayer(ctx: CanvasRenderingContext2D, layer: TextLayer): void {
  ctx.save();
  ctx.globalAlpha = layer.opacity;
  ctx.translate(layer.x, layer.y);
  ctx.rotate((layer.rotate * Math.PI) / 180);
  ctx.scale(layer.scaleX, layer.scaleY);

  const fontStr = `${layer.italic ? 'italic ' : ''}${layer.fontWeight} ${layer.fontSize}px "${layer.fontFamily}", "Cairo", sans-serif`;
  ctx.font = fontStr;
  ctx.textBaseline = 'middle';
  ctx.textAlign = layer.align;

  // Determine direction for proper Arabic glyph shaping
  const hasArabic = /[\u0600-\u06FF]/.test(layer.text);
  const dir = layer.direction === 'auto' ? (hasArabic ? 'rtl' : 'ltr') : layer.direction;
  try {
    (ctx as CanvasRenderingContext2D & { direction: string }).direction = dir;
  } catch {
    // older browser ignore
  }

  const lines = layer.text.split('\n');
  const lineHeight = layer.fontSize * 1.24;
  const totalHeight = lines.length * lineHeight;
  const maxWidth = Math.max(...lines.map((l) => ctx.measureText(l || ' ').width), 10);

  if (layer.bgEnabled) {
    const padX = layer.bgPadding * 1.4;
    const padY = layer.bgPadding * 0.85;
    let rx = -maxWidth / 2 - padX;
    if (layer.align === 'right') rx = -maxWidth - padX;
    if (layer.align === 'left') rx = -padX;
    const ry = -totalHeight / 2 - padY;
    const rw = maxWidth + padX * 2;
    const rh = totalHeight + padY * 2;
    ctx.fillStyle = layer.bgColor;
    ctx.beginPath();
    const rad = Math.min(layer.bgRadius, rw / 2, rh / 2);
    ctx.roundRect(rx, ry, rw, rh, rad);
    ctx.fill();
  }

  if (layer.shadowBlur > 0) {
    ctx.shadowColor = layer.shadowColor;
    ctx.shadowBlur = layer.shadowBlur;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 3;
  }

  lines.forEach((line, idx) => {
    const y = -totalHeight / 2 + lineHeight * (idx + 0.5);
    if (layer.strokeWidth > 0) {
      ctx.lineWidth = layer.strokeWidth * 2;
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;
      ctx.strokeStyle = layer.strokeColor;
      ctx.strokeText(line, 0, y);
    }
    ctx.fillStyle = layer.color;
    ctx.fillText(line, 0, y);
  });

  ctx.restore();
}

/** Render full composition to a target canvas size (512 for Telegram/WhatsApp, 1080 for Instagram) */
export function renderComposition(params: {
  sourceCanvas: HTMLCanvasElement | null;
  drawingCanvas: HTMLCanvasElement | null;
  transform: TransformState;
  adjustments: Adjustments;
  border: StickerBorder;
  layers: OverlayLayer[];
  cropRect?: CropRect | null;
  outputSize?: number;
  skipEffects?: boolean; // for Before/After compare
}): HTMLCanvasElement {
  const {
    sourceCanvas,
    drawingCanvas,
    transform,
    adjustments,
    border,
    layers,
    outputSize = CANVAS_SIZE,
    skipEffects = false,
  } = params;

  const out = document.createElement('canvas');
  out.width = outputSize;
  out.height = outputSize;
  const ctx = out.getContext('2d')!;
  const ratio = outputSize / CANVAS_SIZE;

  const baseLayer = document.createElement('canvas');
  baseLayer.width = CANVAS_SIZE;
  baseLayer.height = CANVAS_SIZE;
  const bCtx = baseLayer.getContext('2d')!;

  if (sourceCanvas) {
    // Fit source cleanly inside 512x512 leaving room if border is enabled
    const pad = border.enabled && !skipEffects ? Math.min(border.width * 1.6, 54) : 14;
    const avail = CANVAS_SIZE - pad * 2;
    const fit = Math.min(avail / sourceCanvas.width, avail / sourceCanvas.height);
    const dw = sourceCanvas.width * fit;
    const dh = sourceCanvas.height * fit;

    bCtx.save();
    bCtx.translate(
      CANVAS_SIZE / 2 + (skipEffects ? 0 : transform.offsetX),
      CANVAS_SIZE / 2 + (skipEffects ? 0 : transform.offsetY)
    );
    if (!skipEffects) {
      bCtx.rotate((transform.rotate * Math.PI) / 180);
      const sx = transform.scaleX * (transform.flipX ? -1 : 1);
      const sy = transform.scaleY * (transform.flipY ? -1 : 1);
      const skX = Math.tan((transform.skewX * Math.PI) / 180);
      const skY = Math.tan((transform.skewY * Math.PI) / 180);
      bCtx.transform(sx, skY, skX, sy, 0, 0);

      if (transform.shapeMask !== 'none') {
        buildShapePath(bCtx, transform.shapeMask, dw, dh, transform.cornerRadius);
        bCtx.clip();
      }

      const cssFilter = buildCssFilter(adjustments);
      if (cssFilter !== 'none') bCtx.filter = cssFilter;
    }

    bCtx.drawImage(sourceCanvas, -dw / 2, -dh / 2, dw, dh);
    bCtx.restore();

    if (!skipEffects) {
      applyAdvancedPixelAdjustments(baseLayer, adjustments);
    }
  }

  // Merge freehand brush layer into subject before outline so border wraps drawings too!
  if (drawingCanvas && !skipEffects) {
    bCtx.drawImage(drawingCanvas, 0, 0, CANVAS_SIZE, CANVAS_SIZE);
  }

  const finalSubject = skipEffects ? baseLayer : applyStickerBorder(baseLayer, border);

  ctx.save();
  ctx.scale(ratio, ratio);
  ctx.drawImage(finalSubject, 0, 0);

  if (!skipEffects) {
    for (const layer of layers) {
      if (layer.type === 'text') {
        drawTextLayer(ctx, layer);
      } else {
        ctx.save();
        ctx.globalAlpha = layer.opacity;
        ctx.translate(layer.x, layer.y);
        ctx.rotate((layer.rotate * Math.PI) / 180);
        ctx.scale(layer.scaleX * (layer.flipX ? -1 : 1), layer.scaleY);
        ctx.font = `${layer.size}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(layer.content, 0, 0);
        ctx.restore();
      }
    }
  }

  ctx.restore();
  return out;
}

/** Smart Magic Wand Flood-Fill background removal (contiguous OR global color knock-out) */
export function removeBackgroundWand(
  canvas: HTMLCanvasElement,
  startX: number,
  startY: number,
  tolerance = 36,
  feather = 18,
  contiguous = true
): number {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return 0;
  const { width, height } = canvas;
  const ix = Math.max(0, Math.min(width - 1, Math.round(startX)));
  const iy = Math.max(0, Math.min(height - 1, Math.round(startY)));

  const img = ctx.getImageData(0, 0, width, height);
  const d = img.data;
  const p = (iy * width + ix) * 4;
  const tr = d[p];
  const tg = d[p + 1];
  const tb = d[p + 2];
  const ta = d[p + 3];
  if (ta === 0) return 0;

  const maxDist = tolerance * 2.55;
  const softDist = maxDist + feather * 1.8;
  let removed = 0;

  const colorDist = (idx: number) => {
    const dr = d[idx] - tr;
    const dg = d[idx + 1] - tg;
    const db = d[idx + 2] - tb;
    return Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11) * 1.85;
  };

  if (!contiguous) {
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      const dist = colorDist(i);
      if (dist <= maxDist) {
        d[i + 3] = 0;
        removed++;
      } else if (dist < softDist && feather > 0) {
        const factor = (dist - maxDist) / (softDist - maxDist);
        d[i + 3] = Math.round(d[i + 3] * factor);
      }
    }
  } else {
    const visited = new Uint8Array(width * height);
    const stack: number[] = [iy * width + ix];
    visited[iy * width + ix] = 1;

    while (stack.length > 0) {
      const curr = stack.pop()!;
      const x = curr % width;
      const y = (curr - x) / width;
      const idx = curr * 4;

      const dist = colorDist(idx);
      if (dist <= maxDist) {
        d[idx + 3] = 0;
        removed++;
        const neighbors = [
          x > 0 ? curr - 1 : -1,
          x < width - 1 ? curr + 1 : -1,
          y > 0 ? curr - width : -1,
          y < height - 1 ? curr + width : -1,
        ];
        for (const n of neighbors) {
          if (n >= 0 && !visited[n]) {
            visited[n] = 1;
            stack.push(n);
          }
        }
      } else if (dist < softDist && feather > 0) {
        const factor = (dist - maxDist) / (softDist - maxDist);
        d[idx + 3] = Math.round(d[idx + 3] * factor);
      }
    }
  }

  ctx.putImageData(img, 0, 0);
  return removed;
}

/** One-click auto corner background remover for solid/white/studio backgrounds */
export function autoRemoveCorners(
  canvas: HTMLCanvasElement,
  tolerance = 38,
  feather = 22
): number {
  const { width, height } = canvas;
  let total = 0;
  total += removeBackgroundWand(canvas, 2, 2, tolerance, feather, true);
  total += removeBackgroundWand(canvas, width - 3, 2, tolerance, feather, true);
  total += removeBackgroundWand(canvas, 2, height - 3, tolerance, feather, true);
  total += removeBackgroundWand(canvas, width - 3, height - 3, tolerance, feather, true);
  return total;
}

/** Lazy AI neural background removal powered by @imgly/background-removal via ESM CDN */
export async function removeBackgroundAI(
  sourceCanvas: HTMLCanvasElement,
  onProgress?: (label: string, progress: number) => void
): Promise<HTMLCanvasElement> {
  onProgress?.('جاري تحميل نموذج الذكاء الاصطناعي...', 5);
  const inputBlob = await canvasToBlob(sourceCanvas, 'image/png', 1);

  try {
    // Load dynamically from jsDelivr ESM so bundle stays ultra-light for GitHub Pages
    const modUrl = 'https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.5.5/+esm';
    const mod = await import(/* @vite-ignore */ modUrl);
    const removeBgFn = mod.removeBackground || mod.default;
    if (typeof removeBgFn !== 'function') {
      throw new Error('لم يتم العثور على دالة العزل في المكتبة');
    }

    const resultBlob: Blob = await removeBgFn(inputBlob, {
      progress: (key: string, current: number, total: number) => {
        if (!total) return;
        const pct = Math.min(98, Math.round((current / total) * 100));
        const label = key.includes('fetch')
          ? `جاري تنزيل نموذج AI (${pct}%)`
          : `جاري عزل الخلفية بدقة عالية (${pct}%)`;
        onProgress?.(label, pct);
      },
    });

    const url = URL.createObjectURL(resultBlob);
    try {
      const img = await loadImage(url);
      onProgress?.('تم العزل بنجاح!', 100);
      return createCanvasFromImage(img, Math.max(sourceCanvas.width, sourceCanvas.height));
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch (err) {
    throw new Error(
      err instanceof Error && err.message.includes('fetch')
        ? 'تعذر تحميل نموذج AI من الإنترنت. يمكنك استخدام "عزل تلقائي للخلفية" أو "العصا السحرية" محلياً فوراً بدون إنترنت!'
        : `تعذر تشغيل العزل بالذكاء الاصطناعي في هذا المتصفح (${err instanceof Error ? err.message : 'خطأ غير معروف'}). استخدم أداة العصا السحرية أو العزل التلقائي الفوري.`
    );
  }
}

/** Trim transparent padding around a sticker canvas */
export function trimTransparentBounds(canvas: HTMLCanvasElement, padding = 10): HTMLCanvasElement {
  const { width, height } = canvas;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const data = ctx.getImageData(0, 0, width, height).data;

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 12) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return cloneCanvas(canvas);

  const sx = Math.max(0, minX - padding);
  const sy = Math.max(0, minY - padding);
  const sw = Math.min(width - sx, maxX - minX + 1 + padding * 2);
  const sh = Math.min(height - sy, maxY - minY + 1 + padding * 2);

  const out = document.createElement('canvas');
  out.width = sw;
  out.height = sh;
  out.getContext('2d')!.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
  return out;
}

/** Apply normalized crop rectangle to a canvas */
export function cropCanvas(canvas: HTMLCanvasElement, rect: CropRect): HTMLCanvasElement {
  const sx = Math.max(0, Math.round(rect.x * canvas.width));
  const sy = Math.max(0, Math.round(rect.y * canvas.height));
  const sw = Math.max(8, Math.round(rect.w * canvas.width));
  const sh = Math.max(8, Math.round(rect.h * canvas.height));
  const out = document.createElement('canvas');
  out.width = Math.min(sw, canvas.width - sx);
  out.height = Math.min(sh, canvas.height - sy);
  out.getContext('2d')!.drawImage(canvas, sx, sy, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

/** Auto-compress WebP canvas under a target KB budget (e.g., 100KB for WhatsApp static stickers!) */
export async function exportWebPUnderSize(
  canvas: HTMLCanvasElement,
  maxKB = 100
): Promise<{ blob: Blob; quality: number }> {
  const maxBytes = maxKB * 1024;
  let quality = 0.92;
  let blob = await canvasToBlob(canvas, 'image/webp', quality);
  while (blob.size > maxBytes && quality > 0.18) {
    quality -= 0.08;
    blob = await canvasToBlob(canvas, 'image/webp', quality);
  }
  return { blob, quality: Math.max(0.18, quality) };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}
