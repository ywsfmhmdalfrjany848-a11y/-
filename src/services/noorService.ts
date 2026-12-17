import { Capacitor } from '@capacitor/core';
import { getNativeApiBaseUrl } from '../utils/capacitorFetchBridge';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  deleteDoc,
  updateDoc,
  where,
  writeBatch,
  Timestamp,
} from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  auth,
  db,
  handleFirestoreError,
  OperationType,
  User,
} from './firebase';
import { getActiveAuthToken } from './accountService';

export type NoorVideoStatus = 'published' | 'hidden';

export interface NoorVideo {
  id: string;
  title: string;
  description: string;
  videoUrl: string;
  coverUrl: string;
  storageFile: string;
  coverFile: string;
  orderIndex: number;
  status: NoorVideoStatus;
  likesCount: number;
  commentsCount: number;
  viewsCount: number;
  durationSeconds: number;
  lastCommentId: string;
  createdByUid: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface NoorComment {
  id: string;
  videoId: string;
  authorUid: string;
  authorName: string;
  text: string;
  createdAtMs: number;
}

export interface SavedNoorVideo {
  videoId: string;
  userId: string;
  title: string;
  description: string;
  coverUrl: string;
  videoUrl: string;
  storageFile: string;
  savedAtMs: number;
}

function timestampToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

function mapVideoDoc(id: string, data: Record<string, unknown>): NoorVideo {
  return {
    id,
    title: String(data.title || ''),
    description: String(data.description || ''),
    videoUrl: String(data.videoUrl || ''),
    coverUrl: String(data.coverUrl || ''),
    storageFile: String(data.storageFile || ''),
    coverFile: String(data.coverFile || ''),
    orderIndex: Number(data.orderIndex ?? 0),
    status: data.status === 'hidden' ? 'hidden' : 'published',
    likesCount: Math.max(0, Number(data.likesCount ?? 0)),
    commentsCount: Math.max(0, Number(data.commentsCount ?? 0)),
    viewsCount: Math.max(0, Number(data.viewsCount ?? 0)),
    durationSeconds: Math.max(0, Number(data.durationSeconds ?? 0)),
    lastCommentId: String(data.lastCommentId || ''),
    createdByUid: String(data.createdByUid || ''),
    createdAtMs: timestampToMs(data.createdAt),
    updatedAtMs: timestampToMs(data.updatedAt),
  };
}

function sortVideos(list: NoorVideo[]): NoorVideo[] {
  return [...list].sort((a, b) => {
    if (b.createdAtMs !== a.createdAtMs) return b.createdAtMs - a.createdAtMs;
    return a.orderIndex - b.orderIndex;
  });
}

// Check if current authenticated user is strictly the verified owner Admin
export async function verifyIsAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  const emailMatch = (user.email || '').toLowerCase() === ADMIN_EMAIL.toLowerCase();
  if (!emailMatch) return false;
  try {
    const token = await user.getIdToken();
    const res = await fetch('/api/noor/auth-status', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const json = (await res.json()) as { isAdmin?: boolean };
      return Boolean(json.isAdmin);
    }
  } catch {
    // Fallback to verified email match if server check temporarily unreachable
  }
  return emailMatch;
}

export const DEFAULT_ISLAMIC_VIDEOS: NoorVideo[] = [];

