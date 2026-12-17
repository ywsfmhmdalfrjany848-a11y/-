import {
  Ayah,
  DhikrItem,
  FiqhTopic,
  HadithItem,
  NameOfAllah,
  PostAdhanDuaOption,
  ProphetStory,
  QuizQuestion,
  RadioStation,
  Reciter,
  SurahMeta,
} from '../types';
import { INITIAL_QURAN_SURAHS } from './quranService';
import { PROPHET_STORIES_DATA } from './prophetsData';
import { FIQH_TOPICS_DATA } from './fiqhData';
import { CURATED_ISLAMIC_QUESTIONS } from './quizGenerator';
import {
  ALL_99_NAMES_OF_ALLAH,
  EXTENDED_AZKAR_LIST,
  EXTENDED_DAILY_GOOD_DEEDS,
  EXTENDED_HADITHS,
  EXTENDED_SALAWAT_FORMULAS,
} from './asmaAndHadithData';

export const RECITERS: Reciter[] = [
  { id: 'alafasy', name: 'مشاري بن راشد العفاسي', subname: 'حفص عن عاصم - برواية متقنة', serverUrl: 'https://server8.mp3quran.net/afs' },
  { id: 'abdulbasit', name: 'عبد الباسط عبد الصمد', subname: 'المصحف المرتل', serverUrl: 'https://server7.mp3quran.net/basit' },
  { id: 'abdulbasit_mujawwad', name: 'عبد الباسط عبد الصمد (المجود)', subname: 'المصحف المجود النادر', serverUrl: 'https://server7.mp3quran.net/basit/Almusshaf-Al-Mojawwad' },
  { id: 'minshawi', name: 'محمد صديق المنشاوي', subname: 'تلاوة خاشعة مرتلة', serverUrl: 'https://server10.mp3quran.net/minsh' },
  { id: 'hussary', name: 'محمود خليل الحصري', subname: 'شيخ عموم المقارئ المصرية', serverUrl: 'https://server13.mp3quran.net/husr' },
  { id: 'muaiqly', name: 'ماهر بن حمد المعيقلي', subname: 'إمام المسجد الحرام بمكة', serverUrl: 'https://server12.mp3quran.net/maher' },
  { id: 'sudais', name: 'عبد الرحمن السديس', subname: 'إمام وخطيب المسجد الحرام', serverUrl: 'https://server11.mp3quran.net/sds' },
  { id: 'shuraim', name: 'سعود بن إبراهيم الشريم', subname: 'إمام المسجد الحرام بمكة', serverUrl: 'https://server7.mp3quran.net/shur' },
  { id: 'yasser', name: 'ياسر الدوسري', subname: 'إمام المسجد الحرام بمكة', serverUrl: 'https://server11.mp3quran.net/yasser' },
  { id: 'qatami', name: 'ناصر القطامي', subname: 'تلاوة مؤثرة وخاشعة', serverUrl: 'https://server6.mp3quran.net/qtm' },
  { id: 'ghamdi', name: 'سعد الغامدي', subname: 'تلاوة هادئة ومرتلة', serverUrl: 'https://server7.mp3quran.net/s_gmd' },
  { id: 'fares', name: 'فارس عباد', subname: 'تلاوة ندية بحفص عن عاصم', serverUrl: 'https://server8.mp3quran.net/frs_a' },
  { id: 'ajmi', name: 'أحمد بن علي العجمي', subname: 'تلاوة عذبة مميزة', serverUrl: 'https://server10.mp3quran.net/ajm' },
  { id: 'abkar', name: 'إدريس أبكر', subname: 'تلاوة خاشعة وروحانية', serverUrl: 'https://server6.mp3quran.net/abkr' },
  { id: 'jibreel', name: 'محمد جبريل', subname: 'دعاء وتلاوة القاهرة', serverUrl: 'https://server8.mp3quran.net/jbrl' },
  { id: 'ayyub', name: 'محمد أيوب', subname: 'إمام المسجد النبوي الأسبق', serverUrl: 'https://server8.mp3quran.net/ayyub' },
  { id: 'ali_jaber', name: 'علي عبد الله جابر', subname: 'تلاوة الحرم المكي التاريخية', serverUrl: 'https://server11.mp3quran.net/a_jbr' },
  { id: 'banna', name: 'محمود علي البنا', subname: 'المدرسة المصرية الأصيلة', serverUrl: 'https://server8.mp3quran.net/bna' },
  { id: 'mustafa_ismail', name: 'مصطفى إسماعيل', subname: 'قارئ الملوك والمقامات', serverUrl: 'https://server10.mp3quran.net/mustafa' },
  { id: 'tablawi', name: 'محمد محمود الطبلاوي', subname: 'نقيب قراء مصر الراحل', serverUrl: 'https://server12.mp3quran.net/tblawi' },
  { id: 'jaleel', name: 'خالد الجليل', subname: 'تلاوة مؤثرة جداً', serverUrl: 'https://server10.mp3quran.net/jleel' },
  { id: 'rifai', name: 'هاني الرفاعي', subname: 'تلاوة خاشعة مريحة للقلب', serverUrl: 'https://server8.mp3quran.net/hani' },
  { id: 'shatri', name: 'أبو بكر الشاطري', subname: 'تلاوة متقنة وعذبة', serverUrl: 'https://server11.mp3quran.net/shatri' },
  { id: 'akhdar', name: 'إبراهيم الأخضر', subname: 'شيخ قراء المسجد النبوي', serverUrl: 'https://server6.mp3quran.net/akdr' },
  { id: 'matrod', name: 'عبد الله المطرود', subname: 'تلاوة خاشعة بحفص', serverUrl: 'https://server8.mp3quran.net/mtrod' },
];

