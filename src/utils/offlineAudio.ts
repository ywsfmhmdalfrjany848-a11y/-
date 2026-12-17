/**
 * Offline Audio Storage Manager using IndexedDB for Yalla Salli
 * Stores Adhan recordings & Holy Quran surah MP3 blobs locally so they work 100% offline.
 */

export type OfflineAudioCategory = 'adhan' | 'quran';

export interface OfflineAudioMeta {
  key: string;
  category: OfflineAudioCategory;
  url: string;
  sizeBytes: number;
  mimeType: string;
  downloadedAt: number;
  muezzinId?: string;
  reciterId?: string;
  surahNumber?: number;
}

interface OfflineBlobRecord {
  key: string;
  blob: Blob;
}

export interface ReciterOfflineSummary {
  count: number;
  totalBytes: number;
  surahs: number[];
}

const DB_NAME = 'yalla_salli_offline_audio_v1';
const DB_VERSION = 1;
const STORE_META = 'audioMeta';
const STORE_BLOBS = 'audioBlobs';
export const OFFLINE_AUDIO_EVENT = 'yalla-offline-audio-changed';

let dbPromise: Promise<IDBDatabase> | null = null;
let persistenceRequested = false;

export function buildAdhanOfflineKey(muezzinId: string): string {
  return `adhan:${muezzinId}`;
}

export function buildQuranOfflineKey(reciterId: string, surahNumber: number): string {
  return `quran:${reciterId}:${surahNumber.toString().padStart(3, '0')}`;
}

export function formatBytesArabic(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '٠ ب';
  const toAr = (val: string) => val.replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
  if (bytes < 1024) return `${toAr(Math.round(bytes).toString())} ب`;
  if (bytes < 1024 * 1024) {
    return `${toAr((bytes / 1024).toFixed(0))} ك.ب`;
  }
  if (bytes < 1024 * 1024 * 1024) {
    return `${toAr((bytes / (1024 * 1024)).toFixed(1))} م.ب`;
  }
  return `${toAr((bytes / (1024 * 1024 * 1024)).toFixed(2))} ج.ب`;
}

function notifyOfflineAudioChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(OFFLINE_AUDIO_EVENT));
  }
}

async function requestPersistentStorageOnce(): Promise<void> {
  if (persistenceRequested || typeof navigator === 'undefined') return;
  persistenceRequested = true;
  try {
    if (navigator.storage && typeof navigator.storage.persist === 'function') {
      await navigator.storage.persist();
    }
  } catch {
    // Ignore unsupported environments
  }
}

function openOfflineAudioDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('المتصفح لا يدعم التخزين المحلي للملفات الصوتية'));
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_META)) {
        const metaStore = db.createObjectStore(STORE_META, { keyPath: 'key' });
        metaStore.createIndex('by_category', 'category', { unique: false });
        metaStore.createIndex('by_reciter', 'reciterId', { unique: false });
        metaStore.createIndex('by_url', 'url', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_BLOBS)) {
        db.createObjectStore(STORE_BLOBS, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onerror = () => {
      dbPromise = null;
      reject(request.error || new Error('تعذر فتح قاعدة التخزين الصوتي'));
    };
  });

  return dbPromise;
}

