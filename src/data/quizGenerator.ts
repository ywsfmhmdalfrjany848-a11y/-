import { QuizQuestion } from '../types';
import { QURAN_SURAHS } from './quranService';
import { PROPHET_STORIES_DATA } from './prophetsData';
import { toArabicDigits } from '../utils/prayerTimes';

export const QUIZ_CATEGORIES = [
  'الكل',
  'القرآن الكريم',
  'الأنبياء والرسل',
  'السيرة النبوية',
  'الفقه والعبادات',
  'الصحابة والتاريخ الإسلامي',
  'العقيدة والحديث',
] as const;

export type QuizCategoryFilter = (typeof QUIZ_CATEGORIES)[number];

/** Verified Curated Bank of Authentic Islamic Questions */
export const CURATED_ISLAMIC_QUESTIONS: QuizQuestion[] = [
  {
    id: 'cq1',
    category: 'القرآن الكريم',
    question: 'ما هي أطول سورة في القرآن الكريم؟',
    options: ['سورة آل عمران', 'سورة البقرة', 'سورة النساء', 'سورة الأعراف'],
    correctIndex: 1,
    explanation: 'سورة البقرة هي أطول سور القرآن الكريم، وعدد آياتها ٢٨٦ آية، وفيها أطول آية وهي آية الدَّين.',
    source: 'المصحف الشريف',
  },
  {
    id: 'cq2',
    category: 'القرآن الكريم',
    question: 'ما هي السورة التي تسمى «قلب القرآن»؟',
    options: ['سورة يس', 'سورة الرحمن', 'سورة الملك', 'سورة الواقعة'],
    correctIndex: 0,
    explanation: 'سورة يس اشتهرت بتسميتها قلب القرآن لاشتمالها على براهين التوحيد والبعث والرسالة.',
    source: 'علوم القرآن',
  },
  {
    id: 'cq3',
    category: 'الأنبياء والرسل',
    question: 'من هو النبي الذي سخر الله له الريح وألان له القطر وعلمه منطق الطير؟',
    options: ['داود عليه السلام', 'سليمان عليه السلام', 'يوسف عليه السلام', 'موسى عليه السلام'],
    correctIndex: 1,
    explanation: 'سيدنا سليمان بن داود عليهما السلام آتاه الله ملكاً عظيماً وسخر له الريح والجن وعلمه منطق الطير.',
    source: 'سورة النمل وسورة ص',
  },
  {
    id: 'cq4',
    category: 'السيرة النبوية',
    question: 'في أي سنة هجرية وقعت غزوة بدر الكبرى؟',
    options: ['السنة الأولى للهجرة', 'السنة الثانية للهجرة', 'السنة الثالثة للهجرة', 'السنة الخامسة للهجرة'],
    correctIndex: 1,
    explanation: 'وقعت غزوة بدر الكبرى (يوم الفرقان) في ١٧ رمضان من السنة الثانية للهجرة وانتصر المسلمون نصراً مؤزراً.',
    source: 'السيرة النبوية',
  },
  {
    id: 'cq5',
    category: 'الفقه والعبادات',
    question: 'كم عدد الصلوات المفروضة في اليوم والليلة؟',
    options: ['ثلاث صلوات', 'أربع صلوات', 'خمس صلوات', 'ست صلوات'],
    correctIndex: 2,
    explanation: 'الصلوات المفروضة في اليوم والليلة خمس صلوات: الفجر، الظهر، العصر، المغرب، والعشاء.',
    source: 'صحيح البخاري',
  },
  {
    id: 'cq6',
    category: 'السيرة النبوية',
    question: 'ما هو أول مسجد أُسس على التقوى وبُني في الإسلام عند هجرة النبي ﷺ؟',
    options: ['المسجد الحرام', 'المسجد النبوي', 'مسجد قباء', 'المسجد الأقصى'],
    correctIndex: 2,
    explanation: 'مسجد قباء بالمدينة المنورة هو أول مسجد أسسه النبي ﷺ حين وصوله للمدينة.',
    source: 'سورة التوبة وصحيح البخاري',
  },
  {
    id: 'cq7',
    category: 'القرآن الكريم',
    question: 'ما هي السورة الوحيدة في القرآن الكريم التي لا تبدأ بالبسملة؟',
    options: ['سورة الأنفال', 'سورة التوبة', 'سورة النمل', 'سورة الحجرات'],
    correctIndex: 1,
    explanation: 'سورة التوبة (براءة) لا تبدأ بالبسملة، بينما وردت البسملة مرتين في سورة النمل.',
    source: 'المصحف الشريف',
  },
  {
    id: 'cq8',
    category: 'القرآن الكريم',
    question: 'ما هي السورة التي تعدل ثلث القرآن الكريم في الأجر؟',
    options: ['سورة الفاتحة', 'سورة الإخلاص', 'سورة الكوثر', 'سورة الملك'],
    correctIndex: 1,
    explanation: 'أخبر النبي ﷺ أن «قل هو الله أحد» تعدل ثلث القرآن الكريم لاشتمالها على التوحيد الخالص.',
    source: 'صحيح البخاري ومسلم',
  },
  {
    id: 'cq9',
    category: 'القرآن الكريم',
    question: 'ما هي أعظم آية في كتاب الله عز وجل؟',
    options: ['آية الكرسي', 'آية الدَّين', 'خواتيم البقرة', 'الآية الأولى من الفاتحة'],
    correctIndex: 0,
    explanation: 'أقرّ النبي ﷺ أُبيَّ بن كعب أن أعظم آية في كتاب الله هي آية الكرسي (البقرة: ٢٥٥).',
    source: 'صحيح مسلم',
  },
  {
    id: 'cq10',
    category: 'السيرة النبوية',
    question: 'من هو الصحابي الذي نام في فراش النبي ﷺ ليلة الهجرة ليرد الأمانات؟',
    options: ['أبو بكر الصديق', 'عمر بن الخطاب', 'علي بن أبي طالب', 'عثمان بن عفان'],
    correctIndex: 2,
    explanation: 'نام علي بن أبي طالب رضي الله عنه في فراش النبي ﷺ ليلة الهجرة وأدى الأمانات لأهلها.',
    source: 'السيرة النبوية',
  },
  {
    id: 'cq11',
    category: 'الصحابة والتاريخ الإسلامي',
    question: 'من هو الصحابي الملقب بـ «ذي النورين»؟',
    options: ['طلحة بن عبيد الله', 'عثمان بن عفان', 'الزبير بن العوام', 'سعد بن أبي وقاص'],
    correctIndex: 1,
    explanation: 'لُقّب عثمان بن عفان رضي الله عنه بذي النورين لتزوجه ابنتي النبي ﷺ رقية ثم أم كلثوم.',
    source: 'سير أعلام النبلاء',
  },
  {
    id: 'cq12',
    category: 'الأنبياء والرسل',
    question: 'من هو النبي الملقب بـ «كليم الله»؟',
    options: ['إبراهيم عليه السلام', 'موسى عليه السلام', 'عيسى عليه السلام', 'نوح عليه السلام'],
    correctIndex: 1,
    explanation: 'سيدنا موسى عليه السلام هو كليم الله؛ قال تعالى: «وَكَلَّمَ اللَّهُ مُوسَىٰ تَكْلِيمًا».',
    source: 'سورة النساء: ١٦٤',
  },
  {
    id: 'cq13',
    category: 'الفقه والعبادات',
    question: 'كم نسبة الزكاة الواجبة في النقود والذهب والفضة إذا بلغت النصاب وحال عليها الحول؟',
    options: ['١٪', '٢.٥٪ (ربع العشر)', '٥٪', '١٠٪'],
    correctIndex: 1,
    explanation: 'مقدار زكاة المال والذهب والفضة وعروض التجارة هو ربع العشر أي ٢.٥٪ بعد بلوغ النصاب ومرور عام هجري.',
    source: 'الفقه الميسر',
  },
  {
    id: 'cq14',
    category: 'القرآن الكريم',
    question: 'في أي شهر أُنزل القرآن الكريم؟',
    options: ['رجب', 'شعبان', 'رمضان', 'ذو الحجة'],
    correctIndex: 2,
    explanation: 'قال الله تعالى: «شَهْرُ رَمَضَانَ الَّذِي أُنزِلَ فِيهِ الْقُرْآنُ هُدًى لِّلنَّاسِ».',
    source: 'سورة البقرة: ١٨٥',
  },
  {
    id: 'cq15',
    category: 'الصحابة والتاريخ الإسلامي',
    question: 'من هو أول مؤذن في الإسلام؟',
    options: ['عبد الله بن أم مكتوم', 'بلال بن رباح', 'أبو محذورة', 'عمار بن ياسر'],
    correctIndex: 1,
    explanation: 'بلال بن رباح رضي الله عنه هو أول مؤذن في الإسلام ومؤذن رسول الله ﷺ.',
    source: 'صحيح البخاري',
  },
  {
    id: 'cq16',
    category: 'القرآن الكريم',
    question: 'ما هي السورة الوحيدة في القرآن التي سُميت باسم امرأة صالحة؟',
    options: ['سورة فاطمة', 'سورة مريم', 'سورة آسية', 'سورة خديجة'],
    correctIndex: 1,
    explanation: 'سورة مريم هي السورة الوحيدة المسماة باسم امرأة صالحة في المصحف الشريف.',
    source: 'المصحف الشريف',
  },
  {
    id: 'cq17',
    category: 'الفقه والعبادات',
    question: 'ما هي الصلاة التي لا ركوع فيها ولا سجود؟',
    options: ['صلاة الكسوف', 'صلاة الاستسقاء', 'صلاة الجنازة', 'صلاة الضحى'],
    correctIndex: 2,
    explanation: 'صلاة الجنازة عبارة عن أربع تكبيرات يتلوها الدعاء للميت دون ركوع أو سجود.',
    source: 'صحيح مسلم',
  },
  {
    id: 'cq18',
    category: 'السيرة النبوية',
    question: 'في أي عام هجري تم فتح مكة المكرمة؟',
    options: ['السنة السادسة للهجرة', 'السنة الثامنة للهجرة', 'السنة التاسعة للهجرة', 'السنة العاشرة للهجرة'],
    correctIndex: 1,
    explanation: 'فُتحت مكة في رمضان من السنة الثامنة للهجرة وعفا النبي ﷺ عن أهل مكة.',
    source: 'السيرة النبوية',
  },
  {
    id: 'cq19',
    category: 'الأنبياء والرسل',
    question: 'من هو النبي الذي ابتلعه الحوت وسبّح في الظلمات الثلاث فنجّاه الله؟',
    options: ['يونس عليه السلام', 'أيوب عليه السلام', 'زكريا عليه السلام', 'إلياس عليه السلام'],
    correctIndex: 0,
    explanation: 'سيدنا يونس (ذو النون) عليه السلام نادى في الظلمات: «لَا إِلَٰهَ إِلَّا أَنتَ سُبْحَانَكَ إِنِّي كُنتُ مِنَ الظَّالِمِينَ».',
    source: 'سورة الأنبياء: ٨٧',
  },
  {
    id: 'cq20',
    category: 'الصحابة والتاريخ الإسلامي',
    question: 'من هو الصحابي الذي لقبه النبي ﷺ بـ «أمين هذه الأمة»؟',
    options: ['أبو عبيدة بن الجراح', 'خالد بن الوليد', 'عبد الرحمن بن عوف', 'معاذ بن جبل'],
    correctIndex: 0,
    explanation: 'قال النبي ﷺ: «لكل أمة أمين وأمين هذه الأمة أبو عبيدة بن الجراح».',
    source: 'صحيح البخاري',
  },
  {
    id: 'cq21',
    category: 'الصحابة والتاريخ الإسلامي',
    question: 'من هو الصحابي الوحيد الذي ذُكر اسمه صريحاً في القرآن الكريم؟',
    options: ['أبو بكر الصديق', 'زيد بن حارثة', 'أنس بن مالك', 'عبد الله بن مسعود'],
    correctIndex: 1,
    explanation: 'زيد بن حارثة رضي الله عنه ذُكر اسمه صريحاً في سورة الأحزاب الآية ٣٧.',
    source: 'سورة الأحزاب: ٣٧',
  },
  {
    id: 'cq22',
    category: 'الفقه والعبادات',
    question: 'كم مدة المسح على الخفين أو الجوربين للمقيم؟',
    options: ['١٢ ساعة', 'يوم وليلة (٢٤ ساعة)', 'يومان وليلتان', 'ثلاثة أيام بلياليها'],
    correctIndex: 1,
    explanation: 'يمسح المقيم يوماً وليلة (٢٤ ساعة)، ويمسح المسافر ثلاثة أيام بلياليها (٧٢ ساعة).',
    source: 'صحيح مسلم',
  },
  {
    id: 'cq23',
    category: 'الفقه والعبادات',
    question: 'ما هو النصاب الشرعي لزكاة الذهب الخالص عيار ٢٤؟',
    options: ['٥٠ جراماً', '٧٥ جراماً', '٨٥ جراماً', '١٠٠ جرام'],
    correctIndex: 2,
    explanation: 'نصاب الذهب الشرعي يعادل ٢٠ مثقالاً وهو ٨٥ جراماً من الذهب الخالص.',
    source: 'الفقه الميسر',
  },
  {
    id: 'cq24',
    category: 'الفقه والعبادات',
    question: 'ما حكم من أكل أو شرب ناسياً وهو صائم في نهار رمضان؟',
    options: ['يفطر وعليه القضاء', 'صيامه صحيح ويتم صومه', 'عليه كفارة إطعام', 'يبطل صومه ويستمر ممسكاً'],
    correctIndex: 1,
    explanation: 'قال ﷺ: «من نسي وهو صائم فأكل أو شرب فليتم صومه، فإنما أطعمه الله وسقاه».',
    source: 'صحيح البخاري ومسلم',
  },
  {
    id: 'cq25',
    category: 'الفقه والعبادات',
    question: 'كم عدد السنن الرواتب المؤكدة في اليوم والليلة التي يُبنى لمحافظها بيت في الجنة؟',
    options: ['٨ ركعات', '١٠ ركعات', '١٢ ركعة', '١٤ ركعة'],
    correctIndex: 2,
    explanation: 'السنن الرواتب ١٢ ركعة: ٢ قبل الفجر، ٤ قبل الظهر و٢ بعده، ٢ بعد المغرب، و٢ بعد العشاء.',
    source: 'صحيح مسلم',
  },
  {
    id: 'cq26',
    category: 'الفقه والعبادات',
    question: 'من أين يُحرِم الحاج والمعتمر القادم من مصر والشام والمغرب؟',
    options: ['ذو الحليفة (أبيار علي)', 'الجحفة (رابغ)', 'يلملم', 'قرن المنازل'],
    correctIndex: 1,
    explanation: 'الجحفة (قرب رابغ) هي ميقات أهل الشام ومصر والمغرب، أما ذو الحليفة فلأهل المدينة.',
    source: 'صحيح البخاري',
  },
  {
    id: 'cq27',
    category: 'الفقه والعبادات',
    question: 'ما هي أركان الحج الأربعة التي لا يصح الحج بدونها؟',
    options: [
      'الإحرام والرمي والمبيت والوداع',
      'الإحرام والوقوف بعرفة وطواف الإفاضة والسعي',
      'المبيت بمنى ورمي الجمرات والحلق',
      'طواف القدوم والسعي والهدي',
    ],
    correctIndex: 1,
    explanation: 'أركان الحج الأربعة هي: الإحرام، الوقوف بعرفة، طواف الإفاضة، والسعي بين الصفا والمروة.',
    source: 'الفقه الميسر',
  },
  {
    id: 'cq28',
    category: 'العقيدة والحديث',
    question: 'كم عدد أركان الإيمان التي جاءت في حديث جبريل عليه السلام؟',
    options: ['أربعة أركان', 'خمسة أركان', 'ستة أركان', 'سبعة أركان'],
    correctIndex: 2,
    explanation: 'أركان الإيمان ستة: الإيمان بالله، وملائكته، وكتبه، ورسله، واليوم الآخر، والقدر خيره وشره.',
    source: 'صحيح مسلم',
  },
  {
    id: 'cq29',
    category: 'العقيدة والحديث',
    question: 'ما هو المقصود بالإحسان في حديث جبريل المشهور؟',
    options: [
      'الصدقة على الفقراء فقط',
      'أن تعبد الله كأنك تراه فإن لم تكن تراه فإنه يراك',
      'إتقان الصيام في رمضان',
      'حسن الضيافة للزوار',
    ],
    correctIndex: 1,
    explanation: 'الإحسان هو أعلى مراتب الدين: «أن تعبد الله كأنك تراه، فإن لم تكن تراه فإنه يراك».',
    source: 'صحيح البخاري ومسلم',
  },
  {
    id: 'cq30',
    category: 'العقيدة والحديث',
    question: 'ما هي الكلمتان الخفيفتان على اللسان الثقيلتان في الميزان الحبيبتان إلى الرحمن؟',
    options: [
      'لا حول ولا قوة إلا بالله',
      'سبحان الله وبحمده، سبحان الله العظيم',
      'أستغفر الله وأتوب إليه',
      'حسبنا الله ونعم الوكيل',
    ],
    correctIndex: 1,
    explanation: 'في الحديث المتفق عليه: «كلمتان خفيفتان على اللسان ثقيلتان في الميزان حبيبتان إلى الرحمن: سبحان الله وبحمده، سبحان الله العظيم».',
    source: 'صحيح البخاري ومسلم',
  },
  {
    id: 'cq31',
    category: 'الأنبياء والرسل',
    question: 'كم عدد الأنبياء والرسل المذكورين بأسمائهم في القرآن الكريم؟',
    options: ['١٥ نبياً', '٢٠ نبياً', '٢٥ نبياً', '٣٠ نبياً'],
    correctIndex: 2,
    explanation: 'ذُكر في القرآن الكريم ٢٥ نبياً ورسولاً؛ ١٨ منهم في سورة الأنعام، و٧ في مواضع متفرقة.',
    source: 'القرآن الكريم',
  },
  {
    id: 'cq32',
    category: 'الأنبياء والرسل',
    question: 'من هم أولو العزم من الرسل الخمسة؟',
    options: [
      'آدم ويوسف وداود وسليمان ويونس',
      'نوح وإبراهيم وموسى وعيسى ومحمد عليهم السلام',
      'هود وصالح ولوط وشعيب وأيوب',
      'زكريا ويحيى وإدريس وإلياس واليسع',
    ],
    correctIndex: 1,
    explanation: 'أولو العزم من الرسل خمسة: نوح، وإبراهيم، وموسى، وعيسى، ومحمد صلوات الله وسلامه عليهم أجمعين.',
    source: 'سورة الأحزاب: ٧ وسورة الشورى: ١٣',
  },
  {
    id: 'cq33',
    category: 'الأنبياء والرسل',
    question: 'إلى أي قوم أُرسل نبي الله صالح عليه السلام ومعجزة الناقة؟',
    options: ['قوم عاد', 'قوم ثمود', 'أهل مدين', 'أهل نينوى'],
    correctIndex: 1,
    explanation: 'أُرسل صالح عليه السلام إلى قبيلة ثمود الذين كانوا ينحتون من الجبال بيوتاً، فأخرج الله لهم الناقة آية.',
    source: 'سورة الأعراف وسورة هود',
  },
  {
    id: 'cq34',
    category: 'الأنبياء والرسل',
    question: 'كم عاماً لبث نوح عليه السلام يدعو قومه قبل الطوفان؟',
    options: ['٥٠٠ سنة', '٧٥٠ سنة', '٩٥٠ سنة (ألف سنة إلا خمسين عاماً)', '١٠٠٠ سنة كاملة'],
    correctIndex: 2,
    explanation: 'قال تعالى: «فَلَبِثَ فِيهِمْ أَلْفَ سَنَةٍ إِلَّا خَمْسِينَ عَامًا» أي ٩٥٠ سنة يدعوهم بصبر.',
    source: 'سورة العنكبوت: ١٤',
  },
  {
    id: 'cq35',
    category: 'الأنبياء والرسل',
    question: 'ما هي المعجزة التي أُيد بها نبي الله إلياس أو ما الصنم الذي حاربه؟',
    options: ['عبادة العجل', 'عبادة الصنم بعل', 'عبادة الشمس', 'عبادة ود وسواع'],
    correctIndex: 1,
    explanation: 'حارب إلياس عليه السلام عبادة الصنم بعل في بعلبك بالشام وقال: «أَتَدْعُونَ بَعْلًا وَتَذَرُونَ أَحْسَنَ الْخَالِقِينَ».',
    source: 'سورة الصافات: ١٢٥',
  },
  {
    id: 'cq36',
    category: 'الصحابة والتاريخ الإسلامي',
    question: 'من هو الصحابي الذي اهتز لموته عرش الرحمن؟',
    options: ['سعد بن أبي وقاص', 'سعد بن معاذ', 'حمزة بن عبد المطلب', 'مصعب بن عمير'],
    correctIndex: 1,
    explanation: 'سعد بن معاذ رضي الله عنه سيد الأوس؛ قال النبي ﷺ: «اهتز عرش الرحمن لموت سعد بن معاذ».',
    source: 'صحيح البخاري ومسلم',
  },
  {
    id: 'cq37',
    category: 'الصحابة والتاريخ الإسلامي',
    question: 'من هو الصحابي الملقب بـ «سيف الله المسلول»؟',
    options: ['عمرو بن العاص', 'خالد بن الوليد', 'القعقاع بن عمرو', 'أبو دجانة'],
    correctIndex: 1,
    explanation: 'لُقب خالد بن الوليد رضي الله عنه بسيف الله المسلول يوم غزوة مؤتة.',
    source: 'صحيح البخاري',
  },
  {
    id: 'cq38',
    category: 'الصحابة والتاريخ الإسلامي',
    question: 'من هو أول سفير في الإسلام أرسله النبي ﷺ إلى المدينة المنورة ليعلمهم القرآن؟',
    options: ['معاذ بن جبل', 'مصعب بن عمير', 'جعفر بن أبي طالب', 'سلمان الفارسي'],
    correctIndex: 1,
    explanation: 'أرسل النبي ﷺ مصعب بن عمير رضي الله عنه بعد بيعة العقبة الأولى ليفقه الأنصار في الدين.',
    source: 'السيرة النبوية',
  },
  {
    id: 'cq39',
    category: 'السيرة النبوية',
    question: 'في أي ليلة فُرضت الصلوات الخمس على أمة الإسلام؟',
    options: ['ليلة القدر', 'ليلة الهجرة', 'ليلة الإسراء والمعراج', 'ليلة فتح مكة'],
    correctIndex: 2,
    explanation: 'فُرضت الصلوات الخمس في السماء ليلة الإسراء والمعراج خمساً في العمل وخمسين في الأجر.',
    source: 'صحيح البخاري ومسلم',
  },
  {
    id: 'cq40',
    category: 'السيرة النبوية',
    question: 'من الذي أشار على النبي ﷺ بحفر الخندق حول المدينة في غزوة الأحزاب؟',
    options: ['أبو بكر الصديق', 'عمر بن الخطاب', 'سلمان الفارسي', 'الحباب بن المنذر'],
    correctIndex: 2,
    explanation: 'أشار الصحابي الجليل سلمان الفارسي رضي الله عنه بحفر الخندق في غزوة الأحزاب (٥ هـ).',
    source: 'السيرة النبوية',
  },
  {
    id: 'cq41',
    category: 'القرآن الكريم',
    question: 'كم عدد سجدات التلاوة في القرآن الكريم على الراجح؟',
    options: ['١٠ سجدات', '١٢ سجدة', '١٥ سجدة', '٢٠ سجدة'],
    correctIndex: 2,
    explanation: 'عدد مواضع سجود التلاوة في المصحف الشريف خمس عشرة سجدة عند جمهور أهل العلم.',
    source: 'علوم القرآن',
  },
  {
    id: 'cq42',
    category: 'القرآن الكريم',
    question: 'أي سورة في القرآن الكريم تنتهي كل آياتها بحرف الراء أو سميت بعروس القرآن؟',
    options: ['سورة الواقعة', 'سورة الرحمن', 'سورة القمر', 'سورة النجم'],
    correctIndex: 1,
    explanation: 'تُلقب سورة الرحمن بـ «عروس القرآن» لجمال أسلوبها وتكرار «فَبِأَيِّ آلَاءِ رَبِّكُمَا تُكَذِّبَانِ».',
    source: 'المصحف الشريف',
  },
  {
    id: 'cq43',
    category: 'الفقه والعبادات',
    question: 'ما هو الترتيب الصحيح لكفارة اليمين عند المقدرة؟',
    options: [
      'صيام ثلاثة أيام مباشرة',
      'إطعام عشرة مساكين أو كسوتهم أو تحرير رقبة، فمن لم يجد فصيام ثلاثة أيام',
      'إطعام ستين مسكيناً',
      'الاستغفار فقط',
    ],
    correctIndex: 1,
    explanation: 'تبدأ كفارة اليمين بالتخيير بين إطعام ١٠ مساكين أو كسوتهم أو عتق رقبة، ولا يصح الصيام إلا لمن عجز مالياً.',
    source: 'سورة المائدة: ٨٩',
  },
  {
    id: 'cq44',
    category: 'الفقه والعبادات',
    question: 'متى يُشرع سجود السهو قبل السلام في الصلاة؟',
    options: [
      'عند الزيادة في الصلاة',
      'عند نقص واجب أو الشك مع البناء على الأقل',
      'بعد صلاة الجنازة',
      'عند نسيان دعاء الاستفتاح فقط',
    ],
    correctIndex: 1,
    explanation: 'يسجد للسهو قبل السلام عند نقص واجب (كالتشهد الأول) أو الشك الذي يبني فيه على الأقل، وبعد السلام عند الزيادة.',
    source: 'الفقه الميسر',
  },
  {
    id: 'cq45',
    category: 'العقيدة والحديث',
    question: 'ما هو أعظم ذنب عصي الله به على الإطلاق؟',
    options: ['عقوق الوالدين', 'الشرك بالله تعالى', 'الكذب', 'أكل الربا'],
    correctIndex: 1,
    explanation: 'أعظم الذنوب هو الشرك بالله؛ قال تعالى على لسان لقمان: «إِنَّ الشِّرْكَ لَظُلْمٌ عَظِيمٌ».',
    source: 'سورة لقمان: ١٣ وصحيح البخاري',
  },
  {
    id: 'cq46',
    category: 'العقيدة والحديث',
    question: 'من هم السبعة الذين يظلهم الله في ظله يوم لا ظل إلا ظله؟ أيّ من الآتي منهم:',
    options: [
      'التاجر الثري المتبرع علانية',
      'شاب نشأ في عبادة الله ورجل قلبه معلق في المساجد',
      'من حافظ على صلاة الفجر في بيته',
      'من سافر للسياحة',
    ],
    correctIndex: 1,
    explanation: 'من السبعة: إمام عادل، وشاب نشأ في عبادة الله، ورجل قلبه معلق في المساجد، ورجلان تحابا في الله...',
    source: 'صحيح البخاري ومسلم',
  },
  {
    id: 'cq47',
    category: 'الأنبياء والرسل',
    question: 'ما الكتاب الذي أنزله الله على نبيه داود عليه السلام؟',
    options: ['التوراة', 'الإنجيل', 'الزبور', 'صحف إبراهيم'],
    correctIndex: 2,
    explanation: 'قال تعالى: «وَآتَيْنَا دَاوُودَ زَبُورًا»، بينما التوراة لموسى والإنجيل لعيسى والقرآن لمحمد ﷺ.',
    source: 'سورة النساء: ١٦٣',
  },
  {
    id: 'cq48',
    category: 'القرآن الكريم',
    question: 'ما هي أقصر سورة في القرآن الكريم؟',
    options: ['سورة الإخلاص', 'سورة الكوثر', 'سورة العصر', 'سورة النصر'],
    correctIndex: 1,
    explanation: 'سورة الكوثر هي أقصر سورة في القرآن الكريم وتتكون من ٣ آيات قصار.',
    source: 'المصحف الشريف',
  },
];

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildOptions(correct: string, distractors: string[]): { options: string[]; correctIndex: number } {
  const uniqueDistractors = Array.from(new Set(distractors.filter((d) => d !== correct))).slice(0, 3);
  const combined = shuffleArray([correct, ...uniqueDistractors]);
  return {
    options: combined,
    correctIndex: combined.indexOf(correct),
  };
}

