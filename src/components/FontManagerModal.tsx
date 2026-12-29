import React, { useRef, useState } from 'react';
import { Check, Link2, Trash2, Type, Upload } from 'lucide-react';
import type { CustomFontRecord } from '../types/sticker';
import { importFontFile, importFontFromUrl } from '../lib/fonts';
import { deleteCustomFontById } from '../lib/storage';
import { StudioDialog } from './StudioDialog';

interface FontManagerModalProps {
  open: boolean;
  onClose: () => void;
  fonts: CustomFontRecord[];
  activeFontFamily: string;
  onSelectFont: (family: string) => void;
  onFontsChange: (next: CustomFontRecord[]) => void;
}

const POPULAR_GOOGLE_ARABIC = [
  'Readex Pro',
  'IBM Plex Sans Arabic',
  'Almarai',
  'El Messiri',
  'Markazi Text',
  'Rakkas',
  'Lateef',
  'Scheherazade New',
];

export const FontManagerModal: React.FC<FontManagerModalProps> = ({
  open,
  onClose,
  fonts,
  activeFontFamily,
  onSelectFont,
  onFontsChange,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [urlInput, setUrlInput] = useState('');
  const [previewText, setPreviewText] = useState('هلا والله! Sticker 2026');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBusy(true);
    setMessage(null);
    const added: CustomFontRecord[] = [];
    const errors: string[] = [];

    for (const file of Array.from(files)) {
      try {
        const rec = await importFontFile(file);
        added.push(rec);
      } catch (err) {
        errors.push(`${file.name}: ${err instanceof Error ? err.message : 'خطأ'}`);
      }
    }

    if (added.length > 0) {
      onFontsChange([...added, ...fonts]);
      onSelectFont(added[0].family);
      setMessage({
        type: 'ok',
        text: `تم استيراد ${added.length} خط وحفظه في المتصفح!${errors.length ? ` (${errors.join(' • ')})` : ''}`,
      });
    } else if (errors.length > 0) {
      setMessage({ type: 'err', text: errors.join(' • ') });
    }
    setBusy(false);
  };

  const handleUrlImport = async (override?: string) => {
    const val = (override ?? urlInput).trim();
    if (!val) return;
    setBusy(true);
    setMessage(null);
    try {
      const rec = await importFontFromUrl(val);
      onFontsChange([rec, ...fonts]);
      onSelectFont(rec.family);
      setUrlInput('');
      setMessage({ type: 'ok', text: `تم تحميل الخط "${rec.name}" وتفعيله بنجاح!` });
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'تعذر استيراد الخط' });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (font: CustomFontRecord) => {
    await deleteCustomFontById(font.id);
    const next = fonts.filter((f) => f.id !== font.id);
    onFontsChange(next);
    if (activeFontFamily === font.family) onSelectFont('Cairo');
  };

  const userFonts = fonts.filter((f) => f.source !== 'builtin');
  const builtinFonts = fonts.filter((f) => f.source === 'builtin');

  return (
    <StudioDialog
      open={open}
      onClose={onClose}
      title="مكتبة الخطوط واستيراد الخطوط العربية والأجنبية"
      subtitle="ارفع ملفات TTF / OTF / WOFF / WOFF2 أو استورد من Google Fonts — تُحفظ محلياً تلقائياً"
      icon={<Type className="w-5 h-5" />}
      maxWidthClass="w-[min(94vw,760px)]"
    >
      <div className="space-y-5">
        {/* Upload dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            handleFiles(e.dataTransfer.files);
          }}
          className={`rounded-xl border border-dashed p-5 text-center transition-colors ${
            dragOver
              ? 'border-cyan-400 bg-cyan-500/10'
              : 'border-white/15 bg-white/[0.03] hover:border-violet-400/50'
          }`}
        >
          <input
            ref={fileRef}
            type="file"
            multiple
            accept=".ttf,.otf,.woff,.woff2"
            className="hidden"
            onChange={(e) => {
              handleFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <Upload className="w-8 h-8 mx-auto mb-2 text-violet-400" />
          <p className="text-sm font-bold text-white">اسحب ملفات الخطوط هنا أو اضغط للرفع</p>
          <p className="text-xs text-slate-400 mt-1">
            يدعم الخطوط العربية والإنجليزية من أي موقع (Arfonts، Google Fonts، DaFont...) بصيغ TTF, OTF, WOFF, WOFF2
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
            className="mt-3 btn-brand px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 disabled:opacity-60"
          >
            <Upload className="w-3.5 h-3.5" />
            {busy ? 'جاري الاستيراد...' : 'اختر ملفات خطوط من جهازك'}
          </button>
        </div>

        {/* Import by URL or Google Fonts name */}
        <div className="rounded-xl bg-[#151824] border border-white/10 p-4 space-y-3">
          <label className="text-xs font-bold text-slate-200 flex items-center gap-2">
            <Link2 className="w-4 h-4 text-cyan-400" />
            استيراد عبر رابط خط مباشر أو اسم خط من Google Fonts
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              dir="ltr"
              placeholder="مثال: IBM Plex Sans Arabic أو https://.../font.ttf"
              className="flex-1 px-3 py-2 rounded-lg bg-[#0b0d14] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
              onKeyDown={(e) => e.key === 'Enter' && handleUrlImport()}
            />
            <button
              type="button"
              disabled={busy || !urlInput.trim()}
              onClick={() => handleUrlImport()}
              className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold disabled:opacity-40 transition-colors"
            >
              استيراد
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5 items-center">
            <span className="text-[11px] text-slate-400">اقتراحات عربية سريعة:</span>
            {POPULAR_GOOGLE_ARABIC.map((name) => (
              <button
                key={name}
                type="button"
                disabled={busy}
                onClick={() => handleUrlImport(name)}
                className="text-[11px] px-2.5 py-1 rounded-full bg-white/5 hover:bg-violet-500/20 border border-white/10 text-slate-200 transition-colors"
              >
                + {name}
              </button>
            ))}
          </div>
        </div>

        {message && (
          <div
            className={`px-3.5 py-2.5 rounded-xl text-xs font-medium border ${
              message.type === 'ok'
                ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-200'
                : 'bg-rose-500/10 border-rose-400/30 text-rose-200'
            }`}
          >
            {message.text}
          </div>
        )}

        {/* Live preview text box */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-400 shrink-0">نص المعاينة:</span>
          <input
            type="text"
            value={previewText}
            onChange={(e) => setPreviewText(e.target.value)}
            className="flex-1 px-3 py-1.5 rounded-lg bg-[#0b0d14] border border-white/10 text-xs text-white focus:outline-none focus:border-violet-400"
          />
        </div>

        {/* User imported fonts */}
        {userFonts.length > 0 && (
          <div className="space-y-2">
            <h2 className="text-xs font-bold text-violet-300">خطوطك المستوردة ({userFonts.length})</h2>
            <div className="grid sm:grid-cols-2 gap-2">
              {userFonts.map((font) => {
                const active = activeFontFamily === font.family;
                return (
                  <div
                    key={font.id}
                    className={`rounded-xl p-3 border transition-all flex items-center justify-between gap-2 ${
                      active
                        ? 'bg-violet-500/15 border-violet-400/60'
                        : 'bg-[#151824] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectFont(font.family);
                        onClose();
                      }}
                      className="text-start flex-1 min-w-0"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-white truncate">{font.name}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-cyan-300">
                          {font.format || (font.source === 'google' ? 'Google' : 'محلي')}
                        </span>
                      </div>
                      <p
                        className="text-lg text-slate-200 truncate mt-1"
                        style={{ fontFamily: `"${font.family}", "Cairo", sans-serif` }}
                      >
                        {previewText || font.name}
                      </p>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      {active && <Check className="w-4 h-4 text-emerald-400" />}
                      <button
                        type="button"
                        onClick={() => handleDelete(font)}
                        title="حذف الخط"
                        className="p-1.5 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Builtin fonts */}
        <div className="space-y-2">
          <h2 className="text-xs font-bold text-slate-300">الخطوط المدمجة ({builtinFonts.length})</h2>
          <div className="grid sm:grid-cols-2 gap-2">
            {builtinFonts.map((font) => {
              const active = activeFontFamily === font.family;
              return (
                <button
                  key={font.id}
                  type="button"
                  onClick={() => {
                    onSelectFont(font.family);
                    onClose();
                  }}
                  className={`rounded-xl p-3 border text-start transition-all flex items-center justify-between gap-2 ${
                    active
                      ? 'bg-violet-500/15 border-violet-400/60'
                      : 'bg-[#151824] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-white truncate">{font.name}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/5 text-slate-400">
                        {font.isArabic ? 'عربي' : 'EN'}
                      </span>
                    </div>
                    <p
                      className="text-lg text-slate-200 truncate mt-1"
                      style={{ fontFamily: `"${font.family}", sans-serif` }}
                    >
                      {font.isArabic ? previewText : 'Sticker Studio 2026'}
                    </p>
                  </div>
                  {active && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </StudioDialog>
  );
};
