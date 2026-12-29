import React, { useEffect, useRef, useState } from 'react';
import { Download, Film, Pause, Play, Plus, Sparkles, Upload } from 'lucide-react';
import {
  decodeGifFile,
  encodeAnimatedWebP,
  encodeFramesToWebM,
  renderAnimatedFrame,
  type DecodedGif,
} from '../lib/gifUtils';
import { DEFAULT_BORDER, type StickerItem } from '../types/sticker';
import { formatBytes } from '../lib/imageUtils';
import { triggerDownload } from '../lib/packIO';
import { createId } from '../lib/storage';
import { StudioDialog } from './StudioDialog';

interface GifConverterModalProps {
  open: boolean;
  onClose: () => void;
  onAddSticker: (item: StickerItem) => void;
  onEditFirstFrame: (dataUrl: string, name: string) => void;
}

export const GifConverterModal: React.FC<GifConverterModalProps> = ({
  open,
  onClose,
  onAddSticker,
  onEditFirstFrame,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);

  const [gif, setGif] = useState<DecodedGif | null>(null);
  const [fileName, setFileName] = useState('animated_sticker');
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [fit, setFit] = useState<'contain' | 'cover'>('contain');
  const [startIdx, setStartIdx] = useState(0);
  const [endIdx, setEndIdx] = useState(0);
  const [frameSkip, setFrameSkip] = useState(1);
  const [removeBg, setRemoveBg] = useState(false);
  const [bgColor, setBgColor] = useState('#ffffff');
  const [tolerance, setTolerance] = useState(35);
  const [borderEnabled, setBorderEnabled] = useState(false);
  const [borderColor, setBorderColor] = useState('#ffffff');
  const [borderWidth, setBorderWidth] = useState(8);
  const [format, setFormat] = useState<'webp' | 'webm'>('webp');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<{ blob: Blob; name: string; mime: string } | null>(null);

  const loadFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setStatus('جاري تحليل إطارات الـ GIF...');
    setLastResult(null);
    try {
      const decoded = await decodeGifFile(file);
      setGif(decoded);
      setFileName(file.name.replace(/\.gif$/i, '') || 'gif_sticker');
      setStartIdx(0);
      setEndIdx(decoded.frames.length - 1);
      // Auto-suggest frame skip for huge GIFs so file size stays tiny
      setFrameSkip(decoded.frames.length > 45 ? 2 : 1);
      setStatus(`تم تحميل ${decoded.frames.length} إطار (${(decoded.totalDuration / 1000).toFixed(1)} ثانية)`);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'تعذر قراءة ملف GIF');
    } finally {
      setBusy(false);
    }
  };

  // Live animated preview loop
  useEffect(() => {
    if (!open || !gif || !previewRef.current) return;
    const canvas = previewRef.current;
    const ctx = canvas.getContext('2d')!;

    const selected = gif.frames
      .slice(startIdx, Math.max(startIdx + 1, endIdx + 1))
      .filter((_, idx) => idx % frameSkip === 0);

    if (selected.length === 0) return;

    let idx = 0;
    let timer = 0;
    let alive = true;

    const drawFrame = () => {
      if (!alive) return;
      const f = selected[idx % selected.length];
      const rendered = renderAnimatedFrame(f.canvas, 280, {
        fit,
        removeBgColor: removeBg ? bgColor : null,
        tolerance,
        border: {
          ...DEFAULT_BORDER,
          enabled: borderEnabled,
          color: borderColor,
          width: borderWidth,
          shadowEnabled: borderEnabled,
        },
      });
      ctx.clearRect(0, 0, 280, 280);
      ctx.drawImage(rendered, 0, 0);

      if (playing) {
        idx = (idx + 1) % selected.length;
        const delay = Math.max(25, (f.delay * frameSkip) / speed);
        timer = window.setTimeout(drawFrame, delay);
      }
    };

    drawFrame();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [open, gif, startIdx, endIdx, frameSkip, speed, fit, removeBg, bgColor, tolerance, borderEnabled, borderColor, borderWidth, playing]);

  const buildProcessedFrames = () => {
    if (!gif) return [];
    const slice = gif.frames
      .slice(startIdx, Math.max(startIdx + 1, endIdx + 1))
      .filter((_, idx) => idx % frameSkip === 0)
      .slice(0, 60);

    return slice.map((f) => ({
      canvas: renderAnimatedFrame(f.canvas, 512, {
        fit,
        removeBgColor: removeBg ? bgColor : null,
        tolerance,
        border: {
          ...DEFAULT_BORDER,
          enabled: borderEnabled,
          color: borderColor,
          width: borderWidth,
          shadowEnabled: false,
        },
      }),
      delay: Math.max(25, (f.delay * frameSkip) / speed),
    }));
  };

  const handleConvert = async (saveToPack: boolean) => {
    if (!gif) return;
    setBusy(true);
    setProgress(5);
    setStatus(format === 'webm' ? 'جاري تسجيل ستيكر تلجرام WebM (حتى 3 ثواني)...' : 'جاري تجميع Animated WebP شفاف لواتساب...');

    try {
      const processed = buildProcessedFrames();
      const blob =
        format === 'webm'
          ? await encodeFramesToWebM(processed, 512, 1, 3000, setProgress)
          : await encodeAnimatedWebP(processed, 512, 512, 0.72, 500 * 1024, setProgress);

      const ext = format === 'webm' ? 'webm' : 'webp';
      const mime = format === 'webm' ? 'video/webm' : 'image/webp';
      const outName = `${fileName}.${ext}`;
      setLastResult({ blob, name: outName, mime });
      setStatus(`تم التحويل بنجاح! الحجم: ${formatBytes(blob.size)} (${ext.toUpperCase()})`);

      if (saveToPack) {
        const previewUrl = processed[0].canvas.toDataURL('image/png');
        onAddSticker({
          id: createId('stk'),
          name: fileName,
          emoji: '🎬',
          dataUrl: previewUrl,
          originalDataUrl: previewUrl,
          isAnimated: true,
          animatedBlob: blob,
          animatedMime: mime,
          width: 512,
          height: 512,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          platformHint: format === 'webm' ? 'telegram-video' : 'whatsapp-animated',
        });
      } else {
        triggerDownload(blob, outName);
      }
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'فشل تحويل GIF');
    } finally {
      setBusy(false);
    }
  };

  const selectedCount = gif
    ? gif.frames.slice(startIdx, Math.max(startIdx + 1, endIdx + 1)).filter((_, i) => i % frameSkip === 0).length
    : 0;
  const estDuration = gif
    ? (gif.frames
        .slice(startIdx, Math.max(startIdx + 1, endIdx + 1))
        .filter((_, i) => i % frameSkip === 0)
        .reduce((acc, f) => acc + (f.delay * frameSkip) / speed, 0) /
        1000)
    : 0;

  return (
    <StudioDialog
      open={open}
      onClose={onClose}
      title="محوّل GIF إلى ستيكر متحرك"
      subtitle="حوّل أي GIF إلى ستيكر واتساب (Animated WebP شفاف) أو ستيكر تلجرام (WebM ≤ 3 ثواني)"
      icon={<Film className="w-5 h-5" />}
      maxWidthClass="w-[min(95vw,840px)]"
    >
      <div className="space-y-4">
        <input
          ref={fileRef}
          type="file"
          accept="image/gif"
          className="hidden"
          onChange={(e) => {
            loadFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />

        {!gif ? (
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              loadFile(e.dataTransfer.files?.[0]);
            }}
            onClick={() => fileRef.current?.click()}
            className="rounded-2xl border-2 border-dashed border-white/15 hover:border-cyan-400/60 bg-white/[0.02] p-12 text-center cursor-pointer transition-colors"
          >
            <Film className="w-12 h-12 mx-auto text-cyan-400 mb-3" />
            <p className="text-base font-bold text-white">اسحب ملف GIF هنا أو اضغط للاختيار</p>
            <p className="text-xs text-slate-400 mt-1.5">
              يتم فك الإطارات وعزل الخلفية وتحويل الصيغة بالكامل داخل متصفحك بدون رفع لأي سيرفر
            </p>
            <span className="mt-4 inline-flex items-center gap-2 btn-brand px-5 py-2.5 rounded-xl text-xs font-bold">
              <Upload className="w-4 h-4" />
              اختيار ملف GIF
            </span>
          </div>
        ) : (
          <div className="grid md:grid-cols-[300px_1fr] gap-5">
            {/* Preview column */}
            <div className="space-y-3">
              <div className="rounded-2xl checker-dark border border-white/10 p-2.5 flex items-center justify-center relative">
                <canvas ref={previewRef} width={280} height={280} className="w-full aspect-square rounded-xl" />
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  aria-label={playing ? 'إيقاف مؤقت' : 'تشغيل'}
                  className="absolute bottom-4 left-4 w-9 h-9 rounded-full bg-black/70 hover:bg-black text-white flex items-center justify-center border border-white/15"
                >
                  {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                </button>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
                <span>الإطارات: {selectedCount}</span>
                <span className={estDuration > 3 ? 'text-amber-400 font-bold' : ''}>
                  المدة: {estDuration.toFixed(1)}s {estDuration > 3 && '(تلجرام يقُصها لـ 3s)'}
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex-1 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold border border-white/10"
                >
                  تغيير GIF
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const url = gif.frames[startIdx]?.canvas.toDataURL('image/png');
                    if (url) {
                      onEditFirstFrame(url, fileName);
                      onClose();
                    }
                  }}
                  className="flex-1 py-2 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 text-violet-200 text-xs font-semibold border border-violet-400/30"
                >
                  تعديل إطار بالاستوديو
                </button>
              </div>
            </div>

            {/* Controls column */}
            <div className="space-y-4">
              {/* Target format */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFormat('webp')}
                  className={`p-3 rounded-xl border text-start transition-all ${
                    format === 'webp'
                      ? 'bg-emerald-500/15 border-emerald-400/60 text-white'
                      : 'bg-[#151824] border-white/10 text-slate-300'
                  }`}
                >
                  <p className="text-xs font-bold">واتساب Animated WebP</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">شفاف • 512×512 • ≤ 500KB</p>
                </button>
                <button
                  type="button"
                  onClick={() => setFormat('webm')}
                  className={`p-3 rounded-xl border text-start transition-all ${
                    format === 'webm'
                      ? 'bg-sky-500/15 border-sky-400/60 text-white'
                      : 'bg-[#151824] border-white/10 text-slate-300'
                  }`}
                >
                  <p className="text-xs font-bold">تلجرام Video WebM</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">VP9 • 512px • حتى 3 ثواني</p>
                </button>
              </div>

              <div className="rounded-xl bg-[#151824] border border-white/10 p-3.5 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs text-slate-300 space-y-1">
                    <div className="flex justify-between">
                      <span>السرعة</span>
                      <span className="text-cyan-300 font-bold">{speed.toFixed(2)}x</span>
                    </div>
                    <input
                      type="range"
                      min="0.4"
                      max="2.5"
                      step="0.1"
                      value={speed}
                      onChange={(e) => setSpeed(Number(e.target.value))}
                      className="studio-range"
                    />
                  </label>
                  <label className="text-xs text-slate-300 space-y-1">
                    <div className="flex justify-between">
                      <span>تخفيف الإطارات</span>
                      <span className="text-cyan-300 font-bold">كل {frameSkip}</span>
                    </div>
                    <input
                      type="range"
                      min="1"
                      max="4"
                      step="1"
                      value={frameSkip}
                      onChange={(e) => setFrameSkip(Number(e.target.value))}
                      className="studio-range"
                    />
                  </label>
                </div>

                {/* Trim range */}
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs text-slate-300 space-y-1">
                    <div className="flex justify-between">
                      <span>من إطار</span>
                      <span>{startIdx + 1}</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max={Math.max(0, gif.frames.length - 1)}
                      value={startIdx}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setStartIdx(v);
                        if (v > endIdx) setEndIdx(v);
                      }}
                      className="studio-range"
                    />
                  </label>
                  <label className="text-xs text-slate-300 space-y-1">
                    <div className="flex justify-between">
                      <span>إلى إطار</span>
                      <span>{endIdx + 1}</span>
                    </div>
                    <input
                      type="range"
                      min={startIdx}
                      max={Math.max(0, gif.frames.length - 1)}
                      value={endIdx}
                      onChange={(e) => setEndIdx(Number(e.target.value))}
                      className="studio-range"
                    />
                  </label>
                </div>

                {/* Fit mode */}
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-400">طريقة الاحتواء:</span>
                  <button
                    type="button"
                    onClick={() => setFit('contain')}
                    className={`px-3 py-1 rounded-lg border ${fit === 'contain' ? 'bg-violet-500/20 border-violet-400 text-white' : 'bg-white/5 border-white/10 text-slate-300'}`}
                  >
                    كامل (Contain)
                  </button>
                  <button
                    type="button"
                    onClick={() => setFit('cover')}
                    className={`px-3 py-1 rounded-lg border ${fit === 'cover' ? 'bg-violet-500/20 border-violet-400 text-white' : 'bg-white/5 border-white/10 text-slate-300'}`}
                  >
                    ملء المربع (Cover)
                  </button>
                </div>
              </div>

              {/* Chroma key + border */}
              <div className="rounded-xl bg-[#151824] border border-white/10 p-3.5 space-y-3">
                <label className="flex items-center justify-between text-xs font-bold text-slate-200 cursor-pointer">
                  <span className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-cyan-400" />
                    عزل لون الخلفية عن كل إطارات GIF (Chroma Key)
                  </span>
                  <input
                    type="checkbox"
                    checked={removeBg}
                    onChange={(e) => setRemoveBg(e.target.checked)}
                    className="w-4 h-4 rounded"
                  />
                </label>
                {removeBg && (
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      value={bgColor}
                      onChange={(e) => setBgColor(e.target.value)}
                      className="w-9 h-8 rounded bg-transparent cursor-pointer"
                    />
                    <label className="flex-1 text-xs text-slate-300 space-y-1">
                      <div className="flex justify-between">
                        <span>الحساسية</span>
                        <span>{tolerance}</span>
                      </div>
                      <input
                        type="range"
                        min="8"
                        max="90"
                        value={tolerance}
                        onChange={(e) => setTolerance(Number(e.target.value))}
                        className="studio-range"
                      />
                    </label>
                  </div>
                )}

                <label className="flex items-center justify-between text-xs font-bold text-slate-200 cursor-pointer pt-2 border-t border-white/10">
                  <span>إطار ستيكر أبيض / ملوّن حول الحركة</span>
                  <input
                    type="checkbox"
                    checked={borderEnabled}
                    onChange={(e) => setBorderEnabled(e.target.checked)}
                    className="w-4 h-4 rounded"
                  />
                </label>
                {borderEnabled && (
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      value={borderColor}
                      onChange={(e) => setBorderColor(e.target.value)}
                      className="w-9 h-8 rounded bg-transparent cursor-pointer"
                    />
                    <label className="flex-1 text-xs text-slate-300 space-y-1">
                      <div className="flex justify-between">
                        <span>سُمك الإطار</span>
                        <span>{borderWidth}px</span>
                      </div>
                      <input
                        type="range"
                        min="2"
                        max="20"
                        value={borderWidth}
                        onChange={(e) => setBorderWidth(Number(e.target.value))}
                        className="studio-range"
                      />
                    </label>
                  </div>
                )}
              </div>

              {/* Progress / Status */}
              {busy && (
                <div className="space-y-1">
                  <progress value={progress} max={100} className="w-full h-2 rounded-full overflow-hidden" />
                </div>
              )}
              {status && (
                <div className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-slate-200 flex items-center justify-between gap-2">
                  <span>{status}</span>
                  {lastResult && !busy && (
                    <button
                      type="button"
                      onClick={() => triggerDownload(lastResult.blob, lastResult.name)}
                      className="text-cyan-300 font-bold underline shrink-0"
                    >
                      تحميل مجدداً
                    </button>
                  )}
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleConvert(true)}
                  className="flex-1 btn-brand px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" />
                  تحويل وإضافة إلى البكج
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleConvert(false)}
                  className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-bold flex items-center gap-2 disabled:opacity-50"
                >
                  <Download className="w-4 h-4" />
                  تحميل مباشر ({format.toUpperCase()})
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </StudioDialog>
  );
};