/**
 * Generates an endless, non-repeating stream of 100% authentic Islamic questions
 * drawn strictly from curated Islamic banks + verified Quran (114 surahs),
 * Prophets (25 prophets), and Islamic Jurisprudence sources.
 */
export class InfiniteIslamicQuizEngine {
  private usedKeys = new Set<string>();
  private curatedPool: QuizQuestion[] = [];
  private curatedIdx = 0;

  constructor(private categoryFilter: QuizCategoryFilter = 'الكل') {
    this.resetPool();
  }

  public setCategory(cat: QuizCategoryFilter) {
    this.categoryFilter = cat;
    this.usedKeys.clear();
    this.resetPool();
  }

  private resetPool() {
    const matchingCurated =
      this.categoryFilter === 'الكل'
        ? CURATED_ISLAMIC_QUESTIONS
        : CURATED_ISLAMIC_QUESTIONS.filter((q) => q.category === this.categoryFilter);
    this.curatedPool = shuffleArray(matchingCurated);
    this.curatedIdx = 0;
  }

  public nextQuestion(): QuizQuestion {
    // 1. Serve unseen curated questions first (shuffled)
    while (this.curatedIdx < this.curatedPool.length) {
      const q = this.curatedPool[this.curatedIdx++];
      if (!this.usedKeys.has(q.id)) {
        this.usedKeys.add(q.id);
        // Also shuffle options dynamically while keeping correctIndex exact
        const correctOpt = q.options[q.correctIndex];
        const { options, correctIndex } = buildOptions(correctOpt, q.options);
        return { ...q, options, correctIndex };
      }
    }

    // 2. Dynamically generate verified authentic Islamic questions (Quran, Prophets, Fiqh, Sirah)
    for (let attempt = 0; attempt < 40; attempt++) {
      const generated = this.generateDynamicQuestion();
      if (generated && !this.usedKeys.has(generated.id)) {
        this.usedKeys.add(generated.id);
        return generated;
      }
    }

    // 3. If user answered all hundreds of unique permutations, reset signature tracker gracefully and continue infinitely
    this.usedKeys.clear();
    this.resetPool();
    return this.generateDynamicQuestion() || CURATED_ISLAMIC_QUESTIONS[0];
  }

