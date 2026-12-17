import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Loader2,
  MessageCircle,
  Send,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { User } from '../../services/firebase';
import { AppUser } from '../../services/accountService';
import {
  addNoorComment,
  addServerNoorComment,
  deleteNoorComment,
  deleteServerNoorComment,
  fetchServerNoorComments,
  NoorComment,
  subscribeNoorComments,
  validateCommentContent,
} from '../../services/noorService';
import { toArabicDigits } from '../../utils/prayerTimes';

const LOCAL_COMMENTS_KEY = 'yalla_salli_noor_local_comments_v1';

export function loadLocalNoorCommentsMap(): Record<string, NoorComment[]> {
  try {
    const raw = localStorage.getItem(LOCAL_COMMENTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, NoorComment[]>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveLocalNoorCommentsForVideo(videoId: string, list: NoorComment[]): void {
  try {
    const map = loadLocalNoorCommentsMap();
    map[videoId] = list.slice(0, 100);
    localStorage.setItem(LOCAL_COMMENTS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

interface NoorCommentsSheetProps {
  videoId: string | null;
  videoTitle: string;
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  appUser?: AppUser | null;
  isAdmin: boolean;
  onRequestSignIn: () => void;
  onCommentsCountChanged?: (videoId: string, newCount: number) => void;
}

function formatCommentTime(ms: number): string {
  const diffSec = Math.max(1, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'الآن';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `منذ ${toArabicDigits(diffMin)} د`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `منذ ${toArabicDigits(diffHours)} س`;
  const diffDays = Math.floor(diffHours / 24);
  return `منذ ${toArabicDigits(diffDays)} ي`;
}

export const NoorCommentsSheet: React.FC<NoorCommentsSheetProps> = ({
  videoId,
  videoTitle,
  isOpen,
  onClose,
  user,
  appUser,
  isAdmin,
  onCommentsCountChanged,
}) => {
  const [firestoreComments, setFirestoreComments] = useState<NoorComment[]>([]);
  const [serverComments, setServerComments] = useState<NoorComment[]>([]);
  const [localComments, setLocalComments] = useState<NoorComment[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [commentText, setCommentText] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !videoId) return;
    setLoading(true);
    setErrorMsg(null);
    let active = true;

    const storedMap = loadLocalNoorCommentsMap();
    setLocalComments(Array.isArray(storedMap[videoId]) ? storedMap[videoId] : []);

    fetchServerNoorComments(videoId)
      .then((list) => {
        if (!active) return;
        setServerComments(list);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    let unsubscribe = () => {};
    if (user && (!appUser || appUser.authProvider === 'google')) {
      unsubscribe = subscribeNoorComments(
        videoId,
        (list) => {
          if (!active) return;
          setFirestoreComments(list);
          setLoading(false);
        },
        () => {
          if (active) setLoading(false);
        }
      );
    }

    return () => {
      active = false;
      unsubscribe();
    };
  }, [isOpen, videoId, user, appUser]);

  if (!isOpen || !videoId) return null;

  const commentsMap = new Map<string, NoorComment>();
  [...firestoreComments, ...serverComments, ...localComments].forEach((c) => {
    commentsMap.set(c.id, c);
  });
  const comments = Array.from(commentsMap.values()).sort(
    (a, b) => b.createdAtMs - a.createdAtMs
  );

  const activeUid = appUser?.uid || user?.uid || 'local_guest';
  const isAuthenticated = Boolean(appUser || user);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const check = validateCommentContent(commentText);
    if (!check.valid) {
      setErrorMsg(check.error || 'تعليق غير صالح');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      if (isAuthenticated && user && (!appUser || appUser.authProvider === 'google')) {
        const displayLabel = appUser
          ? `${appUser.name} (@${appUser.username})`
          : undefined;
        await addNoorComment(videoId, user, check.cleanText, displayLabel);
        onCommentsCountChanged?.(videoId, comments.length + 1);
      } else if (isAuthenticated) {
        const res = await addServerNoorComment(videoId, check.cleanText);
        setServerComments((prev) => [
          res.comment,
          ...prev.filter((c) => c.id !== res.comment.id),
        ]);
        onCommentsCountChanged?.(videoId, comments.length + 1);
      } else {
        const newComment: NoorComment = {
          id: `lc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          videoId,
          authorUid: 'local_guest',
          authorName: 'مسلم في يلا صلي',
          text: check.cleanText,
          createdAtMs: Date.now(),
        };
        const updated = [newComment, ...localComments];
        setLocalComments(updated);
        saveLocalNoorCommentsForVideo(videoId, updated);
        onCommentsCountChanged?.(videoId, comments.length + 1);
      }
      setCommentText('');
    } catch (err) {
      // Fallback to local save if server call temporarily fails
      const newComment: NoorComment = {
        id: `lc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        videoId,
        authorUid: activeUid,
        authorName: appUser?.name || user?.displayName || 'مسلم في يلا صلي',
        text: check.cleanText,
        createdAtMs: Date.now(),
      };
      const updated = [newComment, ...localComments];
      setLocalComments(updated);
      saveLocalNoorCommentsForVideo(videoId, updated);
      onCommentsCountChanged?.(videoId, comments.length + 1);
      setCommentText('');
      if (err instanceof Error && err.message.includes('رابط')) {
        setErrorMsg(err.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (commentId: string) => {
    setDeletingId(commentId);
    setErrorMsg(null);
    try {
      if (commentId.startsWith('lc_')) {
        const updated = localComments.filter((c) => c.id !== commentId);
        setLocalComments(updated);
        saveLocalNoorCommentsForVideo(videoId, updated);
        onCommentsCountChanged?.(videoId, Math.max(0, comments.length - 1));
      } else if (commentId.startsWith('sc_')) {
        await deleteServerNoorComment(videoId, commentId);
        setServerComments((prev) => prev.filter((c) => c.id !== commentId));
        onCommentsCountChanged?.(videoId, Math.max(0, comments.length - 1));
      } else {
        await deleteNoorComment(videoId, commentId);
        onCommentsCountChanged?.(videoId, Math.max(0, comments.length - 1));
      }
    } catch {
      setErrorMsg('تعذر حذف التعليق');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-neutral-900 text-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-white/10 flex flex-col max-h-[82vh] overflow-hidden font-cairo"
      >
        {/* Drag handle */}
        <div className="sm:hidden w-10 h-1.5 bg-white/25 rounded-full mx-auto mt-3 mb-1 shrink-0" />

        {/* Header */}
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-emerald-400 shrink-0" />
              <h3 className="text-sm font-bold text-white truncate">
                التعليقات ({toArabicDigits(comments.length)})
              </h3>
            </div>
            <p className="text-[11px] text-white/60 truncate mt-0.5">
              {videoTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق التعليقات"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-white/75 hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Comments List */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3 min-h-[200px]">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 text-white/60 gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
              <span className="text-xs">جارٍ تحميل التعليقات...</span>
            </div>
          ) : comments.length === 0 ? (
            <div className="text-center py-12 space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center mx-auto">
                <MessageCircle className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-white">
                لا توجد تعليقات بعد
              </p>
              <p className="text-xs text-white/60">
                كن أول من يشارك بكلمة طيبة أو دعاء مبارك
              </p>
            </div>
          ) : (
            comments.map((c) => {
              const canDelete = Boolean(
                (activeUid && activeUid === c.authorUid) || isAdmin
              );
              const isAdminModerationDelete = Boolean(
                isAdmin && activeUid && activeUid !== c.authorUid
              );

              return (
                <div
                  key={c.id}
                  className="p-3.5 rounded-2xl bg-white/5 border border-white/10 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-bold text-emerald-300 truncate">
                        {c.authorName}
                      </span>
                      <span className="text-white/30" aria-hidden="true">·</span>
                      <span className="text-[11px] text-white/50 tabular-nums shrink-0">
                        {formatCommentTime(c.createdAtMs)}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-white/90 leading-relaxed break-words">
                      {c.text}
                    </p>
                  </div>

                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => handleDelete(c.id)}
                      disabled={deletingId === c.id}
                      title={isAdminModerationDelete ? 'حذف التعليق المخالف (إدارة)' : 'حذف تعليقي'}
                      className={`min-w-[36px] min-h-[36px] px-2 rounded-xl flex items-center justify-center gap-1 text-[11px] font-semibold transition-colors shrink-0 ${
                        isAdminModerationDelete
                          ? 'text-amber-300 hover:bg-amber-950/60'
                          : 'text-rose-400 hover:bg-rose-950/50'
                      }`}
                    >
                      {deletingId === c.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : isAdminModerationDelete ? (
                        <>
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">حذف</span>
                        </>
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Error banner */}
        {errorMsg && (
          <div className="mx-5 mb-2 px-3 py-2 rounded-xl bg-rose-950/70 border border-rose-800 text-rose-300 text-xs flex items-center gap-2 shrink-0">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Composer Footer */}
        <div className="p-4 border-t border-white/10 bg-neutral-950 shrink-0">
          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={commentText}
              onChange={(e) => {
                setCommentText(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              maxLength={300}
              placeholder="اكتب تعليقاً طيباً أو دعاءً (بدون روابط)..."
              className="min-w-0 flex-1 h-11 px-4 rounded-xl bg-white/10 text-white placeholder:text-white/45 text-xs sm:text-sm border border-white/10 focus:border-emerald-500 focus:bg-white/15 outline-none transition-all"
            />
            <button
              type="submit"
              disabled={submitting || !commentText.trim()}
              className="h-11 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors shrink-0"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>إرسال</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
