import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Crop,
  Eraser,
  FlipHorizontal2,
  FlipVertical2,
  Layers,
  Loader2,
  Maximize2,
  Paintbrush,
  RotateCcw,
  RotateCw,
  Scissors,
  Sparkles,
  Trash2,
  Type,
  Wand2,
} from 'lucide-react';
import {
  DEFAULT_ADJUSTMENTS,
  DEFAULT_TRANSFORM,
  FILTER_PRESETS,
  type Adjustments,
  type CustomFontRecord,
  type OverlayLayer,
  type ShapeMask,
  type StickerBorder,
  type TextLayer,
  type ToolMode,
  type TransformState,
} from '../types/sticker';

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  defaultValue?: number;
  onChange: (v: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  defaultValue = 0,
  onChange,
}) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between text-[11px]">
      <button
        type="button"
        onDoubleClick={() => onChange(defaultValue)}
        title="انقر مرتين لإرجاع القيمة الافتراضية"
        className="text-slate-300 hover:text-white transition-colors"
      >
        {label}
      </button>
      <span className={`font-mono text-[10px] ${value !== defaultValue ? 'text-cyan-300 font-bold' : 'text-slate-500'}`}>
        {Number.isInteger(step) ? value : value.toFixed(2)}
        {unit}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="studio-range"
    />
  </div>
);

const SHAPE_MASKS: { id: ShapeMask; label: string }[] = [
  { id: 'none', label: 'بدون' },
  { id: 'circle', label: 'دائرة' },
  { id: 'squircle', label: 'أيقونة' },
  { id: 'rounded', label: 'حواف ناعمة' },
  { id: 'heart', label: 'قلب' },
  { id: 'star', label: 'نجمة' },
  { id: 'hexagon', label: 'سداسي' },
  { id: 'bubble', label: 'فقاعة كلام' },
  { id: 'burst', label: 'انفجار' },
];

const QUICK_EMOJIS = [
  '😂', '🤣', '😍', '🔥', '❤️', '😭', '😎', '🤯',
  '👏', '👍', '💀', '👀', '🥳', '😡', '🤔', '🥺',
  '✨', '💯', '👑', '⚡', '💥', '🌟', '🎉', '🫶',
  '🤣', '😤', '🫠', '🫡', '🤍', '💎', '☕', '🚀',
];

const ARABIC_CAPTIONS = [
  'هلا والله', 'كفو عليك', 'شكراً يا غالي', 'ضحكني 😂',
  'تم', 'لا تعليق', 'عيب عليك', 'مجنون رسمي',
  'شنو السالفة؟', 'فدوة', 'أسطورة 🔥', 'مو صاحي',
];

const SWATCHES = ['#ffffff', '#000000', '#facc15', '#ef4444', '#22c55e', '#3b82f6', '#a855f7', '#ec4899', '#22d3ee', '#f97316'];