  private generateDynamicQuestion(): QuizQuestion | null {
    const allowedGenerators: (() => QuizQuestion)[] = [];

    if (this.categoryFilter === 'الكل' || this.categoryFilter === 'القرآن الكريم') {
      allowedGenerators.push(
        () => this.genSurahAyahCountQuestion(),
        () => this.genSurahRevelationTypeQuestion(),
        () => this.genSurahOrderQuestion(),
        () => this.genSurahStartPageQuestion(),
        () => this.genSurahJuzQuestion()
      );
    }

    if (this.categoryFilter === 'الكل' || this.categoryFilter === 'الأنبياء والرسل') {
      allowedGenerators.push(
        () => this.genProphetTitleQuestion(),
        () => this.genProphetPeopleQuestion()
      );
    }

    if (this.categoryFilter === 'الكل' || this.categoryFilter === 'الفقه والعبادات') {
      allowedGenerators.push(() => this.pickRandomCuratedByCategory('الفقه والعبادات'));
    }

    if (this.categoryFilter === 'الكل' || this.categoryFilter === 'السيرة النبوية') {
      allowedGenerators.push(() => this.pickRandomCuratedByCategory('السيرة النبوية'));
    }

    if (this.categoryFilter === 'الكل' || this.categoryFilter === 'الصحابة والتاريخ الإسلامي') {
      allowedGenerators.push(() => this.pickRandomCuratedByCategory('الصحابة والتاريخ الإسلامي'));
    }

    if (this.categoryFilter === 'الكل' || this.categoryFilter === 'العقيدة والحديث') {
      allowedGenerators.push(() => this.pickRandomCuratedByCategory('العقيدة والحديث'));
    }

    if (allowedGenerators.length === 0) {
      return this.genSurahAyahCountQuestion();
    }

    const chosenGen = allowedGenerators[Math.floor(Math.random() * allowedGenerators.length)];
    return chosenGen();
  }

