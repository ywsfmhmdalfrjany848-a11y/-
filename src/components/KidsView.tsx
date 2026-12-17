import React, { useState, useEffect } from 'react';
import { Smile, CheckCircle, Star, BookOpen } from 'lucide-react';
import { toArabicDigits } from '../utils/prayerTimes';
import { loadKidsProgress, saveKidsProgress } from '../utils/storage';
import { playCompletionChime } from '../utils/audio';

export const KidsView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'wudu' | 'salah' | 'azkar' | 'stories'>('wudu');
  const [completedIds, setCompletedIds] = useState<string[]>(loadKidsProgress);

  useEffect(() => {
    saveKidsProgress(completedIds);
  }, [completedIds]);

  const toggleItemCompleted = (id: string) => {
    setCompletedIds((prev) => {
      const exists = prev.includes(id);
      if (!exists) playCompletionChime();
      return exists ? prev.filter((item) => item !== id) : [...prev, id];
    });
  };

  const wuduSteps = [
    { id: 'kw1', title: 'النية وبسم الله', desc: 'أقول في قلبي أنوي الوضوء، وأقول بلساني: بسم الله.' },
    { id: 'kw2', title: 'غسل الكفين ٣ مرات', desc: 'أغسل كفيّ الجميلتين ثلاث مرات بالماء النظيف.' },
    { id: 'kw3', title: 'المضمضة والاستنشاق ٣ مرات', desc: 'أتمضمض بالماء، واستنشق بأنفي برفق.' },
    { id: 'kw4', title: 'غسل الوجه ٣ مرات', desc: 'أغسل وجهي المشرق كاملاً بالماء.' },
    { id: 'kw5', title: 'غسل اليدين للمرفقين', desc: 'أغسل يدي اليمنى ثم اليسرى حتى المرفق ٣ مرات.' },
    { id: 'kw6', title: 'مسح الرأس والأذنين', desc: 'أمسح شعري مرة واحدة بيدي المبللتين، ثم أمسح أذني.' },
    { id: 'kw7', title: 'غسل القدمين للكعبين', desc: 'أغسل رجلي اليمنى ثم اليسرى للكعبين ٣ مرات، وأقول: أشهد أن لا إله إلا الله وأن محمداً رسول الله!' },
  ];

  const salahSteps = [
    {
      id: 'ks1',
      title: '١. النية والقيام وتكبيرة الإحرام',
      desc: 'أقف مستقبلاً القبلة بخشوع، وأرفع يدي حذو منكبي قائلاً: «الله أكبر»، ثم أضع يدي اليمنى على اليسرى فوق صدري وأقرأ سورة الفاتحة وسورة قصيرة.',
      bg: 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-100 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300',
    },
    {
      id: 'ks2',
      title: '٢. الركوع بهدوء وخشوع',
      desc: 'أكبر وأركع واضعاً كفيّ على ركبتي مستوياً وأقول: «سبحان ربي العظيم» ثلاث مرات، ثم أرفع قائلاً: «سمع الله لمن حمده، ربنا ولك الحمد».',
      bg: 'bg-amber-50 dark:bg-amber-950/40 border-amber-100 dark:border-amber-800 text-amber-800 dark:text-amber-300',
    },
    {
      id: 'ks3',
      title: '٣. السجود الأقرب لله',
      desc: 'أسجد على الأرض خاشعاً وأقول: «سبحان ربي الأعلى» ثلاث مرات، وأدعو الله بكل ما أحب، ثم أجلس وأقول: «رب اغفر لي» ثم أسجد مرة ثانية.',
      bg: 'bg-teal-50 dark:bg-teal-950/40 border-teal-100 dark:border-teal-800 text-teal-800 dark:text-teal-300',
    },
    {
      id: 'ks4',
      title: '٤. الجلسة وقراءة التشهد',
      desc: 'أجلس مطمئناً وأقرأ التحيات: «التحيات لله والصلوات والطيبات، السلام عليك أيها النبي ورحمة الله وبركاته... أشهد أن لا إله إلا الله وأشهد أن محمداً عبده ورسوله» وأصلي على النبي ﷺ.',
      bg: 'bg-sky-50 dark:bg-sky-950/40 border-sky-100 dark:border-sky-800 text-sky-800 dark:text-sky-300',
    },
    {
      id: 'ks5',
      title: '٥. التسليم وختام الصلاة',
      desc: 'ألتفت برأسي يميناً قائلاً: «السلام عليكم ورحمة الله»، ثم يساراً قائلاً: «السلام عليكم ورحمة الله»، وأقول أستغفر الله ثلاثاً.',
      bg: 'bg-rose-50 dark:bg-rose-950/40 border-rose-100 dark:border-rose-800 text-rose-800 dark:text-rose-300',
    },
  ];

  const rakaatGuide = [
    { name: 'الفجر', count: '٢ ركعتان' },
    { name: 'الظهر', count: '٤ ركعات' },
    { name: 'العصر', count: '٤ ركعات' },
    { name: 'المغرب', count: '٣ ركعات' },
    { name: 'العشاء', count: '٤ ركعات' },
  ];

  const kidsAzkar = [
    { id: 'ka1', title: 'دعاء قبل الأكل', text: 'بِسْمِ اللَّهِ', virtue: 'يبارك الله في طعامك ويبعد عنك الشيطان' },
    { id: 'ka2', title: 'دعاء بعد الفراغ من الطعام', text: 'الْحَمْدُ لِلَّهِ الَّذِي أَطْعَمَنَا وَسَقَانَا وَجَعَلَنَا مُسْلِمِينَ', virtue: 'شكر نعم الله الجميلة' },
    { id: 'ka3', title: 'دعاء عند النوم', text: 'بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا', virtue: 'تنام في رعاية الله وحفظ ملائكته' },
    { id: 'ka4', title: 'دعاء الاستيقاظ من النوم', text: 'الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ', virtue: 'بدء اليوم بالحمد والنشاط' },
    { id: 'ka5', title: 'دعاء الخروج من البيت', text: 'بِسْمِ اللَّهِ، تَوَكَّلْتُ عَلَى اللَّهِ، وَلَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ', virtue: 'يحفظك الله في طريقك إلى المدرسة أو المسجد' },
    { id: 'ka6', title: 'دعاء الركوب (السيارة أو الحافلة)', text: 'سُبْحَانَ الَّذِي سَخَّرَ لَنَا هَٰذَا وَمَا كُنَّا لَهُ مُقْرِنِينَ', virtue: 'شكر الله على نعمة المواصلات والسلامة' },
    { id: 'ka7', title: 'دعاء عند دخول المسجد', text: 'اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ', virtue: 'التأدب عند دخول بيت الله' },
    { id: 'ka8', title: 'دعاء لوالديّ الحبيبين', text: 'رَبِّ ارْحَمْهُمَا كَمَا رَبَّيَانِي صَغِيرًا', virtue: 'أجمل هدية تقدمها لأمك وأبيك كل يوم' },
  ];

  const kidsStories = [
    {
      id: 'kst1',
      title: 'قصة الصادق الأمين محمد ﷺ في طفولته',
      badge: 'الصدق والأمانة',
      story: 'نشأ نبينا محمد ﷺ منذ صغره محباً للصدق والأمانة ومساعدة الضعفاء. كان يرعى الغنم في طفولته ويتأمل في خلق الله، ولم يكذب قط في حياته حتى لقبه أهل مكة جميعاً بالصادق الأمين، فكانوا يتركون عنده أماناتهم الثمينة وهم مطمئنون.',
      lesson: 'المسلم الصغير يصدق دائماً في كلامه، ويحافظ على أمانة أصدقائه وإخوته.',
    },
    {
      id: 'kst2',
      title: 'قصة نبي الله يونس عليه السلام والحوت',
      badge: 'الدعاء والصبر',
      story: 'عندما ركب نبي الله يونس عليه السلام السفينة ووقع في البحر، ابتلعه حوت عظيم بأمر الله فلم يؤذه! وفي ظلمات البحر وبطن الحوت تذكر يونس عليه السلام ربه وسبّحه بصدق قائلاً: «لا إله إلا أنت سبحانك إني كنت من الظالمين»، فاستجاب الله له وأمر الحوت أن يخرجه سالماً إلى الشاطئ.',
      lesson: 'مهما واجهتنا صعوبة أو خوف، نلجأ إلى الله بالدعاء والاستغفار فالله قريب يسمعنا.',
    },
    {
      id: 'kst3',
      title: 'قصة نملة سليمان عليه السلام',
      badge: 'التعاون وحب الخير للجميع',
      story: 'بينما كان نبي الله سليمان عليه السلام يسير بجيشه، رأت نملة صغيرة الجيش قادماً، فخافت على أخواتها النملات، فنادت بصوتها لتحذرهن وتقول: «يا أيها النمل ادخلوا مساكنكم لا يحطمنكم سليمان وجنوده وهم لا يشعرون»، ففهم سليمان لغتها وابتسم وشكر الله وحمى النمل.',
      lesson: 'نحرص على حماية المخلوقات الضعيفة، ونتعاون مع من حولنا لننفعهم ونحميهم.',
    },
    {
      id: 'kst4',
      title: 'قصة أصحاب الفيل وحماية الكعبة المشرفة',
      badge: 'قدرة الله وحفظه لبيته',
      story: 'حاول أبرهة الأشرم أن يهدم الكعبة المشرفة بجيش كبير تتقدمه الفيلة، لكن الله سبحانه وتعالى دافع عن بيته الحرام؛ فأرسل طيوراً صغيرة تحمل حجارة من سجيل أبطلت مكرهم وحفظ الله الكعبة المشرفة، وفي ذلك العام المبارك ولد نبينا محمد ﷺ.',
      lesson: 'الله يحفظ دينه وأولياءه، والقوة الحقيقية هي التوكل على الله وحده.',
    },
  ];

  return (
    <div className="space-y-6 pb-28">
      {/* Top Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-amber-600 via-orange-600 to-emerald-900 text-white p-6 shadow-xl relative overflow-hidden text-center">
        <div className="absolute inset-0 bg-islamic-pattern opacity-15 pointer-events-none" />
        <div className="relative z-10">
          <div className="w-14 h-14 rounded-full bg-white/20 flex items-center justify-center mx-auto mb-2 text-amber-200">
            <Smile className="w-8 h-8" />
          </div>
          <span className="text-xs text-amber-200 font-semibold tracking-wider">
            براعم الإيمان
          </span>
          <h2 className="text-2xl font-bold font-cairo mt-1">
            قسم الأطفال والأحباء الصغار
          </h2>
          <p className="text-xs text-amber-100/90 mt-1">
            تعلم الوضوء والصلاة والأذكار والقصص الهادفة بطريقة سهلة وممتعة
          </p>
          <div className="inline-flex items-center gap-1.5 mt-3 px-3.5 py-1 rounded-full bg-white/20 text-xs font-extrabold text-amber-200">
            <Star className="w-3.5 h-3.5 fill-current text-amber-300" />
            <span>نجوم الإنجاز: {toArabicDigits(completedIds.length)} نجمة</span>
          </div>
        </div>
      </div>

      {/* Tabs (All 4 tabs complete!) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1.5 bg-slate-100 dark:bg-slate-900 rounded-2xl">
        {[
          { id: 'wudu' as const, label: 'كيف أتوضأ؟ 💧' },
          { id: 'salah' as const, label: 'كيف أصلي؟ 🕌' },
          { id: 'azkar' as const, label: 'أذكار الصغار 🌸' },
          { id: 'stories' as const, label: 'قصص الصغار 📖' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`min-w-0 py-2.5 px-2 text-[11px] sm:text-xs font-bold rounded-xl transition-all truncate ${
              activeTab === tab.id
                ? 'bg-white dark:bg-slate-800 text-amber-600 dark:text-amber-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Wudu Tab */}
      {activeTab === 'wudu' && (
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 px-1">
            خطوات الوضوء خطوة بخطوة للبراعم (اضغط لإضافة نجمة إنجاز):
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {wuduSteps.map((step, idx) => {
              const done = completedIds.includes(step.id);
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => toggleItemCompleted(step.id)}
                  className={`p-4 rounded-3xl border shadow-sm flex items-start gap-3 text-right transition-all ${
                    done
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-400'
                      : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800 hover:border-amber-300'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-2xl font-bold flex items-center justify-center shrink-0 ${
                      done
                        ? 'bg-emerald-600 text-white'
                        : 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {done ? <CheckCircle className="w-5 h-5" /> : toArabicDigits(idx + 1)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {step.title}
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                      {step.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Salah Tab */}
      {activeTab === 'salah' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-100 dark:border-slate-800 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 font-cairo">
              الصلاة صلة حب بيننا وبين ربنا الرحمن
            </h3>

            <div className="space-y-3 text-xs sm:text-sm leading-relaxed">
              {salahSteps.map((step) => {
                const done = completedIds.includes(step.id);
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => toggleItemCompleted(step.id)}
                    className={`w-full text-right p-4 rounded-2xl border transition-all ${step.bg} ${
                      done ? 'ring-2 ring-emerald-500' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <strong className="block">{step.title}:</strong>
                      <Star
                        className={`w-4 h-4 shrink-0 ${
                          done ? 'text-amber-500 fill-current' : 'text-slate-400'
                        }`}
                      />
                    </div>
                    <p className="text-slate-700 dark:text-slate-200">{step.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-100 dark:border-slate-800 shadow-sm space-y-3">
            <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              كم ركعة نصلي في اليوم؟
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {rakaatGuide.map((item) => (
                <div
                  key={item.name}
                  className="p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900/50 text-center"
                >
                  <div className="text-xs font-extrabold text-emerald-900 dark:text-emerald-200">
                    {item.name}
                  </div>
                  <div className="text-xs font-bold text-amber-700 dark:text-amber-300 mt-1">
                    {item.count}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Azkar Tab */}
      {activeTab === 'azkar' && (
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 px-1">
            أذكار اليوم السهلة والمباركة (اضغط عند الحفظ):
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {kidsAzkar.map((k) => {
              const done = completedIds.includes(k.id);
              return (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => toggleItemCompleted(k.id)}
                  className={`p-5 rounded-3xl border shadow-sm space-y-2 text-center transition-all ${
                    done
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-400'
                      : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
                      {k.title}
                    </span>
                    <Star
                      className={`w-4 h-4 ${
                        done ? 'text-amber-500 fill-current' : 'text-slate-300'
                      }`}
                    />
                  </div>
                  <p className="font-quran text-lg font-bold text-emerald-950 dark:text-emerald-100 leading-relaxed">
                    «{k.text}»
                  </p>
                  <span className="text-xs text-slate-500 dark:text-slate-400 block">
                    {k.virtue}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Stories Tab (Newly Completed!) */}
      {activeTab === 'stories' && (
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 px-1">
            قصص إيمانية ممتعة ودروس مستفادة:
          </h3>
          {kidsStories.map((st) => {
            const done = completedIds.includes(st.id);
            return (
              <div
                key={st.id}
                className={`p-5 rounded-3xl border shadow-sm space-y-3 bg-white dark:bg-slate-900 ${
                  done
                    ? 'border-emerald-400 bg-emerald-50/20 dark:bg-emerald-950/20'
                    : 'border-slate-100 dark:border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 px-3 py-1 rounded-full">
                    <BookOpen className="w-3.5 h-3.5" />
                    {st.badge}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleItemCompleted(st.id)}
                    className={`px-3 py-1 rounded-xl text-xs font-bold flex items-center gap-1 transition-all ${
                      done
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <Star className={`w-3.5 h-3.5 ${done ? 'fill-current' : ''}`} />
                    <span>{done ? 'تمت القراءة ★' : 'أنهيت القصة'}</span>
                  </button>
                </div>

                <h4 className="text-base font-extrabold text-slate-900 dark:text-white font-cairo">
                  {st.title}
                </h4>

                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {st.story}
                </p>

                <div className="p-3 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900/50 text-xs text-emerald-900 dark:text-emerald-200 font-semibold">
                  <strong>الدرس الجميل:</strong> {st.lesson}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