interface InspectorPanelProps {
  tool: ToolMode;
  hasImage: boolean;
  transform: TransformState;
  onTransformChange: (patch: Partial<TransformState>) => void;
  adjustments: Adjustments;
  onAdjustmentsChange: (patch: Partial<Adjustments>) => void;
  onApplyPreset: (presetAdj: Partial<Adjustments>) => void;
  border: StickerBorder;
  onBorderChange: (patch: Partial<StickerBorder>) => void;
  layers: OverlayLayer[];
  selectedLayerId: string | null;
  onSelectLayer: (id: string | null) => void;
  onAddTextLayer: (text?: string) => void;
  onAddEmojiLayer: (emoji: string) => void;
  onUpdateLayer: (id: string, patch: Partial<OverlayLayer>) => void;
  onDeleteLayer: (id: string) => void;
  onDuplicateLayer: (id: string) => void;
  onMoveLayer: (id: string, dir: 'up' | 'down') => void;
  fonts: CustomFontRecord[];
  activeFontFamily: string;
  onOpenFontManager: () => void;
  // BG Removal & Wand
  wandTolerance: number;
  setWandTolerance: (v: number) => void;
  wandFeather: number;
  setWandFeather: (v: number) => void;
  wandContiguous: boolean;
  setWandContiguous: (v: boolean) => void;
  onAutoRemoveCorners: () => void;
  onAIRemoveBg: () => void;
  aiBusy: boolean;
  aiProgress: string;
  onResetOriginalImage: () => void;
  // Brush / Eraser / Restore
  brushColor: string;
  setBrushColor: (v: string) => void;
  brushSize: number;
  setBrushSize: (v: number) => void;
  brushOpacity: number;
  setBrushOpacity: (v: number) => void;
  onClearDrawings: () => void;
  // Crop
  cropAspect: string;
  setCropAspect: (v: string) => void;
  cropRect: { x: number; y: number; w: number; h: number };
  onCropRectChange: (patch: Partial<{ x: number; y: number; w: number; h: number }>) => void;
  onApplyCrop: () => void;
  onTrimTransparent: () => void;
  onSwitchTool: (t: ToolMode) => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = (props) => {
  const {
    tool,
    hasImage,
    transform,
    onTransformChange,
    adjustments,
    onAdjustmentsChange,
    onApplyPreset,
    border,
    onBorderChange,
    layers,
    selectedLayerId,
    onSelectLayer,
    onAddTextLayer,
    onAddEmojiLayer,
    onUpdateLayer,
    onDeleteLayer,
    onDuplicateLayer,
    onMoveLayer,
    fonts,
    onOpenFontManager,
    wandTolerance,
    setWandTolerance,
    wandFeather,
    setWandFeather,
    wandContiguous,
    setWandContiguous,
    onAutoRemoveCorners,
    onAIRemoveBg,
    aiBusy,
    aiProgress,
    onResetOriginalImage,
    brushColor,
    setBrushColor,
    brushSize,
    setBrushSize,
    brushOpacity,
    setBrushOpacity,
    onClearDrawings,
    cropAspect,
    setCropAspect,
    cropRect,
    onCropRectChange,
    onApplyCrop,
    onTrimTransparent,
    onSwitchTool,
  } = props;

  const selectedLayer = layers.find((l) => l.id === selectedLayerId) || null;
  const selectedText = selectedLayer?.type === 'text' ? (selectedLayer as TextLayer) : null;

  return (
    <div className="space-y-4">
      {/* SELECT / LAYERS */}
      {tool === 'select' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold text-white flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-violet-400" />
              الطبقات ({layers.length + (hasImage ? 1 : 0)})
            </h2>
            <button
              type="button"
              onClick={() => onAddTextLayer()}
              className="text-[11px] px-2.5 py-1 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 text-violet-200 font-bold"
            >
              + نص
            </button>
          </div>

          <p className="text-[11px] text-slate-400">
            اسحب النصوص والإيموجي مباشرة على اللوحة لتحريكها. استخدم أداة التحويل لمطّ أو تصغير الصورة الأساسية.
          </p>

          <div className="space-y-1.5">
            {[...layers].reverse().map((layer) => {
              const active = layer.id === selectedLayerId;
              return (
                <div
                  key={layer.id}
                  onClick={() => onSelectLayer(layer.id)}
                  className={`p-2.5 rounded-xl border flex items-center gap-2 cursor-pointer transition-all ${
                    active
                      ? 'bg-violet-500/15 border-violet-400/60'
                      : 'bg-[#151824] border-white/10 hover:border-white/25'
                  }`}
                >
                  <span className="text-base shrink-0">
                    {layer.type === 'text' ? '𝕋' : layer.content}
                  </span>
                  <span className="text-xs font-semibold truncate flex-1">
                    {layer.type === 'text' ? layer.text : 'إيموجي / عنصر'}
                  </span>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onMoveLayer(layer.id, 'up');
                      }}
                      title="رفع الطبقة"
                      className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onMoveLayer(layer.id, 'down');
                      }}
                      title="خفض الطبقة"
                      className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDuplicateLayer(layer.id);
                      }}
                      title="تكرار"
                      className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteLayer(layer.id);
                      }}
                      title="حذف"
                      className="p-1 rounded hover:bg-rose-500/20 text-slate-400 hover:text-rose-300"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}

            {hasImage && (
              <div className="p-2.5 rounded-xl border border-white/10 bg-[#151824]/70 flex items-center justify-between text-xs text-slate-300">
                <span>الصورة الأساسية</span>
                <button
                  type="button"
                  onClick={() => onSwitchTool('transform')}
                  className="text-[11px] text-cyan-300 hover:underline"
                >
                  تحويل / مطّ
                </button>
              </div>
            )}
          </div>

          {selectedLayer && (
            <div className="rounded-xl bg-[#151824] border border-white/10 p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-cyan-300">خصائص الطبقة المحددة</span>
                {selectedLayer.type === 'text' && (
                  <button
                    type="button"
                    onClick={() => onSwitchTool('text')}
                    className="text-[11px] text-violet-300 hover:underline"
                  >
                    تعديل الخط واللون
                  </button>
                )}
              </div>
              <SliderRow
                label="الدوران"
                value={selectedLayer.rotate}
                min={-180}
                max={180}
                unit="°"
                onChange={(v) => onUpdateLayer(selectedLayer.id, { rotate: v })}
              />
              <SliderRow
                label="مطّ أفقي (Stretch X)"
                value={selectedLayer.scaleX}
                min={0.2}
                max={3}
                step={0.05}
                defaultValue={1}
                unit="x"
                onChange={(v) => onUpdateLayer(selectedLayer.id, { scaleX: v })}
              />
              <SliderRow
                label="مطّ عمودي (Stretch Y)"
                value={selectedLayer.scaleY}
                min={0.2}
                max={3}
                step={0.05}
                defaultValue={1}
                unit="x"
                onChange={(v) => onUpdateLayer(selectedLayer.id, { scaleY: v })}
              />
              <SliderRow
                label="الشفافية"
                value={Math.round(selectedLayer.opacity * 100)}
                min={10}
                max={100}
                defaultValue={100}
                unit="%"
                onChange={(v) => onUpdateLayer(selectedLayer.id, { opacity: v / 100 })}
              />
            </div>
          )}
        </div>
      )}

      {/* TRANSFORM: Stretch, Scale, Skew/Perspective, Rotate, Flip, Shape Mask */}
      {tool === 'transform' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold text-white flex items-center gap-1.5">
              <Maximize2 className="w-4 h-4 text-cyan-400" />
              التحويل والمطّ والمنظور
            </h2>
            <button
              type="button"
              onClick={() => onTransformChange(DEFAULT_TRANSFORM)}
              className="text-[11px] text-slate-400 hover:text-white inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" /> إعادة ضبط
            </button>
          </div>

          <div className="rounded-xl bg-[#151824] border border-white/10 p-3 space-y-3">
            <SliderRow
              label="حجم موحّد (Scale)"
              value={Number(((transform.scaleX + transform.scaleY) / 2).toFixed(2))}
              min={0.2}
              max={3}
              step={0.05}
              defaultValue={1}
              unit="x"
              onChange={(v) => onTransformChange({ scaleX: v, scaleY: v })}
            />
            <SliderRow
              label="مطّ أفقي — العرض (Stretch X)"
              value={transform.scaleX}
              min={0.15}
              max={3.5}
              step={0.05}
              defaultValue={1}
              unit="x"
              onChange={(v) => onTransformChange({ scaleX: v })}
            />
            <SliderRow
              label="مطّ عمودي — الطول (Stretch Y)"
              value={transform.scaleY}
              min={0.15}
              max={3.5}
              step={0.05}
              defaultValue={1}
              unit="x"
              onChange={(v) => onTransformChange({ scaleY: v })}
            />
            <SliderRow
              label="ميل أفقي (Perspective / Skew X)"
              value={transform.skewX}
              min={-45}
              max={45}
              unit="°"
              onChange={(v) => onTransformChange({ skewX: v })}
            />
            <SliderRow
              label="ميل عمودي (Perspective / Skew Y)"
              value={transform.skewY}
              min={-45}
              max={45}
              unit="°"
              onChange={(v) => onTransformChange({ skewY: v })}
            />
            <SliderRow
              label="الدوران"
              value={transform.rotate}
              min={-180}
              max={180}
              unit="°"
              onChange={(v) => onTransformChange({ rotate: v })}
            />
            <div className="grid grid-cols-4 gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => onTransformChange({ rotate: (transform.rotate - 90 + 540) % 360 - 180 })}
                title="تدوير -90°"
                className="py-1.5 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center border border-white/10"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onTransformChange({ rotate: (transform.rotate + 90 + 180) % 360 - 180 })}
                title="تدوير +90°"
                className="py-1.5 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center border border-white/10"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onTransformChange({ flipX: !transform.flipX })}
                title="قلب أفقي"
                className={`py-1.5 rounded-lg flex items-center justify-center border ${
                  transform.flipX ? 'bg-violet-500/25 border-violet-400 text-white' : 'bg-white/5 border-white/10'
                }`}
              >
                <FlipHorizontal2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onTransformChange({ flipY: !transform.flipY })}
                title="قلب عمودي"
                className={`py-1.5 rounded-lg flex items-center justify-center border ${
                  transform.flipY ? 'bg-violet-500/25 border-violet-400 text-white' : 'bg-white/5 border-white/10'
                }`}
              >
                <FlipVertical2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="rounded-xl bg-[#151824] border border-white/10 p-3 space-y-2.5">
            <h3 className="text-[11px] font-bold text-slate-200">تحريك الموقع</h3>
            <SliderRow label="إزاحة أفقية (X)" value={transform.offsetX} min={-240} max={240} unit="px" onChange={(v) => onTransformChange({ offsetX: v })} />
            <SliderRow label="إزاحة عمودية (Y)" value={transform.offsetY} min={-240} max={240} unit="px" onChange={(v) => onTransformChange({ offsetY: v })} />
          </div>

          <div className="rounded-xl bg-[#151824] border border-white/10 p-3 space-y-2.5">
            <h3 className="text-[11px] font-bold text-slate-200">قص بقالب شكل (Shape Mask)</h3>
            <div className="grid grid-cols-3 gap-1.5">
              {SHAPE_MASKS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onTransformChange({ shapeMask: s.id })}
                  className={`py-1.5 px-1 rounded-lg text-[10px] font-semibold border transition-colors ${
                    transform.shapeMask === s.id
                      ? 'bg-violet-500/25 border-violet-400 text-white'
                      : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            {transform.shapeMask === 'rounded' && (
              <SliderRow
                label="استدارة الحواف"
                value={transform.cornerRadius}
                min={8}
                max={200}
                defaultValue={48}
                unit="px"
                onChange={(v) => onTransformChange({ cornerRadius: v })}
              />
            )}
          </div>
        </div>
      )}

      {/* CROP */}
      {tool === 'crop' && (
        <div className="space-y-4">
          <h2 className="text-xs font-bold text-white flex items-center gap-1.5">
            <Crop className="w-4 h-4 text-cyan-400" />
            القص وإزالة الفراغ الشفاف
          </h2>
          <p className="text-[11px] text-slate-400">
            اضبط مربع القص على الصورة ثم اضغط "تطبيق القص". يمكنك أيضاً قص الحواف الشفافة تلقائياً!
          </p>
          <div className="grid grid-cols-3 gap-1.5">
            {['free', '1:1', '4:5', '9:16', '16:9'].map((ratio) => (
              <button
                key={ratio}
                type="button"
                onClick={() => setCropAspect(ratio)}
                className={`py-2 rounded-lg text-xs font-bold border ${
                  cropAspect === ratio
                    ? 'bg-violet-500/25 border-violet-400 text-white'
                    : 'bg-[#151824] border-white/10 text-slate-300'
                }`}
              >
                {ratio === 'free' ? 'حر' : ratio}
              </button>
            ))}
          </div>
          <div className="rounded-xl bg-[#151824] border border-white/10 p-3 space-y-2.5">
            <p className="text-[10px] font-bold text-slate-300">ضبط إطار القص يدوياً</p>
            <SliderRow
              label="الموقع الأفقي (X)"
              value={Math.round(cropRect.x * 100)}
              min={0}
              max={Math.max(0, Math.round((1 - cropRect.w) * 100))}
              defaultValue={10}
              unit="%"
              onChange={(v) => onCropRectChange({ x: v / 100 })}
            />
            <SliderRow
              label="الموقع العمودي (Y)"
              value={Math.round(cropRect.y * 100)}
              min={0}
              max={Math.max(0, Math.round((1 - cropRect.h) * 100))}
              defaultValue={10}
              unit="%"
              onChange={(v) => onCropRectChange({ y: v / 100 })}
            />
            <SliderRow
              label="العرض (Width)"
              value={Math.round(cropRect.w * 100)}
              min={15}
              max={100}
              defaultValue={80}
              unit="%"
              onChange={(v) => {
                const w = v / 100;
                onCropRectChange({ w, x: Math.min(cropRect.x, 1 - w) });
              }}
            />
            <SliderRow
              label="الارتفاع (Height)"
              value={Math.round(cropRect.h * 100)}
              min={15}
              max={100}
              defaultValue={80}
              unit="%"
              onChange={(v) => {
                const h = v / 100;
                onCropRectChange({ h, y: Math.min(cropRect.y, 1 - h) });
              }}
            />
          </div>
          <button
            type="button"
            disabled={!hasImage}
            onClick={onApplyCrop}
            className="w-full btn-brand py-2.5 rounded-xl text-xs font-bold disabled:opacity-40"
          >
            تطبيق القص على الصورة
          </button>
          <button
            type="button"
            disabled={!hasImage}
            onClick={onTrimTransparent}
            className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-bold disabled:opacity-40"
          >
            قص الفراغات الشفافة تلقائياً (Trim)
          </button>
        </div>
      )}

      {/* BACKGROUND REMOVAL */}
      {(tool === 'bgremove' || tool === 'wand') && (
        <div className="space-y-3.5">
          <h2 className="text-xs font-bold text-white flex items-center gap-1.5">
            <Scissors className="w-4 h-4 text-cyan-400" />
            عزل الخلفية الاحترافي
          </h2>

          <button
            type="button"
            disabled={!hasImage || aiBusy}
            onClick={onAIRemoveBg}
            className="w-full btn-brand py-3 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {aiBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {aiBusy ? aiProgress || 'جاري العزل...' : 'عزل ذكي بالذكاء الاصطناعي (AI)'}
          </button>
          <p className="text-[10px] text-slate-400 leading-relaxed">
            أول استخدام يحمّل نموذج الذكاء الاصطناعي داخل متصفحك تلقائياً ثم يعمل بخصوصية كاملة على جهازك.
          </p>

          <button
            type="button"
            disabled={!hasImage || aiBusy}
            onClick={onAutoRemoveCorners}
            className="w-full py-2.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-cyan-200 text-xs font-bold disabled:opacity-40 transition-colors"
          >
            عزل تلقائي فوري للخلفيات السادة / البيضاء
          </button>

          <div className="rounded-xl bg-[#151824] border border-white/10 p-3 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-white flex items-center gap-1.5">
                <Wand2 className="w-3.5 h-3.5 text-violet-400" />
                العصا السحرية (اضغط على الخلفية بالصورة)
              </span>
              {tool !== 'wand' && (
                <button
                  type="button"
                  onClick={() => onSwitchTool('wand')}
                  className="text-[10px] text-cyan-300 underline"
                >
                  تفعيل
                </button>
              )}
            </div>
            <SliderRow label="الحساسية (Tolerance)" value={wandTolerance} min={5} max={100} defaultValue={36} onChange={setWandTolerance} />
            <SliderRow label="تنعيم الحواف (Feather)" value={wandFeather} min={0} max={50} defaultValue={18} onChange={setWandFeather} />
            <label className="flex items-center justify-between text-[11px] text-slate-300 cursor-pointer">
              <span>إزالة المنطقة المتصلة فقط (Contiguous)</span>
              <input
                type="checkbox"
                checked={wandContiguous}
                onChange={(e) => setWandContiguous(e.target.checked)}
                className="w-4 h-4 rounded"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onSwitchTool('eraser')}
              className="py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-bold flex items-center justify-center gap-1.5"
            >
              <Eraser className="w-3.5 h-3.5" /> ممحاة دقيقة
            </button>
            <button
              type="button"
              onClick={() => onSwitchTool('restore')}
              className="py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-bold flex items-center justify-center gap-1.5"
            >
              <Paintbrush className="w-3.5 h-3.5" /> استرجاع جزء
            </button>
          </div>

          <button
            type="button"
            disabled={!hasImage}
            onClick={onResetOriginalImage}
            className="w-full py-2 rounded-xl bg-white/5 hover:bg-rose-500/15 border border-white/10 text-[11px] text-slate-300 hover:text-rose-200 disabled:opacity-40"
          >
            استرجاع الصورة الأصلية قبل العزل
          </button>
        </div>
      )}

      {/* ADJUSTMENTS (Photoshop / Snapseed) */}
      {tool === 'adjust' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold text-white">تعديلات الألوان والإضاءة (Snapseed)</h2>
            <button
              type="button"
              onClick={() => onAdjustmentsChange(DEFAULT_ADJUSTMENTS)}
              className="text-[11px] text-slate-400 hover:text-white inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" /> تصفير
            </button>
          </div>
          <p className="text-[10px] text-slate-400">انقر مرتين على اسم أي شريط لإرجاعه لصفر.</p>

          <div className="rounded-xl bg-[#151824] border border-white/10 p-3 space-y-2.5">
            <p className="text-[10px] font-bold text-cyan-300">الإضاءة والتباين</p>
            <SliderRow label="السطوع (Brightness)" value={adjustments.brightness} min={-100} max={100} onChange={(v) => onAdjustmentsChange({ brightness: v })} />
            <SliderRow label="التعريض (Exposure)" value={adjustments.exposure} min={-100} max={100} onChange={(v) => onAdjustmentsChange({ exposure: v })} />
            <SliderRow label="التباين (Contrast)" value={adjustments.contrast} min={-100} max={100} onChange={(v) => onAdjustmentsChange({ contrast: v })} />
            <SliderRow label="المناطق المضيئة (Highlights)" value={adjustments.highlights} min={-100} max={100} onChange={(v) => onAdjustmentsChange({ highlights: v })} />
            <SliderRow label="الظلال (Shadows)" value={adjustments.shadows} min={-100} max={100} onChange={(v) => onAdjustmentsChange({ shadows: v })} />
            <SliderRow label="البهتان السينمائي (Fade)" value={adjustments.fade} min={0} max={100} onChange={(v) => onAdjustmentsChange({ fade: v })} />
          </div>

          <div className="rounded-xl bg-[#151824] border border-white/10 p-3 space-y-2.5">
            <p className="text-[10px] font-bold text-violet-300">الألوان والحرارة</p>
            <SliderRow label="التشبع (Saturation)" value={adjustments.saturation} min={-100} max={100} onChange={(v) => onAdjustmentsChange({ saturation: v })} />
            <SliderRow label="الحيوية (Vibrance)" value={adjustments.vibrance} min={-100} max={100} onChange={(v) => onAdjustmentsChange({ vibrance: v })} />
            <SliderRow label="الحرارة (Warmth)" value={adjustments.warmth} min={-100} max={100} onChange={(v) => onAdjustmentsChange({ warmth: v })} />
            <SliderRow label="الصبغة (Tint)" value={adjustments.tint} min={-100} max={100} onChange={(v) => onAdjustmentsChange({ tint: v })} />
            <SliderRow label="تدوير الألوان (Hue)" value={adjustments.hue} min={-180} max={180} unit="°" onChange={(v) => onAdjustmentsChange({ hue: v })} />
          </div>

          <div className="rounded-xl bg-[#151824] border border-white/10 p-3 space-y-2.5">
            <p className="text-[10px] font-bold text-emerald-300">التفاصيل والتأثيرات</p>
            <SliderRow label="الوضوح (Clarity / Structure)" value={adjustments.clarity} min={0} max={100} onChange={(v) => onAdjustmentsChange({ clarity: v })} />
            <SliderRow label="الحدة (Sharpen)" value={adjustments.sharpen} min={0} max={100} onChange={(v) => onAdjustmentsChange({ sharpen: v })} />
            <SliderRow label="التمويه (Blur)" value={adjustments.blur} min={0} max={16} step={0.5} unit="px" onChange={(v) => onAdjustmentsChange({ blur: v })} />
            <SliderRow label="التظليل الجانبي (Vignette)" value={adjustments.vignette} min={0} max={100} onChange={(v) => onAdjustmentsChange({ vignette: v })} />
            <SliderRow label="الحبيبات (Film Grain)" value={adjustments.grain} min={0} max={100} onChange={(v) => onAdjustmentsChange({ grain: v })} />
            <SliderRow label="سيبيا (Sepia)" value={adjustments.sepia} min={0} max={100} onChange={(v) => onAdjustmentsChange({ sepia: v })} />
            <SliderRow label="أبيض وأسود (B&W)" value={adjustments.grayscale} min={0} max={100} onChange={(v) => onAdjustmentsChange({ grayscale: v })} />
            <SliderRow label="عكس الألوان (Invert)" value={adjustments.invert} min={0} max={100} onChange={(v) => onAdjustmentsChange({ invert: v })} />
          </div>
        </div>
      )}

      {/* FILTER PRESETS */}
      {tool === 'filters' && (
        <div className="space-y-3">
          <h2 className="text-xs font-bold text-white">فلاتر جاهزة (Looks)</h2>
          <div className="grid grid-cols-2 gap-2">
            {FILTER_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onApplyPreset(preset.adjustments)}
                className="p-3 rounded-xl bg-[#151824] hover:bg-violet-500/15 border border-white/10 hover:border-violet-400/50 text-start transition-all"
              >
                <p className="text-xs font-bold text-white">{preset.name}</p>
                <p className="text-[10px] text-slate-400 mt-0.5">{preset.nameEn}</p>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => onSwitchTool('adjust')}
            className="w-full py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-cyan-300"
          >
            تخصيص دقيق لكل شريط →
          </button>
        </div>
      )}

      {/* BRUSH / ERASER / RESTORE */}
      {(tool === 'brush' || tool === 'eraser' || tool === 'restore') && (
        <div className="space-y-4">
          <h2 className="text-xs font-bold text-white">
            {tool === 'brush' ? 'فرشاة الرسم الحر' : tool === 'eraser' ? 'ممحاة دقيقة للصورة' : 'فرشاة استرجاع الصورة الأصلية'}
          </h2>
          <p className="text-[11px] text-slate-400">
            {tool === 'brush'
              ? 'ارسم خطوط أو ملاحظات مباشرة على الستيكر.'
              : tool === 'eraser'
                ? 'امسح أي جزء غير مرغوب فيه من حواف الصورة بعد العزل.'
                : 'أعد إظهار الأجزاء المحذوفة بالخطأ من الصورة الأصلية!'}
          </p>

          <div className="rounded-xl bg-[#151824] border border-white/10 p-3 space-y-3">
            <SliderRow label="حجم الفرشاة" value={brushSize} min={4} max={90} defaultValue={22} unit="px" onChange={setBrushSize} />
            {tool === 'brush' && (
              <>
                <SliderRow label="الشفافية" value={Math.round(brushOpacity * 100)} min={10} max={100} defaultValue={100} unit="%" onChange={(v) => setBrushOpacity(v / 100)} />
                <div className="space-y-1.5">
                  <span className="text-[11px] text-slate-300">اللون</span>
                  <div className="flex flex-wrap gap-1.5 items-center">
                    <input
                      type="color"
                      value={brushColor}
                      onChange={(e) => setBrushColor(e.target.value)}
                      className="w-8 h-7 rounded cursor-pointer bg-transparent"
                    />
                    {SWATCHES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setBrushColor(c)}
                        style={{ background: c }}
                        className={`w-6 h-6 rounded-full border ${brushColor === c ? 'border-cyan-300 scale-110' : 'border-white/20'}`}
                      />
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClearDrawings}
                  className="w-full py-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 text-xs font-semibold border border-rose-400/25"
                >
                  مسح كل الرسومات
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* TEXT TOOL WITH IMPORTED ARABIC/LATIN FONTS */}
      {tool === 'text' && (
        <div className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-bold text-white flex items-center gap-1.5">
              <Type className="w-4 h-4 text-violet-400" />
              النصوص والخطوط العربية
            </h2>
            <button
              type="button"
              onClick={onOpenFontManager}
              className="text-[11px] px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 font-bold"
            >
              + استيراد خط
            </button>
          </div>

          <button
            type="button"
            onClick={() => onAddTextLayer()}
            className="w-full btn-brand py-2.5 rounded-xl text-xs font-bold"
          >
            + إضافة طبقة نص جديدة
          </button>

          {selectedText ? (
            <div className="rounded-xl bg-[#151824] border border-white/10 p-3 space-y-3">
              <textarea
                rows={2}
                value={selectedText.text}
                onChange={(e) => onUpdateLayer(selectedText.id, { text: e.target.value })}
                placeholder="اكتب نص الستيكر..."
                className="w-full px-3 py-2 rounded-lg bg-[#0b0d14] border border-white/10 text-sm text-white focus:outline-none focus:border-violet-400 resize-none"
              />

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] text-slate-300">الخط ({fonts.length})</label>
                  <button type="button" onClick={onOpenFontManager} className="text-[10px] text-cyan-300 underline">
                    إدارة / رفع خطوط
                  </button>
                </div>
                <select
                  value={selectedText.fontFamily}
                  onChange={(e) => onUpdateLayer(selectedText.id, { fontFamily: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#0b0d14] border border-white/10 text-xs text-white focus:outline-none focus:border-violet-400"
                >
                  {fonts.map((f) => (
                    <option key={f.id} value={f.family}>
                      {f.source !== 'builtin' ? '★ ' : ''}
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>

              <SliderRow
                label="حجم الخط"
                value={selectedText.fontSize}
                min={14}
                max={160}
                defaultValue={52}
                unit="px"
                onChange={(v) => onUpdateLayer(selectedText.id, { fontSize: v })}
              />

              <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                {(['right', 'center', 'left'] as const).map((al) => (
                  <button
                    key={al}
                    type="button"
                    onClick={() => onUpdateLayer(selectedText.id, { align: al })}
                    className={`py-1.5 rounded-lg border ${
                      selectedText.align === al
                        ? 'bg-violet-500/25 border-violet-400 text-white'
                        : 'bg-white/5 border-white/10 text-slate-300'
                    }`}
                  >
                    {al === 'right' ? 'يمين' : al === 'center' ? 'وسط' : 'يسار'}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="text-[11px] text-slate-300 space-y-1">
                  <span>لون النص</span>
                  <input
                    type="color"
                    value={selectedText.color}
                    onChange={(e) => onUpdateLayer(selectedText.id, { color: e.target.value })}
                    className="w-full h-8 rounded cursor-pointer bg-transparent"
                  />
                </label>
                <label className="text-[11px] text-slate-300 space-y-1">
                  <span>لون الحدود</span>
                  <input
                    type="color"
                    value={selectedText.strokeColor}
                    onChange={(e) => onUpdateLayer(selectedText.id, { strokeColor: e.target.value })}
                    className="w-full h-8 rounded cursor-pointer bg-transparent"
                  />
                </label>
              </div>

              <SliderRow
                label="سُمك حدود النص"
                value={selectedText.strokeWidth}
                min={0}
                max={16}
                defaultValue={5}
                unit="px"
                onChange={(v) => onUpdateLayer(selectedText.id, { strokeWidth: v })}
              />
              <SliderRow
                label="توهّج / ظل النص"
                value={selectedText.shadowBlur}
                min={0}
                max={28}
                defaultValue={6}
                unit="px"
                onChange={(v) => onUpdateLayer(selectedText.id, { shadowBlur: v })}
              />

              <label className="flex items-center justify-between text-[11px] text-slate-200 cursor-pointer pt-1 border-t border-white/10">
                <span>خلفية / كبسولة خلف النص</span>
                <input
                  type="checkbox"
                  checked={selectedText.bgEnabled}
                  onChange={(e) => onUpdateLayer(selectedText.id, { bgEnabled: e.target.checked })}
                  className="w-4 h-4 rounded"
                />
              </label>
              {selectedText.bgEnabled && (
                <div className="space-y-2">
                  <input
                    type="color"
                    value={selectedText.bgColor}
                    onChange={(e) => onUpdateLayer(selectedText.id, { bgColor: e.target.value })}
                    className="w-full h-7 rounded cursor-pointer bg-transparent"
                  />
                  <SliderRow
                    label="انحناء الخلفية"
                    value={selectedText.bgRadius}
                    min={0}
                    max={40}
                    defaultValue={14}
                    unit="px"
                    onChange={(v) => onUpdateLayer(selectedText.id, { bgRadius: v })}
                  />
                </div>
              )}

              <SliderRow
                label="مطّ النص عرضياً (Stretch X)"
                value={selectedText.scaleX}
                min={0.4}
                max={2.6}
                step={0.05}
                defaultValue={1}
                unit="x"
                onChange={(v) => onUpdateLayer(selectedText.id, { scaleX: v })}
              />
              <SliderRow
                label="الدوران"
                value={selectedText.rotate}
                min={-180}
                max={180}
                unit="°"
                onChange={(v) => onUpdateLayer(selectedText.id, { rotate: v })}
              />
            </div>
          ) : (
            <div className="rounded-xl bg-[#151824]/60 border border-white/10 p-3 text-[11px] text-slate-400">
              اضغط "+ إضافة طبقة نص جديدة" أو اختر نصاً من القوالب السريعة بالأسفل:
            </div>
          )}

          <div className="space-y-1.5">
            <p className="text-[10px] font-bold text-slate-400">عبارات عربية سريعة</p>
            <div className="flex flex-wrap gap-1.5">
              {ARABIC_CAPTIONS.map((cap) => (
                <button
                  key={cap}
                  type="button"
                  onClick={() => onAddTextLayer(cap)}
                  className="text-[11px] px-2.5 py-1 rounded-full bg-white/5 hover:bg-violet-500/20 border border-white/10 text-slate-200"
                >
                  {cap}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ELEMENTS / EMOJIS */}
      {tool === 'elements' && (
        <div className="space-y-3">
          <h2 className="text-xs font-bold text-white">إيموجي وعناصر جاهزة</h2>
          <p className="text-[11px] text-slate-400">اضغط لإضافة العنصر فوق الستيكر ثم اسحبه أو كبّره بحرية.</p>
          <div className="grid grid-cols-6 gap-1.5">
            {QUICK_EMOJIS.map((em, i) => (
              <button
                key={`${em}-${i}`}
                type="button"
                onClick={() => onAddEmojiLayer(em)}
                className="aspect-square rounded-xl bg-[#151824] hover:bg-violet-500/20 border border-white/10 text-xl flex items-center justify-center transition-transform hover:scale-110"
              >
                {em}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* STICKER BORDER / OUTLINE / SHADOW */}
      {tool === 'border' && (
        <div className="space-y-4">
          <h2 className="text-xs font-bold text-white">إطار الستيكر والظل الخارجي</h2>
          <div className="rounded-xl bg-[#151824] border border-white/10 p-3.5 space-y-3">
            <label className="flex items-center justify-between text-xs font-bold text-white cursor-pointer">
              <span>تفعيل حدود الستيكر (Outline)</span>
              <input
                type="checkbox"
                checked={border.enabled}
                onChange={(e) => onBorderChange({ enabled: e.target.checked })}
                className="w-4 h-4 rounded"
              />
            </label>
            <SliderRow
              label="سُمك الإطار"
              value={border.width}
              min={2}
              max={28}
              defaultValue={10}
              unit="px"
              onChange={(v) => onBorderChange({ width: v, enabled: true })}
            />
            <div className="flex flex-wrap gap-1.5 items-center">
              <input
                type="color"
                value={border.color}
                onChange={(e) => onBorderChange({ color: e.target.value, enabled: true })}
                className="w-8 h-7 rounded bg-transparent cursor-pointer"
              />
              {SWATCHES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => onBorderChange({ color: c, enabled: true })}
                  style={{ background: c }}
                  className={`w-6 h-6 rounded-full border ${border.color === c ? 'border-cyan-300 scale-110' : 'border-white/25'}`}
                />
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-[#151824] border border-white/10 p-3.5 space-y-3">
            <label className="flex items-center justify-between text-xs font-bold text-white cursor-pointer">
              <span>ظل ناعم (Drop Shadow)</span>
              <input
                type="checkbox"
                checked={border.shadowEnabled}
                onChange={(e) => onBorderChange({ shadowEnabled: e.target.checked })}
                className="w-4 h-4 rounded"
              />
            </label>
            <SliderRow
              label="نعومة الظل"
              value={border.shadowBlur}
              min={0}
              max={36}
              defaultValue={12}
              unit="px"
              onChange={(v) => onBorderChange({ shadowBlur: v })}
            />
            <SliderRow
              label="إزاحة أفقية"
              value={border.shadowOffsetX}
              min={-20}
              max={20}
              unit="px"
              onChange={(v) => onBorderChange({ shadowOffsetX: v })}
            />
            <SliderRow
              label="إزاحة عمودية"
              value={border.shadowOffsetY}
              min={-20}
              max={20}
              defaultValue={4}
              unit="px"
              onChange={(v) => onBorderChange({ shadowOffsetY: v })}
            />
          </div>
        </div>
      )}
    </div>
  );
};