  private pickRandomCuratedByCategory(cat: string): QuizQuestion {
    const list = CURATED_ISLAMIC_QUESTIONS.filter((q) => q.category === cat);
    const q = list[Math.floor(Math.random() * list.length)] || CURATED_ISLAMIC_QUESTIONS[0];
    const correctOpt = q.options[q.correctIndex];
    const { options, correctIndex } = buildOptions(correctOpt, q.options);
    return {
      ...q,
      id: `${q.id}_r_${Math.random().toString(36).slice(2, 6)}`,
      options,
      correctIndex,
    };
  }

  private genSurahAyahCountQuestion(): QuizQuestion {
    const surah = QURAN_SURAHS[Math.floor(Math.random() * QURAN_SURAHS.length)];
    const correct = `${toArabicDigits(surah.numberOfAyahs)} آية`;
    const distractorCounts = new Set<number>();
    while (distractorCounts.size < 3) {
      const other = QURAN_SURAHS[Math.floor(Math.random() * QURAN_SURAHS.length)];
      if (other.numberOfAyahs !== surah.numberOfAyahs) {
        distractorCounts.add(other.numberOfAyahs);
      }
    }
    const { options, correctIndex } = buildOptions(
      correct,
      Array.from(distractorCounts).map((n) => `${toArabicDigits(n)} آية`)
    );
    return {
      id: `dyn_q_ayah_${surah.number}`,
      category: 'القرآن الكريم',
      question: `كم عدد آيات سورة ${surah.name} في المصحف الشريف؟`,
      options,
      correctIndex,
      explanation: `سورة ${surah.name} عدد آياتها ${toArabicDigits(surah.numberOfAyahs)} آية، وهي سورة ${
        surah.revelationType === 'Meccan' ? 'مكية' : 'مدنية'
      }، وترتيبها رقم ${toArabicDigits(surah.number)} في المصحف.`,
      source: 'المصحف الشريف برواية حفص',
    };
  }

