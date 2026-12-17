import {
  ADMIN_EMAIL,
  auth,
  db,
  onAuthStateChanged,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import { deleteUser } from 'firebase/auth';
import { collection, deleteDoc, doc, getDocs } from 'firebase/firestore';
import {
  applyUserDataSnapshot,
  clearUserScopedStorage,
  exportUserDataSnapshot,
  UserDataSnapshot,
} from '../utils/storage';

export interface AppUser {
  uid: string;
  name: string;
  username: string;
  authProvider: 'google' | 'manual';
  email?: string;
  photoUrl?: string;
  isAdmin: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

const AUTH_TOKEN_KEY = 'yalla_salli_auth_token';
const AUTH_MODE_KEY = 'yalla_salli_auth_mode';
const AUTH_CACHED_USER_KEY = 'yalla_salli_cached_user';

export function getStoredManualToken(): string | null {
  try {
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    return token && token.startsWith('man.') ? token : null;
  } catch {
    return null;
  }
}

export function setStoredManualSession(token: string, user: AppUser): void {
  try {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
    localStorage.setItem(AUTH_MODE_KEY, 'manual');
    localStorage.setItem(AUTH_CACHED_USER_KEY, JSON.stringify(user));
  } catch {
    // Ignore storage errors
  }
}

export function setStoredGoogleUserCache(user: AppUser): void {
  try {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.setItem(AUTH_MODE_KEY, 'google');
    localStorage.setItem(AUTH_CACHED_USER_KEY, JSON.stringify(user));
  } catch {
    // Ignore storage errors
  }
}

export function clearStoredAuthSession(): void {
  try {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(AUTH_MODE_KEY);
    localStorage.removeItem(AUTH_CACHED_USER_KEY);
  } catch {
    // Ignore
  }
}

export function getCachedAppUser(): AppUser | null {
  try {
    const raw = localStorage.getItem(AUTH_CACHED_USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AppUser;
    return parsed && parsed.uid ? parsed : null;
  } catch {
    return null;
  }
}

export async function getActiveAuthToken(): Promise<string | null> {
  if (auth.currentUser) {
    try {
      return await auth.currentUser.getIdToken();
    } catch {
      // Fallback below
    }
  }
  return getStoredManualToken();
}

export async function checkUsernameAvailability(
  username: string,
  excludeUid?: string
): Promise<{ available: boolean; normalized?: string; error?: string }> {
  const params = new URLSearchParams({ username });
  if (excludeUid) params.set('excludeUid', excludeUid);
  const res = await fetch(`/api/account/check-username?${params.toString()}`);
  const data = (await res.json().catch(() => ({}))) as {
    available?: boolean;
    normalized?: string;
    error?: string;
  };
  return {
    available: Boolean(data.available),
    normalized: data.normalized,
    error: data.error,
  };
}

export async function registerManualAccount(
  name: string,
  username: string
): Promise<AppUser> {
  const res = await fetch('/api/account/register-manual', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, username }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    user?: AppUser;
    token?: string;
    error?: string;
  };
  if (!res.ok || !data.user || !data.token) {
    throw new Error(data.error || 'تعذر إنشاء الحساب. يرجى المحاولة مرة أخرى.');
  }
  // Reset any previous guest/session local state if switching accounts, then preserve clean state
  clearUserScopedStorage();
  setStoredManualSession(data.token, data.user);
  // Persist initial empty/default snapshot to server for this new account
  void syncAccountDataToServer(exportUserDataSnapshot());
  return data.user;
}

export async function loginWithGoogleAccount(): Promise<AppUser> {
  const fbUser = await signInWithGoogle();
  const idToken = await fbUser.getIdToken(true);

  const res = await fetch('/api/account/google-sync', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
  });
  const data = (await res.json().catch(() => ({}))) as {
    user?: AppUser;
    data?: UserDataSnapshot | null;
    error?: string;
  };
  if (!res.ok || !data.user) {
    throw new Error(data.error || 'تعذر مزامنة حساب Google مع الخادم.');
  }

  // Hydrate server snapshot if available; otherwise upload current snapshot
  if (data.data) {
    applyUserDataSnapshot(data.data);
  } else {
    void syncAccountDataToServer(exportUserDataSnapshot());
  }

  setStoredGoogleUserCache(data.user);
  return data.user;
}

export async function restoreAccountSession(): Promise<AppUser | null> {
  // 1. Check Firebase Google Auth state first
  const fbUser = await new Promise<typeof auth.currentUser>((resolve) => {
    if (auth.currentUser) {
      resolve(auth.currentUser);
      return;
    }
    const unsub = onAuthStateChanged(auth, (u) => {
      unsub();
      resolve(u);
    });
  });

  if (fbUser) {
    try {
      const idToken = await fbUser.getIdToken();
      const res = await fetch('/api/account/google-sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
      });
      if (res.ok) {
        const payload = (await res.json()) as {
          user: AppUser;
          data?: UserDataSnapshot | null;
        };
        if (payload.data) {
          applyUserDataSnapshot(payload.data);
        }
        setStoredGoogleUserCache(payload.user);
        return payload.user;
      }
    } catch {
      // Fallback to cached user if temporarily offline
      const cached = getCachedAppUser();
      if (cached && cached.uid === fbUser.uid) {
        return {
          ...cached,
          isAdmin:
            Boolean(fbUser.emailVerified) &&
            (fbUser.email || '').toLowerCase() === ADMIN_EMAIL,
        };
      }
    }
  }

  // 2. Check Manual Session Token
  const manualToken = getStoredManualToken();
  if (manualToken) {
    try {
      const res = await fetch('/api/account/me', {
        headers: { Authorization: `Bearer ${manualToken}` },
      });
      if (res.ok) {
        const payload = (await res.json()) as {
          user: AppUser;
          data?: UserDataSnapshot | null;
        };
        if (payload.data) {
          applyUserDataSnapshot(payload.data);
        }
        setStoredManualSession(manualToken, payload.user);
        return payload.user;
      }
      if (res.status === 401 || res.status === 404) {
        clearStoredAuthSession();
        return null;
      }
    } catch {
      // Offline fallback to cached manual user
      const cached = getCachedAppUser();
      if (cached && cached.authProvider === 'manual') {
        return cached;
      }
    }
  }

  return null;
}

