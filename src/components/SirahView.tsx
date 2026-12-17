import React, { useState } from 'react';
import { ChevronDown, ChevronUp, MapPin } from 'lucide-react';
import { toArabicDigits } from '../utils/prayerTimes';

export const SirahView: React.FC = () => {
  const [expandedIndex, setExpandedIndex] = useState<number | null>(0);

  const events = [
    {
      title: 'المولد النبوي الشريف والنشأة المباركة',
      year: 'عام الفيل (٥٧١ م)',
      place: 'مكة المكرمة',
      summary:
        'ولد النبي محمد ﷺ يتيماً حيث توفي والده عبد الله قبل مولده، وأرضعته حليمة السعدية في بادية بني سعد، ثم توفيت أمه آمنة بالأبواء وهو في السادسة فكفله جده عبد المطلب ثم عمه أبو طالب.',
      details:
        'أحاط الله نبيه ﷺ برعاية خاصة منذ طفولته؛ فشُرح صدره وطُهّر قلبه في بني سعد، وتعلم الفصاحة والرفق والصبر في رعي الغنم، وعُرف بين أهل مكة منذ صغره بنقاء الفطرة وترك أوثان الجاهلية.',
    },
    {
      title: 'شباب الأمانة والزواج من خديجة رضي الله عنها',
      year: 'قبل البعثة (٥٨٦ - ٥٩٦ م)',
      place: 'مكة المكرمة والشام',
      summary:
        'اشتهر النبي ﷺ بلقب «الصادق الأمين»، وشارك في حلف الفضول لنصرة المظلومين، وعمل في تجارة السيدة خديجة بنت خويلد، ثم تزوجها وهو في الخامسة والعشرين.',
      details:
        'لما رأت السيدة خديجة رضي الله عنها صدق حديثه وأمانته والبركة في تجارته مع غلامها ميسرة، رغبت في الزواج منه، كما حكّمه العرب في وضع الحجر الأسود عند تجديد الكعبة فجمع القلوب بحكمته.',
    },
    {
      title: 'نزول الوحي وبداية الرسالة في غار حراء',
      year: '٤٠ من عمره الشريف (٦١٠ م)',
      place: 'غار حراء بجبل النور',
      summary:
        'كان النبي ﷺ يتحنث في غار حراء الليالي ذوات العدد، حتى نزل عليه أمين الوحي جبريل عليه السلام بآيات «اقْرَأْ بِاسْمِ رَبِّكَ الَّذِي خَلَقَ».',
      details:
        'عاد النبي ﷺ إلى خديجة يرجف فؤاده قائلاً: «زملوني زملوني»، فطمأنته قائلة: «كلا والله ما يخزيك الله أبداً؛ إنك لتصل الرحم، وتحمل الكل، وتكسب المعدوم، وتقري الضيف، وتعين على نوائب الحق»، وبشّره ورقة بن نوفل بأنه نبي هذه الأمة.',
    },
    {
      title: 'الدعوة السرية ثم الجهر على جبل الصفا',
      year: 'السنة ١ - ٥ من البعثة',
      place: 'دار الأرقم ومكة المكرمة',
      summary:
        'بدأت الدعوة سراً ثلاث سنوات في دار الأرقم بن أبي الأرقم وأسلم السابقون الأولون، ثم جهر بها النبي ﷺ امتثالاً لأمر الله: «فَاصْدَعْ بِمَا تُؤْمَرُ».',
      details:
        'صعد النبي ﷺ على الصفا ودعا عشيرته وقريشاً إلى توحيد الله، فقابلته قريش بالسخرية والتكذيب وتعذيب المستضعفين أمثال بلال بن رباح وآل ياسر، فهاجر أوائل الصحابة إلى الحبشة عند النجاشي العادل.',
    },
    {
      title: 'حصار الشِّعب وعام الحزن',
      year: 'السنة ٧ - ١٠ من البعثة',
      place: 'شعب أبي طالب بمكة والطائف',
      summary:
        'فرضت قريش حصاراً ومقاطعة ظالمة على بني هاشم ثلاث سنوات، ثم توفي عمه أبو طالب وزوجته أم المؤمنين خديجة في عام الحزن، فخرج ﷺ إلى الطائف يدعو أهلها.',
      details:
        'رغم الأذى الشديد في الطائف دعا النبي ﷺ ربه بدعاء الخاشع الصادق: «اللهم إليك أشكو ضعف قوتي وقلة حيلتي»، ولم يقبل أن يُطبق الله الأخشبين على أهل الطائف رجاءً أن يخرج الله من أصلابهم من يعبده.',
    },
    {
      title: 'معجزة الإسراء والمعراج وفرض الصلوات الخمس',
      year: 'ما قبل الهجرة',
      place: 'من المسجد الحرام إلى المسجد الأقصى والسماوات العلا',
      summary:
        'أسرى الله بنبيه ﷺ ليلاً إلى المسجد الأقصى حيث أمّ الأنبياء، ثم عرج به إلى السماوات العلا حتى سدرة المنتهى، وفُرضت هناك الصلوات الخمس.',
      details:
        'كانت هذه المعجزة تسلية إلهية وتكريماً لقلب النبي ﷺ، وصدّقه أبو بكر فوراً فلُقب بالصدّيق، وبقيت الصلاة صلة يومية بين المؤمن وربه بخمسين أجراً في خمس صلوات.',
    },
    {
      title: 'بيعتا العقبة والتهيئة للهجرة',
      year: 'السنة ١٢ - ١٣ من البعثة',
      place: 'منى بمكة المكرمة',
      summary:
        'التقى النبي ﷺ بوفود من أهل يثرب في موسم الحج، فبايعوه في العقبة الأولى ثم العقبة الثانية على السمع والطاعة والنصرة والحماية.',
      details:
        'أرسل النبي ﷺ مصعب بن عمير رضي الله عنه أول سفير في الإسلام إلى المدينة ليعلمهم القرآن، فما بقي بيت من بيوت الأنصار إلا ودخله الإسلام تمهيداً لقيام الدولة الإسلامية.',
    },
    {
      title: 'الهجرة النبوية المباركة وبناء المجتمع',
      year: '١ هـ (٦٢٢ م)',
      place: 'من مكة إلى المدينة المنورة',
      summary:
        'هاجر النبي ﷺ وصاحبه أبو بكر الصديق في رحلة محفوفة بالعناية الإلهية، وأسس عند وصوله مسجد قباء ثم المسجد النبوي، وآخى بين المهاجرين والأنصار.',
      details:
        'وضع النبي ﷺ وثيقة المدينة كأول دستور ينظم العيش المشترك وحفظ الحقوق، وضرب الأنصار أروع صور الإيثار حين قاسموا إخوانهم المهاجرين أموالهم وديارهم.',
    },
    {
      title: 'غزوة بدر الكبرى وأُحد والأحزاب',
      year: '٢ - ٥ هـ',
      place: 'بدر والمدينة المنورة',
      summary:
        'أيد الله المؤمنين بنصر عظيم في غزوة بدر الكبرى (يوم الفرقان)، ثم ابتُلوا في أُحد بدرس الطاعة والانضباط، وصمدوا في غزوة الخندق (الأحزاب) حتى رد الله الأحزاب بغيظهم.',
      details:
        'تعلّم المسلمون من هذه الغزوات أن النصر من عند الله مع الأخذ بالأسباب، وأن مخالفة أمر القائد سبب للخسارة، وأن الشورى والتعاون كحفر الخندق يقهر أقوى التحالفات.',
    },
    {
      title: 'صلح الحديبية ومراسلة الملوك',
      year: '٦ - ٧ هـ',
      place: 'الحديبية وخيبر',
      summary:
        'عقد النبي ﷺ صلح الحديبية الذي سماه الله «فتحاً مبيناً»، فانتشر الإسلام أضعافاً مضاعفة، وأرسل النبي ﷺ رسائله إلى ملوك الأرض وأمرائها.',
      details:
        'خلال عامين من السلم تضاعف عدد المسلمين، وفتحت خيبر بالعدل والرحمة، واستقبلت المدينة وفود القبائل العربية تعلن إسلامها وتتعلم الدين.',
    },
    {
      title: 'فتح مكة العظيم وحجة الوداع',
      year: '٨ - ١٠ هـ',
      place: 'مكة المكرمة وعرفات',
      summary:
        'دخل النبي ﷺ مكة فاتحاً متواضعاً في رمضان سنة ٨ هـ وعفا عن أهلها بقوله: «اذهبوا فأنتم الطلقاء»، ثم حج حجة الوداع سنة ١٠ هـ معلناً المساواة وحرمة الدماء والأعراض.',
      details:
        'حطّم ﷺ الأصنام حول الكعبة ودخل الناس في دين الله أفواجاً، وفي عرفة ألقى خطبة الوداع الخالدة التي أرسَت كرامة الإنسان وحقوق المرأة وأخوة الإيمان.',
    },
    {
      title: 'وفاة النبي ﷺ والرفيق الأعلى',
      year: '١٢ ربيع الأول ١١ هـ',
      place: 'المدينة المنورة',
      summary:
        'بعد أن أدى الأمانة وبلّغ الرسالة ونصح الأمة، اختار النبي ﷺ جوار ربه قائلاً: «بل الرفيق الأعلى من الجنة»، فبقي هديه وسنته منارةً إلى يوم الدين.',
      details:
        'ثبّت أبو بكر الصديق رضي الله عنه قلوب المسلمين بخطبته الخالدة: «ألا من كان يعبد محمداً فإن محمداً قد مات، ومن كان يعبد الله فإن الله حي لا يموت»، ودُفن ﷺ في حجرة أم المؤمنين عائشة رضي الله عنها.',
    },
  ];

  return (
    <div className="space-y-6 pb-28">
      {/* Top Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-emerald-900 via-teal-900 to-slate-900 text-white p-6 shadow-xl relative overflow-hidden">
        <div className="absolute inset-0 bg-islamic-pattern opacity-15 pointer-events-none" />
        <div className="relative z-10 text-center">
          <span className="text-xs text-amber-300 font-semibold tracking-wider">
            السراج المنير
          </span>
          <h2 className="text-2xl font-bold font-cairo mt-1">
            محطات السيرة النبوية الشريفة ({toArabicDigits(events.length)} محطة)
          </h2>
          <p className="text-xs text-emerald-100/90 mt-1">
            تسلسل زمني موثق لحياة خير البرية محمد صلى الله عليه وسلم
          </p>
        </div>
      </div>

      {/* Timeline Steps */}
      <div className="space-y-4">
        {events.map((ev, idx) => {
          const isExpanded = expandedIndex === idx;
          return (
            <div
              key={idx}
              className="cv-auto rounded-3xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-sm p-5 transition-colors"
            >
              <div
                onClick={() => setExpandedIndex(isExpanded ? null : idx)}
                className="flex items-start justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 font-bold flex items-center justify-center shrink-0 border border-emerald-200/50 dark:border-emerald-800">
                    {toArabicDigits(idx + 1)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 mb-1">
                      <span className="font-semibold text-amber-600 dark:text-amber-400">
                        {ev.year}
                      </span>
                      <span>·</span>
                      <span className="flex items-center gap-0.5">
                        <MapPin className="w-3 h-3 text-emerald-600 shrink-0" />
                        {ev.place}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 font-cairo">
                      {ev.title}
                    </h3>
                  </div>
                </div>

                <button
                  type="button"
                  aria-label="توسيع التفاصيل"
                  className="p-1.5 text-slate-400 hover:text-emerald-600 shrink-0"
                >
                  {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
              </div>

              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed mt-3 pr-0 sm:pr-13">
                {ev.summary}
              </p>

              {isExpanded && (
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-800/50 p-4 rounded-2xl animate-fadeIn">
                  <strong className="block text-emerald-800 dark:text-emerald-300 mb-1">
                    تفاصيل المحطة التاريخية:
                  </strong>
                  {ev.details}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