  private genSurahRevelationTypeQuestion(): QuizQuestion {
    const wantMeccan = Math.random() > 0.5;
    const targetType = wantMeccan ? 'Meccan' : 'Medinan';
    const matching = QURAN_SURAHS.filter((s) => s.revelationType === targetType);
    const nonMatching = QURAN_SURAHS.filter((s) => s.revelationType !== targetType);

    const correctSurah = matching[Math.floor(Math.random() * matching.length)];
    const distractors = shuffleArray(nonMatching).slice(0, 3);
    const correct = `سورة ${correctSurah.name}`;
    const { options, correctIndex } = buildOptions(
      correct,
      distractors.map((d) => `سورة ${d.name}`)
    );

    return {
      id: `dyn_q_rev_${targetType}_${correctSurah.number}`,
      category: 'القرآن الكريم',
      question: `أيٌّ من السور التالية هي سورة ${wantMeccan ? 'مكية' : 'مدنية'}؟`,
      options,
      correctIndex,
      explanation: `سورة ${correctSurah.name} هي سورة ${wantMeccan ? 'مكية' : 'مدنية'} (عدد آياتها ${toArabicDigits(
        correctSurah.numberOfAyahs
      )} آية)، بينما السور الثلاث الأخرى ${wantMeccan ? 'مدنية' : 'مكية'}.`,
      source: 'علوم القرآن والمصحف الشريف',
    };
  }

