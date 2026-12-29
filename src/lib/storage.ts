import type { CustomFontRecord, EditorSettings, StickerPack } from '../types/sticker';

const DB_NAME = 'sticker-studio-db';
const DB_VERSION = 1;
const PACKS_STORE = 'packs';
const FONTS_STORE = 'fonts';
const SETTINGS_KEY = 'sticker-studio-settings-v1';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(PACKS_STORE)) {
        db.createObjectStore(PACKS_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(FONTS_STORE)) {
        db.createObjectStore(FONTS_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadPacks(): Promise<StickerPack[]> {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(PACKS_STORE, 'readonly');
      const store = tx.objectStore(PACKS_STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        const list = (req.result as StickerPack[]) || [];
        list.sort((a, b) => b.updatedAt - a.updatedAt);
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function savePack(pack: StickerPack): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(PACKS_STORE, 'readwrite');
    tx.objectStore(PACKS_STORE).put(pack);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deletePackById(id: string): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(PACKS_STORE, 'readwrite');
    tx.objectStore(PACKS_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadCustomFonts(): Promise<CustomFontRecord[]> {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(FONTS_STORE, 'readonly');
      const req = tx.objectStore(FONTS_STORE).getAll();
      req.onsuccess = () => {
        const list = (req.result as CustomFontRecord[]) || [];
        list.sort((a, b) => b.createdAt - a.createdAt);
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveCustomFont(font: CustomFontRecord): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(FONTS_STORE, 'readwrite');
    tx.objectStore(FONTS_STORE).put(font);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteCustomFontById(id: string): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(FONTS_STORE, 'readwrite');
    tx.objectStore(FONTS_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function loadSettings(): EditorSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        telegramBotToken: parsed.telegramBotToken || '',
        corsProxyUrl: parsed.corsProxyUrl || '',
        defaultPlatform: parsed.defaultPlatform || 'telegram-static',
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    telegramBotToken: '',
    corsProxyUrl: '',
    defaultPlatform: 'telegram-static',
  };
}

export function saveSettings(settings: EditorSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore quota/privacy errors
  }
}

export function createId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createDefaultPack(): StickerPack {
  const now = Date.now();
  return {
    id: createId('pack'),
    name: 'بكج الستيكرات الخاص بي',
    author: 'Sticker Studio',
    shortName: 'my_sticker_pack',
    description: 'بكج ستيكرات من تصميمي عبر استوديو الستيكرات',
    stickers: [],
    createdAt: now,
    updatedAt: now,
  };
}