export const POST_ADHAN_DUAS: PostAdhanDuaOption[] = [
  {
    id: 'wasilah',
    title: 'دعاء الوسيلة والمقام المحمود (السنة النبوية)',
    text: '«اللَّهُمَّ رَبَّ هَذِهِ الدَّعْوَةِ التَّامَّةِ، وَالصَّلَاةِ الْقَائِمَةِ، آتِ مُحَمَّدًا الْوَسِيلَةَ وَالْفَضِيلَةَ، وَابْعَثْهُ مَقَامًا مَحْمُودًا الَّذِي وَعَدْتَهُ»',
    virtue: 'قال رسول الله ﷺ: «من قال حين يسمع النداء: اللهم رب هذه الدعوة التامة... حلت له شفاعتي يوم القيامة».',
    source: 'صحيح البخاري',
  },
  {
    id: 'raditu',
    title: 'دعاء الرضا بالله وبالإسلام وبمحمد ﷺ',
    text: '«أَشْهَدُ أَنْ لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، وَأَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ، رَضِيتُ بِاللَّهِ رَبًّا، وَبِمُحَمَّدٍ رَسُولًا، وَبِالْإِسْلَامِ دِينًا»',
    virtue: 'قال رسول الله ﷺ: «من قال حين يسمع المؤذن: أشهد أن لا إله إلا الله... غُفر له ذنبه».',
    source: 'صحيح مسلم',
  },
  {
    id: 'between',
    title: 'دعاء ما بين الأذان والإقامة وأذكار ختم الصلاة',
    text: '«أَسْتَغْفِرُ اللَّهَ (ثلاثاً)، اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ، اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ»',
    virtue: 'الدعاء بين الأذان والإقامة لا يُرد، وهذه الأذكار ثابتة عن النبي ﷺ دُبر كل صلاة مكتوبة.',
    source: 'صحيح مسلم وسنن أبي داود',
  },
  {
    id: 'jawami',
    title: 'جوامع الدعاء بالخير والقبول',
    text: '«اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ، اللَّهُمَّ تَقَبَّلْ مِنَّا صَلَاتَنَا وَقِيَامَنَا وَرُكُوعَنَا وَسُجُودَنَا، وَاجْعَلْنَا مِنَ الْمُقِيمِينَ لِلصَّلَاةِ»',
    virtue: 'دعاء جامع لخيرَي الدنيا والآخرة يقال بعد الأذان وعقب الفراغ من الصلاة.',
    source: 'جوامع الأدعية المأثورة',
  },
  {
    id: 'rotating',
    title: 'التنويع التلقائي بين جميع الأدعية المأثورة',
    text: 'يتم اختيار دعاء صحيح متجدد تلقائياً في كل مرة بعد الأذان وانتهاء الصلاة.',
    virtue: 'لتجديد حضور القلب وتنويع الذكر المأثور في كل صلاة.',
    source: 'السنة النبوية المطهرة',
  },
];