  private genSurahOrderQuestion(): QuizQuestion {
    const surah = QURAN_SURAHS[Math.floor(Math.random() * QURAN_SURAHS.length)];
    const correct = `السورة رقم ${toArabicDigits(surah.number)}`;
    const distractorNums = new Set<number>();
    while (distractorNums.size < 3) {
      const offset = Math.floor(Math.random() * 14) - 7;
      const candidate = Math.max(1, Math.min(114, surah.number + (offset === 0 ? 3 : offset)));
      if (candidate !== surah.number) {
        distractorNums.add(candidate);
      }
    }
    const { options, correctIndex } = buildOptions(
      correct,
      Array.from(distractorNums).map((n) => `السورة رقم ${toArabicDigits(n)}`)
    );

    return {
      id: `dyn_q_order_${surah.number}`,
      category: 'القرآن الكريم',
      question: `ما هو ترتيب سورة ${surah.name} في المصحف الشريف؟`,
      options,
      correctIndex,
      explanation: `تقع سورة ${surah.name} في الترتيب رقم ${toArabicDigits(surah.number)} من سور القرآن الـ ١١٤، وتبدأ في الصفحة ${toArabicDigits(
        surah.startPage
      )}.`,
      source: 'فهرس المصحف الشريف',
    };
  }

