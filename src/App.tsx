import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Brush,
  Crop,
  Eraser,
  Eye,
  Film,
  FolderArchive,
  ImagePlus,
  Layers,
  Maximize2,
  PackagePlus,
  Palette,
  Plus,
  Redo2,
  Save,
  Scissors,
  Share2,
  SlidersHorizontal,
  Smile,
  Sparkles,
  Square,
  Trash2,
  Type,
  Undo2,
  Wand2,
} from 'lucide-react';
import {
  DEFAULT_ADJUSTMENTS,
  DEFAULT_BORDER,
  DEFAULT_TRANSFORM,
  type Adjustments,
  type CropRect,
  type CustomFontRecord,
  type EditorSettings,
  type EmojiLayer,
  type OverlayLayer,
  type PreviewBackdrop,
  type StickerBorder,
  type StickerItem,
  type StickerPack,
  type TextLayer,
  type ToolMode,
  type TransformState,
} from './types/sticker';
import {
  CANVAS_SIZE,
  autoRemoveCorners,
  cloneCanvas,
  createCanvasFromImage,
  cropCanvas,
  fileToDataUrl,
  loadImage,
  removeBackgroundAI,
  removeBackgroundWand,
  renderComposition,
  trimTransparentBounds,
} from './lib/imageUtils';
import {
  createDefaultPack,
  createId,
  deletePackById,
  loadPacks,
  loadSettings,
  savePack,
  saveSettings,
} from './lib/storage';
import { BUILTIN_FONTS, restoreSavedFonts } from './lib/fonts';
import type { ImportedPackResult } from './lib/packIO';
import { InspectorPanel } from './components/InspectorPanel';
import { FontManagerModal } from './components/FontManagerModal';
import { GifConverterModal } from './components/GifConverterModal';
import { PackImportModal } from './components/PackImportModal';
import { ExportModal } from './components/ExportModal';

interface HistorySnapshot {
  imageDataUrl: string | null;
  drawingDataUrl: string | null;
  transform: TransformState;
  adjustments: Adjustments;
  border: StickerBorder;
  layers: OverlayLayer[];
}

const TOOLS: { id: ToolMode; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'select', label: 'الطبقات', icon: Layers },
  { id: 'transform', label: 'تحويل', icon: Maximize2 },
  { id: 'crop', label: 'قص', icon: Crop },
  { id: 'bgremove', label: 'عزل', icon: Scissors },
  { id: 'wand', label: 'السحرية', icon: Wand2 },
  { id: 'adjust', label: 'الألوان', icon: SlidersHorizontal },
  { id: 'filters', label: 'فلاتر', icon: Palette },
  { id: 'brush', label: 'فرشاة', icon: Brush },
  { id: 'eraser', label: 'ممحاة', icon: Eraser },
  { id: 'restore', label: 'استرجاع', icon: Sparkles },
  { id: 'text', label: 'نص', icon: Type },
  { id: 'elements', label: 'إيموجي', icon: Smile },
  { id: 'border', label: 'إطار', icon: Square },
];

const BACKDROPS: { id: PreviewBackdrop; title: string; swatch: string }[] = [
  { id: 'checker-dark', title: 'شفاف داكن', swatch: 'checker-dark' },
  { id: 'checker-light', title: 'شفاف فاتح', swatch: 'checker-light' },
  { id: 'telegram', title: 'معاينة تلجرام', swatch: 'bg-telegram' },
  { id: 'whatsapp', title: 'معاينة واتساب', swatch: 'bg-whatsapp' },
  { id: 'instagram', title: 'معاينة إنستغرام', swatch: 'bg-instagram' },
  { id: 'solid-dark', title: 'أسود', swatch: 'bg-black' },
  { id: 'solid-light', title: 'أبيض', swatch: 'bg-white' },
];

function createDrawingCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = CANVAS_SIZE;
  c.height = CANVAS_SIZE;
  return c;
}

