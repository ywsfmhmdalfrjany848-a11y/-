import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AtSign,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  Sparkles,
  User,
  UserPlus,
} from 'lucide-react';
import officialAppIcon from '../assets/images/official_app_icon.jpg';
import {
  AppUser,
  checkUsernameAvailability,
  loginWithGoogleAccount,
  registerManualAccount,
} from '../services/accountService';

interface WelcomeAuthScreenProps {
  onAuthenticated: (user: AppUser) => void;
}

export const WelcomeAuthScreen: React.FC<WelcomeAuthScreenProps> = ({
  onAuthenticated,
}) => {
  const [activeMode, setActiveMode] = useState<'welcome' | 'register'>('welcome');

  // Google Sign-In state
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);

  // Manual Account Creation state (Name + unique Username ONLY)
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [registerLoading, setRegisterLoading] = useState(false);
  const [registerError, setRegisterError] = useState<string | null>(null);

  // Live username check
  const [checkingUsername, setCheckingUsername] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState<{
    checkedFor: string;
    available: boolean;
    message?: string;
  } | null>(null);

  useEffect(() => {
    const clean = username.trim().replace(/^@+/, '').toLowerCase();
    if (!clean || clean.length < 3) {
      setUsernameStatus(null);
      setCheckingUsername(false);
      return;
    }

    let cancelled = false;
    setCheckingUsername(true);
    const timer = setTimeout(async () => {
      try {
        const res = await checkUsernameAvailability(clean);
        if (cancelled) return;
        setUsernameStatus({
          checkedFor: clean,
          available: res.available,
          message: res.available
            ? 'اسم المستخدم متاح ويمكنك استخدامه'
            : res.error || 'اسم المستخدم مسجل مسبقاً، اختر اسماً آخر',
        });
      } catch {
        if (!cancelled) setUsernameStatus(null);
      } finally {
        if (!cancelled) setCheckingUsername(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [username]);

  const handleGoogleSignIn = async () => {
    if (googleLoading || registerLoading) return;
    setGoogleError(null);
    setRegisterError(null);
    setGoogleLoading(true);
    try {
      const user = await loginWithGoogleAccount();
      onAuthenticated(user);
    } catch (err) {
      setGoogleError(
        err instanceof Error
          ? err.message
          : 'تعذر إتمام تسجيل الدخول بحساب Google. يرجى المحاولة مرة أخرى.'
      );
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleManualRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (registerLoading || googleLoading) return;
    setRegisterError(null);

    const trimmedName = name.trim().replace(/\s+/g, ' ');
    const cleanUsername = username.trim().replace(/^@+/, '').toLowerCase();

    if (!trimmedName) {
      setRegisterError('يرجى إدخال الاسم');
      return;
    }
    if (trimmedName.length < 2) {
      setRegisterError('يجب أن يتكون الاسم من حرفين على الأقل');
      return;
    }
    if (!cleanUsername) {
      setRegisterError('يرجى إدخال اسم المستخدم');
      return;
    }
    if (cleanUsername.length < 3) {
      setRegisterError('يجب أن يتكون اسم المستخدم من ٣ أحرف على الأقل');
      return;
    }
    if (!/^[a-z0-9_.]+$/.test(cleanUsername)) {
      setRegisterError(
        'اسم المستخدم يجب أن يحتوي على حروف إنجليزية وأرقام أو (_) أو (.) فقط بدون مسافات'
      );
      return;
    }

    setRegisterLoading(true);
    try {
      const user = await registerManualAccount(trimmedName, cleanUsername);
      onAuthenticated(user);
    } catch (err) {
      setRegisterError(
        err instanceof Error
          ? err.message
          : 'حدث خطأ أثناء إنشاء الحساب. يرجى المحاولة مجدداً.'
      );
    } finally {
      setRegisterLoading(false);
    }
  };

  return (
    <div
      dir="rtl"
      className="min-h-screen w-full relative overflow-y-auto bg-gradient-to-b from-[#1d263b] via-[#132a3c] to-[#064e3b] flex items-center justify-center px-4 py-8 sm:py-12"
    >
      {/* Ambient Islamic Architectural Accents */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'radial-gradient(#d4af37 1.2px, transparent 1.2px)',
            backgroundSize: '26px 26px',
          }}
        />
        <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-emerald-500/15 blur-3xl" />
        <div className="absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-amber-400/15 blur-3xl" />
      </div>

      {/* Main Centered Welcome Card */}
      <div className="relative z-10 w-full max-w-md">
        <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl rounded-[28px] border border-amber-400/35 shadow-[0_24px_64px_rgba(0,0,0,0.45)] overflow-hidden">
          {/* Top Gold Trim */}
          <div className="h-1.5 w-full bg-gradient-to-r from-amber-500 via-emerald-500 to-amber-400" />

          <div className="p-6 sm:p-8">
            {/* Official Centered App Logo */}
            <div className="flex flex-col items-center text-center mb-7">
              <div className="relative mb-4">
                <div className="absolute -inset-2 rounded-[26px] bg-gradient-to-br from-amber-400/40 via-emerald-400/30 to-amber-500/40 blur-md" />
                <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-[22px] overflow-hidden border-2 border-amber-400/70 shadow-xl bg-[#1d263b]">
                  <img
                    src={officialAppIcon}
                    alt="شعار يلا صلي"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold mb-3">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                رفيقك اليومي للعبادة والسكينة
              </span>

              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1d263b] dark:text-white tracking-tight">
                مرحباً بك في يلا صلي
              </h1>
              <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-300 font-medium leading-relaxed">
                رحلتك إلى الطمأنينة تبدأ من هنا
              </p>
            </div>

            {/* Option Switcher Pills */}
            <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700 mb-6">
              <button
                type="button"
                onClick={() => {
                  setActiveMode('welcome');
                  setRegisterError(null);
                }}
                className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                  activeMode === 'welcome'
                    ? 'bg-[#1d263b] text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-emerald-800 dark:hover:text-white'
                }`}
              >
                تسجيل الدخول
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveMode('register');
                  setGoogleError(null);
                }}
                className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                  activeMode === 'register'
                    ? 'bg-emerald-700 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-emerald-800 dark:hover:text-white'
                }`}
              >
                إنشاء حساب جديد
              </button>
            </div>

            {activeMode === 'welcome' ? (
              <div className="space-y-4">
                {googleError && (
                  <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs sm:text-sm font-medium">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                    <span>{googleError}</span>
                  </div>
                )}

                {/* Google OAuth Button */}
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={googleLoading}
                  className="w-full py-3.5 px-4 rounded-2xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 border-2 border-slate-200 dark:border-slate-700 hover:border-amber-400/70 shadow-sm flex items-center justify-center gap-3 text-sm sm:text-base font-bold text-[#1d263b] dark:text-white transition-all active:scale-[0.99] disabled:opacity-60"
                >
                  {googleLoading ? (
                    <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
                  ) : (
                    <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.08.72-2.46 1.16-4.22 1.16-3.24 0-5.99-2.19-6.97-5.14H1.02v3.14C3.03 21.14 7.19 24 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.03 14.01c-.25-.72-.39-1.5-.39-2.31s.14-1.59.39-2.31V6.25H1.02A11.98 11.98 0 0 0 0 11.7c0 1.94.46 3.77 1.02 5.45l4.01-3.14Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.19 0 3.03 2.86 1.02 6.85l4.01 3.14C6.01 6.94 8.76 4.75 12 4.75Z"
                      />
                    </svg>
                  )}
                  <span>
                    {googleLoading
                      ? 'جاري الاتصال بحساب Google...'
                      : 'تسجيل الدخول باستخدام Google'}
                  </span>
                </button>

                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
                  <span className="shrink-0 mx-3 text-xs font-semibold text-slate-400">
                    أو
                  </span>
                  <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
                </div>

                <button
                  type="button"
                  onClick={() => setActiveMode('register')}
                  className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-l from-emerald-700 to-emerald-800 hover:from-emerald-800 hover:to-emerald-900 text-white font-bold text-sm sm:text-base shadow-lg shadow-emerald-900/20 flex items-center justify-center gap-2.5 transition-all active:scale-[0.99]"
                >
                  <UserPlus className="w-5 h-5 text-amber-300" />
                  <span>إنشاء حساب جديد بالاسم واسم المستخدم</span>
                </button>

                <div className="p-3.5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900/60 flex items-start gap-2.5 text-xs text-emerald-900 dark:text-emerald-200 leading-relaxed">
                  <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                  <span>
                    يتيح لك حساب Google حفظ تفاعلاتك ومفضلتك عبر جميع أجهزتك، بينما يمكنك إنشاء حساب سريع بالاسم واسم المستخدم فقط دون الحاجة لبريد أو كلمة مرور.
                  </span>
                </div>
              </div>
            ) : (
              <form onSubmit={handleManualRegister} className="space-y-4">
                {registerError && (
                  <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs sm:text-sm font-medium">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                    <span>{registerError}</span>
                  </div>
                )}

                {/* Display Name Field */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="manual-name-input"
                    className="block text-xs sm:text-sm font-bold text-[#1d263b] dark:text-slate-200"
                  >
                    الاسم
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="manual-name-input"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="مثال: أحمد محمد"
                      maxLength={50}
                      autoComplete="name"
                      className="w-full pr-10 pl-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 outline-none text-sm text-slate-900 dark:text-white transition-all"
                    />
                  </div>
                </div>

                {/* Unique Username Field */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="manual-username-input"
                    className="block text-xs sm:text-sm font-bold text-[#1d263b] dark:text-slate-200"
                  >
                    اسم المستخدم (فريد بالإنجليزية)
                  </label>
                  <div className="relative">
                    <AtSign className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="manual-username-input"
                      type="text"
                      dir="ltr"
                      value={username}
                      onChange={(e) =>
                        setUsername(e.target.value.replace(/\s+/g, ''))
                      }
                      placeholder="ahmed_ali"
                      maxLength={30}
                      autoComplete="off"
                      className="w-full pl-10 pr-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 outline-none text-sm text-left text-slate-900 dark:text-white transition-all"
                    />
                  </div>

                  {/* Live Uniqueness Feedback */}
                  {checkingUsername ? (
                    <p className="text-[11px] text-slate-500 flex items-center gap-1.5 pt-0.5">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      جاري التحقق من توفر اسم المستخدم...
                    </p>
                  ) : usernameStatus &&
                    usernameStatus.checkedFor ===
                      username.trim().replace(/^@+/, '').toLowerCase() ? (
                    <p
                      className={`text-[11px] font-semibold flex items-center gap-1.5 pt-0.5 ${
                        usernameStatus.available
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {usernameStatus.available ? (
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>{usernameStatus.message}</span>
                    </p>
                  ) : (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      حروف إنجليزية وأرقام أو (_) أو (.) فقط، ٣ أحرف على الأقل.
                    </p>
                  )}
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={
                    registerLoading ||
                    (usernameStatus !== null &&
                      usernameStatus.checkedFor ===
                        username.trim().replace(/^@+/, '').toLowerCase() &&
                      !usernameStatus.available)
                  }
                  className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-l from-emerald-700 to-emerald-800 hover:from-emerald-800 hover:to-emerald-900 text-white font-bold text-sm sm:text-base shadow-lg shadow-emerald-900/25 flex items-center justify-center gap-2 transition-all active:scale-[0.99] disabled:opacity-60"
                >
                  {registerLoading ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>جاري إنشاء الحساب...</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-5 h-5 text-amber-300" />
                      <span>إنشاء الحساب</span>
                    </>
                  )}
                </button>

                <p className="text-[11px] text-center text-slate-500 dark:text-slate-400 leading-relaxed pt-1">
                  لا يتطلب بريد إلكتروني أو رقم هاتف أو كلمة مرور — يتم حفظ جلستك تلقائياً على هذا الجهاز.
                </p>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