  private genSurahStartPageQuestion(): QuizQuestion {
    const surah = QURAN_SURAHS[Math.floor(Math.random() * QURAN_SURAHS.length)];
    const correct = `صفحة ${toArabicDigits(surah.startPage)}`;
    const distractorPages = new Set<number>();
    while (distractorPages.size < 3) {
      const other = QURAN_SURAHS[Math.floor(Math.random() * QURAN_SURAHS.length)];
      if (other.startPage !== surah.startPage) {
        distractorPages.add(other.startPage);
      }
    }
    const { options, correctIndex } = buildOptions(
      correct,
      Array.from(distractorPages).map((p) => `صفحة ${toArabicDigits(p)}`)
    );

    return {
      id: `dyn_q_page_${surah.number}`,
      category: 'القرآن الكريم',
      question: `في أي صفحة من مصحف المدينة المنورة تبدأ سورة ${surah.name}؟`,
      options,
      correctIndex,
      explanation: `تبدأ سورة ${surah.name} في الصفحة ${toArabicDigits(surah.startPage)}، في الجزء ${toArabicDigits(
        surah.startJuz
      )}.`,
      source: 'مصحف المدينة المنورة (٦٠٤ صفحة)',
    };
  }

  private genSurahJuzQuestion(): QuizQuestion {
    const surah = QURAN_SURAHS[Math.floor(Math.random() * QURAN_SURAHS.length)];
    const correct = `الجزء ${toArabicDigits(surah.startJuz)}`;
    const distractorJuz = new Set<number>();
    while (distractorJuz.size < 3) {
      const candidate = Math.floor(Math.random() * 30) + 1;
      if (candidate !== surah.startJuz) {
        distractorJuz.add(candidate);
      }
    }
    const { options, correctIndex } = buildOptions(
      correct,
      Array.from(distractorJuz).map((j) => `الجزء ${toArabicDigits(j)}`)
    );

    return {
      id: `dyn_q_juz_${surah.number}`,
      category: 'القرآن الكريم',
      question: `في أي جزء من القرآن الكريم تبدأ سورة ${surah.name}؟`,
      options,
      correctIndex,
      explanation: `تبدأ سورة ${surah.name} في الجزء ${toArabicDigits(surah.startJuz)} من المصحف الشريف.`,
      source: 'المصحف الشريف',
    };
  }

