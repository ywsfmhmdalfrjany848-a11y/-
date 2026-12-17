import { Capacitor } from '@capacitor/core';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../services/firebase';
import { NOOR_VERIFIED_VIDEOS, NoorYouTubeVideo } from '../data/noorYouTubeData';
import { grantJannahFriendInvite, loadJannahState } from './jannahStorage';

const DEVICE_INSTALL_ID_KEY = 'yalla_salli_device_id_v1';
const INVITE_CODE_KEY = 'yalla_salli_noor_invite_code_v1';
const LOCAL_SHARES_COUNT_KEY = 'yalla_salli_noor_shares_count_v1';
const DEFERRED_NOOR_LINK_KEY = 'yalla_salli_deferred_noor_v1';
const GUEST_BYPASS_KEY = 'yalla_salli_guest_noor_access_v1';
const CLAIMED_REF_CODES_KEY = 'yalla_salli_claimed_ref_codes_v1';
const PENDING_REGISTRATIONS_KEY = 'yalla_salli_pending_ref_reg_v1';

export const PLAY_STORE_PACKAGE_ID = 'com.yalasally.app';
export const NOOR_INVITE_REWARD_HASANAT = 200;

export interface ParsedNoorDeepLink {
  isNoorRoute: boolean;
  videoId: string | null;
  refCode: string | null;
}

export interface DeferredNoorLinkPayload {
  videoId: string;
  refCode: string;
  savedAt: number;
}

function randomToken(len: number): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let out = '';
  for (let i = 0; i < len; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function getOrCreateDeviceInstallId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_INSTALL_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) return existing;
    const created = `dev_${randomToken(12)}`;
    localStorage.setItem(DEVICE_INSTALL_ID_KEY, created);
    return created;
  } catch {
    return `dev_${randomToken(12)}`;
  }
}

export function getOrCreateNoorInviteCode(): string {
  try {
    const existing = localStorage.getItem(INVITE_CODE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{4,32}$/.test(existing)) return existing;
    const created = `ys${randomToken(6)}`;
    localStorage.setItem(INVITE_CODE_KEY, created);
    return created;
  } catch {
    return `ys${randomToken(6)}`;
  }
}

export function loadLocalNoorSharesCount(): number {
  try {
    return Math.max(0, Number(localStorage.getItem(LOCAL_SHARES_COUNT_KEY)) || 0);
  } catch {
    return 0;
  }
}

export function incrementLocalNoorSharesCount(): number {
  const next = loadLocalNoorSharesCount() + 1;
  try {
    localStorage.setItem(LOCAL_SHARES_COUNT_KEY, String(next));
  } catch {
    // ignore
  }
  return next;
}

export function isGuestNoorAccessEnabled(): boolean {
  try {
    return localStorage.getItem(GUEST_BYPASS_KEY) === '1';
  } catch {
    return false;
  }
}

export function enableGuestNoorAccess(): void {
  try {
    localStorage.setItem(GUEST_BYPASS_KEY, '1');
  } catch {
    // ignore
  }
}

export function buildNoorDeepLinkUrl(videoId: string, inviteCode?: string): string {
  const code = inviteCode || getOrCreateNoorInviteCode();
  return `https://yalasally.app/noor/${encodeURIComponent(videoId)}?ref=${encodeURIComponent(code)}`;
}

export function buildNoorPreviewPath(videoId: string, inviteCode?: string): string {
  const code = inviteCode || getOrCreateNoorInviteCode();
  return `/noor/${encodeURIComponent(videoId)}?ref=${encodeURIComponent(code)}`;
}

export function buildNoorShareMessage(videoId: string, inviteCode?: string): string {
  const link = buildNoorDeepLinkUrl(videoId, inviteCode);
  return `شوف الفيديو ده في نور على يلا صلي 🔥\n${link}\nنزله وشوفه`;
}