export const MUEZZINS = [
  {
    id: 'makkah_ali_mulla',
    name: 'الشيخ علي أحمد ملا',
    location: 'أذان المسجد الحرام بمكة المكرمة (شيخ المؤذنين)',
    audioUrl: 'https://archive.org/download/adhan_202303/adhan-alharam-almakaa.mp3',
    previewNote: 'أذان مكي حجازي شجي ومهيب، أذان الحرم المكي الشريف',
  },
  {
    id: 'madinah_essam_bukhari',
    name: 'الشيخ عصام بخاري',
    location: 'أذان المسجد النبوي الشريف بالمدينة المنورة',
    audioUrl: 'https://archive.org/download/adhan_202303/alharam-almudnaa.mp3',
    previewNote: 'أذان مدني بسكينة وهيبة مسجد رسول الله ﷺ',
  },
  {
    id: 'alafasy',
    name: 'الشيخ مشاري راشد العفاسي',
    location: 'الأذان الكويتي المشهور',
    audioUrl: 'https://archive.org/download/adhan_202303/musharaa-bin%20rashid-aleafasaa.mp3',
    previewNote: 'أذان عذب رخيم محبب للنفوس بنبرة خشوع وإتقان',
  },
  {
    id: 'abdulbasit',
    name: 'الشيخ عبد الباسط عبد الصمد',
    location: 'أذان مصر التاريخي والمقامات المصرية الأصيلة',
    audioUrl: 'https://archive.org/download/adhan_202303/eabd-albasit-eabdalsamad.mp3',
    previewNote: 'صوت مدرسة التجويد والأذان المصري الخالد بنبرة فريدة',
  },
  {
    id: 'aqsa',
    name: 'أذان المسجد الأقصى المبارك',
    location: 'القدس الشريف - فلسطين',
    audioUrl: 'https://archive.org/download/adhan_202303/adhan-alquds.mp3',
    previewNote: 'أذان الأقصى المبارك بروحانيته العالية والتاريخية',
  },
  {
    id: 'nasr_eldin_tobar',
    name: 'الشيخ نصر الدين طوبار / النقشبندي',
    location: 'أذان وابتهالات فجر القاهرة الخاشعة',
    audioUrl: 'https://archive.org/download/adhan_202303/sayid-alnaqshabandaa.mp3',
    previewNote: 'نبرة روحانية خاشعة ومؤثرة جداً خصوصاً لأذان الفجر',
  },
  {
    id: 'tablawi',
    name: 'الشيخ محمود محمد الطبلاوي',
    location: 'أذان القاهرة ومسجد الحسين',
    audioUrl: 'https://archive.org/download/adhan_202303/mahmud-muhamad-altablawi.mp3',
    previewNote: 'أداء قوي ورخيم من عمالقة القراء في مصر والعالم الإسلامي',
  },
  {
    id: 'mustafa_ismail',
    name: 'الشيخ مصطفى إسماعيل',
    location: 'أذان المقامات الكلاسيكية العريقة',
    audioUrl: 'https://archive.org/download/adhan_202303/mustafaa-iismaeil.mp3',
    previewNote: 'عبقرية النغم القرآني والخشوع في رفع الأذان',
  },
];

