import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, Package, Share2 } from 'lucide-react';
import {
  PLATFORM_SPECS,
  type ExportPlatform,
  type StickerPack,
} from '../types/sticker';
import {
  canvasToBlob,
  exportWebPUnderSize,
  formatBytes,
} from '../lib/imageUtils';
import {
  copyCanvasPngToClipboard,
  exportPackAsZip,
  triggerDownload,
} from '../lib/packIO';
import { StudioDialog } from './StudioDialog';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  pack: StickerPack;
  renderCanvasForSize: (size: number) => HTMLCanvasElement;
  stickerName: string;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  onClose,
  pack,
  renderCanvasForSize,
  stickerName,
}) => {
  const [platform, setPlatform] = useState<ExportPlatform>('telegram-static');
  const [estimatedSize, setEstimatedSize] = useState<string>('...');
  const [sizeOk, setSizeOk] = useState(true);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Estimate current sticker file size for the selected platform
  useEffect(() => {
    if (!open) return;
    let alive = true;
    const calc = async () => {
      try {
        const spec = PLATFORM_SPECS[platform];
        const canvas = renderCanvasForSize(spec.size);
        let blob: Blob;
        if (platform === 'whatsapp-static') {
          blob = (await exportWebPUnderSize(canvas, spec.maxKB)).blob;
        } else {
          blob = await canvasToBlob(canvas, 'image/png', 1);
        }
        if (!alive) return;
        setEstimatedSize(formatBytes(blob.size));
        setSizeOk(blob.size <= spec.maxKB * 1024);
      } catch {
        if (alive) setEstimatedSize('—');
      }
    };
    calc();
    return () => {
      alive = false;
    };
  }, [open, platform, renderCanvasForSize]);

  const handleDownloadCurrent = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const spec = PLATFORM_SPECS[platform];
      const canvas = renderCanvasForSize(spec.size);
      const slug = (stickerName || 'sticker').replace(/[^a-zA-Z0-9\u0600-\u06FF_-]/g, '_');
      if (platform === 'whatsapp-static') {
        const { blob, quality } = await exportWebPUnderSize(canvas, spec.maxKB);
        triggerDownload(blob, `${slug}_whatsapp.webp`);
        setNotice(`تم تحميل WebP لواتساب بحجم ${formatBytes(blob.size)} (جودة ${Math.round(quality * 100)}%)`);
      } else if (platform === 'instagram-png') {
        const blob = await canvasToBlob(canvas, 'image/png', 1);
        triggerDownload(blob, `${slug}_instagram_1080.png`);
        setNotice(`تم تحميل PNG شفاف بدقة 1080×1080 (${formatBytes(blob.size)})`);
      } else {
        const blob = await canvasToBlob(canvas, 'image/png', 1);
        triggerDownload(blob, `${slug}_telegram_512.png`);
        setNotice(`تم تحميل PNG لتلجرام بحجم ${formatBytes(blob.size)}`);
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'فشل التصدير');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyPng = async () => {
    try {
      const size = platform === 'instagram-png' ? 1080 : 512;
      const canvas = renderCanvasForSize(size);
      await copyCanvasPngToClipboard(canvas);
      setCopied(true);
      setNotice('تم نسخ الستيكر الشفاف! الصقه مباشرة في إنستغرام ستوري أو واتساب ويب أو تلجرام.');
      setTimeout(() => setCopied(false), 2500);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'تعذر النسخ');
    }
  };

  const handleExportPack = async (mode: 'all' | 'telegram' | 'whatsapp' | 'instagram' | 'wastickers') => {
    setBusy(true);
    setProgress(0);
    setNotice(null);
    try {
      const blob = await exportPackAsZip(pack, mode, setProgress);
      const ext = mode === 'wastickers' ? 'wastickers' : 'zip';
      const name = `${(pack.shortName || 'sticker_pack').replace(/\s+/g, '_')}_${mode}.${ext}`;
      triggerDownload(blob, name);
      setNotice(`تم تجهيز البكج (${pack.stickers.length} ستيكر) وتحميل ${name} (${formatBytes(blob.size)})`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'فشل تصدير البكج');
    } finally {
      setBusy(false);
      setProgress(0);
    }
  };

  const spec = PLATFORM_SPECS[platform];

  return (
    <StudioDialog
      open={open}
      onClose={onClose}
      title="تصدير الستيكر أو البكج الكامل"
      subtitle="جاهز للتوافق الفوري مع تلجرام، واتساب، وإنستغرام ستوري"
      icon={<Share2 className="w-5 h-5" />}
      maxWidthClass="w-[min(95vw,760px)]"
    >
      <div className="space-y-5">
        {/* Current Sticker Export */}
        <div className="rounded-2xl bg-[#151824] border border-white/10 p-4 space-y-3">
          <h2 className="text-xs font-bold text-white">1. تصدير الستيكر الحالي في الاستوديو</h2>
          <div className="grid sm:grid-cols-3 gap-2">
            {(['telegram-static', 'whatsapp-static', 'instagram-png'] as ExportPlatform[]).map((p) => {
              const s = PLATFORM_SPECS[p];
              const active = platform === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPlatform(p)}
                  className={`p-3 rounded-xl border text-start transition-all ${
                    active
                      ? 'bg-violet-500/15 border-violet-400 text-white'
                      : 'bg-[#0e111a] border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold">{s.label}</span>
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ background: s.color }}
                    />
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1">{s.size}px • {s.format} • ≤ {s.maxKB}KB</p>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-black/25 border border-white/5 text-xs">
            <span className="text-slate-300">{spec.note}</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                sizeOk ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'
              }`}
            >
              الحجم المتوقع: {estimatedSize}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleDownloadCurrent}
              className="flex-1 btn-brand px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              تحميل {spec.format} لـ {spec.short}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleCopyPng}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-bold flex items-center gap-2"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              {copied ? 'تم النسخ!' : 'نسخ شفاف (للستوري/الويب)'}
            </button>
          </div>
        </div>

        {/* Full Pack Export */}
        <div className="rounded-2xl bg-[#151824] border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xs font-bold text-white flex items-center gap-2">
                <Package className="w-4 h-4 text-cyan-400" />
                2. تصدير البكج الكامل: {pack.name}
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                عدد الستيكرات في البكج: {pack.stickers.length} • يشمل tray_icon_96x96.png و manifest.json
              </p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy || pack.stickers.length === 0}
              onClick={() => handleExportPack('all')}
              className="p-3 rounded-xl btn-brand text-start disabled:opacity-40"
            >
              <p className="text-xs font-bold">بكج شامل لكل المنصات (.zip)</p>
              <p className="text-[10px] text-white/80 mt-0.5">
                مجلدات منفصلة لتلجرام 512px + واتساب WebP + إنستغرام 1080px
              </p>
            </button>

            <button
              type="button"
              disabled={busy || pack.stickers.length === 0}
              onClick={() => handleExportPack('wastickers')}
              className="p-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-start disabled:opacity-40 transition-colors"
            >
              <p className="text-xs font-bold text-emerald-200">ملف واتساب (.wastickers)</p>
              <p className="text-[10px] text-emerald-200/75 mt-0.5">
                مضغوط تحت 100KB مع أيقونة البكج جاهز لتطبيقات WhatsApp Sticker Maker
              </p>
            </button>

            <button
              type="button"
              disabled={busy || pack.stickers.length === 0}
              onClick={() => handleExportPack('telegram')}
              className="p-2.5 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 border border-sky-400/30 text-xs font-bold text-sky-200 disabled:opacity-40"
            >
              مجلد تلجرام فقط (PNG 512px + WebM)
            </button>
            <button
              type="button"
              disabled={busy || pack.stickers.length === 0}
              onClick={() => handleExportPack('instagram')}
              className="p-2.5 rounded-xl bg-pink-500/10 hover:bg-pink-500/20 border border-pink-400/30 text-xs font-bold text-pink-200 disabled:opacity-40"
            >
              مجلد إنستغرام ستوري فقط (PNG 1080px)
            </button>
          </div>

          {busy && progress > 0 && (
            <progress value={progress} max={100} className="w-full h-2 rounded-full" />
          )}
        </div>

        {/* Tip for Telegram @Stickers bot */}
        <div className="rounded-xl bg-sky-500/5 border border-sky-400/20 p-3 text-[11px] text-slate-300 leading-relaxed">
          <strong className="text-sky-300">طريقة الرفع السريع لتلجرام:</strong> نزّل مجلد تلجرام وأرسل الصور كملف (File بدون ضغط) لبوت{' '}
          <code className="text-white">@Stickers</code> بأمر <code className="text-cyan-300">/newpack</code> (للثابت) أو{' '}
          <code className="text-cyan-300">/newvideo</code> (للـ WebM المتحرك).
        </div>

        {notice && (
          <div className="px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-slate-100">
            {notice}
          </div>
        )}
      </div>
    </StudioDialog>
  );
};
