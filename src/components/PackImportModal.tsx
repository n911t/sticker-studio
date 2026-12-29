import React, { useRef, useState } from 'react';
import { ChevronDown, FolderArchive, Link2, Loader2, PackagePlus, Settings2, Upload } from 'lucide-react';
import type { EditorSettings, StickerItem } from '../types/sticker';
import { importPackFromFiles, importPackFromUrl, type ImportedPackResult } from '../lib/packIO';
import { StudioDialog } from './StudioDialog';

interface PackImportModalProps {
  open: boolean;
  onClose: () => void;
  settings: EditorSettings;
  onSaveSettings: (next: EditorSettings) => void;
  onCommitPack: (result: ImportedPackResult, mode: 'new' | 'append') => void;
  onEditSingle: (item: StickerItem) => void;
}

export const PackImportModal: React.FC<PackImportModalProps> = ({
  open,
  onClose,
  settings,
  onSaveSettings,
  onCommitPack,
  onEditSingle,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [progressPct, setProgressPct] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<ImportedPackResult | null>(null);
  const [showConfig, setShowConfig] = useState(false);
  const [tokenDraft, setTokenDraft] = useState(settings.telegramBotToken);
  const [proxyDraft, setProxyDraft] = useState(settings.corsProxyUrl);

  const handleSaveConfig = () => {
    onSaveSettings({
      ...settings,
      telegramBotToken: tokenDraft.trim(),
      corsProxyUrl: proxyDraft.trim(),
    });
    setShowConfig(false);
  };

  const handleUrlImport = async () => {
    if (!url.trim()) return;
    setBusy(true);
    setError(null);
    setPreview(null);
    try {
      const liveSettings: EditorSettings = {
        ...settings,
        telegramBotToken: tokenDraft.trim() || settings.telegramBotToken,
        corsProxyUrl: proxyDraft.trim() || settings.corsProxyUrl,
      };
      const result = await importPackFromUrl(url, liveSettings, (label, pct) => {
        setProgressText(label);
        setProgressPct(pct);
      });
      setPreview(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر استيراد الرابط');
    } finally {
      setBusy(false);
    }
  };

  const handleFileImport = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBusy(true);
    setError(null);
    setPreview(null);
    setProgressText('جاري فك ضغط البكج...');
    setProgressPct(45);
    try {
      const result = await importPackFromFiles(files);
      setPreview(result);
      setProgressPct(100);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر قراءة الملفات');
    } finally {
      setBusy(false);
    }
  };

  return (
    <StudioDialog
      open={open}
      onClose={onClose}
      title="استيراد بكج ستيكرات وفكّه وتعديله"
      subtitle="استورد من رابط تلجرام أو رابط مباشر أو ارفع ملف ZIP / WASTICKERS لفك جميع الستيكرات وتعديلها"
      icon={<FolderArchive className="w-5 h-5" />}
      maxWidthClass="w-[min(95vw,820px)]"
    >
      <div className="space-y-4">
        {/* Link import box */}
        <div className="rounded-2xl bg-[#151824] border border-white/10 p-4 space-y-3">
          <label className="text-xs font-bold text-white flex items-center gap-2">
            <Link2 className="w-4 h-4 text-cyan-400" />
            رابط مشاركة البكج (Telegram / ZIP / صورة مباشرة)
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              dir="ltr"
              placeholder="https://t.me/addstickers/Animals  أو  https://example.com/pack.zip"
              className="flex-1 px-3 py-2.5 rounded-xl bg-[#0b0d14] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
              onKeyDown={(e) => e.key === 'Enter' && handleUrlImport()}
            />
            <button
              type="button"
              disabled={busy || !url.trim()}
              onClick={handleUrlImport}
              className="btn-brand px-5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />}
              جلب وفك البكج
            </button>
          </div>

          {/* Telegram Bot Token / Worker Config */}
          <button
            type="button"
            onClick={() => setShowConfig((s) => !s)}
            className="text-[11px] text-slate-300 hover:text-cyan-300 inline-flex items-center gap-1.5"
          >
            <Settings2 className="w-3.5 h-3.5" />
            إعدادات روابط تلجرام و CORS Proxy (اختياري)
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showConfig ? 'rotate-180' : ''}`} />
          </button>

          {showConfig && (
            <div className="rounded-xl bg-[#0b0d14] border border-white/10 p-3.5 space-y-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-300">
                  Telegram Bot Token (يُحفظ محلياً في متصفحك فقط)
                </label>
                <input
                  type="password"
                  dir="ltr"
                  value={tokenDraft}
                  onChange={(e) => setTokenDraft(e.target.value)}
                  placeholder="123456789:AAH..."
                  className="w-full px-3 py-2 rounded-lg bg-[#151824] border border-white/10 text-xs text-white focus:outline-none focus:border-violet-400"
                />
                <p className="text-[10px] text-slate-400">
                  تحصل عليه مجاناً خلال 20 ثانية من <code className="text-cyan-300">@BotFather</code> عبر أمر <code className="text-cyan-300">/newbot</code>
                </p>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-300">
                  رابط Cloudflare Worker Proxy (اختياري — يتجاوز قيود CORS تماماً)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={proxyDraft}
                  onChange={(e) => setProxyDraft(e.target.value)}
                  placeholder="https://my-sticker-proxy.workers.dev"
                  className="w-full px-3 py-2 rounded-lg bg-[#151824] border border-white/10 text-xs text-white focus:outline-none focus:border-violet-400"
                />
                <p className="text-[10px] text-slate-400">
                  مرفق داخل المشروع ملف جاهز للنشر خلال دقيقة: <code className="text-violet-300">cloudflare-worker/worker.js</code>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleSaveConfig}
                  className="px-4 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-bold text-white"
                >
                  حفظ الإعدادات محلياً
                </button>
                {(tokenDraft || proxyDraft) && (
                  <button
                    type="button"
                    onClick={() => {
                      setTokenDraft('');
                      setProxyDraft('');
                      onSaveSettings({ ...settings, telegramBotToken: '', corsProxyUrl: '' });
                      setShowConfig(false);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-xs font-bold text-rose-200"
                  >
                    مسح التوكن والبيانات
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* File / Archive Upload */}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFileImport(e.dataTransfer.files);
          }}
          className="rounded-2xl border border-dashed border-white/15 hover:border-violet-400/50 bg-white/[0.02] p-5 text-center transition-colors"
        >
          <input
            ref={fileRef}
            type="file"
            multiple
            accept=".zip,.wastickers,image/png,image/webp,image/gif,image/jpeg,image/svg+xml"
            className="hidden"
            onChange={(e) => {
              handleFileImport(e.target.files);
              e.target.value = '';
            }}
          />
          <Upload className="w-7 h-7 mx-auto text-violet-400 mb-1.5" />
          <p className="text-sm font-bold text-white">أو ارفع ملف بكج مضغوط أو صور متعددة</p>
          <p className="text-xs text-slate-400 mt-1">
            يدعم: <code className="text-slate-200">.zip</code> • <code className="text-slate-200">.wastickers</code> • <code className="text-slate-200">.webp</code> • <code className="text-slate-200">.png</code> • <code className="text-slate-200">.gif</code>
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
            className="mt-3 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white"
          >
            اختيار ملفات / ZIP من الجهاز
          </button>
        </div>

        {busy && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-slate-300">
              <span>{progressText}</span>
              <span>{progressPct}%</span>
            </div>
            <progress value={progressPct} max={100} className="w-full h-2 rounded-full" />
          </div>
        )}

        {error && (
          <div className="px-4 py-3 rounded-xl bg-rose-500/10 border border-rose-400/30 text-xs text-rose-200 leading-relaxed">
            {error}
          </div>
        )}

        {/* Unpacked preview grid */}
        {preview && (
          <div className="rounded-2xl bg-[#151824] border border-emerald-400/30 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-white">{preview.packName}</h2>
                <p className="text-xs text-emerald-300">
                  تم فك {preview.stickers.length} ستيكر بنجاح — اضغط على أي ستيكر لتعديله مباشرة أو أضف البكج كاملاً!
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onCommitPack(preview, 'append');
                    setPreview(null);
                    onClose();
                  }}
                  className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold border border-white/10"
                >
                  إضافة للبكج الحالي
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onCommitPack(preview, 'new');
                    setPreview(null);
                    onClose();
                  }}
                  className="btn-brand px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <PackagePlus className="w-4 h-4" />
                  إنشاء بكج جديد
                </button>
              </div>
            </div>

            {preview.warnings.length > 0 && (
              <div className="text-[11px] text-amber-200 bg-amber-500/10 border border-amber-400/25 rounded-lg p-2.5 space-y-0.5">
                {preview.warnings.slice(0, 4).map((w, i) => (
                  <p key={i}>• {w}</p>
                ))}
              </div>
            )}

            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 max-h-60 studio-scroll p-1">
              {preview.stickers.map((stk) => (
                <button
                  key={stk.id}
                  type="button"
                  onClick={() => {
                    onEditSingle(stk);
                    onClose();
                  }}
                  title="اضغط لفتح وتعديل في الاستوديو"
                  className="aspect-square rounded-xl checker-dark border border-white/10 hover:border-cyan-400 p-1.5 transition-all group relative"
                >
                  {stk.dataUrl ? (
                    <img
                      src={stk.dataUrl}
                      alt={stk.name}
                      className="w-full h-full object-contain sticker-thumb"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-cyan-300 font-bold">
                      WebM
                    </div>
                  )}
                  <span className="absolute inset-x-0 bottom-0 text-[9px] bg-black/75 text-white py-0.5 rounded-b-xl opacity-0 group-hover:opacity-100 transition-opacity">
                    تعديل
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </StudioDialog>
  );
};
