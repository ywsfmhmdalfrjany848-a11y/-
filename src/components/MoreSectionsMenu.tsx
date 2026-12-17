import React from 'react';
import {
  Clock,
  Compass,
  BookOpen,
  Headphones,
  Radio,
  Sparkles,
  Heart,
  HelpCircle,
  Award,
  Smile,
  Settings,
  Info,
  Calendar,
  Bookmark,
  ChevronLeft,
  Film,
} from 'lucide-react';
import { toArabicDigits } from '../utils/prayerTimes';

interface MoreSectionsMenuProps {
  onSelectSection: (sectionId: string) => void;
}

export const MoreSectionsMenu: React.FC<MoreSectionsMenuProps> = ({ onSelectSection }) => {
  const sections = [
    { id: 'build_jannah', order: 1, title: 'ابني جنتك (غرس الحسنات)', subtitle: 'كل صلاة وذكر وقرآن يزرع شجرة ويبني قصراً في جنتك بدون نت', icon: Sparkles, badge: '🌳' },
    { id: 'memorize_quran', order: 2, title: 'مصحفي بيحفظني (تسميع بالصوت)', subtitle: 'اقرأ والبرنامج يسمعك ويصحح لك الآيات خطوة بخطوة', icon: BookOpen, badge: '🎙️' },
    { id: 'noor', order: 3, title: 'نور (فيديوهات دينية من يوتيوب)', subtitle: 'مقاطع وشورتس مختارة لكبار القراء والدعاة', icon: Film, badge: '🎬' },
    { id: 'noor_saved', order: 4, title: 'المفضلة (من قسم نور)', subtitle: 'جميع الفيديوهات التي حفظتها بالقلب للرجوع إليها', icon: Bookmark, badge: '❤️' },
    { id: 'prayer', order: 5, title: 'الصلاة ومواقيتها', subtitle: 'جدول الأوقات، الأذان وصفة الصلاة', icon: Clock, badge: '🕌' },
    { id: 'qibla', order: 6, title: 'اتجاه القبلة', subtitle: 'بوصلة الكعبة المشرفة وتحديد الدرجة', icon: Compass, badge: '🧭' },
    { id: 'quran', order: 7, title: 'المصحف الشريف', subtitle: 'تصفح السور، الختمة، التنزيل والتفسير', icon: BookOpen, badge: '📖' },
    { id: 'recitations', order: 8, title: 'القرآن الكريم والتلاوات', subtitle: 'مشغل تلاوات خاشعة لمشاهير القراء', icon: Headphones, badge: '🎧' },
    { id: 'radio', order: 9, title: 'إذاعة القرآن الكريم', subtitle: 'بث حي ومباشر لإذاعات القرآن العالمية', icon: Radio, badge: '📻' },
    { id: 'azkar', order: 10, title: 'الأذكار والأدعية', subtitle: 'أذكار الصباح، المساء، النوم، الصلاة والسفر', icon: Bookmark, badge: '🌿' },
    { id: 'tasbeeh', order: 11, title: 'السبحة الإلكترونية والمتجر', subtitle: 'سبحة الحبل التفاعلية وأكثر من ١٠٠ سبحة بالمتجر', icon: Sparkles, badge: '📿' },
    { id: 'salawat', order: 12, title: 'الصلاة على النبي ﷺ', subtitle: 'عداد مخصص، صيغ مأثورة وأجر عظيم', icon: Heart, badge: '❤️' },
    { id: 'fiqh', order: 13, title: 'الفقه الإسلامي', subtitle: 'مكتبة تعليمية ميسرة لأحكام العبادات', icon: BookOpen, badge: '📚' },
    { id: 'prophets', order: 14, title: 'قصص الأنبياء', subtitle: 'سير الأنبياء، فصول القصص والعبر المستفادة', icon: Award, badge: '📜' },
    { id: 'hadith', order: 15, title: 'الأحاديث النبوية', subtitle: 'الأربعون النووية، وصايا الرسول ﷺ والأحاديث الصحيحة', icon: BookOpen, badge: '📖' },
    { id: 'quizzes', order: 16, title: 'الاختبارات الدينية', subtitle: 'مسابقات ثقافية هادفة ونظام نقاط', icon: HelpCircle, badge: '🧠' },
    { id: 'quran_test', order: 17, title: 'اختبار حفظ القرآن', subtitle: 'أكمل الآية والآية التالية لتثبيت الحفظ', icon: Award, badge: '📝' },
    { id: 'asma', order: 18, title: 'أسماء الله الحسنى', subtitle: '٩٩ اسماً مع الشرح الوافي والأدلة', icon: Sparkles, badge: '🌟' },
    { id: 'sirah', order: 19, title: 'السيرة النبوية', subtitle: 'خط زمني لمحطات حياة النبي المصطفى ﷺ', icon: Clock, badge: '🕋' },
    { id: 'calendar', order: 20, title: 'التقويم الإسلامي والأدوات', subtitle: 'المناسبات، حاسبة الزكاة وختمة القرآن', icon: Calendar, badge: '📅' },
    { id: 'kids', order: 21, title: 'قسم الأطفال', subtitle: 'تعليم الوضوء والصلاة والآداب للصغار', icon: Smile, badge: '👦' },
    { id: 'settings', order: 22, title: 'الإعدادات', subtitle: 'المظهر، المدينة، الخطوط والتنبيهات', icon: Settings, badge: '⚙️' },
    { id: 'about', order: 23, title: 'حول تطبيق يلا صلي', subtitle: 'معلومات التطبيق، الرؤية والمصادر', icon: Info, badge: 'ℹ️' },
  ];

  return (
    <div className="space-y-6 pb-28">
      {/* Top Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-emerald-900 via-teal-900 to-slate-900 text-white p-6 shadow-xl relative overflow-hidden">
        <div className="absolute inset-0 bg-islamic-pattern opacity-15 pointer-events-none" />
        <div className="relative z-10">
          <span className="text-xs text-amber-300 font-semibold tracking-wider">
            الدليل الشامل
          </span>
          <h2 className="text-2xl font-bold font-cairo mt-1">
            جميع أقسام وخدمات «يلا صلي»
          </h2>
          <p className="text-xs text-emerald-100/90 mt-1">
            اختر أي قسم ترغب بالانتقال إليه مباشرة
          </p>
        </div>
      </div>

      {/* Sections List */}
      <div className="space-y-2.5">
        {sections.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => onSelectSection(item.id)}
              className="w-full p-4 islamic-card hover:border-amber-400 dark:hover:border-amber-400/50 transition-all flex items-center justify-between gap-2 text-right group hover:scale-[1.01] active:scale-[0.99]"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-slate-800 text-emerald-800 dark:text-emerald-300 flex items-center justify-center text-lg shrink-0 border border-emerald-100/60 dark:border-slate-700">
                  {item.badge}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[11px] text-amber-600 dark:text-amber-400 font-mono font-bold shrink-0">
                      {toArabicDigits(item.order)}.
                    </span>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 group-hover:text-emerald-600 transition-colors truncate">
                      {item.title}
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                    {item.subtitle}
                  </p>
                </div>
              </div>

              <ChevronLeft className="w-5 h-5 text-slate-300 group-hover:text-emerald-600 group-hover:-translate-x-1 transition-all shrink-0" />
            </button>
          );
        })}
      </div>
    </div>
  );
};