export const RADIO_STATIONS: RadioStation[] = [
  { id: 'cairo', name: 'إذاعة القرآن الكريم من القاهرة', desc: 'بث حي ومباشر على مدار الساعة من مصر', url: 'https://stream.radiojar.com/8s5u5tpdtwzuv', badge: 'مباشر' },
  { id: 'makkah', name: 'إذاعة القرآن الكريم من مكة المكرمة', desc: 'أجواء الحرم المكي الشريف', url: 'https://stream.zeno.fm/43u4x54z9szuv', badge: 'الحرم' },
  { id: 'alafasy_radio', name: 'إذاعة الشيخ مشاري العفاسي', desc: 'تلاوات عذبة وأذكار بصوت العفاسي', url: 'https://stream.zeno.fm/g29z7y4z9szuv', badge: 'تلاوات' },
  { id: 'abdulbasit_radio', name: 'إذاعة الشيخ عبد الباسط عبد الصمد', desc: 'نوادر التلاوات والمصحف المجود', url: 'https://stream.zeno.fm/088mky4z9szuv', badge: 'نوادر' },
  { id: 'ruqyah', name: 'إذاعة الرقية الشرعية', desc: 'آيات السكينة والشفاء والتحصين', url: 'https://stream.zeno.fm/k2kmy44z9szuv', badge: 'سكينة' },
  { id: 'fatwa', name: 'إذاعة تفسير القرآن العظيم', desc: 'تفسير معاني الآيات وبيان الأحكام', url: 'https://stream.zeno.fm/s4ymy44z9szuv', badge: 'تفسير' },
];

export const ALL_SURAHS: SurahMeta[] = INITIAL_QURAN_SURAHS.map((s) => ({
  number: s.number,
  name: s.name,
  englishName: s.englishName,
  englishTranslation: s.englishName,
  revelationType: s.revelationType,
  numberOfAyahs: s.numberOfAyahs,
  startPage: s.startPage,
}));