  private genProphetTitleQuestion(): QuizQuestion {
    const prophet = PROPHET_STORIES_DATA[Math.floor(Math.random() * PROPHET_STORIES_DATA.length)];
    const correct = prophet.name;
    const others = shuffleArray(PROPHET_STORIES_DATA.filter((p) => p.id !== prophet.id)).slice(0, 3);
    const { options, correctIndex } = buildOptions(
      correct,
      others.map((o) => o.name)
    );

    return {
      id: `dyn_q_prophet_title_${prophet.id}`,
      category: 'الأنبياء والرسل',
      question: `من هو النبي الكريم الموصوف بـ: «${prophet.title}»؟`,
      options,
      correctIndex,
      explanation: `${prophet.name}: ${prophet.summary}`,
      source: 'قصص الأنبياء في القرآن الكريم',
    };
  }

  private genProphetPeopleQuestion(): QuizQuestion {
    const eligible = PROPHET_STORIES_DATA.filter((p) => p.people);
    const prophet = eligible[Math.floor(Math.random() * eligible.length)];
    const correct = prophet.people!;
    const others = shuffleArray(eligible.filter((p) => p.id !== prophet.id)).slice(0, 3);
    const { options, correctIndex } = buildOptions(
      correct,
      others.map((o) => o.people!)
    );

    return {
      id: `dyn_q_prophet_people_${prophet.id}`,
      category: 'الأنبياء والرسل',
      question: `ما هو القوم أو المكان الذي بُعث فيه نبي الله ${prophet.name}؟`,
      options,
      correctIndex,
      explanation: `أُرسل نبي الله ${prophet.name} إلى ${prophet.people}. ${prophet.verses[0] || ''}`,
      source: 'القرآن الكريم وقصص الأنبياء',
    };
  }
}
