import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  Film,
  Heart,
  Image as ImageIcon,
  Loader2,
  MessageCircle,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  createNoorVideoDoc,
  deleteNoorVideoCompletely,
  NoorVideo,
  NoorVideoStatus,
  reorderNoorVideosBatch,
  updateNoorVideoDoc,
  uploadNoorMedia,
} from '../../services/noorService';
import { toArabicDigits } from '../../utils/prayerTimes';

interface NoorAdminPanelProps {
  isAdmin: boolean;
  videos: NoorVideo[];
  availableMediaFiles?: Set<string> | null;
  onOpenCommentsModeration: (video: NoorVideo) => void;
  onPreviewVideo: (videoId: string) => void;
}

export const NoorAdminPanel: React.FC<NoorAdminPanelProps> = ({
  isAdmin,
  videos,
  availableMediaFiles = null,
  onOpenCommentsModeration,
  onPreviewVideo,
}) => {
  // Upload New Video Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<NoorVideoStatus>('published');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [videoDuration, setVideoDuration] = useState<number>(0);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string>('');
  const [uploading, setUploading] = useState<boolean>(false);
  const [uploadPercent, setUploadPercent] = useState<number>(0);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Edit Video Modal State
  const [editingVideo, setEditingVideo] = useState<NoorVideo | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editStatus, setEditStatus] = useState<NoorVideoStatus>('published');
  const [editCoverFile, setEditCoverFile] = useState<File | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete Confirmation Modal State
  const [deletingTarget, setDeletingTarget] = useState<NoorVideo | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  // Hard guard: never render management tools if caller is not verified admin
  if (!isAdmin) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 border border-rose-200 dark:border-rose-900/50 text-center max-w-md mx-auto space-y-3">
        <AlertCircle className="w-10 h-10 text-rose-600 mx-auto" />
        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
          وصول مقيّد بالمسؤول
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          هذه اللوحة مخصصة لمدير التطبيق المصرح له فقط.
        </p>
      </div>
    );
  }

  const totalViews = videos.reduce((acc, v) => acc + v.viewsCount, 0);
  const totalLikes = videos.reduce((acc, v) => acc + v.likesCount, 0);
  const totalComments = videos.reduce((acc, v) => acc + v.commentsCount, 0);
  const publishedCount = videos.filter((v) => v.status === 'published').length;

  const isMissingLocalFile = (_v: NoorVideo): boolean => {
    return false;
  };

  const brokenOldVideos = videos.filter(isMissingLocalFile);
  const [cleaningBroken, setCleaningBroken] = useState(false);

  const handleCleanupBrokenOldVideos = async () => {
    if (brokenOldVideos.length === 0) return;
    setCleaningBroken(true);
    setFeedback(null);
    try {
      for (const vid of brokenOldVideos) {
        await deleteNoorVideoCompletely(vid);
      }
      setFeedback({
        type: 'success',
        text: `تم حذف ${toArabicDigits(brokenOldVideos.length)} مقطع قديم غير متوفر بنجاح ✓`,
      });
    } catch {
      setFeedback({
        type: 'error',
        text: 'تعذر حذف بعض المقاطع القديمة، يرجى المحاولة مرة أخرى',
      });
    } finally {
      setCleaningBroken(false);
    }
  };

  const handleSelectVideoFile = (file: File | null) => {
    setVideoFile(file);
    setVideoDuration(0);
    if (!file) return;

    const url = URL.createObjectURL(file);
    const probe = document.createElement('video');
    probe.preload = 'metadata';
    probe.src = url;
    probe.onloadedmetadata = () => {
      if (Number.isFinite(probe.duration)) {
        setVideoDuration(Math.round(probe.duration));
      }
      URL.revokeObjectURL(url);
    };
    probe.onerror = () => {
      URL.revokeObjectURL(url);
    };
  };

  const handleSelectCoverFile = (file: File | null) => {
    if (coverPreviewUrl) URL.revokeObjectURL(coverPreviewUrl);
    setCoverFile(file);
    setCoverPreviewUrl(file ? URL.createObjectURL(file) : '');
  };

  const handlePublishVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!videoFile) {
      setFeedback({ type: 'error', text: 'يرجى اختيار ملف الفيديو من جهازك أولاً' });
      return;
    }
    if (title.trim().length < 2) {
      setFeedback({ type: 'error', text: 'يرجى كتابة اسم واضح للفيديو (حرفان على الأقل)' });
      return;
    }

    setUploading(true);
    setUploadPercent(0);
    try {
      const uploaded = await uploadNoorMedia(videoFile, coverFile, (pct) => {
        setUploadPercent(pct);
      });

      const nextOrderIndex = 0;

      await createNoorVideoDoc({
        title: title.trim(),
        description: description.trim(),
        videoUrl: uploaded.videoUrl,
        coverUrl: uploaded.coverUrl,
        storageFile: uploaded.videoFile,
        coverFile: uploaded.coverFile,
        orderIndex: nextOrderIndex,
        status,
        durationSeconds: videoDuration,
      });

      // Reset form cleanly
      setTitle('');
      setDescription('');
      setStatus('published');
      setVideoFile(null);
      setVideoDuration(0);
      handleSelectCoverFile(null);
      if (videoInputRef.current) videoInputRef.current.value = '';
      if (coverInputRef.current) coverInputRef.current.value = '';

      setFeedback({
        type: 'success',
        text: 'تم رفع الفيديو وحفظه في قاعدة البيانات بنجاح ✓',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'حدث خطأ أثناء رفع الفيديو',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleToggleVisibility = async (video: NoorVideo) => {
    setBusyId(video.id);
    setFeedback(null);
    try {
      const nextStatus: NoorVideoStatus = video.status === 'published' ? 'hidden' : 'published';
      await updateNoorVideoDoc(video.id, { status: nextStatus });
    } catch {
      setFeedback({ type: 'error', text: 'تعذر تغيير حالة ظهور الفيديو' });
    } finally {
      setBusyId(null);
    }
  };

  const handleMoveVideo = async (index: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= videos.length) return;

    const reordered = [...videos];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);

    setBusyId(moved.id);
    try {
      await reorderNoorVideosBatch(reordered.map((v) => v.id));
    } catch {
      setFeedback({ type: 'error', text: 'تعذر حفظ ترتيب الفيديوهات' });
    } finally {
      setBusyId(null);
    }
  };

  const openEditModal = (video: NoorVideo) => {
    setEditingVideo(video);
    setEditTitle(video.title);
    setEditDescription(video.description);
    setEditStatus(video.status);
    setEditCoverFile(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVideo) return;
    if (editTitle.trim().length < 2) {
      setFeedback({ type: 'error', text: 'يرجى كتابة اسم صالح للفيديو' });
      return;
    }

    setSavingEdit(true);
    setFeedback(null);
    try {
      let newCoverUrl = editingVideo.coverUrl;
      let newCoverFile = editingVideo.coverFile;

      if (editCoverFile) {
        const uploaded = await uploadNoorMedia(null, editCoverFile, () => {});
        newCoverUrl = uploaded.coverUrl;
        newCoverFile = uploaded.coverFile;
      }

      await updateNoorVideoDoc(editingVideo.id, {
        title: editTitle.trim(),
        description: editDescription.trim(),
        status: editStatus,
        coverUrl: newCoverUrl,
        coverFile: newCoverFile,
      });

      setEditingVideo(null);
      setFeedback({ type: 'success', text: 'تم تحديث بيانات الفيديو بنجاح' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذر تعديل الفيديو',
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const confirmDeleteVideo = async () => {
    if (!deletingTarget) return;
    setIsDeleting(true);
    setFeedback(null);
    try {
      await deleteNoorVideoCompletely(deletingTarget);
      setDeletingTarget(null);
      setFeedback({ type: 'success', text: 'تم حذف الفيديو وملفاته نهائياً' });
    } catch {
      setFeedback({ type: 'error', text: 'تعذر حذف الفيديو' });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6 pb-28 max-w-5xl mx-auto">
      {/* Admin Header Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-900 text-white p-6 shadow-xl border border-amber-400/30 relative overflow-hidden">
        <div className="absolute inset-0 bg-islamic-pattern opacity-15 pointer-events-none" />
        <div className="relative z-10 flex items-center justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2 text-amber-300 text-xs font-bold mb-1">
              <ShieldCheck className="w-4 h-4" />
              <span>لوحة تحكم المسؤول — قسم نور</span>
            </div>
            <h2 className="text-2xl font-extrabold font-cairo">إدارة الفيديوهات الإسلامية</h2>
            <p className="text-xs text-emerald-100/85 mt-1">
              رفع ونشر المقاطع، تعديل البيانات، التحكم في الظهور، الترتيب، ومراجعة التفاعلات والتعليقات
            </p>
          </div>
        </div>
      </div>

      {/* Analytics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-sm">
          <span className="text-xs text-slate-500 dark:text-slate-400 block">إجمالي المقاطع</span>
          <span className="text-2xl font-extrabold text-emerald-800 dark:text-emerald-300 tabular-nums mt-1 block">
            {toArabicDigits(videos.length)}
          </span>
          <span className="text-[11px] text-emerald-600 dark:text-emerald-400">
            منشور: {toArabicDigits(publishedCount)}
          </span>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-sm">
          <span className="text-xs text-slate-500 dark:text-slate-400 block">المشاهدات</span>
          <span className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 tabular-nums mt-1 block">
            {toArabicDigits(totalViews)}
          </span>
          <span className="text-[11px] text-slate-400">مشاهدة حقيقية</span>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-sm">
          <span className="text-xs text-slate-500 dark:text-slate-400 block">الإعجابات</span>
          <span className="text-2xl font-extrabold text-rose-600 dark:text-rose-400 tabular-nums mt-1 block">
            {toArabicDigits(totalLikes)}
          </span>
          <span className="text-[11px] text-slate-400">تفاعل مستخدمين</span>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-sm">
          <span className="text-xs text-slate-500 dark:text-slate-400 block">التعليقات</span>
          <span className="text-2xl font-extrabold text-amber-600 dark:text-amber-400 tabular-nums mt-1 block">
            {toArabicDigits(totalComments)}
          </span>
          <span className="text-[11px] text-slate-400">خاضعة للإشراف</span>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-4 rounded-2xl border text-xs sm:text-sm font-bold flex items-center gap-2.5 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Upload & Publish New Video Form */}
      <form
        onSubmit={handlePublishVideo}
        className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-emerald-100 dark:border-slate-800 shadow-sm space-y-4"
      >
        <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
          <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
            <Plus className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 font-cairo">
              رفع ونشر فيديو جديد
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              اختر مقطع الفيديو من جهازك وأضف بياناته وغلافه
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Select Video File */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
              ملف الفيديو (MP4 / WebM / MOV) *
            </label>
            <input
              ref={videoInputRef}
              type="file"
              accept="video/mp4,video/webm,video/quicktime,video/x-m4v"
              onChange={(e) => handleSelectVideoFile(e.target.files?.[0] || null)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => videoInputRef.current?.click()}
              className="w-full min-h-[56px] px-4 py-3 rounded-2xl border-2 border-dashed border-emerald-300 dark:border-emerald-800 hover:border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20 text-right flex items-center justify-between gap-3 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Film className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100 block truncate">
                    {videoFile ? videoFile.name : 'اضغط لاختيار فيديو من الجهاز'}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {videoFile
                      ? `${(videoFile.size / (1024 * 1024)).toFixed(1)} MB${
                          videoDuration > 0 ? ` · ${toArabicDigits(videoDuration)} ثانية` : ''
                        }`
                      : 'الحد الأقصى ١٥٠ ميجابايت'}
                  </span>
                </div>
              </div>
              <Upload className="w-4 h-4 text-emerald-600 shrink-0" />
            </button>
          </div>

          {/* Select Cover Image */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
              صورة الغلاف (اختياري)
            </label>
            <input
              ref={coverInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => handleSelectCoverFile(e.target.files?.[0] || null)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => coverInputRef.current?.click()}
              className="w-full min-h-[56px] px-4 py-3 rounded-2xl border-2 border-dashed border-amber-300 dark:border-amber-800/70 hover:border-amber-500 bg-amber-50/30 dark:bg-amber-950/20 text-right flex items-center justify-between gap-3 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                {coverPreviewUrl ? (
                  <img
                    src={coverPreviewUrl}
                    alt="معاينة الغلاف"
                    className="w-10 h-10 rounded-lg object-cover shrink-0 border border-amber-300"
                  />
                ) : (
                  <ImageIcon className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
                )}
                <div className="min-w-0">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100 block truncate">
                    {coverFile ? coverFile.name : 'اختر صورة غلاف للفيديو'}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    JPG / PNG / WebP
                  </span>
                </div>
              </div>
              <Upload className="w-4 h-4 text-amber-600 shrink-0" />
            </button>
          </div>
        </div>

        {/* Title & Status */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2 space-y-1.5">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
              اسم الفيديو *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              placeholder="مثال: تلاوة خاشعة من سورة الرحمن"
              className="w-full h-11 px-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-emerald-600"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
              حالة النشر
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as NoorVideoStatus)}
              className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-emerald-600"
            >
              <option value="published">منشور للجميع</option>
              <option value="hidden">مخفي (مسودة)</option>
            </select>
          </div>
        </div>

        {/* Description */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
            وصف الفيديو
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={800}
            rows={3}
            placeholder="أضف وصفاً مختصراً أو حكمة أو آية مرتبطة بالمقطع..."
            className="w-full p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-emerald-600 resize-none"
          />
        </div>

        {/* Upload Progress */}
        {uploading && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold text-emerald-700 dark:text-emerald-300">
              <span>جارٍ رفع الفيديو وحفظه...</span>
              <span className="tabular-nums">{toArabicDigits(uploadPercent)}%</span>
            </div>
            <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-600 to-amber-500 transition-all duration-200"
                style={{ width: `${uploadPercent}%` }}
              />
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={uploading}
          className="w-full sm:w-auto px-8 h-12 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 transition-colors"
        >
          {uploading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>جارٍ النشر...</span>
            </>
          ) : (
            <>
              <Upload className="w-4 h-4" />
              <span>نشر الفيديو في نور</span>
            </>
          )}
        </button>
      </form>

      {/* Manage Existing Videos List */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-100 dark:border-slate-800 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 font-cairo">
              الفيديوهات المرفوعة ({toArabicDigits(videos.length)})
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              مرتبة من الأحدث إلى الأقدم
            </span>
          </div>

          {brokenOldVideos.length > 0 && (
            <button
              type="button"
              disabled={cleaningBroken}
              onClick={handleCleanupBrokenOldVideos}
              className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              {cleaningBroken ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Trash2 className="w-3.5 h-3.5" />
              )}
              <span>
                حذف المقاطع القديمة غير المتوفرة ({toArabicDigits(brokenOldVideos.length)})
              </span>
            </button>
          )}
        </div>

        {videos.length === 0 ? (
          <div className="text-center py-10 text-slate-500 dark:text-slate-400 text-xs sm:text-sm">
            لم يتم نشر أي مقاطع في قسم نور بعد. استخدم النموذج أعلاه لرفع أول فيديو.
          </div>
        ) : (
          <div className="space-y-3">
            {videos.map((video, idx) => (
              <div
                key={video.id}
                className="p-3.5 sm:p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  {/* Cover Thumbnail */}
                  <button
                    type="button"
                    onClick={() => onPreviewVideo(video.id)}
                    className="w-16 h-20 rounded-xl overflow-hidden bg-emerald-950 shrink-0 border border-slate-200 dark:border-slate-700 relative group"
                  >
                    {video.coverUrl ? (
                      <img
                        src={video.coverUrl}
                        alt={video.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-amber-400">
                        <Film className="w-6 h-6" />
                      </div>
                    )}
                  </button>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-mono text-amber-600 dark:text-amber-400 font-bold tabular-nums">
                        #{toArabicDigits(idx + 1)}
                      </span>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                        {video.title}
                      </h4>
                      <span
                        className={`text-[11px] font-bold ${
                          video.status === 'published'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        · {video.status === 'published' ? 'منشور' : 'مخفي'}
                      </span>
                      {isMissingLocalFile(video) && (
                        <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400">
                          · ملف قديم غير متوفر
                        </span>
                      )}
                    </div>

                    {video.description && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-1">
                        {video.description}
                      </p>
                    )}

                    {/* Real Stats Row */}
                    <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs text-slate-500 dark:text-slate-400 tabular-nums pt-0.5">
                      <span className="flex items-center gap-1">
                        <Eye className="w-3.5 h-3.5 text-emerald-600" />
                        {toArabicDigits(video.viewsCount)}
                      </span>
                      <span className="flex items-center gap-1">
                        <Heart className="w-3.5 h-3.5 text-rose-500" />
                        {toArabicDigits(video.likesCount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenCommentsModeration(video)}
                        className="flex items-center gap-1 hover:text-emerald-700 dark:hover:text-emerald-300 underline-offset-2 hover:underline"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-amber-500" />
                        {toArabicDigits(video.commentsCount)} تعليق
                      </button>
                    </div>
                  </div>
                </div>

                {/* Admin Actions */}
                <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                  <button
                    type="button"
                    onClick={() => handleMoveVideo(idx, 'up')}
                    disabled={idx === 0 || busyId === video.id}
                    title="تقديم للأعلى"
                    className="w-9 h-9 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 disabled:opacity-35 hover:border-emerald-500"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMoveVideo(idx, 'down')}
                    disabled={idx === videos.length - 1 || busyId === video.id}
                    title="تأخير للأسفل"
                    className="w-9 h-9 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 disabled:opacity-35 hover:border-emerald-500"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleToggleVisibility(video)}
                    disabled={busyId === video.id}
                    title={video.status === 'published' ? 'إخفاء الفيديو' : 'إظهار الفيديو'}
                    className="h-9 px-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 hover:border-amber-500"
                  >
                    {video.status === 'published' ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5 text-amber-600" />
                        <span>إخفاء</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5 text-emerald-600" />
                        <span>نشر</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditModal(video)}
                    title="تعديل البيانات"
                    className="h-9 px-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5 hover:border-emerald-500"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>تعديل</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeletingTarget(video)}
                    title="حذف الفيديو"
                    className="h-9 px-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1.5 hover:bg-rose-100"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>حذف</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Edit Metadata Modal */}
      {editingVideo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setEditingVideo(null)}
        >
          <form
            dir="rtl"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveEdit}
            className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 font-cairo">
                تعديل بيانات الفيديو
              </h3>
              <button
                type="button"
                onClick={() => setEditingVideo(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                اسم الفيديو
              </label>
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                maxLength={120}
                required
                className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-emerald-600"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                الوصف
              </label>
              <textarea
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                maxLength={800}
                rows={3}
                className="w-full p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-emerald-600 resize-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                الحالة
              </label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as NoorVideoStatus)}
                className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 outline-none"
              >
                <option value="published">منشور</option>
                <option value="hidden">مخفي</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                تغيير صورة الغلاف (اختياري)
              </label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setEditCoverFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-slate-600 dark:text-slate-300 file:ml-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:text-emerald-700 file:font-bold"
              />
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="submit"
                disabled={savingEdit}
                className="flex-1 h-11 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {savingEdit ? <Loader2 className="w-4 h-4 animate-spin" /> : 'حفظ التعديلات'}
              </button>
              <button
                type="button"
                onClick={() => setEditingVideo(null)}
                className="h-11 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-bold"
              >
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setDeletingTarget(null)}
        >
          <div
            dir="rtl"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-rose-200 dark:border-rose-900/50 space-y-4 text-center"
          >
            <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 font-cairo">
              تأكيد حذف الفيديو
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              هل أنت متأكد من حذف «{deletingTarget.title}»؟ سيتم حذف الفيديو وتعليقاته نهائياً.
            </p>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                disabled={isDeleting}
                onClick={confirmDeleteVideo}
                className="flex-1 h-11 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
              >
                {isDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'نعم، احذف نهائياً'}
              </button>
              <button
                type="button"
                onClick={() => setDeletingTarget(null)}
                className="flex-1 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold"
              >
                تراجع
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
