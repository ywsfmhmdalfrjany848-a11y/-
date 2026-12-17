import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  AtSign,
  BookmarkCheck,
  Calendar,
  CheckCircle2,
  Crown,
  Heart,
  Loader2,
  LogOut,
  Mail,
  Pencil,
  ShieldCheck,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  AppUser,
  checkUsernameAvailability,
  deleteCurrentAccount,
  signOutAccount,
  updateAccountProfile,
} from '../services/accountService';

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: AppUser;
  favoritesCount: number;
  bookmarksCount: number;
  onUserUpdated: (updated: AppUser) => void;
  onSignedOut: () => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  isOpen,
  onClose,
  user,
  favoritesCount,
  bookmarksCount,
  onUserUpdated,
  onSignedOut,
}) => {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user.name);
  const [username, setUsername] = useState(user.username);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  const [checkingUsername, setCheckingUsername] = useState(false);
  const [usernameFeedback, setUsernameFeedback] = useState<{
    checkedFor: string;
    available: boolean;
    message?: string;
  } | null>(null);

  const [signingOut, setSigningOut] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setName(user.name);
      setUsername(user.username);
      setEditing(false);
      setSaveError(null);
      setSaveSuccess(null);
      setActionError(null);
      setConfirmDeleteOpen(false);
      setUsernameFeedback(null);
    }
  }, [isOpen, user]);

  useEffect(() => {
    if (!editing) return;
    const clean = username.trim().replace(/^@+/, '').toLowerCase();
    if (!clean || clean.length < 3 || clean === user.username) {
      setUsernameFeedback(null);
      setCheckingUsername(false);
      return;
    }

    let cancelled = false;
    setCheckingUsername(true);
    const timer = setTimeout(async () => {
      try {
        const res = await checkUsernameAvailability(clean, user.uid);
        if (cancelled) return;
        setUsernameFeedback({
          checkedFor: clean,
          available: res.available,
          message: res.available
            ? 'اسم المستخدم متاح'
            : res.error || 'اسم المستخدم محجوز لحساب آخر',
        });
      } catch {
        if (!cancelled) setUsernameFeedback(null);
      } finally {
        if (!cancelled) setCheckingUsername(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [editing, username, user.uid, user.username]);

  if (!isOpen) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaveError(null);
    setSaveSuccess(null);

    const trimmedName = name.trim().replace(/\s+/g, ' ');
    const cleanUsername = username.trim().replace(/^@+/, '').toLowerCase();

    if (!trimmedName || trimmedName.length < 2) {
      setSaveError('يجب أن يتكون الاسم من حرفين على الأقل');
      return;
    }
    if (!cleanUsername || cleanUsername.length < 3) {
      setSaveError('يجب أن يتكون اسم المستخدم من ٣ أحرف على الأقل');
      return;
    }

    setSaving(true);
    try {
      const updated = await updateAccountProfile(trimmedName, cleanUsername);
      onUserUpdated(updated);
      setEditing(false);
      setSaveSuccess('تم تحديث بيانات حسابك بنجاح');
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : 'تعذر حفظ التعديلات حالياً'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    if (signingOut || deletingAccount) return;
    setActionError(null);
    setSigningOut(true);
    try {
      await signOutAccount();
      onClose();
      onSignedOut();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'تعذر تسجيل الخروج حالياً'
      );
    } finally {
      setSigningOut(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (deletingAccount || signingOut) return;
    setActionError(null);
    setDeletingAccount(true);
    try {
      await deleteCurrentAccount(user);
      onClose();
      onSignedOut();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'تعذر حذف الحساب حالياً'
      );
    } finally {
      setDeletingAccount(false);
    }
  };

  const joinedDate = new Date(user.createdAtMs || Date.now()).toLocaleDateString(
    'ar-EG',
    { year: 'numeric', month: 'long', day: 'numeric' }
  );

  const initialLetter = (user.name || 'م').trim().charAt(0).toUpperCase();

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl border border-emerald-100 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-l from-[#1d263b] via-[#153344] to-emerald-900 px-5 py-4 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldCheck className="w-5 h-5 text-amber-300 shrink-0" />
            <h2 className="font-bold text-base sm:text-lg truncate">إدارة الحساب</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors shrink-0"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 space-y-5 overflow-y-auto">
          {/* User Identity Summary */}
          <div className="flex items-center gap-3.5 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80">
            {user.photoUrl ? (
              <img
                src={user.photoUrl}
                alt={user.name}
                className="w-14 h-14 rounded-2xl object-cover border-2 border-amber-400/70 shrink-0"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#1d263b] to-emerald-800 border-2 border-amber-400/70 flex items-center justify-center text-amber-300 text-xl font-extrabold shrink-0">
                {initialLetter}
              </div>
            )}

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h3 className="font-extrabold text-base text-slate-900 dark:text-white truncate">
                  {user.name}
                </h3>
                {user.isAdmin && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                    <Crown className="w-3 h-3" />
                    مدير التطبيق
                  </span>
                )}
              </div>
              <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400 truncate mt-0.5" dir="ltr">
                @{user.username}
              </p>
              <div className="flex items-center gap-2 mt-1.5 flex-wrap text-[11px] text-slate-500 dark:text-slate-400">
                {user.authProvider === 'google' && user.email ? (
                  <span className="inline-flex items-center gap-1 truncate max-w-full">
                    <Mail className="w-3 h-3 shrink-0 text-emerald-600" />
                    <span className="truncate">{user.email}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1">
                    <User className="w-3 h-3 shrink-0 text-emerald-600" />
                    حساب يلا صلي
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Account Stats */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900/60 text-center">
              <Heart className="w-4 h-4 text-rose-500 mx-auto mb-1" />
              <div className="text-base font-extrabold text-slate-900 dark:text-white">
                {favoritesCount}
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-300">المحفوظات</div>
            </div>
            <div className="p-3 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-100 dark:border-amber-900/60 text-center">
              <BookmarkCheck className="w-4 h-4 text-amber-600 mx-auto mb-1" />
              <div className="text-base font-extrabold text-slate-900 dark:text-white">
                {bookmarksCount}
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-300">علامات المصحف</div>
            </div>
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 text-center">
              <Calendar className="w-4 h-4 text-[#1d263b] dark:text-sky-400 mx-auto mb-1" />
              <div className="text-[11px] font-bold text-slate-900 dark:text-white leading-tight mt-1">
                {joinedDate}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">تاريخ الانضمام</div>
            </div>
          </div>

          {saveSuccess && (
            <div className="flex items-center gap-2 p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-bold">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{saveSuccess}</span>
            </div>
          )}

          {actionError && (
            <div className="flex items-start gap-2 p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{actionError}</span>
            </div>
          )}

          {/* Edit Name & Username Form */}
          {!editing ? (
            <button
              type="button"
              onClick={() => {
                setEditing(true);
                setSaveSuccess(null);
                setSaveError(null);
              }}
              className="w-full py-3 px-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 font-bold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <Pencil className="w-4 h-4" />
              <span>تعديل الاسم واسم المستخدم</span>
            </button>
          ) : (
            <form
              onSubmit={handleSaveProfile}
              className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                  تعديل بيانات الحساب
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setName(user.name);
                    setUsername(user.username);
                    setSaveError(null);
                  }}
                  className="text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 font-semibold"
                >
                  إلغاء
                </button>
              </div>

              {saveError && (
                <div className="flex items-start gap-2 p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{saveError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  الاسم
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={50}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:border-emerald-600 outline-none text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  اسم المستخدم
                </label>
                <div className="relative">
                  <AtSign className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    dir="ltr"
                    value={username}
                    onChange={(e) =>
                      setUsername(e.target.value.replace(/\s+/g, ''))
                    }
                    maxLength={30}
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:border-emerald-600 outline-none text-sm text-left text-slate-900 dark:text-white"
                  />
                </div>
                {checkingUsername && (
                  <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    جاري التحقق من التوفر...
                  </p>
                )}
                {!checkingUsername &&
                  usernameFeedback &&
                  usernameFeedback.checkedFor ===
                    username.trim().replace(/^@+/, '').toLowerCase() && (
                    <p
                      className={`text-[11px] mt-1 font-semibold ${
                        usernameFeedback.available
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {usernameFeedback.message}
                    </p>
                  )}
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>حفظ التعديلات</span>
              </button>
            </form>
          )}

          {/* Account Actions: Sign Out & Delete */}
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut || deletingAccount}
              className="w-full py-3 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
            >
              {signingOut ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <LogOut className="w-4 h-4" />
              )}
              <span>تسجيل الخروج</span>
            </button>

            {!confirmDeleteOpen ? (
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(true)}
                disabled={signingOut || deletingAccount}
                className="w-full py-3 px-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/70 border border-rose-200 dark:border-rose-900/70 text-rose-700 dark:text-rose-300 font-bold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                <span>حذف الحساب نهائياً</span>
              </button>
            ) : (
              <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 space-y-3">
                <div className="flex items-start gap-2 text-rose-800 dark:text-rose-200">
                  <AlertTriangle className="w-5 h-5 shrink-0 text-rose-600 mt-0.5" />
                  <div className="text-xs leading-relaxed">
                    <p className="font-extrabold mb-1">هل أنت متأكد من حذف الحساب؟</p>
                    <p>
                      سيتم حذف بيانات حسابك واسم المستخدم والمحفوظات وتفاعلات نور بشكل دائم ولا يمكن التراجع عن ذلك.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteOpen(false)}
                    disabled={deletingAccount}
                    className="py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold"
                  >
                    تراجع
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmDelete}
                    disabled={deletingAccount}
                    className="py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-60"
                  >
                    {deletingAccount && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>تأكيد الحذف</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