export function App() {
  const stageCanvasRef = useRef<HTMLCanvasElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const originalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const workingCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingCanvasRef = useRef<HTMLCanvasElement>(createDrawingCanvas());
  const renderCounterRef = useRef(0);

  // Studio State
  const [tool, setTool] = useState<ToolMode>('bgremove');
  const [hasImage, setHasImage] = useState(false);
  const [imageVersion, setImageVersion] = useState(0); // bump when workingCanvas mutates
  const [stickerName, setStickerName] = useState('ستيكر جديد');
  const [stickerEmoji, setStickerEmoji] = useState('😄');
  const [editingStickerId, setEditingStickerId] = useState<string | null>(null);

  const [transform, setTransform] = useState<TransformState>(DEFAULT_TRANSFORM);
  const [adjustments, setAdjustments] = useState<Adjustments>(DEFAULT_ADJUSTMENTS);
  const [border, setBorder] = useState<StickerBorder>(DEFAULT_BORDER);
  const [layers, setLayers] = useState<OverlayLayer[]>([]);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [backdrop, setBackdrop] = useState<PreviewBackdrop>('checker-dark');
  const [compareBefore, setCompareBefore] = useState(false);
  const [stageDragOver, setStageDragOver] = useState(false);

  // Tool Parameters
  const [wandTolerance, setWandTolerance] = useState(36);
  const [wandFeather, setWandFeather] = useState(18);
  const [wandContiguous, setWandContiguous] = useState(true);
  const [brushColor, setBrushColor] = useState('#facc15');
  const [brushSize, setBrushSize] = useState(22);
  const [brushOpacity, setBrushOpacity] = useState(1);
  const [cropAspect, setCropAspect] = useState('free');
  const [cropRect, setCropRect] = useState<CropRect>({ x: 0.1, y: 0.1, w: 0.8, h: 0.8 });

  // AI Progress
  const [aiBusy, setAiBusy] = useState(false);
  const [aiProgress, setAiProgress] = useState('');

  // Fonts, Packs, Settings
  const [fonts, setFonts] = useState<CustomFontRecord[]>(BUILTIN_FONTS);
  const [activeFontFamily, setActiveFontFamily] = useState('Cairo');
  const [packs, setPacks] = useState<StickerPack[]>([]);
  const [activePackId, setActivePackId] = useState<string>('');
  const [settings, setSettings] = useState<EditorSettings>(() => loadSettings());

  // Modals
  const [fontModalOpen, setFontModalOpen] = useState(false);
  const [gifModalOpen, setGifModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);

  // Mobile inspector drawer toggle
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);

  // Toast
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number>(0);

  // Undo / Redo History
  const [undoStack, setUndoStack] = useState<HistorySnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<HistorySnapshot[]>([]);

  // Pointer interaction state
  const pointerStateRef = useRef<{
    active: boolean;
    mode: 'drag-layer' | 'brush' | 'eraser' | 'restore' | 'crop' | null;
    layerId?: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    lastX: number;
    lastY: number;
    cropStartX?: number;
    cropStartY?: number;
  }>({ active: false, mode: null, startX: 0, startY: 0, origX: 0, origY: 0, lastX: 0, lastY: 0 });

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  // Load saved packs & fonts on startup
  useEffect(() => {
    (async () => {
      const [loadedFonts, loadedPacks] = await Promise.all([restoreSavedFonts(), loadPacks()]);
      setFonts(loadedFonts);
      if (loadedPacks.length > 0) {
        setPacks(loadedPacks);
        setActivePackId(loadedPacks[0].id);
      } else {
        const def = createDefaultPack();
        await savePack(def);
        setPacks([def]);
        setActivePackId(def.id);
      }
    })();
  }, []);

  const activePack = packs.find((p) => p.id === activePackId) || packs[0] || createDefaultPack();

  const persistPack = useCallback(async (updated: StickerPack) => {
    const withTs = { ...updated, updatedAt: Date.now() };
    await savePack(withTs);
    setPacks((prev) => {
      const exists = prev.some((p) => p.id === withTs.id);
      return exists ? prev.map((p) => (p.id === withTs.id ? withTs : p)) : [withTs, ...prev];
    });
    setActivePackId(withTs.id);
  }, []);

  const snapshotState = useCallback((): HistorySnapshot => {
    return {
      imageDataUrl: workingCanvasRef.current ? workingCanvasRef.current.toDataURL('image/png') : null,
      drawingDataUrl: drawingCanvasRef.current ? drawingCanvasRef.current.toDataURL('image/png') : null,
      transform: { ...transform },
      adjustments: { ...adjustments },
      border: { ...border },
      layers: layers.map((l) => ({ ...l })),
    };
  }, [transform, adjustments, border, layers]);

  const pushUndo = useCallback(() => {
    const snap = snapshotState();
    setUndoStack((prev) => [...prev.slice(-19), snap]);
    setRedoStack([]);
  }, [snapshotState]);

  const applySnapshot = useCallback(async (snap: HistorySnapshot) => {
    if (snap.imageDataUrl) {
      const img = await loadImage(snap.imageDataUrl);
      workingCanvasRef.current = createCanvasFromImage(img, 1024);
      setHasImage(true);
    } else {
      workingCanvasRef.current = null;
      setHasImage(false);
    }
    if (snap.drawingDataUrl) {
      const dImg = await loadImage(snap.drawingDataUrl);
      const dc = createDrawingCanvas();
      dc.getContext('2d')!.drawImage(dImg, 0, 0);
      drawingCanvasRef.current = dc;
    } else {
      drawingCanvasRef.current = createDrawingCanvas();
    }
    setTransform(snap.transform);
    setAdjustments(snap.adjustments);
    setBorder(snap.border);
    setLayers(snap.layers);
    setImageVersion((v) => v + 1);
  }, []);

  const handleUndo = useCallback(async () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    const current = snapshotState();
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r, current]);
    await applySnapshot(prev);
  }, [undoStack, snapshotState, applySnapshot]);

  const handleRedo = useCallback(async () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    const current = snapshotState();
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((s) => [...s, current]);
    await applySnapshot(next);
  }, [redoStack, snapshotState, applySnapshot]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedLayerId) {
        e.preventDefault();
        pushUndo();
        setLayers((ls) => ls.filter((l) => l.id !== selectedLayerId));
        setSelectedLayerId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleUndo, handleRedo, selectedLayerId, pushUndo]);

  // Main real-time canvas render loop
  useEffect(() => {
    const canvas = stageCanvasRef.current;
    if (!canvas) return;
    const myId = ++renderCounterRef.current;
    const raf = requestAnimationFrame(() => {
      if (myId !== renderCounterRef.current) return;
      const comp = renderComposition({
        sourceCanvas: compareBefore ? originalCanvasRef.current : workingCanvasRef.current,
        drawingCanvas: drawingCanvasRef.current,
        transform,
        adjustments,
        border,
        layers,
        outputSize: CANVAS_SIZE,
        skipEffects: compareBefore,
      });
      const ctx = canvas.getContext('2d')!;
      ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      ctx.drawImage(comp, 0, 0);

      // Subtle dashed outline around selected overlay layer
      if (selectedLayerId && !compareBefore && (tool === 'select' || tool === 'text' || tool === 'elements')) {
        const layer = layers.find((l) => l.id === selectedLayerId);
        if (layer) {
          ctx.save();
          ctx.translate(layer.x, layer.y);
          ctx.rotate((layer.rotate * Math.PI) / 180);
          ctx.strokeStyle = 'rgba(34, 211, 238, 0.85)';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          const hw = layer.type === 'text' ? Math.max(70, layer.text.length * layer.fontSize * 0.28 * layer.scaleX) : layer.size * 0.6 * layer.scaleX;
          const hh = layer.type === 'text' ? layer.fontSize * 0.72 * layer.text.split('\n').length * layer.scaleY : layer.size * 0.6 * layer.scaleY;
          ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
          ctx.restore();
        }
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [hasImage, imageVersion, transform, adjustments, border, layers, selectedLayerId, compareBefore, tool]);

  // Load any image data URL into the Studio
  const loadImageIntoStudio = useCallback(
    async (dataUrl: string, name = 'ستيكر جديد', keepOriginal = false, existingStickerId: string | null = null) => {
      try {
        const img = await loadImage(dataUrl);
        const canvas = createCanvasFromImage(img, 900);
        if (!keepOriginal || !originalCanvasRef.current) {
          originalCanvasRef.current = cloneCanvas(canvas);
        }
        workingCanvasRef.current = canvas;
        drawingCanvasRef.current = createDrawingCanvas();
        setHasImage(true);
        setStickerName(name);
        setEditingStickerId(existingStickerId);
        setTransform(DEFAULT_TRANSFORM);
        setAdjustments(DEFAULT_ADJUSTMENTS);
        setBorder(DEFAULT_BORDER);
        setLayers([]);
        setSelectedLayerId(null);
        setUndoStack([]);
        setRedoStack([]);
        setImageVersion((v) => v + 1);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر فتح الصورة');
      }
    },
    [showToast]
  );

  const handleIncomingFiles = useCallback(
    async (files: FileList | null) => {
      if (!files || files.length === 0) return;
      const file = files[0];
      if (/\.gif$/i.test(file.name)) {
        setGifModalOpen(true);
        showToast('تم فتح محوّل GIF — ارفع الملف هناك لتحويله لستيكر متحرك!');
        return;
      }
      if (/\.(zip|wastickers)$/i.test(file.name)) {
        setImportModalOpen(true);
        return;
      }
      const dataUrl = await fileToDataUrl(file);
      await loadImageIntoStudio(dataUrl, file.name.replace(/\.[^.]+$/, ''));
      setTool('bgremove');
      showToast('تم تحميل الصورة في الاستوديو!');
    },
    [loadImageIntoStudio, showToast]
  );

  // Convert pointer event on preview canvas -> 512x512 canvas coords
  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_SIZE,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_SIZE,
    };
  };

  // Convert 512x512 canvas coord -> workingCanvas pixel coord (accounting for fit)
  const canvasToWorkingPixel = (cx: number, cy: number) => {
    const wc = workingCanvasRef.current;
    if (!wc) return null;
    const pad = border.enabled ? Math.min(border.width * 1.6, 54) : 14;
    const avail = CANVAS_SIZE - pad * 2;
    const fit = Math.min(avail / wc.width, avail / wc.height);
    const dw = wc.width * fit;
    const dh = wc.height * fit;
    const x = (cx - (CANVAS_SIZE / 2 + transform.offsetX)) / (transform.scaleX * (transform.flipX ? -1 : 1));
    const y = (cy - (CANVAS_SIZE / 2 + transform.offsetY)) / (transform.scaleY * (transform.flipY ? -1 : 1));
    const px = (x + dw / 2) / fit;
    const py = (y + dh / 2) / fit;
    if (px < 0 || py < 0 || px >= wc.width || py >= wc.height) return null;
    return { px, py, fit };
  };

  const applyEraserOrRestoreStroke = (cx: number, cy: number, restore: boolean) => {
    const wc = workingCanvasRef.current;
    const oc = originalCanvasRef.current;
    if (!wc) return;
    const pt = canvasToWorkingPixel(cx, cy);
    if (!pt) return;
    const ctx = wc.getContext('2d')!;
    const r = (brushSize / 2) / pt.fit;

    ctx.save();
    ctx.beginPath();
    ctx.arc(pt.px, pt.py, r, 0, Math.PI * 2);
    ctx.clip();
    if (restore && oc) {
      ctx.drawImage(oc, 0, 0, wc.width, wc.height);
    } else {
      ctx.clearRect(pt.px - r - 2, pt.py - r - 2, r * 2 + 4, r * 2 + 4);
    }
    ctx.restore();
    setImageVersion((v) => v + 1);
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);
    e.currentTarget.setPointerCapture(e.pointerId);

    // Magic Wand instant background knockout
    if (tool === 'wand' && workingCanvasRef.current) {
      const wp = canvasToWorkingPixel(pt.x, pt.y);
      if (!wp) return;
      pushUndo();
      const removed = removeBackgroundWand(
        workingCanvasRef.current,
        wp.px,
        wp.py,
        wandTolerance,
        wandFeather,
        wandContiguous
      );
      setImageVersion((v) => v + 1);
      showToast(removed > 0 ? 'تم إزالة اللون المحدد من الخلفية!' : 'جرّب زيادة الحساسية (Tolerance)');
      return;
    }

    if (tool === 'brush') {
      pushUndo();
      pointerStateRef.current = {
        active: true,
        mode: 'brush',
        startX: pt.x,
        startY: pt.y,
        origX: pt.x,
        origY: pt.y,
        lastX: pt.x,
        lastY: pt.y,
      };
      const ctx = drawingCanvasRef.current.getContext('2d')!;
      ctx.save();
      ctx.globalAlpha = brushOpacity;
      ctx.fillStyle = brushColor;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, brushSize / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      setImageVersion((v) => v + 1);
      return;
    }

    if ((tool === 'eraser' || tool === 'restore') && workingCanvasRef.current) {
      pushUndo();
      pointerStateRef.current = {
        active: true,
        mode: tool,
        startX: pt.x,
        startY: pt.y,
        origX: pt.x,
        origY: pt.y,
        lastX: pt.x,
        lastY: pt.y,
      };
      applyEraserOrRestoreStroke(pt.x, pt.y, tool === 'restore');
      return;
    }

    // Drag-to-crop rectangle directly on canvas
    if (tool === 'crop' && workingCanvasRef.current) {
      const nx = Math.max(0, Math.min(1, pt.x / CANVAS_SIZE));
      const ny = Math.max(0, Math.min(1, pt.y / CANVAS_SIZE));
      pointerStateRef.current = {
        active: true,
        mode: 'crop',
        startX: nx,
        startY: ny,
        origX: nx,
        origY: ny,
        lastX: nx,
        lastY: ny,
        cropStartX: nx,
        cropStartY: ny,
      };
      return;
    }

    // Layer drag hit-test (reverse order so top layer catches pointer first)
    for (let i = layers.length - 1; i >= 0; i--) {
      const l = layers[i];
      const dist = Math.hypot(pt.x - l.x, pt.y - l.y);
      const hitR = l.type === 'text' ? Math.max(58, l.fontSize * 1.4) : l.size * 0.7;
      if (dist <= hitR) {
        setSelectedLayerId(l.id);
        pointerStateRef.current = {
          active: true,
          mode: 'drag-layer',
          layerId: l.id,
          startX: pt.x,
          startY: pt.y,
          origX: l.x,
          origY: l.y,
          lastX: pt.x,
          lastY: pt.y,
        };
        return;
      }
    }
    setSelectedLayerId(null);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const st = pointerStateRef.current;
    if (!st.active) return;
    const pt = getCanvasPoint(e);

    if (st.mode === 'crop') {
      const nx = Math.max(0, Math.min(1, pt.x / CANVAS_SIZE));
      const ny = Math.max(0, Math.min(1, pt.y / CANVAS_SIZE));
      const sx = st.cropStartX ?? st.startX;
      const sy = st.cropStartY ?? st.startY;
      const x = Math.min(sx, nx);
      const y = Math.min(sy, ny);
      const w = Math.max(0.1, Math.abs(nx - sx));
      const h = Math.max(0.1, Math.abs(ny - sy));
      setCropRect({ x, y, w: Math.min(w, 1 - x), h: Math.min(h, 1 - y) });
    } else if (st.mode === 'drag-layer' && st.layerId) {
      const dx = pt.x - st.startX;
      const dy = pt.y - st.startY;
      setLayers((prev) =>
        prev.map((l) => (l.id === st.layerId ? { ...l, x: st.origX + dx, y: st.origY + dy } : l))
      );
    } else if (st.mode === 'brush') {
      const ctx = drawingCanvasRef.current.getContext('2d')!;
      ctx.save();
      ctx.globalAlpha = brushOpacity;
      ctx.strokeStyle = brushColor;
      ctx.lineWidth = brushSize;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(st.lastX, st.lastY);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
      ctx.restore();
      st.lastX = pt.x;
      st.lastY = pt.y;
      setImageVersion((v) => v + 1);
    } else if (st.mode === 'eraser' || st.mode === 'restore') {
      applyEraserOrRestoreStroke(pt.x, pt.y, st.mode === 'restore');
    }
  };

  const handleCanvasPointerUp = () => {
    pointerStateRef.current.active = false;
    pointerStateRef.current.mode = null;
  };

  // Overlay layer helpers
  const addTextLayer = (text = 'هلا والله!') => {
    pushUndo();
    const nl: TextLayer = {
      id: createId('txt'),
      type: 'text',
      text,
      x: CANVAS_SIZE / 2,
      y: hasImage ? CANVAS_SIZE * 0.8 : CANVAS_SIZE / 2,
      fontFamily: activeFontFamily,
      fontSize: 56,
      fontWeight: '800',
      italic: false,
      color: '#ffffff',
      strokeColor: '#000000',
      strokeWidth: 5,
      shadowColor: 'rgba(0,0,0,0.65)',
      shadowBlur: 6,
      bgEnabled: false,
      bgColor: '#7c3aed',
      bgPadding: 14,
      bgRadius: 16,
      align: 'center',
      direction: 'auto',
      rotate: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      letterSpacing: 0,
    };
    setLayers((prev) => [...prev, nl]);
    setSelectedLayerId(nl.id);
    setTool('text');
  };

  const addEmojiLayer = (content: string) => {
    pushUndo();
    const nl: EmojiLayer = {
      id: createId('emj'),
      type: 'emoji',
      content,
      x: CANVAS_SIZE / 2,
      y: CANVAS_SIZE / 2,
      size: 112,
      rotate: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      flipX: false,
    };
    setLayers((prev) => [...prev, nl]);
    setSelectedLayerId(nl.id);
  };

  const updateLayer = (id: string, patch: Partial<OverlayLayer>) => {
    setLayers((prev) => prev.map((l) => (l.id === id ? ({ ...l, ...patch } as OverlayLayer) : l)));
  };

  const handleSelectFont = (family: string) => {
    setActiveFontFamily(family);
    if (selectedLayerId) {
      const target = layers.find((l) => l.id === selectedLayerId);
      if (target?.type === 'text') {
        updateLayer(selectedLayerId, { fontFamily: family });
      }
    }
  };

  // BG Removal actions
  const handleAutoRemoveCorners = () => {
    if (!workingCanvasRef.current) return;
    pushUndo();
    const removed = autoRemoveCorners(workingCanvasRef.current, wandTolerance, wandFeather);
    setImageVersion((v) => v + 1);
    showToast(removed > 0 ? 'تم عزل الخلفية من الزوايا تلقائياً!' : 'لم يتم اكتشاف خلفية سادة — جرّب العزل بالذكاء الاصطناعي AI');
  };

  const handleAIRemoveBg = async () => {
    if (!workingCanvasRef.current || aiBusy) return;
    setAiBusy(true);
    setAiProgress('جاري تجهيز AI...');
    try {
      pushUndo();
      const result = await removeBackgroundAI(workingCanvasRef.current, (label) => setAiProgress(label));
      workingCanvasRef.current = result;
      setImageVersion((v) => v + 1);
      showToast('تم عزل الخلفية بالذكاء الاصطناعي بنجاح!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تشغيل AI');
    } finally {
      setAiBusy(false);
      setAiProgress('');
    }
  };

  const handleResetOriginal = () => {
    if (!originalCanvasRef.current) return;
    pushUndo();
    workingCanvasRef.current = cloneCanvas(originalCanvasRef.current);
    setImageVersion((v) => v + 1);
    showToast('تم استرجاع الصورة الأصلية');
  };

  // Crop & Trim
  const handleCropAspectChange = (aspect: string) => {
    setCropAspect(aspect);
    if (aspect === '1:1') setCropRect({ x: 0.12, y: 0.12, w: 0.76, h: 0.76 });
    else if (aspect === '4:5') setCropRect({ x: 0.18, y: 0.1, w: 0.64, h: 0.8 });
    else if (aspect === '9:16') setCropRect({ x: 0.27, y: 0.08, w: 0.46, h: 0.82 });
    else if (aspect === '16:9') setCropRect({ x: 0.08, y: 0.27, w: 0.84, h: 0.47 });
    else setCropRect({ x: 0.1, y: 0.1, w: 0.8, h: 0.8 });
  };

  const handleApplyCrop = () => {
    if (!workingCanvasRef.current) return;
    pushUndo();
    workingCanvasRef.current = cropCanvas(workingCanvasRef.current, cropRect);
    originalCanvasRef.current = cloneCanvas(workingCanvasRef.current);
    setCropRect({ x: 0.1, y: 0.1, w: 0.8, h: 0.8 });
    setImageVersion((v) => v + 1);
    setTool('transform');
    showToast('تم قص الصورة بنجاح!');
  };

  const handleTrimTransparent = () => {
    if (!workingCanvasRef.current) return;
    pushUndo();
    workingCanvasRef.current = trimTransparentBounds(workingCanvasRef.current, 10);
    setImageVersion((v) => v + 1);
    showToast('تم إزالة الفراغات الشفافة حول الستيكر!');
  };

  // Render helper for ExportModal
  const renderCanvasForSize = useCallback(
    (size: number) =>
      renderComposition({
        sourceCanvas: workingCanvasRef.current,
        drawingCanvas: drawingCanvasRef.current,
        transform,
        adjustments,
        border,
        layers,
        outputSize: size,
      }),
    [transform, adjustments, border, layers]
  );

  // Save current Studio composition into the active Sticker Pack
  const handleSaveToPack = async () => {
    if (!hasImage && layers.length === 0) {
      showToast('أضف صورة أو نص أولاً قبل الحفظ!');
      return;
    }
    const finalCanvas = renderCanvasForSize(512);
    const dataUrl = finalCanvas.toDataURL('image/png');
    const now = Date.now();
    const item: StickerItem = {
      id: editingStickerId || createId('stk'),
      name: stickerName || 'ستيكر',
      emoji: stickerEmoji || '😄',
      dataUrl,
      originalDataUrl: originalCanvasRef.current?.toDataURL('image/png') || dataUrl,
      width: 512,
      height: 512,
      createdAt: now,
      updatedAt: now,
    };

    const exists = activePack.stickers.some((s) => s.id === item.id);
    const nextStickers = exists
      ? activePack.stickers.map((s) => (s.id === item.id ? item : s))
      : [...activePack.stickers, item];

    await persistPack({ ...activePack, stickers: nextStickers });
    setEditingStickerId(item.id);
    showToast(exists ? 'تم تحديث الستيكر داخل البكج!' : 'تم إضافة الستيكر إلى البكج وحفظه!');
  };

  const handleAddAnimatedToPack = async (item: StickerItem) => {
    await persistPack({ ...activePack, stickers: [...activePack.stickers, item] });
    showToast('تم إضافة الستيكر المتحرك إلى البكج!');
  };

  const handleCommitImportedPack = async (result: ImportedPackResult, mode: 'new' | 'append') => {
    if (mode === 'new') {
      const now = Date.now();
      const newPack: StickerPack = {
        id: createId('pack'),
        name: result.packName,
        author: result.author,
        shortName: result.shortName,
        stickers: result.stickers,
        source: result.source,
        createdAt: now,
        updatedAt: now,
      };
      await persistPack(newPack);
      showToast(`تم إنشاء بكج "${result.packName}" وفيه ${result.stickers.length} ستيكر!`);
    } else {
      await persistPack({ ...activePack, stickers: [...activePack.stickers, ...result.stickers] });
      showToast(`تمت إضافة ${result.stickers.length} ستيكر إلى البكج الحالي!`);
    }
  };

  const handleDeleteSticker = async (id: string) => {
    const next = activePack.stickers.filter((s) => s.id !== id);
    await persistPack({ ...activePack, stickers: next });
    if (editingStickerId === id) setEditingStickerId(null);
  };

  const handleCreateNewPack = async () => {
    const np = createDefaultPack();
    np.name = `بكج جديد ${packs.length + 1}`;
    await persistPack(np);
    showToast('تم إنشاء بكج جديد!');
  };

  const handleDeletePack = async () => {
    if (packs.length <= 1) {
      await persistPack({ ...activePack, stickers: [] });
      showToast('تم تفريغ البكج');
      return;
    }
    await deletePackById(activePack.id);
    const remaining = packs.filter((p) => p.id !== activePack.id);
    setPacks(remaining);
    setActivePackId(remaining[0].id);
    showToast('تم حذف البكج');
  };

  const handleSaveSettings = (next: EditorSettings) => {
    setSettings(next);
    saveSettings(next);
    showToast('تم حفظ الإعدادات محلياً');
  };

  const handleNewBlankSticker = () => {
    workingCanvasRef.current = null;
    originalCanvasRef.current = null;
    drawingCanvasRef.current = createDrawingCanvas();
    setHasImage(false);
    setEditingStickerId(null);
    setStickerName(`ستيكر ${activePack.stickers.length + 1}`);
    setTransform(DEFAULT_TRANSFORM);
    setAdjustments(DEFAULT_ADJUSTMENTS);
    setBorder(DEFAULT_BORDER);
    setLayers([]);
    setSelectedLayerId(null);
    setUndoStack([]);
    setRedoStack([]);
    setImageVersion((v) => v + 1);
  };

  const backdropClass =
    backdrop === 'solid-dark'
      ? 'bg-black'
      : backdrop === 'solid-light'
        ? 'bg-white'
        : backdrop === 'telegram'
          ? 'bg-telegram'
          : backdrop === 'whatsapp'
            ? 'bg-whatsapp'
            : backdrop === 'instagram'
              ? 'bg-instagram'
              : backdrop;

  const isEmpty = !hasImage && layers.length === 0;

  return (
    <div className="h-[100dvh] flex flex-col bg-[#08090e] text-slate-100 overflow-hidden select-none">
      {/* Hidden image input */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif"
        className="hidden"
        onChange={(e) => {
          handleIncomingFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {/* TOP BAR */}
      <header className="shrink-0 h-14 px-3 sm:px-4 border-b border-white/10 bg-[#0d0f17] flex items-center justify-between gap-2 z-20">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-violet-900/40 shrink-0">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0 hidden sm:block">
            <p className="text-sm font-extrabold text-white leading-tight truncate">استوديو الستيكرات</p>
            <p className="text-[10px] text-slate-400 leading-tight">Telegram • WhatsApp • Instagram</p>
          </div>
        </div>

        {/* Quick Studio Modals */}
        <nav className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar">
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-bold flex items-center gap-1.5 shrink-0 transition-colors"
            title="رفع صورة"
          >
            <ImagePlus className="w-3.5 h-3.5 text-cyan-300" />
            <span className="hidden lg:inline">رفع صورة</span>
          </button>
          <button
            type="button"
            onClick={() => setGifModalOpen(true)}
            className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-bold flex items-center gap-1.5 shrink-0 transition-colors"
            title="تحويل GIF إلى ستيكر متحرك"
          >
            <Film className="w-3.5 h-3.5 text-emerald-300" />
            <span>GIF</span>
            <span className="hidden xl:inline">متحرك</span>
          </button>
          <button
            type="button"
            onClick={() => setFontModalOpen(true)}
            className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-bold flex items-center gap-1.5 shrink-0 transition-colors"
            title="مكتبة الخطوط واستيراد الخطوط"
          >
            <Type className="w-3.5 h-3.5 text-violet-300" />
            <span>الخطوط</span>
          </button>
          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-bold flex items-center gap-1.5 shrink-0 transition-colors"
            title="استيراد بكج ستيكرات"
          >
            <FolderArchive className="w-3.5 h-3.5 text-amber-300" />
            <span className="hidden sm:inline">استيراد</span>
            <span className="hidden xl:inline">بكج</span>
          </button>
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="hidden sm:flex items-center gap-1 pl-1 border-l border-white/10">
            <button
              type="button"
              disabled={undoStack.length === 0}
              onClick={handleUndo}
              title="تراجع (Ctrl+Z)"
              aria-label="تراجع"
              className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-300 disabled:opacity-30"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={redoStack.length === 0}
              onClick={handleRedo}
              title="إعادة (Ctrl+Y)"
              aria-label="إعادة"
              className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-300 disabled:opacity-30"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={handleSaveToPack}
            className="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-xs font-bold flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">حفظ للبكج</span>
          </button>
          <button
            type="button"
            onClick={() => setExportModalOpen(true)}
            className="btn-brand px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>تصدير</span>
          </button>
        </div>
      </header>

      {/* MAIN WORKSPACE */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* TOOL RAIL */}
        <aside className="shrink-0 lg:w-[82px] border-b lg:border-b-0 lg:border-l border-white/10 bg-[#0d0f17] flex lg:flex-col items-center gap-0.5 p-1.5 overflow-x-auto lg:overflow-y-auto studio-scroll hide-scrollbar">
          {TOOLS.map((t) => {
            const Icon = t.icon;
            const active = tool === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTool(t.id);
                  if (window.innerWidth < 1024) setMobileInspectorOpen(true);
                }}
                className={`shrink-0 w-[62px] lg:w-full py-1.5 px-1 rounded-xl flex flex-col items-center gap-0.5 text-[10px] font-bold transition-all ${
                  active
                    ? 'bg-violet-500/25 text-white border border-violet-400/50 shadow-inner'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-white/5 border border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-cyan-300' : ''}`} />
                <span className="whitespace-nowrap leading-tight">{t.label}</span>
              </button>
            );
          })}
        </aside>

        {/* CENTER CANVAS STAGE */}
        <main
          onDragOver={(e) => {
            e.preventDefault();
            setStageDragOver(true);
          }}
          onDragLeave={() => setStageDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setStageDragOver(false);
            handleIncomingFiles(e.dataTransfer.files);
          }}
          className={`flex-1 min-w-0 min-h-0 flex flex-col items-center justify-center p-3 sm:p-5 relative bg-[#08090e] overflow-hidden ${
            stageDragOver ? 'drop-active' : ''
          }`}
        >
          {/* Floating Canvas Controls (Name, Emoji, Compare, Backdrops) */}
          <div className="w-full max-w-[540px] flex flex-wrap items-center justify-between gap-2 mb-3 z-10">
            <div className="flex items-center gap-1.5 min-w-0">
              <input
                type="text"
                value={stickerName}
                onChange={(e) => setStickerName(e.target.value)}
                aria-label="اسم الستيكر"
                className="w-32 sm:w-40 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-xs font-semibold text-white focus:outline-none focus:border-violet-400"
              />
              <input
                type="text"
                value={stickerEmoji}
                onChange={(e) => setStickerEmoji(e.target.value.slice(0, 4))}
                aria-label="إيموجي الستيكر"
                className="w-10 text-center py-1 rounded-lg bg-white/5 border border-white/10 text-sm focus:outline-none focus:border-violet-400"
              />
            </div>

            <div className="flex items-center gap-1.5">
              {hasImage && (
                <button
                  type="button"
                  onPointerDown={() => setCompareBefore(true)}
                  onPointerUp={() => setCompareBefore(false)}
                  onPointerLeave={() => setCompareBefore(false)}
                  className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-[11px] font-bold flex items-center gap-1 text-slate-200"
                  title="اضغط مطولاً لمقارنة قبل/بعد (Snapseed)"
                >
                  <Eye className="w-3.5 h-3.5 text-cyan-300" />
                  <span className="hidden sm:inline">{compareBefore ? 'الأصل' : 'قارن'}</span>
                </button>
              )}
              <div className="flex items-center gap-1 bg-white/5 p-1 rounded-lg border border-white/10">
                {BACKDROPS.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    title={b.title}
                    onClick={() => setBackdrop(b.id)}
                    className={`w-4 h-4 rounded-sm ${b.swatch} transition-transform ${
                      backdrop === b.id ? 'ring-2 ring-cyan-300 scale-110' : 'opacity-70 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Canvas Frame */}
          <div
            className={`relative w-full max-w-[min(520px,58dvh)] aspect-square rounded-2xl border border-white/15 shadow-2xl overflow-hidden ${backdropClass}`}
          >
            <canvas
              ref={stageCanvasRef}
              width={CANVAS_SIZE}
              height={CANVAS_SIZE}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onPointerCancel={handleCanvasPointerUp}
              className={`w-full h-full touch-none ${
                tool === 'wand' || tool === 'crop'
                  ? 'cursor-crosshair'
                  : tool === 'brush' || tool === 'eraser' || tool === 'restore'
                    ? 'cursor-cell'
                    : 'cursor-grab active:cursor-grabbing'
              }`}
            />

            {/* Interactive Crop Frame Overlay */}
            {tool === 'crop' && hasImage && (
              <div
                className="absolute border-2 border-cyan-400 shadow-[0_0_0_9999px_rgba(0,0,0,0.58)] pointer-events-none"
                style={{
                  left: `${cropRect.x * 100}%`,
                  top: `${cropRect.y * 100}%`,
                  width: `${cropRect.w * 100}%`,
                  height: `${cropRect.h * 100}%`,
                }}
              >
                <div className="w-full h-full grid grid-cols-3 grid-rows-3 opacity-40">
                  {Array.from({ length: 9 }).map((_, idx) => (
                    <div key={idx} className="border border-white/60" />
                  ))}
                </div>
              </div>
            )}

            {/* Empty State Overlay */}
            {isEmpty && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#0c0e17]/80 backdrop-blur-[2px]">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-violet-500/30 to-cyan-500/30 border border-white/15 flex items-center justify-center mb-3">
                  <ImagePlus className="w-7 h-7 text-cyan-300" />
                </div>
                <h2 className="text-base font-extrabold text-white">ابدأ بتصميم ستيكرك الأول</h2>
                <p className="text-xs text-slate-300 mt-1 max-w-xs leading-relaxed">
                  اسحب صورة أو GIF أو ملف بكج ZIP هنا، أو اختر إحدى الأدوات بالأسفل
                </p>
                <div className="grid grid-cols-2 gap-2 mt-4 w-full max-w-xs">
                  <button
                    type="button"
                    onClick={() => imageInputRef.current?.click()}
                    className="btn-brand py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <ImagePlus className="w-4 h-4" />
                    رفع صورة
                  </button>
                  <button
                    type="button"
                    onClick={() => setGifModalOpen(true)}
                    className="py-2.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <Film className="w-4 h-4" />
                    تحويل GIF
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportModalOpen(true)}
                    className="py-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-200 text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <FolderArchive className="w-4 h-4" />
                    استيراد بكج
                  </button>
                  <button
                    type="button"
                    onClick={() => addTextLayer('هلا والله 🔥')}
                    className="py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <Type className="w-4 h-4" />
                    ستيكر نصي
                  </button>
                </div>
              </div>
            )}

            {/* Wand mode hint badge */}
            {tool === 'wand' && hasImage && (
              <div className="absolute top-3 inset-x-0 flex justify-center pointer-events-none">
                <span className="px-3 py-1 rounded-full bg-black/75 border border-cyan-400/40 text-[11px] font-bold text-cyan-200">
                  اضغط على لون الخلفية لإزالته فوراً
                </span>
              </div>
            )}
          </div>

          {/* Mobile inspector button */}
          <button
            type="button"
            onClick={() => setMobileInspectorOpen((v) => !v)}
            className="lg:hidden mt-3 px-4 py-1.5 rounded-full bg-violet-500/25 border border-violet-400/50 text-xs font-bold text-white"
          >
            {mobileInspectorOpen ? 'إخفاء إعدادات الأداة' : 'فتح إعدادات الأداة الحالية'}
          </button>
        </main>

        {/* RIGHT/END INSPECTOR PANEL */}
        <aside
          className={`${
            mobileInspectorOpen ? 'fixed inset-x-0 bottom-0 max-h-[58dvh] z-40 rounded-t-3xl shadow-2xl' : 'hidden'
          } lg:flex lg:static lg:max-h-none lg:w-[320px] lg:rounded-none shrink-0 flex-col border-t lg:border-t-0 lg:border-r border-white/10 bg-[#0d0f17]`}
        >
          <div className="lg:hidden flex items-center justify-between px-4 py-2 border-b border-white/10">
            <span className="text-xs font-bold text-slate-200">خيارات الأداة</span>
            <button
              type="button"
              onClick={() => setMobileInspectorOpen(false)}
              className="text-xs text-cyan-300 font-bold"
            >
              تم
            </button>
          </div>
          <div className="studio-scroll p-4 flex-1 min-h-0">
            <InspectorPanel
              tool={tool}
              hasImage={hasImage}
              transform={transform}
              onTransformChange={(patch) => setTransform((prev) => ({ ...prev, ...patch }))}
              adjustments={adjustments}
              onAdjustmentsChange={(patch) => setAdjustments((prev) => ({ ...prev, ...patch }))}
              onApplyPreset={(presetAdj) => {
                pushUndo();
                setAdjustments({ ...DEFAULT_ADJUSTMENTS, ...presetAdj });
              }}
              border={border}
              onBorderChange={(patch) => setBorder((prev) => ({ ...prev, ...patch }))}
              layers={layers}
              selectedLayerId={selectedLayerId}
              onSelectLayer={setSelectedLayerId}
              onAddTextLayer={addTextLayer}
              onAddEmojiLayer={addEmojiLayer}
              onUpdateLayer={updateLayer}
              onDeleteLayer={(id) => {
                pushUndo();
                setLayers((ls) => ls.filter((l) => l.id !== id));
                if (selectedLayerId === id) setSelectedLayerId(null);
              }}
              onDuplicateLayer={(id) => {
                const found = layers.find((l) => l.id === id);
                if (!found) return;
                pushUndo();
                const copy = { ...found, id: createId(found.type === 'text' ? 'txt' : 'emj'), x: found.x + 24, y: found.y + 24 };
                setLayers((ls) => [...ls, copy]);
                setSelectedLayerId(copy.id);
              }}
              onMoveLayer={(id, dir) => {
                setLayers((ls) => {
                  const i = ls.findIndex((l) => l.id === id);
                  if (i < 0) return ls;
                  const j = dir === 'up' ? i + 1 : i - 1;
                  if (j < 0 || j >= ls.length) return ls;
                  const arr = [...ls];
                  [arr[i], arr[j]] = [arr[j], arr[i]];
                  return arr;
                });
              }}
              fonts={fonts}
              activeFontFamily={activeFontFamily}
              onOpenFontManager={() => setFontModalOpen(true)}
              wandTolerance={wandTolerance}
              setWandTolerance={setWandTolerance}
              wandFeather={wandFeather}
              setWandFeather={setWandFeather}
              wandContiguous={wandContiguous}
              setWandContiguous={setWandContiguous}
              onAutoRemoveCorners={handleAutoRemoveCorners}
              onAIRemoveBg={handleAIRemoveBg}
              aiBusy={aiBusy}
              aiProgress={aiProgress}
              onResetOriginalImage={handleResetOriginal}
              brushColor={brushColor}
              setBrushColor={setBrushColor}
              brushSize={brushSize}
              setBrushSize={setBrushSize}
              brushOpacity={brushOpacity}
              setBrushOpacity={setBrushOpacity}
              onClearDrawings={() => {
                pushUndo();
                drawingCanvasRef.current = createDrawingCanvas();
                setImageVersion((v) => v + 1);
                showToast('تم مسح الرسومات');
              }}
              cropAspect={cropAspect}
              setCropAspect={handleCropAspectChange}
              cropRect={cropRect}
              onCropRectChange={(patch) => setCropRect((prev) => ({ ...prev, ...patch }))}
              onApplyCrop={handleApplyCrop}
              onTrimTransparent={handleTrimTransparent}
              onSwitchTool={setTool}
            />
          </div>
        </aside>
      </div>

      {/* BOTTOM PACK FILMSTRIP */}
      <footer className="shrink-0 h-[108px] border-t border-white/10 bg-[#0d0f17] px-3 py-2 flex flex-col gap-1.5 safe-pb">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-2 min-w-0">
            <select
              value={activePack.id}
              onChange={(e) => setActivePackId(e.target.value)}
              aria-label="اختيار البكج"
              className="px-2 py-0.5 rounded-lg bg-[#151824] border border-white/10 text-xs font-bold text-white focus:outline-none focus:border-violet-400 max-w-[180px]"
            >
              {packs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.stickers.length})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleCreateNewPack}
              title="إنشاء بكج جديد"
              className="p-1 rounded-lg bg-white/5 hover:bg-white/10 text-cyan-300"
            >
              <PackagePlus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleDeletePack}
              title="حذف/تفريغ البكج"
              className="p-1 rounded-lg bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <span className="text-[10px] text-slate-400 hidden sm:inline">
            البكج يُحفظ تلقائياً في جهازك (IndexedDB) • اضغط على أي ستيكر لإعادة تعديله
          </span>
        </div>

        <div className="flex items-center gap-2 studio-scroll-x pb-0.5 flex-1 min-h-0">
          <button
            type="button"
            onClick={handleNewBlankSticker}
            className="shrink-0 w-14 h-14 rounded-xl border border-dashed border-white/20 hover:border-cyan-400 bg-white/[0.03] flex flex-col items-center justify-center gap-0.5 text-slate-300 hover:text-white transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span className="text-[9px] font-bold">جديد</span>
          </button>

          {activePack.stickers.map((stk) => {
            const active = stk.id === editingStickerId;
            return (
              <div
                key={stk.id}
                className={`shrink-0 w-14 h-14 rounded-xl checker-dark border relative group cursor-pointer transition-all ${
                  active ? 'border-cyan-400 ring-2 ring-cyan-400/30' : 'border-white/10 hover:border-white/30'
                }`}
                onClick={() => {
                  if (stk.dataUrl) {
                    loadImageIntoStudio(stk.originalDataUrl || stk.dataUrl, stk.name, true, stk.id);
                    setStickerEmoji(stk.emoji || '😄');
                    showToast(`تم فتح "${stk.name}" للتعديل`);
                  }
                }}
              >
                {stk.dataUrl ? (
                  <img
                    src={stk.dataUrl}
                    alt={stk.name}
                    className="w-full h-full object-contain p-1 sticker-thumb"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[9px] font-bold text-cyan-300">
                    WebM
                  </div>
                )}
                {stk.isAnimated && (
                  <span className="absolute bottom-0.5 right-0.5 px-1 rounded bg-emerald-500 text-[8px] font-extrabold text-slate-950">
                    متحرك
                  </span>
                )}
                <button
                  type="button"
                  aria-label="حذف الستيكر"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteSticker(stk.id);
                  }}
                  className="absolute -top-1.5 -left-1.5 w-4 h-4 rounded-full bg-rose-600 text-white text-[10px] items-center justify-center hidden group-hover:flex shadow"
                >
                  ×
                </button>
              </div>
            );
          })}
        </div>
      </footer>

      {/* TOAST */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-[120px] left-4 z-50 px-4 py-2.5 rounded-xl bg-[#151824]/95 border border-cyan-400/40 text-xs font-bold text-white shadow-2xl max-w-[min(90vw,360px)]"
        >
          {toast}
        </div>
      )}

      {/* MODALS */}
      <FontManagerModal
        open={fontModalOpen}
        onClose={() => setFontModalOpen(false)}
        fonts={fonts}
        activeFontFamily={activeFontFamily}
        onSelectFont={handleSelectFont}
        onFontsChange={setFonts}
      />

      <GifConverterModal
        open={gifModalOpen}
        onClose={() => setGifModalOpen(false)}
        onAddSticker={handleAddAnimatedToPack}
        onEditFirstFrame={(dataUrl, name) => loadImageIntoStudio(dataUrl, name)}
      />

      <PackImportModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        settings={settings}
        onSaveSettings={handleSaveSettings}
        onCommitPack={handleCommitImportedPack}
        onEditSingle={(stk) => {
          if (stk.dataUrl) {
            loadImageIntoStudio(stk.originalDataUrl || stk.dataUrl, stk.name, false, null);
            setStickerEmoji(stk.emoji || '😄');
          }
        }}
      />

      <ExportModal
        open={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        pack={activePack}
        renderCanvasForSize={renderCanvasForSize}
        stickerName={stickerName}
      />
    </div>
  );
}

export default App;