export async function updateAccountProfile(
  name: string,
  username: string
): Promise<AppUser> {
  const token = await getActiveAuthToken();
  if (!token) {
    throw new Error('يجب تسجيل الدخول لتعديل بيانات الحساب');
  }

  const res = await fetch('/api/account/me', {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ name, username }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    user?: AppUser;
    error?: string;
  };
  if (!res.ok || !data.user) {
    throw new Error(data.error || 'تعذر تحديث بيانات الحساب.');
  }

  if (data.user.authProvider === 'manual') {
    const manualToken = getStoredManualToken();
    if (manualToken) setStoredManualSession(manualToken, data.user);
  } else {
    setStoredGoogleUserCache(data.user);
  }

  return data.user;
}

export async function syncAccountDataToServer(
  snapshot: UserDataSnapshot
): Promise<void> {
  const token = await getActiveAuthToken();
  if (!token) return;
  try {
    await fetch('/api/account/data', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(snapshot),
    });
  } catch {
    // Ignore transient network failures; localStorage holds latest state
  }
}

export async function signOutAccount(): Promise<void> {
  try {
    if (auth.currentUser) {
      await signOutUser();
    }
  } finally {
    clearStoredAuthSession();
    clearUserScopedStorage();
  }
}

export async function deleteCurrentAccount(user: AppUser): Promise<void> {
  const token = await getActiveAuthToken();
  if (!token) {
    throw new Error('لا توجد جلسة نشطة لحذف الحساب');
  }

  // If Google user, remove their private Firestore savedNoorVideos subcollection first
  if (user.authProvider === 'google' && auth.currentUser) {
    try {
      const savedSnap = await getDocs(
        collection(db, 'users', auth.currentUser.uid, 'savedNoorVideos')
      );
      await Promise.all(
        savedSnap.docs.map((d) =>
          deleteDoc(doc(db, 'users', auth.currentUser!.uid, 'savedNoorVideos', d.id))
        )
      );
    } catch {
      // Continue deleting server account record
    }
  }

  const res = await fetch('/api/account/me', {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'تعذر حذف الحساب من الخادم.');
  }

  if (auth.currentUser) {
    try {
      await deleteUser(auth.currentUser);
    } catch {
      // Fallback to signOut if recent-login is required by Firebase Auth
      await signOutUser();
    }
  }

  clearStoredAuthSession();
  clearUserScopedStorage();
}