export const DETAILED_SURAHS: Record<number, { name: string; ayahs: Ayah[] }> = {
  1: {
    name: 'سورة الفاتحة',
    ayahs: [
      { number: 1, text: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ', translation: 'In the name of Allah, the Entirely Merciful, the Especially Merciful.', tafsir: 'أبتدئ قراءتي مستعيناً باسم الله الرحمن ذي الرحمة الواسعة، الرحيم بعباده المؤمنين.' },
      { number: 2, text: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ', translation: 'All praise is due to Allah, Lord of the worlds.', tafsir: 'الثناء الكامل والمحبة والتعظيم لله تعالى وحده، مالك جميع المخلوقات ومدبرها.' },
      { number: 3, text: 'الرَّحْمَٰنِ الرَّحِيمِ', translation: 'The Entirely Merciful, the Especially Merciful.', tafsir: 'الرحمن الذي وسعت رحمته كل شيء، والرحيم بالمؤمنين خاصة.' },
      { number: 4, text: 'مَالِكِ يَوْمِ الدِّينِ', translation: 'Sovereign of the Day of Recompense.', tafsir: 'مالك يوم الحساب والجزاء وهو يوم القيامة وحده لا شريك له.' },
      { number: 5, text: 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ', translation: 'It is You we worship and You we ask for help.', tafsir: 'نخصك وحدك بالعبادة، ونطلب العون منك وحدك في سائر أمورنا.' },
      { number: 6, text: 'اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ', translation: 'Guide us to the straight path.', tafsir: 'وفقنا وثبتنا على الطريق القويم وهو الإسلام الذي لا اعوجاج فيه.' },
      { number: 7, text: 'صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ', translation: 'The path of those upon whom You have bestowed favor, not of those who have evoked [Your] anger or of those who are astray.', tafsir: 'طريق النبيين والصديقين والشهداء والصالحين، غير طريق المغضوب عليهم الذين علموا الحق ولم يعملوا به، ولا الضالين الذين ضلوا عن علم.' },
    ],
  },
  67: {
    name: 'سورة الملك (تبارك)',
    ayahs: [
      { number: 1, text: 'تَبَارَكَ الَّذِي بِيَدِهِ الْمُلْكُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ', tafsir: 'تعاظم وكثر خير الله الذي بيده وحده ملك السموات والأرض والتصرف فيهما، وهو قادر على كل شيء.' },
      { number: 2, text: 'الَّذِي خَلَقَ الْمَوْتَ وَالْحَيَاةَ لِيَبْلُوَكُمْ أَيُّكُمْ أَحْسَنُ عَمَلًا ۚ وَهُوَ الْعَزِيزُ الْغَفُورُ', tafsir: 'خلق الحياة والموت ليختبركم: أيكم أخلص عملاً وأصوبه لله تعالى.' },
      { number: 3, text: 'الَّذِي خَلَقَ سَبْعَ سَمَاوَاتٍ طِبَاقًا ۖ مَّا تَرَىٰ فِي خَلْقِ الرَّحْمَٰنِ مِن تَفَاوُتٍ ۖ فَارْجِعِ الْبَصَرَ هَلْ تَرَىٰ مِن فُطُورٍ', tafsir: 'خلق سبع سماوات بعضها فوق بعض في غاية الإحكام، لا ترى فيها أي خلل أو عيب.' },
      { number: 4, text: 'ثُمَّ ارْجِعِ الْبَصَرَ كَرَّتَيْنِ يَنقَلِبْ إِلَيْكَ الْبَصَرُ خَاسِئًا وَهُوَ حَسِيرٌ', tafsir: 'كرر النظر وتأمل هل تجد نقصاً؟ يرجع إليك بصرك كليلاً عاجزاً عن رؤية أي عيب في خلق الله.' },
      { number: 5, text: 'وَلَقَدْ زَيَّنَّا السَّمَاءَ الدُّنْيَا بِمَصَابِيحَ وَجَعَلْنَاهَا رُجُومًا لِّلشَّيَاطِينِ ۖ وَأَعْتَدْنَا لَهُمْ عَذَابَ السَّعِيرِ', tafsir: 'زيّن الله السماء بالكواكب والنجوم هداية وزينة ورجوماً للشياطين.' },
    ],
  },
  112: {
    name: 'سورة الإخلاص',
    ayahs: [
      { number: 1, text: 'قُلْ هُوَ اللَّهُ أَحَدٌ', tafsir: 'قل أيها الرسول: الله هو المنفرد بالألوهية والربوبية والأسماء والصفات، لا شريك له.' },
      { number: 2, text: 'اللَّهُ الصَّمَدُ', tafsir: 'السيد الذي كمل في شرفه وسؤدده، وتصمد إليه جميع الخلائق في حوائجها.' },
      { number: 3, text: 'لَمْ يَلِدْ وَلَمْ يُولَدْ', tafsir: 'تنزه سبحانه عن الولد والوالد لغناه المطلق وكماله.' },
      { number: 4, text: 'وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ', tafsir: 'ولم يكن له مماثل أو مكافئ في شيء من صفاته.' },
    ],
  },
  113: {
    name: 'سورة الفلق',
    ayahs: [
      { number: 1, text: 'قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ', tafsir: 'قل: أعتصم وألتجئ برب الصبح الذي يفلقه من ظلمة الليل.' },
      { number: 2, text: 'مِن شَرِّ مَا خَلَقَ', tafsir: 'من أذى وشر كل مخلوق فيه شر من إنس وجن وحيوان.' },
      { number: 3, text: 'وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ', tafsir: 'ومن شر الليل إذا دخل بظلامه وما ينتشر فيه من الشرور.' },
      { number: 4, text: 'وَمِن شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ', tafsir: 'ومن شر الساحرات اللاتي يعقدن العقد وينفثن فيها بالسحر.' },
      { number: 5, text: 'وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ', tafsir: 'ومن شر كل حاسد يضمر الشر ويتمنى زوال النعمة عن غيره.' },
    ],
  },
  114: {
    name: 'سورة الناس',
    ayahs: [
      { number: 1, text: 'قُلْ أَعُوذُ بِرَبِّ النَّاسِ', tafsir: 'قل: أعتصم وأحتمي برب البشر وخالقهم ومدبر أمورهم.' },
      { number: 2, text: 'مَلِكِ النَّاسِ', tafsir: 'مالكهم المتصرف فيهم بسلطانه وعدله.' },
      { number: 3, text: 'إِلَٰهِ النَّاسِ', tafsir: 'معبودهم الحق الذي لا معبود سواه.' },
      { number: 4, text: 'مِن شَرِّ الْوَسْوَاسِ الْخَنَّاسِ', tafsir: 'من شر الشيطان الذي يوسوس عند الغفلة ويخنس ويتوارى عند ذكر الله.' },
      { number: 5, text: 'الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ', tafsir: 'الذي يبث الشبهات والشهوات والشكوك في قلوب بني آدم.' },
      { number: 6, text: 'مِنَ الْجِنَّةِ وَالنَّاسِ', tafsir: 'وهذا الموسوس يكون من شياطين الجن، ويكون كذلك من شياطين الإنس.' },
    ],
  },
};

export const AZKAR_LIST: DhikrItem[] = EXTENDED_AZKAR_LIST;

export const HADITHS: HadithItem[] = EXTENDED_HADITHS;

export const NAMES_OF_ALLAH: NameOfAllah[] = ALL_99_NAMES_OF_ALLAH;

export const PROPHET_STORIES: ProphetStory[] = PROPHET_STORIES_DATA;

export const FIQH_TOPICS: FiqhTopic[] = FIQH_TOPICS_DATA;

export const QUIZ_QUESTIONS: QuizQuestion[] = CURATED_ISLAMIC_QUESTIONS;

export const QURAN_TEST_ITEMS = [
  {
    id: 'qt1',
    surahName: 'الفاتحة',
    promptAyah: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ (٢)',
    question: 'ما هي الآية التالية؟',
    options: ['إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ', 'الرَّحْمَٰنِ الرَّحِيمِ', 'مَالِكِ يَوْمِ الدِّينِ', 'اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ'],
    correctIndex: 1,
  },
  {
    id: 'qt2',
    surahName: 'الإخلاص',
    promptAyah: 'قُلْ هُوَ اللَّهُ أَحَدٌ (١) اللَّهُ الصَّمَدُ (٢)',
    question: 'أكمل الآية التالية:',
    options: ['وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ', 'لَمْ يَلِدْ وَلَمْ يُولَدْ', 'مِن شَرِّ مَا خَلَقَ', 'وَإِلَٰهُكُمْ إِلَٰهٌ وَاحِدٌ'],
    correctIndex: 1,
  },
  {
    id: 'qt3',
    surahName: 'الفلق',
    promptAyah: 'وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ (٣)',
    question: 'ما هي الآية التي تليها مباشرة؟',
    options: ['وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ', 'وَمِن شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ', 'مِن شَرِّ مَا خَلَقَ', 'قُلْ أَعُوذُ بِرَبِّ النَّاسِ'],
    correctIndex: 1,
  },
];

export const SALAWAT_FORMULAS = EXTENDED_SALAWAT_FORMULAS;

export const DAILY_GOOD_DEEDS = EXTENDED_DAILY_GOOD_DEEDS;
