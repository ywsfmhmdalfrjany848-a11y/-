import React, { useState, useMemo } from 'react';
import { Calendar, Plus, RotateCcw } from 'lucide-react';
import { toArabicDigits } from '../utils/prayerTimes';
import { loadKhatmaPlan, saveKhatmaPlan, KhatmaPlan } from '../utils/storage';

interface ToolsCalendarViewProps {
  onDataChanged?: () => void;
}

export const ToolsCalendarView: React.FC<ToolsCalendarViewProps> = ({
  onDataChanged,
}) => {
  const [activeTab, setActiveTab] = useState<'calendar' | 'zakat' | 'khatma'>('calendar');

  // Zakat Calculator States
  const [cashAmount, setCashAmount] = useState<number>(0);
  const [goldGrams, setGoldGrams] = useState<number>(0);
  const [goldGramPrice, setGoldGramPrice] = useState<number>(3000);
  const [businessAssets, setBusinessAssets] = useState<number>(0);
  const [debtsToDeduct, setDebtsToDeduct] = useState<number>(0);

  // Khatma Plan States
  const [khatma, setKhatma] = useState<KhatmaPlan>(loadKhatmaPlan);

  const liveDates = useMemo(() => {
    const now = new Date();
    let hijri = '';
    try {
      hijri = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(now);
    } catch {
      hijri = 'التقويم الهجري';
    }
    const gregorian = new Intl.DateTimeFormat('ar-EG', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(now);
    return { hijri, gregorian };
  }, []);

  const goldNisabValue = 85 * goldGramPrice;
  const netWealth = Math.max(
    0,
    cashAmount + goldGrams * goldGramPrice + businessAssets - debtsToDeduct
  );
  const isNisabReached = netWealth >= goldNisabValue;
  const zakatDue = isNisabReached ? Math.round(netWealth * 0.025) : 0;

  // Khatma calculations
  const totalPages = 604;
  const dailyPagesNeeded = Math.ceil(totalPages / khatma.targetDays);
  const pagesPerPrayer = Math.ceil(dailyPagesNeeded / 5);
  const remainingPages = Math.max(0, totalPages - khatma.currentPage);
  const completionPercent = Math.min(100, Math.round((khatma.currentPage / totalPages) * 100));

  const handleUpdateKhatmaPage = (page: number) => {
    const clamped = Math.max(1, Math.min(totalPages, page));
    const updated = { ...khatma, currentPage: clamped };
    setKhatma(updated);
    saveKhatmaPlan(updated);
    onDataChanged?.();
  };

  const islamicEvents = [
    { title: 'رأس السنة الهجرية', date: '١ محرم', desc: 'ذكرى الهجرة النبوية الشريفة وبداية العام الهجري' },
    { title: 'يوم عاشوراء', date: '١٠ محرم', desc: 'يوم نجى الله فيه موسى وصيامه يكفر سنة ماضية' },
    { title: 'ذكرى الإسراء والمعراج', date: '٢٧ رجب', desc: 'رحلة الإسراء والمعراج وفرض الصلوات الخمس' },
    { title: 'ليلة النصف من شعبان', date: '١٥ شعبان', desc: 'ليلة مباركة يُكثر فيها المسلم من الاستغفار والطاعة' },
    { title: 'شهر رمضان المبارك', date: '١ رمضان', desc: 'شهر الصيام والقيام وتلاوة القرآن وليلة القدر' },
    { title: 'العشر الأواخر وليلة القدر', date: '٢١ - ٣٠ رمضان', desc: 'خير من ألف شهر تتنزل فيها الملائكة والروح' },
    { title: 'عيد الفطر المبارك', date: '١ شوال', desc: 'يوم الجائزة والفرح وصلة الأرحام بعد إتمام الصيام' },
    { title: 'العشر الأوائل من ذي الحجة', date: '١ - ١٠ ذو الحجة', desc: 'أفضل أيام الدنيا والعمل الصالح فيها أحب إلى الله' },
    { title: 'يوم عرفة المبارك', date: '٩ ذو الحجة', desc: 'أعظم أيام العام وصيامه يكفر سنتين ماضية ومقبلة' },
    { title: 'عيد الأضحى المبارك', date: '١٠ ذو الحجة', desc: 'يوم النحر وذبح الأضاحي وتكبير الله على ما هدانا' },
  ];

  return (
    <div className="space-y-6 pb-28">
      {/* Top Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-emerald-900 via-teal-900 to-slate-900 text-white p-6 shadow-xl relative overflow-hidden text-center">
        <div className="absolute inset-0 bg-islamic-pattern opacity-15 pointer-events-none" />
        <div className="relative z-10">
          <span className="text-xs text-amber-300 font-semibold tracking-wider">
            الأدوات والخدمات الإسلامية
          </span>
          <h2 className="text-2xl font-bold font-cairo mt-1">
            التقويم وحاسبة الزكاة وختمة القرآن
          </h2>
          <p className="text-xs text-emerald-100/90 mt-1">
            أدوات متكاملة تعينك على تنظيم عباداتك وحساب واجباتك الشرعية
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-2xl">
        <button
          type="button"
          onClick={() => setActiveTab('calendar')}
          className={`min-w-0 py-2 px-1 text-[11px] sm:text-xs font-bold rounded-xl transition-all truncate ${
            activeTab === 'calendar'
              ? 'bg-white dark:bg-slate-800 text-emerald-800 dark:text-emerald-300 shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          المناسبات الهجرية
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('zakat')}
          className={`min-w-0 py-2 px-1 text-[11px] sm:text-xs font-bold rounded-xl transition-all truncate ${
            activeTab === 'zakat'
              ? 'bg-white dark:bg-slate-800 text-emerald-800 dark:text-emerald-300 shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          حاسبة الزكاة الذكية
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('khatma')}
          className={`min-w-0 py-2 px-1 text-[11px] sm:text-xs font-bold rounded-xl transition-all truncate ${
            activeTab === 'khatma'
              ? 'bg-white dark:bg-slate-800 text-emerald-800 dark:text-emerald-300 shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          خطة ختم القرآن
        </button>
      </div>

      {/* Tab 1: Calendar & Events */}
      {activeTab === 'calendar' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-100 dark:border-slate-800 shadow-sm flex items-center justify-between gap-3 flex-wrap">
            <div className="min-w-0 flex-1 space-y-1">
              <span className="text-xs text-slate-400 block">التاريخ الهجري اليوم</span>
              <h3 className="text-lg sm:text-xl font-bold text-emerald-900 dark:text-emerald-200 font-cairo">
                {liveDates.hijri}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                الموافق: {liveDates.gregorian} ميلادياً
              </p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-slate-800 text-emerald-600 flex items-center justify-center shrink-0">
              <Calendar className="w-6 h-6" />
            </div>
          </div>

          <div className="space-y-2.5">
            <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              أهم المناسبات والأعياد الإسلامية ({toArabicDigits(islamicEvents.length)}):
            </h4>
            {islamicEvents.map((ev, idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap shadow-sm"
              >
                <div className="min-w-0 flex-1">
                  <h5 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {ev.title}
                  </h5>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {ev.desc}
                  </span>
                </div>
                <span className="shrink-0 text-xs font-bold px-3 py-1 bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 rounded-xl">
                  {ev.date}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 2: Zakat Calculator */}
      {activeTab === 'zakat' && (
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-100 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 font-cairo">
                حاسبة زكاة المال وعروض التجارة
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                النسبة الشرعية للزكاة هي ربع العشر (٢.٥٪) عند بلوغ النصاب وحولان الحول
              </p>
            </div>
            {(cashAmount > 0 || goldGrams > 0 || businessAssets > 0 || debtsToDeduct > 0) && (
              <button
                type="button"
                onClick={() => {
                  setCashAmount(0);
                  setGoldGrams(0);
                  setBusinessAssets(0);
                  setDebtsToDeduct(0);
                }}
                className="text-xs font-bold text-slate-500 hover:text-rose-600 flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>تصفير الحقول</span>
              </button>
            )}
          </div>

          <div className="space-y-3">
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                السيولة النقدية والودائع البنكية (بالعملة المحلية):
              </label>
              <input
                type="number"
                value={cashAmount || ''}
                onChange={(e) => setCashAmount(Number(e.target.value))}
                placeholder="أدخل المبلغ النقدي المتاح..."
                className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  جرامات الذهب المدخر:
                </label>
                <input
                  type="number"
                  value={goldGrams || ''}
                  onChange={(e) => setGoldGrams(Number(e.target.value))}
                  placeholder="جرام"
                  className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  سعر جرام الذهب عيار ٢٤:
                </label>
                <input
                  type="number"
                  value={goldGramPrice || ''}
                  onChange={(e) => setGoldGramPrice(Number(e.target.value))}
                  placeholder="السعر التقريبي"
                  className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                قيمة البضائع وعروض التجارة (إن وُجدت):
              </label>
              <input
                type="number"
                value={businessAssets || ''}
                onChange={(e) => setBusinessAssets(Number(e.target.value))}
                placeholder="قيمة البضاعة بسعر البيع الحالي..."
                className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                الديون المستحقة عليك حالاً (تُخصم من المال):
              </label>
              <input
                type="number"
                value={debtsToDeduct || ''}
                onChange={(e) => setDebtsToDeduct(Number(e.target.value))}
                placeholder="ديون واجبة السداد فوراً..."
                className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Result Card */}
          <div className="mt-4 p-5 rounded-2xl bg-gradient-to-br from-emerald-800 to-teal-900 text-white space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-200">
              <span>قيمة النصاب الشرعي (٨٥ جرام ذهب):</span>
              <span className="font-bold text-amber-300 tabular-nums">
                {toArabicDigits(goldNisabValue.toLocaleString())}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-200">
              <span>صافي المال الخاضع للزكاة:</span>
              <span className="font-bold tabular-nums">
                {toArabicDigits(netWealth.toLocaleString())}
              </span>
            </div>

            <div className="pt-2 border-t border-emerald-600/50 flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-bold">الزكاة الواجب إخراجها:</span>
              <span className="text-2xl font-extrabold text-amber-300 font-mono tabular-nums">
                {toArabicDigits(zakatDue.toLocaleString())}
              </span>
            </div>

            {!isNisabReached && netWealth > 0 && (
              <p className="text-[11px] text-amber-200 pt-1">
                * المال لم يبلغ النصاب الشرعي بعد، فلا تجب فيه الزكاة، ويُستحب التصدق تطوعاً.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Khatma Planner */}
      {activeTab === 'khatma' && (
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-100 dark:border-slate-800 shadow-sm space-y-5">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 font-cairo">
              خطة ختم القرآن الكريم
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              حدد المدة الزمنية المستهدفة ليحسب لك التطبيق الورد اليومي بدقة
            </p>
          </div>

          {/* Target Days selector */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
              المدة المستهدفة لختم المصحف:
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[15, 30, 45, 60].map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => {
                    const u = { ...khatma, targetDays: days };
                    setKhatma(u);
                    saveKhatmaPlan(u);
                    onDataChanged?.();
                  }}
                  className={`min-w-0 py-2 rounded-xl text-xs font-bold transition-all ${
                    khatma.targetDays === days
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {toArabicDigits(days)} يوم
                </button>
              ))}
            </div>
          </div>

          {/* Recommended Plan Output */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-800 text-center">
              <span className="text-xs text-slate-500 dark:text-slate-400 block mb-1">
                المطلوب يومياً
              </span>
              <span className="text-2xl font-bold text-emerald-800 dark:text-emerald-300 font-mono">
                {toArabicDigits(dailyPagesNeeded)}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                صفحات في اليوم
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-100 dark:border-amber-800 text-center">
              <span className="text-xs text-slate-500 dark:text-slate-400 block mb-1">
                بعد كل صلاة مكتوبة
              </span>
              <span className="text-2xl font-bold text-amber-700 dark:text-amber-300 font-mono">
                {toArabicDigits(pagesPerPrayer)}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                صفحات خفيفة
              </span>
            </div>
          </div>

          {/* Progress tracker */}
          <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
              <span className="font-bold text-slate-800 dark:text-slate-200">
                الصفحة الحالية ({toArabicDigits(completionPercent)}٪ · متبقي {toArabicDigits(remainingPages)} صفحة):
              </span>
              <span className="font-mono font-bold text-emerald-600">
                {toArabicDigits(khatma.currentPage)} / {toArabicDigits(604)}
              </span>
            </div>

            <input
              type="range"
              min="1"
              max="604"
              value={khatma.currentPage}
              onChange={(e) => handleUpdateKhatmaPage(Number(e.target.value))}
              className="w-full accent-emerald-600"
            />

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => handleUpdateKhatmaPage(khatma.currentPage + 1)}
                className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+١ صفحة</span>
              </button>
              <button
                type="button"
                onClick={() => handleUpdateKhatmaPage(khatma.currentPage + pagesPerPrayer)}
                className="px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>أتممت ورد صلاة (+{toArabicDigits(pagesPerPrayer)})</span>
              </button>
              <button
                type="button"
                onClick={() => handleUpdateKhatmaPage(1)}
                className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold flex items-center gap-1 mr-auto"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>بدء ختمة جديدة</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