export async function getOfflineAudioMeta(key: string): Promise<OfflineAudioMeta | null> {
  try {
    const db = await openOfflineAudioDb();
    return await new Promise<OfflineAudioMeta | null>((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readonly');
      const req = tx.objectStore(STORE_META).get(key);
      req.onsuccess = () => resolve((req.result as OfflineAudioMeta | undefined) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function getAllOfflineAudioMeta(): Promise<OfflineAudioMeta[]> {
  try {
    const db = await openOfflineAudioDb();
    return await new Promise<OfflineAudioMeta[]>((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readonly');
      const req = tx.objectStore(STORE_META).getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? (req.result as OfflineAudioMeta[]) : []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function getOfflineAdhanMetaMap(): Promise<Record<string, OfflineAudioMeta>> {
  const all = await getAllOfflineAudioMeta();
  const map: Record<string, OfflineAudioMeta> = {};
  for (const item of all) {
    if (item.category === 'adhan' && item.muezzinId) {
      map[item.muezzinId] = item;
    }
  }
  return map;
}

export async function getOfflineReciterStatsMap(): Promise<Record<string, ReciterOfflineSummary>> {
  const all = await getAllOfflineAudioMeta();
  const map: Record<string, ReciterOfflineSummary> = {};
  for (const item of all) {
    if (item.category === 'quran' && item.reciterId && typeof item.surahNumber === 'number') {
      if (!map[item.reciterId]) {
        map[item.reciterId] = { count: 0, totalBytes: 0, surahs: [] };
      }
      map[item.reciterId].count += 1;
      map[item.reciterId].totalBytes += item.sizeBytes || 0;
      map[item.reciterId].surahs.push(item.surahNumber);
    }
  }
  return map;
}

export async function getOfflineAudioBlob(key: string): Promise<Blob | null> {
  try {
    const db = await openOfflineAudioDb();
    return await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(STORE_BLOBS, 'readonly');
      const req = tx.objectStore(STORE_BLOBS).get(key);
      req.onsuccess = () => {
        const rec = req.result as OfflineBlobRecord | undefined;
        resolve(rec?.blob || null);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function getOfflineAudioObjectUrl(
  key: string
): Promise<{ objectUrl: string; sizeBytes: number } | null> {
  const blob = await getOfflineAudioBlob(key);
  if (!blob || blob.size === 0) return null;
  return {
    objectUrl: URL.createObjectURL(blob),
    sizeBytes: blob.size,
  };
}

export async function getOfflineAdhanBlobByMuezzinOrUrl(
  muezzinId?: string,
  url?: string
): Promise<{ objectUrl: string; meta: OfflineAudioMeta } | null> {
  try {
    const db = await openOfflineAudioDb();
    let meta: OfflineAudioMeta | null = null;

    if (muezzinId) {
      meta = await getOfflineAudioMeta(buildAdhanOfflineKey(muezzinId));
    }
    if (!meta && url) {
      meta = await new Promise<OfflineAudioMeta | null>((resolve) => {
        const tx = db.transaction(STORE_META, 'readonly');
        const idx = tx.objectStore(STORE_META).index('by_url');
        const req = idx.get(url);
        req.onsuccess = () => resolve((req.result as OfflineAudioMeta | undefined) || null);
        req.onerror = () => resolve(null);
      });
    }
    if (!meta) return null;

    const blob = await getOfflineAudioBlob(meta.key);
    if (!blob || blob.size === 0) return null;

    return {
      objectUrl: URL.createObjectURL(blob),
      meta,
    };
  } catch {
    return null;
  }
}

export async function findAnyOfflineAdhanFallback(): Promise<{
  objectUrl: string;
  meta: OfflineAudioMeta;
} | null> {
  const all = await getAllOfflineAudioMeta();
  const firstAdhan = all.find((item) => item.category === 'adhan');
  if (!firstAdhan) return null;
  const blob = await getOfflineAudioBlob(firstAdhan.key);
  if (!blob || blob.size === 0) return null;
  return {
    objectUrl: URL.createObjectURL(blob),
    meta: firstAdhan,
  };
}

async function fetchAudioBlobWithProgress(
  url: string,
  onProgress?: (percent: number, loadedBytes: number, totalBytes: number) => void,
  signal?: AbortSignal
): Promise<{ blob: Blob; mimeType: string }> {
  const attemptFetch = async (targetUrl: string): Promise<Response> => {
    const response = await fetch(targetUrl, {
      mode: 'cors',
      credentials: 'omit',
      signal,
    });
    if (!response.ok) {
      throw new Error(`HTTP_${response.status}`);
    }
    return response;
  };

  let res: Response;
  try {
    res = await attemptFetch(url);
  } catch (err) {
    if (signal?.aborted) throw err;
    // Fallback through allowlisted same-origin proxy in case a remote mirror omits CORS headers
    const proxyUrl = `/api/audio/proxy?url=${encodeURIComponent(url)}`;
    res = await attemptFetch(proxyUrl);
  }

  const contentType = res.headers.get('content-type') || 'audio/mpeg';
  if (contentType.includes('text/html')) {
    throw new Error('الملف الصوتي غير متوفر حالياً');
  }

  const totalBytes = Number(res.headers.get('content-length') || '0');
  if (!res.body) {
    const blob = await res.blob();
    if (blob.size < 1024) throw new Error('حجم الملف الصوتي غير صالح');
    onProgress?.(100, blob.size, blob.size);
    return { blob, mimeType: blob.type || contentType };
  }

  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let loadedBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      loadedBytes += value.byteLength;
      if (totalBytes > 0) {
        onProgress?.(Math.min(99, Math.round((loadedBytes / totalBytes) * 100)), loadedBytes, totalBytes);
      } else {
        onProgress?.(50, loadedBytes, 0);
      }
    }
  }

  const mergedParts = chunks.map((chunk) => {
    const copy = new Uint8Array(chunk.byteLength);
    copy.set(chunk);
    return copy;
  });
  const blob = new Blob(mergedParts, {
    type: contentType.startsWith('audio/') ? contentType : 'audio/mpeg',
  });

  if (blob.size < 1024) {
    throw new Error('تعذر تحميل ملف صوتي صالح');
  }

  onProgress?.(100, blob.size, blob.size);
  return { blob, mimeType: blob.type || 'audio/mpeg' };
}

export interface DownloadAudioOptions {
  key: string;
  category: OfflineAudioCategory;
  url: string;
  muezzinId?: string;
  reciterId?: string;
  surahNumber?: number;
  onProgress?: (percent: number, loadedBytes: number, totalBytes: number) => void;
  signal?: AbortSignal;
}

export async function downloadAudioOffline(
  options: DownloadAudioOptions
): Promise<OfflineAudioMeta> {
  await requestPersistentStorageOnce();
  const { blob, mimeType } = await fetchAudioBlobWithProgress(
    options.url,
    options.onProgress,
    options.signal
  );

  const meta: OfflineAudioMeta = {
    key: options.key,
    category: options.category,
    url: options.url,
    sizeBytes: blob.size,
    mimeType,
    downloadedAt: Date.now(),
    muezzinId: options.muezzinId,
    reciterId: options.reciterId,
    surahNumber: options.surahNumber,
  };

  const db = await openOfflineAudioDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_BLOBS, STORE_META], 'readwrite');
    tx.objectStore(STORE_BLOBS).put({ key: options.key, blob } as OfflineBlobRecord);
    tx.objectStore(STORE_META).put(meta);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('تعذر حفظ الملف الصوتي على الجهاز'));
  });

  notifyOfflineAudioChanged();
  return meta;
}

export async function deleteOfflineAudio(key: string): Promise<void> {
  const db = await openOfflineAudioDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_BLOBS, STORE_META], 'readwrite');
    tx.objectStore(STORE_BLOBS).delete(key);
    tx.objectStore(STORE_META).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  notifyOfflineAudioChanged();
}

export async function deleteReciterOfflineQuran(reciterId: string): Promise<number> {
  const all = await getAllOfflineAudioMeta();
  const keys = all
    .filter((m) => m.category === 'quran' && m.reciterId === reciterId)
    .map((m) => m.key);
  if (keys.length === 0) return 0;

  const db = await openOfflineAudioDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_BLOBS, STORE_META], 'readwrite');
    const blobStore = tx.objectStore(STORE_BLOBS);
    const metaStore = tx.objectStore(STORE_META);
    for (const k of keys) {
      blobStore.delete(k);
      metaStore.delete(k);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  notifyOfflineAudioChanged();
  return keys.length;
}