export function buildGooglePlayInstallUrl(videoId: string, refCode?: string | null): string {
  const referrerParts = [`videoId=${videoId}`];
  if (refCode && /^[a-zA-Z0-9_-]{4,32}$/.test(refCode)) {
    referrerParts.push(`ref=${refCode}`);
  }
  const referrer = encodeURIComponent(referrerParts.join('&'));
  return `https://play.google.com/store/apps/details?id=${PLAY_STORE_PACKAGE_ID}&referrer=${referrer}`;
}

export function buildAndroidIntentUrl(videoId: string, refCode?: string | null, fallbackUrl?: string): string {
  const query = refCode ? `?ref=${encodeURIComponent(refCode)}` : '';
  const fallback = fallbackUrl || buildGooglePlayInstallUrl(videoId, refCode);
  return `intent://yalasally.app/noor/${encodeURIComponent(videoId)}${query}#Intent;scheme=https;package=${PLAY_STORE_PACKAGE_ID};S.browser_fallback_url=${encodeURIComponent(fallback)};end`;
}

export function isValidYouTubeOrNoorVideoId(id: string | null | undefined): id is string {
  return Boolean(id && /^[a-zA-Z0-9_-]{3,128}$/.test(id.trim()));
}

export function parseNoorDeepLinkFromLocation(): ParsedNoorDeepLink {
  if (typeof window === 'undefined') {
    return { isNoorRoute: false, videoId: null, refCode: null };
  }

  const pathname = window.location.pathname || '/';
  const params = new URLSearchParams(window.location.search);

  let videoId: string | null = null;
  let refCode: string | null = params.get('ref');
  let isNoorRoute = false;

  // 1. /noor/:videoId path (App Links / Universal Links / direct URL)
  const pathMatch = pathname.match(/^\/noor\/([^/?#]+)/i);
  if (pathMatch && pathMatch[1]) {
    isNoorRoute = true;
    const candidate = decodeURIComponent(pathMatch[1]).trim();
    if (isValidYouTubeOrNoorVideoId(candidate)) {
      videoId = candidate;
    }
  } else if (/^\/noor\/?$/i.test(pathname)) {
    isNoorRoute = true;
  }

  // 2. ?noorVideo=... (including web+yalasally://noor/VIDEO_ID protocol handler)
  const rawNoorParam = params.get('noorVideo');
  if (!videoId && rawNoorParam) {
    isNoorRoute = true;
    const cleaned = rawNoorParam
      .replace(/^web\+yalasally:\/\//i, '')
      .replace(/^https?:\/\/[^/]+\//i, '')
      .replace(/^noor\//i, '');
    const [idPart, queryPart] = cleaned.split('?');
    if (isValidYouTubeOrNoorVideoId(idPart)) {
      videoId = idPart.trim();
    }
    if (queryPart && !refCode) {
      const subParams = new URLSearchParams(queryPart);
      refCode = subParams.get('ref');
    }
  }

  // 3. ?deep_link_id= or ?link= (Firebase Dynamic Links style)
  const fdlParam = params.get('deep_link_id') || params.get('link');
  if (!videoId && fdlParam) {
    try {
      const inner = new URL(fdlParam);
      const innerMatch = inner.pathname.match(/\/noor\/([^/?#]+)/i);
      if (innerMatch?.[1] && isValidYouTubeOrNoorVideoId(innerMatch[1])) {
        isNoorRoute = true;
        videoId = innerMatch[1];
        if (!refCode) refCode = inner.searchParams.get('ref');
      }
    } catch {
      // ignore invalid URL
    }
  }

  // 4. Google Play Install Referrer style ?referrer=videoId%3D...%26ref%3D...
  const referrerParam = params.get('referrer');
  if (!videoId && referrerParam) {
    const refParams = new URLSearchParams(referrerParam);
    const rVid = refParams.get('videoId');
    const rRef = refParams.get('ref');
    if (isValidYouTubeOrNoorVideoId(rVid)) {
      isNoorRoute = true;
      videoId = rVid.trim();
      if (!refCode && rRef) refCode = rRef;
    }
  }

  const cleanRef =
    refCode && /^[a-zA-Z0-9_-]{4,32}$/.test(refCode.trim()) ? refCode.trim() : null;

  return {
    isNoorRoute,
    videoId,
    refCode: cleanRef,
  };
}

export function parseNoorDeepLinkFromUrl(rawUrl: string): ParsedNoorDeepLink {
  try {
    const normalized = rawUrl.replace(/^web\+yalasally:\/\//i, 'https://yalasally.app/');
    const url = new URL(normalized, 'https://yalasally.app');
    const pathMatch = url.pathname.match(/^\/noor\/([^/?#]+)/i);
    let videoId: string | null = null;
    let isNoorRoute = false;
    if (pathMatch?.[1] && isValidYouTubeOrNoorVideoId(decodeURIComponent(pathMatch[1]))) {
      isNoorRoute = true;
      videoId = decodeURIComponent(pathMatch[1]).trim();
    } else if (/^\/noor\/?$/i.test(url.pathname)) {
      isNoorRoute = true;
    }
    const rawRef = url.searchParams.get('ref');
    const refCode =
      rawRef && /^[a-zA-Z0-9_-]{4,32}$/.test(rawRef.trim()) ? rawRef.trim() : null;
    return { isNoorRoute, videoId, refCode };
  } catch {
    return { isNoorRoute: false, videoId: null, refCode: null };
  }
}

export function isRunningInInstalledApp(): boolean {
  if (typeof window === 'undefined') return false;
  if (Capacitor.isNativePlatform()) return true;
  const isStandaloneMedia =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  const isIosStandalone = Boolean(
    (window.navigator as unknown as { standalone?: boolean }).standalone
  );
  const isAndroidTwa =
    typeof document !== 'undefined' && document.referrer.startsWith('android-app://');
  return isStandaloneMedia || isIosStandalone || isAndroidTwa;
}

export function saveDeferredNoorLink(videoId: string, refCode?: string | null): void {
  try {
    const payload: DeferredNoorLinkPayload = {
      videoId,
      refCode: refCode || '',
      savedAt: Date.now(),
    };
    localStorage.setItem(DEFERRED_NOOR_LINK_KEY, JSON.stringify(payload));
  } catch {
    // ignore
  }
}

export function readDeferredNoorLink(): DeferredNoorLinkPayload | null {
  try {
    const raw = localStorage.getItem(DEFERRED_NOOR_LINK_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DeferredNoorLinkPayload>;
    if (!parsed.videoId || !isValidYouTubeOrNoorVideoId(parsed.videoId)) return null;
    // Valid for 48 hours
    if (parsed.savedAt && Date.now() - parsed.savedAt > 48 * 60 * 60 * 1000) {
      localStorage.removeItem(DEFERRED_NOOR_LINK_KEY);
      return null;
    }
    return {
      videoId: parsed.videoId,
      refCode: typeof parsed.refCode === 'string' ? parsed.refCode : '',
      savedAt: Number(parsed.savedAt) || Date.now(),
    };
  } catch {
    return null;
  }
}

export function clearDeferredNoorLink(): void {
  try {
    localStorage.removeItem(DEFERRED_NOOR_LINK_KEY);
  } catch {
    // ignore
  }
}

export async function deferNoorDeepLink(videoId: string, refCode?: string | null): Promise<void> {
  saveDeferredNoorLink(videoId, refCode);
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  try {
    await fetch('/api/noor/deep-link/defer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ videoId, refCode: refCode || '' }),
    });
  } catch {
    // localStorage fallback already stored
  }
}

export async function consumeDeferredNoorDeepLink(): Promise<DeferredNoorLinkPayload | null> {
  const local = readDeferredNoorLink();
  if (local) {
    clearDeferredNoorLink();
    return local;
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) return null;

  try {
    const res = await fetch('/api/noor/deep-link/consume');
    if (!res.ok) return null;
    const data = (await res.json()) as { found?: boolean; videoId?: string; refCode?: string };
    if (data.found && data.videoId && isValidYouTubeOrNoorVideoId(data.videoId)) {
      return {
        videoId: data.videoId,
        refCode: data.refCode || '',
        savedAt: Date.now(),
      };
    }
  } catch {
    // ignore
  }
  return null;
}

export function getLocalNoorVideoFallback(videoId: string): NoorYouTubeVideo {
  const known = NOOR_VERIFIED_VIDEOS.find((v) => v.id === videoId);
  if (known) return known;
  return {
    id: videoId,
    title: 'شاهد هذا الفيديو المبارك في نور على يلا صلي',
    sheikhId: 'elkott',
    sheikhName: 'قسم نور · يلا صلي',
    channelTitle: 'يلا صلي',
    channelUrl: `https://www.youtube.com/watch?v=${videoId}`,
    category: 'shorts',
    isShort: true,
  };
}

export async function resolveNoorVideoDetails(videoId: string): Promise<NoorYouTubeVideo> {
  const local = NOOR_VERIFIED_VIDEOS.find((v) => v.id === videoId);
  if (local) return local;

  // Try Firestore dynamic link cache first if online
  if (typeof navigator === 'undefined' || navigator.onLine) {
    try {
      const snap = await getDoc(doc(db, 'noorDynamicLinks', videoId));
      if (snap.exists()) {
        const d = snap.data();
        return {
          id: videoId,
          title: String(d.title || 'مقطع نور على يلا صلي'),
          sheikhId: 'elkott',
          sheikhName: String(d.sheikhName || 'قسم نور · يلا صلي'),
          channelTitle: String(d.channelTitle || 'يلا صلي'),
          channelUrl: `https://www.youtube.com/watch?v=${videoId}`,
          category: 'shorts',
          isShort: true,
        };
      }
    } catch {
      // Fall back to server resolver below
    }

    try {
      const res = await fetch(`/api/noor/video/${encodeURIComponent(videoId)}`);
      if (res.ok) {
        const data = (await res.json()) as { video?: NoorYouTubeVideo };
        if (data.video && data.video.id) return data.video;
      }
    } catch {
      // Offline/fallback below
    }
  }

  return getLocalNoorVideoFallback(videoId);
}

export async function publishDynamicLinkMetadataToFirestore(video: NoorYouTubeVideo): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return;
  }
  const path = `noorDynamicLinks/${video.id}`;
  try {
    const ref = doc(db, 'noorDynamicLinks', video.id);
    const existingSnap = await getDoc(ref);
    const thumbnailUrl = `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`;
    const deepLinkUrl = `https://yalasally.app/noor/${video.id}`;
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        videoId: video.id,
        title: video.title.slice(0, 160),
        sheikhName: video.sheikhName.slice(0, 100),
        channelTitle: video.channelTitle.slice(0, 120),
        thumbnailUrl,
        deepLinkUrl,
        createdByUid: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    // Log structured error info cleanly without breaking offline/guest share
    try {
      handleFirestoreError(err, OperationType.WRITE, path);
    } catch {
      // Non-blocking best-effort metadata cache
    }
  }
}

export async function syncJannahStateToFirestore(): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return;
  }
  const jannah = loadJannahState();
  const inviteCode = getOrCreateNoorInviteCode();
  const path = `users/${user.uid}/jannahState/state`;
  try {
    await setDoc(doc(db, 'users', user.uid, 'jannahState', 'state'), {
      userId: user.uid,
      inviteCode,
      hasanat: Math.max(0, Math.floor(jannah.hasanat)),
      friendInvitesCount: Math.max(0, Math.floor(jannah.friendInvitesCount || 0)),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.WRITE, path);
    } catch {
      // Keep local persistence authoritative without crashing UI
    }
  }
}

export async function registerNoorShareAction(video?: NoorYouTubeVideo): Promise<void> {
  incrementLocalNoorSharesCount();
  const inviteCode = getOrCreateNoorInviteCode();
  const deviceId = getOrCreateDeviceInstallId();

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    try {
      localStorage.setItem(PENDING_REGISTRATIONS_KEY, '1');
    } catch {
      // ignore
    }
    return;
  }

  if (video) {
    void publishDynamicLinkMetadataToFirestore(video);
  }

  try {
    await fetch('/api/noor/referrals/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inviteCode, deviceId, incrementShare: true }),
    });
    localStorage.removeItem(PENDING_REGISTRATIONS_KEY);
  } catch {
    // works completely offline
  }
}

export async function claimFriendReferralBestEffort(
  refCode: string,
  videoId: string
): Promise<boolean> {
  if (!refCode || !/^[a-zA-Z0-9_-]{4,32}$/.test(refCode)) return false;
  const ownInviteCode = getOrCreateNoorInviteCode();
  if (refCode === ownInviteCode) return false;

  try {
    const claimedRaw = localStorage.getItem(CLAIMED_REF_CODES_KEY);
    const claimedMap = claimedRaw ? (JSON.parse(claimedRaw) as Record<string, boolean>) : {};
    if (claimedMap[refCode]) return false;

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return false;
    }

    const friendDeviceId = getOrCreateDeviceInstallId();
    const res = await fetch('/api/noor/referrals/claim', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refCode, friendDeviceId, videoId }),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { credited?: boolean };
    claimedMap[refCode] = true;
    localStorage.setItem(CLAIMED_REF_CODES_KEY, JSON.stringify(claimedMap));
    return Boolean(data.credited);
  } catch {
    return false;
  }
}

export async function syncSenderReferralRewards(): Promise<{
  totalInvited: number;
  newlyAwardedCount: number;
  newlyAwardedHasanat: number;
}> {
  const jannah = loadJannahState();
  const fallback = {
    totalInvited: jannah.friendInvitesCount || 0,
    newlyAwardedCount: 0,
    newlyAwardedHasanat: 0,
  };

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return fallback;
  }

  const inviteCode = getOrCreateNoorInviteCode();
  const deviceId = getOrCreateDeviceInstallId();

  try {
    if (localStorage.getItem(PENDING_REGISTRATIONS_KEY) === '1') {
      await fetch('/api/noor/referrals/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inviteCode, deviceId, incrementShare: false }),
      });
      localStorage.removeItem(PENDING_REGISTRATIONS_KEY);
    }

    const res = await fetch('/api/noor/referrals/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inviteCode, deviceId }),
    });
    if (!res.ok) return fallback;

    const data = (await res.json()) as {
      totalInvited?: number;
      unclaimedClaims?: Array<{ claimId: string; videoId: string }>;
    };

    const unclaimed = Array.isArray(data.unclaimedClaims) ? data.unclaimedClaims : [];
    let newlyAwardedCount = 0;
    let newlyAwardedHasanat = 0;

    if (unclaimed.length > 0) {
      const claimIds = unclaimed.map((c) => c.claimId).filter(Boolean);
      const grantRes = grantJannahFriendInvite(unclaimed.length, claimIds);
      if (grantRes.awarded) {
        newlyAwardedCount = Math.round(grantRes.hasanatAdded / NOOR_INVITE_REWARD_HASANAT);
        newlyAwardedHasanat = grantRes.hasanatAdded;
        void syncJannahStateToFirestore();
      }
    }

    const latestJannah = loadJannahState();
    return {
      totalInvited: Math.max(
        latestJannah.friendInvitesCount || 0,
        Number(data.totalInvited || 0)
      ),
      newlyAwardedCount,
      newlyAwardedHasanat,
    };
  } catch {
    return fallback;
  }
}

export const syncMyReferralRewards = syncSenderReferralRewards;