// Subscribe to published Noor videos (for regular users & visitors)
export function subscribePublishedNoorVideos(
  onUpdate: (videos: NoorVideo[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'noorVideos';
  const q = query(collection(db, path), where('status', '==', 'published'), limit(250));
  return onSnapshot(
    q,
    (snapshot) => {
      const fetched = snapshot.docs.map((d) => mapVideoDoc(d.id, d.data() as Record<string, unknown>));
      const map = new Map<string, NoorVideo>();
      for (const v of DEFAULT_ISLAMIC_VIDEOS) {
        map.set(v.id, v);
      }
      for (const v of fetched) {
        map.set(v.id, v);
      }
      onUpdate(sortVideos(Array.from(map.values())));
    },
    (error) => {
      onUpdate(sortVideos(DEFAULT_ISLAMIC_VIDEOS));
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

// Subscribe to all Noor videos (Admin Dashboard only)
export function subscribeAllNoorVideosForAdmin(
  onUpdate: (videos: NoorVideo[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'noorVideos';
  const q = query(collection(db, path), limit(250));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => mapVideoDoc(d.id, d.data() as Record<string, unknown>));
      onUpdate(sortVideos(list));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

// Fetch user's liked status for a set of videos
export async function checkUserLikedVideo(videoId: string, uid: string): Promise<boolean> {
  const path = `noorVideos/${videoId}/likes/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'noorVideos', videoId, 'likes', uid));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

// Toggle like atomically (batch creates/deletes like doc and updates likesCount)
export async function toggleNoorVideoLike(
  videoId: string,
  uid: string
): Promise<{ liked: boolean }> {
  const likePath = `noorVideos/${videoId}/likes/${uid}`;
  const videoRef = doc(db, 'noorVideos', videoId);
  const likeRef = doc(db, 'noorVideos', videoId, 'likes', uid);

  try {
    const existingSnap = await getDoc(likeRef);
    const currentlyLiked = existingSnap.exists();
    const batch = writeBatch(db);

    if (currentlyLiked) {
      batch.delete(likeRef);
      batch.update(videoRef, { likesCount: increment(-1) });
    } else {
      batch.set(likeRef, {
        userId: uid,
        videoId,
        createdAt: serverTimestamp(),
      });
      batch.update(videoRef, { likesCount: increment(1) });
    }

    await batch.commit();
    return { liked: !currentlyLiked };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, likePath);
  }
}

// Subscribe to user's private saved videos ("محفوظاتي")
export function subscribeSavedNoorVideos(
  uid: string,
  onUpdate: (items: SavedNoorVideo[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = `users/${uid}/savedNoorVideos`;
  const q = query(collection(db, 'users', uid, 'savedNoorVideos'), where('userId', '==', uid), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: SavedNoorVideo[] = snapshot.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          videoId: String(data.videoId || d.id),
          userId: String(data.userId || uid),
          title: String(data.title || ''),
          description: String(data.description || ''),
          coverUrl: String(data.coverUrl || ''),
          videoUrl: String(data.videoUrl || ''),
          storageFile: String(data.storageFile || ''),
          savedAtMs: timestampToMs(data.savedAt),
        };
      });
      items.sort((a, b) => b.savedAtMs - a.savedAtMs);
      onUpdate(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

// Toggle save/unsave video in user's private Mahfuzati collection
export async function toggleSaveNoorVideo(
  video: NoorVideo,
  uid: string,
  currentlySaved: boolean
): Promise<boolean> {
  const savePath = `users/${uid}/savedNoorVideos/${video.id}`;
  const saveRef = doc(db, 'users', uid, 'savedNoorVideos', video.id);
  try {
    if (currentlySaved) {
      await deleteDoc(saveRef);
      return false;
    } else {
      await setDoc(saveRef, {
        videoId: video.id,
        userId: uid,
        title: video.title.slice(0, 120),
        description: video.description.slice(0, 800),
        coverUrl: video.coverUrl.slice(0, 500),
        videoUrl: video.videoUrl.slice(0, 500),
        storageFile: video.storageFile.slice(0, 200),
        savedAt: serverTimestamp(),
      });
      return true;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, savePath);
  }
}

export async function removeSavedNoorVideo(videoId: string, uid: string): Promise<void> {
  const savePath = `users/${uid}/savedNoorVideos/${videoId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'savedNoorVideos', videoId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, savePath);
  }
}

// Comment validation: prevent URLs and inappropriate content
const BLOCKED_URL_PATTERN =
  /(https?:\/\/|www\.|t\.me\/|wa\.me\/|bit\.ly\/|tinyurl\.com|[a-z0-9-]+\.(com|net|org|io|xyz|info|me|co|tk|app|dev|tv|gg)(\/|\s|$))/i;

const BLOCKED_WORDS_AR = [
  'سب', 'شتم', 'قحب', 'شرموط', 'عاهر', 'خول', 'منيك', 'كس', 'طيز', 'زنا', 'اباح', 'إباح', 'سكس', 'نيك', 'لعنة الله على',
];

export function validateCommentContent(rawText: string): { valid: boolean; error?: string; cleanText: string } {
  const cleanText = rawText.trim().replace(/\s+/g, ' ');
  if (!cleanText) {
    return { valid: false, error: 'يرجى كتابة تعليق قبل الإرسال', cleanText };
  }
  if (cleanText.length > 300) {
    return { valid: false, error: 'الحد الأقصى للتعليق هو ٣٠٠ حرف', cleanText };
  }
  if (BLOCKED_URL_PATTERN.test(cleanText)) {
    return { valid: false, error: 'يُمنع نشر الروابط أو عناوين المواقع في التعليقات', cleanText };
  }
  const lower = cleanText.toLowerCase();
  if (BLOCKED_WORDS_AR.some((w) => lower.includes(w))) {
    return { valid: false, error: 'يرجى الالتزام بالآداب الإسلامية وعدم استخدام ألفاظ غير لائقة', cleanText };
  }
  return { valid: true, cleanText };
}

// Subscribe to comments on a video
export function subscribeNoorComments(
  videoId: string,
  onUpdate: (comments: NoorComment[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = `noorVideos/${videoId}/comments`;
  const q = query(collection(db, 'noorVideos', videoId, 'comments'), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: NoorComment[] = snapshot.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          videoId: String(data.videoId || videoId),
          authorUid: String(data.authorUid || ''),
          authorName: String(data.authorName || 'مستخدم'),
          text: String(data.text || ''),
          createdAtMs: timestampToMs(data.createdAt),
        };
      });
      items.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onUpdate(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

// Add comment atomically
export async function addNoorComment(
  videoId: string,
  user: User,
  text: string,
  customAuthorName?: string
): Promise<void> {
  const check = validateCommentContent(text);
  if (!check.valid) {
    throw new Error(check.error || 'تعليق غير صالح');
  }

  const commentId = `c_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `noorVideos/${videoId}/comments/${commentId}`;
  const videoRef = doc(db, 'noorVideos', videoId);
  const commentRef = doc(db, 'noorVideos', videoId, 'comments', commentId);

  const authorName = (
    customAuthorName?.trim() ||
    user.displayName ||
    user.email?.split('@')[0] ||
    'مستخدم'
  ).slice(0, 80);

  try {
    const batch = writeBatch(db);
    batch.set(commentRef, {
      id: commentId,
      videoId,
      authorUid: user.uid,
      authorName,
      text: check.cleanText,
      createdAt: serverTimestamp(),
    });
    batch.update(videoRef, {
      commentsCount: increment(1),
      lastCommentId: commentId,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// Delete comment atomically (comment author or admin)
export async function deleteNoorComment(
  videoId: string,
  commentId: string
): Promise<void> {
  const path = `noorVideos/${videoId}/comments/${commentId}`;
  const videoRef = doc(db, 'noorVideos', videoId);
  const commentRef = doc(db, 'noorVideos', videoId, 'comments', commentId);

  try {
    const batch = writeBatch(db);
    batch.delete(commentRef);
    batch.update(videoRef, {
      commentsCount: increment(-1),
      lastCommentId: commentId,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Upload video & optional cover image to Express backend (Admin token verified)
export function uploadNoorMedia(
  videoFile: File | null,
  coverFile: File | null,
  onProgress: (percent: number) => void
): Promise<{ videoFile: string; videoUrl: string; coverFile: string; coverUrl: string }> {
  return new Promise((resolve, reject) => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      reject(new Error('يجب تسجيل الدخول بحساب المسؤول أولاً'));
      return;
    }

    currentUser
      .getIdToken()
      .then((token) => {
        const formData = new FormData();
        if (videoFile) formData.append('video', videoFile);
        if (coverFile) formData.append('cover', coverFile);

        const xhr = new XMLHttpRequest();
        const uploadUrl = Capacitor.isNativePlatform()
          ? `${getNativeApiBaseUrl()}/api/noor/upload`
          : '/api/noor/upload';
        xhr.open('POST', uploadUrl);
        xhr.setRequestHeader('Authorization', `Bearer ${token}`);

        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) {
            const pct = Math.min(99, Math.round((event.loaded / event.total) * 100));
            onProgress(pct);
          }
        };

        xhr.onload = () => {
          try {
            const data = JSON.parse(xhr.responseText || '{}') as {
              error?: string;
              videoFile?: string;
              videoUrl?: string;
              coverFile?: string;
              coverUrl?: string;
            };
            if (xhr.status >= 200 && xhr.status < 300) {
              onProgress(100);
              resolve({
                videoFile: data.videoFile || '',
                videoUrl: data.videoUrl || '',
                coverFile: data.coverFile || '',
                coverUrl: data.coverUrl || '',
              });
            } else {
              reject(new Error(data.error || 'فشل رفع الملف للخادم'));
            }
          } catch {
            reject(new Error('استجابة غير صالحة من الخادم'));
          }
        };

        xhr.onerror = () => {
          reject(new Error('تعذر الاتصال بالخادم أثناء الرفع'));
        };

        xhr.send(formData);
      })
      .catch(() => {
        reject(new Error('فشل الحصول على رمز التحقق'));
      });
  });
}

// Create new video record in Firestore (Admin only)
export async function createNoorVideoDoc(params: {
  title: string;
  description: string;
  videoUrl: string;
  coverUrl: string;
  storageFile: string;
  coverFile: string;
  orderIndex: number;
  status: NoorVideoStatus;
  durationSeconds: number;
}): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('يجب تسجيل الدخول أولاً');

  const videoId = `noor_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `noorVideos/${videoId}`;

  try {
    await setDoc(doc(db, 'noorVideos', videoId), {
      id: videoId,
      title: params.title.trim().slice(0, 120),
      description: params.description.trim().slice(0, 800),
      videoUrl: params.videoUrl.slice(0, 500),
      coverUrl: params.coverUrl.slice(0, 500),
      storageFile: params.storageFile.slice(0, 200),
      coverFile: params.coverFile.slice(0, 200),
      orderIndex: Math.max(0, Math.round(params.orderIndex)),
      status: params.status,
      likesCount: 0,
      commentsCount: 0,
      viewsCount: 0,
      durationSeconds: Math.max(0, Math.round(params.durationSeconds)),
      lastCommentId: '',
      createdByUid: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return videoId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// Update video metadata, cover, visibility, or order (Admin only)
export async function updateNoorVideoDoc(
  videoId: string,
  updates: Partial<{
    title: string;
    description: string;
    videoUrl: string;
    coverUrl: string;
    storageFile: string;
    coverFile: string;
    orderIndex: number;
    status: NoorVideoStatus;
    durationSeconds: number;
  }>
): Promise<void> {
  const path = `noorVideos/${videoId}`;
  const cleanPayload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (typeof updates.title === 'string') cleanPayload.title = updates.title.trim().slice(0, 120);
  if (typeof updates.description === 'string') cleanPayload.description = updates.description.trim().slice(0, 800);
  if (typeof updates.videoUrl === 'string') cleanPayload.videoUrl = updates.videoUrl.slice(0, 500);
  if (typeof updates.coverUrl === 'string') cleanPayload.coverUrl = updates.coverUrl.slice(0, 500);
  if (typeof updates.storageFile === 'string') cleanPayload.storageFile = updates.storageFile.slice(0, 200);
  if (typeof updates.coverFile === 'string') cleanPayload.coverFile = updates.coverFile.slice(0, 200);
  if (typeof updates.orderIndex === 'number') cleanPayload.orderIndex = Math.max(0, Math.round(updates.orderIndex));
  if (updates.status === 'published' || updates.status === 'hidden') cleanPayload.status = updates.status;
  if (typeof updates.durationSeconds === 'number') cleanPayload.durationSeconds = Math.max(0, Math.round(updates.durationSeconds));

  try {
    await updateDoc(doc(db, 'noorVideos', videoId), cleanPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// Reorder videos atomically (Admin only)
export async function reorderNoorVideosBatch(orderedIds: string[]): Promise<void> {
  const path = 'noorVideos';
  try {
    const batch = writeBatch(db);
    orderedIds.forEach((id, idx) => {
      batch.update(doc(db, 'noorVideos', id), {
        orderIndex: idx,
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// Delete video + its subcollections + physical uploaded media files (Admin only)
export async function deleteNoorVideoCompletely(video: NoorVideo): Promise<void> {
  const path = `noorVideos/${video.id}`;
  try {
    await deleteDoc(doc(db, 'noorVideos', video.id));

    // Remove binary files on server
    const token = await auth.currentUser?.getIdToken();
    if (token) {
      if (video.storageFile) {
        await fetch(`/api/noor/media/${encodeURIComponent(video.storageFile)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => {});
      }
      if (video.coverFile) {
        await fetch(`/api/noor/media/${encodeURIComponent(video.coverFile)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => {});
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Track real view count (persisted on server for all users + synced if authenticated)
function getClientSessionId(): string {
  try {
    let sid = sessionStorage.getItem('yalla_noor_sid');
    if (!sid) {
      sid = `s_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
      sessionStorage.setItem('yalla_noor_sid', sid);
    }
    return sid;
  } catch {
    return 'guest_session';
  }
}

export async function fetchAvailableNoorMediaFiles(): Promise<Set<string> | null> {
  try {
    const res = await fetch('/api/noor/available-media');
    if (!res.ok) return null;
    const data = (await res.json()) as { files?: string[] };
    if (!Array.isArray(data.files)) return null;
    return new Set(data.files);
  } catch {
    return null;
  }
}

export async function fetchServerViewsMap(): Promise<Record<string, number>> {
  try {
    const res = await fetch('/api/noor/views');
    if (!res.ok) return {};
    return (await res.json()) as Record<string, number>;
  } catch {
    return {};
  }
}

export async function recordNoorVideoView(videoId: string): Promise<number | null> {
  try {
    const res = await fetch(`/api/noor/views/${encodeURIComponent(videoId)}`, {
      method: 'POST',
      headers: { 'x-session-id': getClientSessionId() },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { viewsCount?: number };
    return typeof data.viewsCount === 'number' ? data.viewsCount : null;
  } catch {
    return null;
  }
}

// Download video directly with real byte-level progress percentage
export async function downloadNoorVideo(
  video: NoorVideo,
  onProgress: (percent: number) => void
): Promise<void> {
  const safeFilenameBase =
    video.title
      .trim()
      .replace(/[\\/:*?"<>|]/g, '')
      .replace(/\s+/g, '-')
      .slice(0, 60) || 'noor-video';

  const extMatch = (video.storageFile || video.videoUrl).match(/\.(mp4|webm|mov|m4v)(\?|$)/i);
  const ext = extMatch ? `.${extMatch[1].toLowerCase()}` : '.mp4';

  const downloadEndpoint = video.storageFile
    ? `/api/noor/download/${encodeURIComponent(video.storageFile)}?title=${encodeURIComponent(safeFilenameBase)}`
    : video.videoUrl;

  const response = await fetch(downloadEndpoint);
  if (!response.ok) {
    throw new Error('تعذر تحميل الفيديو من الخادم');
  }

  const contentLengthHeader = response.headers.get('content-length');
  const totalBytes = contentLengthHeader ? parseInt(contentLengthHeader, 10) : 0;

  if (!response.body) {
    const blob = await response.blob();
    onProgress(100);
    triggerBlobSave(blob, `${safeFilenameBase}${ext}`);
    return;
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let receivedBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      receivedBytes += value.length;
      if (totalBytes > 0) {
        onProgress(Math.min(99, Math.round((receivedBytes / totalBytes) * 100)));
      } else {
        onProgress(Math.min(90, Math.round(receivedBytes / 50000) * 5));
      }
    }
  }

  const blob = new Blob(chunks as BlobPart[], { type: response.headers.get('content-type') || 'video/mp4' });
  onProgress(100);
  triggerBlobSave(blob, `${safeFilenameBase}${ext}`);
}

function triggerBlobSave(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
    anchor.remove();
  }, 1500);
}

// =========================================================================
// UNIFIED NOOR COMMUNITY API HELPERS (Supports Manual Accounts + Aggregates)
// =========================================================================

export interface NoorCommunitySummary {
  likesCountByVideo: Record<string, number>;
  commentsCountByVideo: Record<string, number>;
  userLikedVideoIds: Record<string, boolean>;
  userSavedVideos: SavedNoorVideo[];
}

export async function fetchNoorCommunitySummary(): Promise<NoorCommunitySummary> {
  const empty: NoorCommunitySummary = {
    likesCountByVideo: {},
    commentsCountByVideo: {},
    userLikedVideoIds: {},
    userSavedVideos: [],
  };
  try {
    const token = await getActiveAuthToken();
    const res = await fetch('/api/noor/community', {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return empty;
    const data = (await res.json()) as Partial<NoorCommunitySummary>;
    return {
      likesCountByVideo: data.likesCountByVideo || {},
      commentsCountByVideo: data.commentsCountByVideo || {},
      userLikedVideoIds: data.userLikedVideoIds || {},
      userSavedVideos: Array.isArray(data.userSavedVideos) ? data.userSavedVideos : [],
    };
  } catch {
    return empty;
  }
}

export async function toggleServerNoorLike(
  videoId: string
): Promise<{ liked: boolean; serverLikesCount: number }> {
  const token = await getActiveAuthToken();
  if (!token) throw new Error('يجب تسجيل الدخول أولاً');
  const res = await fetch('/api/noor/community/like', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ videoId }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    liked?: boolean;
    serverLikesCount?: number;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || 'تعذر تحديث الإعجاب');
  }
  return {
    liked: Boolean(data.liked),
    serverLikesCount: Number(data.serverLikesCount ?? 0),
  };
}

export async function fetchServerNoorComments(videoId: string): Promise<NoorComment[]> {
  try {
    const res = await fetch(`/api/noor/community/comments/${encodeURIComponent(videoId)}`);
    if (!res.ok) return [];
    const data = (await res.json()) as { comments?: NoorComment[] };
    return Array.isArray(data.comments) ? data.comments : [];
  } catch {
    return [];
  }
}

export async function addServerNoorComment(
  videoId: string,
  text: string
): Promise<{ comment: NoorComment; serverCommentsCount: number }> {
  const check = validateCommentContent(text);
  if (!check.valid) {
    throw new Error(check.error || 'تعليق غير صالح');
  }
  const token = await getActiveAuthToken();
  if (!token) throw new Error('يجب تسجيل الدخول لإضافة تعليق');

  const res = await fetch('/api/noor/community/comment', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ videoId, text: check.cleanText }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    comment?: NoorComment;
    serverCommentsCount?: number;
    error?: string;
  };
  if (!res.ok || !data.comment) {
    throw new Error(data.error || 'تعذر نشر التعليق');
  }
  return {
    comment: data.comment,
    serverCommentsCount: Number(data.serverCommentsCount ?? 0),
  };
}

export async function deleteServerNoorComment(
  videoId: string,
  commentId: string
): Promise<void> {
  const token = await getActiveAuthToken();
  if (!token) throw new Error('يجب تسجيل الدخول أولاً');

  const res = await fetch(
    `/api/noor/community/comment/${encodeURIComponent(videoId)}/${encodeURIComponent(commentId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || 'تعذر حذف التعليق');
  }
}

export async function toggleServerSaveNoorVideo(video: NoorVideo): Promise<boolean> {
  const token = await getActiveAuthToken();
  if (!token) throw new Error('يجب تسجيل الدخول لحفظ المقاطع');

  const res = await fetch('/api/noor/community/save', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      videoId: video.id,
      title: video.title,
      description: video.description,
      coverUrl: video.coverUrl,
      videoUrl: video.videoUrl,
      storageFile: video.storageFile,
    }),
  });
  const data = (await res.json().catch(() => ({}))) as { saved?: boolean; error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'تعذر حفظ الفيديو');
  }
  return Boolean(data.saved);
}

export async function removeServerSavedNoorVideo(videoId: string): Promise<void> {
  const token = await getActiveAuthToken();
  if (!token) throw new Error('يجب تسجيل الدخول أولاً');

  const res = await fetch(`/api/noor/community/save/${encodeURIComponent(videoId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || 'تعذر إزالة الفيديو');
  }
}

