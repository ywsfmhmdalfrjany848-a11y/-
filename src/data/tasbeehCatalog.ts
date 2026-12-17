export type BeadShape =
  | 'sphere'
  | 'oval'
  | 'faceted'
  | 'barrel'
  | 'octagon'
  | 'diamond'
  | 'lantern'
  | 'royal';

export type BeadFinish = 'glossy' | 'crystal' | 'metallic' | 'wood' | 'matte';

export type BeadTier = 'classic' | 'precious' | 'rare' | 'royal';

export interface TasbeehSkin {
  id: string;
  name: string;
  subtitle: string;
  price: number; // 0 for free starter, 500..7000 for store items
  shape: BeadShape;
  shapeLabel: string;
  finish: BeadFinish;
  tier: BeadTier;
  primaryColor: string;
  secondaryColor: string;
  highlightColor: string;
  cordColor: string;
  tasselColor: string;
  ringAccent: string;
  glowColor: string;
  shimmer?: boolean;
}

export const BEAD_SHAPE_LABELS: Record<BeadShape, string> = {
  sphere: 'كروي كلاسيكي',
  oval: 'زيتوني ممدود',
  faceted: 'كريستال مضلع',
  barrel: 'أسطواني عثماني',
  octagon: 'مثمن هندسي',
  diamond: 'معيني جوهر',
  lantern: 'فانوسي مزخرف',
  royal: 'تاجي ملكي',
};

export const BEAD_TIER_LABELS: Record<BeadTier, string> = {
  classic: 'كلاسيكية',
  precious: 'أحجار كريمة',
  rare: 'نادرة فاخرة',
  royal: 'ملكية حصرية',
};

interface MaterialPalette {
  key: string;
  name: string;
  subtitle: string;
  finish: BeadFinish;
  primary: string;
  secondary: string;
  highlight: string;
  cord: string;
  tassel: string;
  ring: string;
  glow: string;
}

const MATERIAL_PALETTES: MaterialPalette[] = [
  {
    key: 'emerald_classic',
    name: 'الزمرد الأخضر',
    subtitle: 'لون إسلامي هادئ بلمعة زجاجية صافية',
    finish: 'glossy',
    primary: '#059669',
    secondary: '#064e3b',
    highlight: '#6ee7b7',
    cord: '#d97706',
    tassel: '#f59e0b',
    ring: '#fbbf24',
    glow: 'rgba(16, 185, 129, 0.35)',
  },
  {
    key: 'amber_baltic',
    name: 'كهرمان بلطيقي',
    subtitle: 'عسلي دافئ شفاف كالكهرمان الطبيعي',
    finish: 'crystal',
    primary: '#d97706',
    secondary: '#78350f',
    highlight: '#fde68a',
    cord: '#92400e',
    tassel: '#fbbf24',
    ring: '#f59e0b',
    glow: 'rgba(245, 158, 11, 0.35)',
  },
  {
    key: 'turquoise_nishapur',
    name: 'فيروز نيسابوري',
    subtitle: 'زرقة فيروزية صافية بعروق ذهبية لطيفة',
    finish: 'glossy',
    primary: '#06b6d4',
    secondary: '#155e75',
    highlight: '#a5f3fc',
    cord: '#b45309',
    tassel: '#f59e0b',
    ring: '#67e8f9',
    glow: 'rgba(6, 182, 212, 0.35)',
  },
  {
    key: 'oud_cambodi',
    name: 'خشب العود الكمبودي',
    subtitle: 'خشب داكن طبيعي بملمس دافئ وأصيل',
    finish: 'wood',
    primary: '#7c2d12',
    secondary: '#3b1508',
    highlight: '#d6a47a',
    cord: '#b45309',
    tassel: '#d97706',
    ring: '#eab308',
    glow: 'rgba(146, 64, 14, 0.35)',
  },
  {
    key: 'lapis_royal',
    name: 'لازورد ملكي',
    subtitle: 'أزرق سماوي عميق مرصع ببريق النجوم',
    finish: 'glossy',
    primary: '#1d4ed8',
    secondary: '#172554',
    highlight: '#93c5fd',
    cord: '#ca8a04',
    tassel: '#facc15',
    ring: '#60a5fa',
    glow: 'rgba(59, 130, 246, 0.35)',
  },
  {
    key: 'aqeeq_yemeni',
    name: 'عقيق يماني أحمر',
    subtitle: 'حمرة قانية عميقة من أجود العقيق اليماني',
    finish: 'crystal',
    primary: '#be123c',
    secondary: '#4c0519',
    highlight: '#fda4af',
    cord: '#9a3412',
    tassel: '#f59e0b',
    ring: '#fb7185',
    glow: 'rgba(225, 29, 72, 0.35)',
  },
  {
    key: 'pearl_bahrain',
    name: 'لؤلؤ الخليج الأبيض',
    subtitle: 'بياض لؤلؤي ناصع ببريق قزحي ناعم',
    finish: 'glossy',
    primary: '#f1f5f9',
    secondary: '#94a3b8',
    highlight: '#ffffff',
    cord: '#cbd5e1',
    tassel: '#eab308',
    ring: '#e2e8f0',
    glow: 'rgba(226, 232, 240, 0.45)',
  },
  {
    key: 'ebony_night',
    name: 'خشب الأبانوس الأسود',
    subtitle: 'فحمي فاخر بلمعة حريرية وخيوط فضية',
    finish: 'matte',
    primary: '#1e293b',
    secondary: '#020617',
    highlight: '#64748b',
    cord: '#94a3b8',
    tassel: '#cbd5e1',
    ring: '#94a3b8',
    glow: 'rgba(100, 116, 139, 0.35)',
  },
  {
    key: 'amethyst_purple',
    name: 'جمشت أرجواني',
    subtitle: 'بنفسجي ملكي شفاف يعكس الضوء بأناقة',
    finish: 'crystal',
    primary: '#7e22ce',
    secondary: '#3b0764',
    highlight: '#d8b4fe',
    cord: '#a855f7',
    tassel: '#fbbf24',
    ring: '#c084fc',
    glow: 'rgba(168, 85, 247, 0.35)',
  },
  {
    key: 'sandalwood_gold',
    name: 'خشب الصندل العطري',
    subtitle: 'بني ذهبي هادئ برائحة الخشب العتيق',
    finish: 'wood',
    primary: '#b45309',
    secondary: '#451a03',
    highlight: '#fcd34d',
    cord: '#78350f',
    tassel: '#d97706',
    ring: '#fbbf24',
    glow: 'rgba(217, 119, 6, 0.32)',
  },
  {
    key: 'gold_andalus',
    name: 'ذهب أندلسي خالص',
    subtitle: 'بريق معدني ذهبي فاخر منقوش بعناية',
    finish: 'metallic',
    primary: '#eab308',
    secondary: '#713f12',
    highlight: '#fef08a',
    cord: '#854d0e',
    tassel: '#facc15',
    ring: '#fde047',
    glow: 'rgba(250, 204, 21, 0.42)',
  },
  {
    key: 'silver_medina',
    name: 'فضة المدينة المصقولة',
    subtitle: 'معدن فضي نقي بلمسة تراثية أنيقة',
    finish: 'metallic',
    primary: '#94a3b8',
    secondary: '#334155',
    highlight: '#f8fafc',
    cord: '#475569',
    tassel: '#e2e8f0',
    ring: '#cbd5e1',
    glow: 'rgba(148, 163, 184, 0.4)',
  },
  {
    key: 'rose_quartz',
    name: 'كوارتز وردي',
    subtitle: 'وردي رقيق شفاف يبعث على السكينة',
    finish: 'crystal',
    primary: '#ec4899',
    secondary: '#831843',
    highlight: '#fbcfe8',
    cord: '#be185d',
    tassel: '#f472b6',
    ring: '#f9a8d4',
    glow: 'rgba(236, 72, 153, 0.32)',
  },
  {
    key: 'malachite_green',
    name: 'حجر المالاكيت الملكي',
    subtitle: 'أخضر زمردي متموج بخطوط طبيعية فاخرة',
    finish: 'glossy',
    primary: '#16a34a',
    secondary: '#14532d',
    highlight: '#86efac',
    cord: '#ca8a04',
    tassel: '#eab308',
    ring: '#4ade80',
    glow: 'rgba(34, 197, 94, 0.35)',
  },
  {
    key: 'tiger_eye',
    name: 'عين النمر العسلي',
    subtitle: 'تموجات بنية وذهبية تعكس الضوء بقوة',
    finish: 'glossy',
    primary: '#a16207',
    secondary: '#422006',
    highlight: '#fde047',
    cord: '#713f12',
    tassel: '#f59e0b',
    ring: '#eab308',
    glow: 'rgba(202, 138, 4, 0.35)',
  },
  {
    key: 'coral_red',
    name: 'مرجان البحر الأحمر',
    subtitle: 'برتقالي مرجاني زاهي دافئ الملمس',
    finish: 'matte',
    primary: '#ea580c',
    secondary: '#7c2d12',
    highlight: '#fed7aa',
    cord: '#9a3412',
    tassel: '#fb923c',
    ring: '#fdba74',
    glow: 'rgba(234, 88, 12, 0.35)',
  },
  {
    key: 'jade_heaven',
    name: 'يشم السكينة الأخضر',
    subtitle: 'أخضر فستقي هادئ مصقول بحرفية عالية',
    finish: 'crystal',
    primary: '#10b981',
    secondary: '#065f46',
    highlight: '#a7f3d0',
    cord: '#047857',
    tassel: '#fbbf24',
    ring: '#34d399',
    glow: 'rgba(16, 185, 129, 0.35)',
  },
  {
    key: 'copper_damascus',
    name: 'نحاس دمشقي معتق',
    subtitle: 'نحاسي برونزي بلمعة شرقية تراثية',
    finish: 'metallic',
    primary: '#c2410c',
    secondary: '#431407',
    highlight: '#fdba74',
    cord: '#7c2d12',
    tassel: '#d97706',
    ring: '#f97316',
    glow: 'rgba(194, 65, 12, 0.35)',
  },
  {
    key: 'sapphire_sky',
    name: 'زفير السماء الصافي',
    subtitle: 'أزرق سماوي كريستالي يشع صفاءً',
    finish: 'crystal',
    primary: '#0284c7',
    secondary: '#0c4a6e',
    highlight: '#bae6fd',
    cord: '#0369a1',
    tassel: '#38bdf8',
    ring: '#7dd3fc',
    glow: 'rgba(14, 165, 233, 0.35)',
  },
  {
    key: 'olive_jerusalem',
    name: 'خشب زيتون القدس',
    subtitle: 'خشب زيتون مبارك بدرجات عسلية متداخلة',
    finish: 'wood',
    primary: '#65a30d',
    secondary: '#365314',
    highlight: '#d9f99d',
    cord: '#4d7c0f',
    tassel: '#eab308',
    ring: '#a3e635',
    glow: 'rgba(132, 204, 22, 0.32)',
  },
  {
    key: 'obsidian_star',
    name: 'سبج الليل اللامع',
    subtitle: 'زجاج بركاني أسود ببريق بنفسجي خافت',
    finish: 'glossy',
    primary: '#312e81',
    secondary: '#09090b',
    highlight: '#a5b4fc',
    cord: '#4338ca',
    tassel: '#c7d2fe',
    ring: '#818cf8',
    glow: 'rgba(99, 102, 241, 0.35)',
  },
  {
    key: 'indigo_maghrib',
    name: 'نيلي الغروب الهادئ',
    subtitle: 'مزيج النيلي العميق مع لمسة ذهبية',
    finish: 'matte',
    primary: '#4f46e5',
    secondary: '#1e1b4b',
    highlight: '#c7d2fe',
    cord: '#3730a3',
    tassel: '#fbbf24',
    ring: '#818cf8',
    glow: 'rgba(79, 70, 229, 0.35)',
  },
  {
    key: 'honey_topaz',
    name: 'توباز العسل الصافي',
    subtitle: 'ذهبي عنبري براق كضوء الفجر',
    finish: 'crystal',
    primary: '#f59e0b',
    secondary: '#92400e',
    highlight: '#fef3c7',
    cord: '#b45309',
    tassel: '#fde047',
    ring: '#fbbf24',
    glow: 'rgba(245, 158, 11, 0.4)',
  },
  {
    key: 'ivory_silk',
    name: 'عاج الحرير الدافئ',
    subtitle: 'كريمي دافئ بملمس ناعم ومريح للعين',
    finish: 'matte',
    primary: '#e7dcc8',
    secondary: '#8c7853',
    highlight: '#fffbeb',
    cord: '#a16207',
    tassel: '#d97706',
    ring: '#d6c198',
    glow: 'rgba(214, 193, 152, 0.35)',
  },
  {
    key: 'crimson_ruby',
    name: 'ياقوت الغار الفاخر',
    subtitle: 'ياقوت قرمزي متألق بحواف فضية ناعمة',
    finish: 'crystal',
    primary: '#dc2626',
    secondary: '#7f1d1d',
    highlight: '#fecaca',
    cord: '#991b1b',
    tassel: '#e2e8f0',
    ring: '#f87171',
    glow: 'rgba(239, 68, 68, 0.35)',
  },
  {
    key: 'mint_marble',
    name: 'مرمر النعناع الصافي',
    subtitle: 'تدرجات نعناعية فاتحة مع عروق بيضاء',
    finish: 'glossy',
    primary: '#14b8a6',
    secondary: '#115e59',
    highlight: '#99f6e4',
    cord: '#0f766e',
    tassel: '#fbbf24',
    ring: '#2dd4bf',
    glow: 'rgba(20, 184, 166, 0.35)',
  },
  {
    key: 'platinum_royal',
    name: 'بلاتين الحرم الملكي',
    subtitle: 'فضة بلاتينية براقة مرصعة بالذهب الأبيض',
    finish: 'metallic',
    primary: '#cbd5e1',
    secondary: '#475569',
    highlight: '#ffffff',
    cord: '#334155',
    tassel: '#facc15',
    ring: '#f1f5f9',
    glow: 'rgba(203, 213, 225, 0.45)',
  },
];

const SHAPES_ORDER: BeadShape[] = [
  'sphere',
  'oval',
  'faceted',
  'barrel',
  'octagon',
  'diamond',
  'lantern',
  'royal',
];

const SERIES_MODIFIERS: Array<{
  suffix: string;
  tier: BeadTier;
  minPrice: number;
  maxPrice: number;
  shimmer?: boolean;
}> = [
  { suffix: 'الكلاسيكية', tier: 'classic', minPrice: 500, maxPrice: 1400 },
  { suffix: 'المصقولة', tier: 'precious', minPrice: 1500, maxPrice: 2900 },
  { suffix: 'المضيئة', tier: 'rare', minPrice: 3000, maxPrice: 4950, shimmer: true },
  { suffix: 'السلطانية', tier: 'royal', minPrice: 5000, maxPrice: 7000, shimmer: true },
];

export const FREE_STARTER_TASBEEH_ID = 'tasbeeh_starter_emerald';

function buildTasbeehCatalog(): TasbeehSkin[] {
  const starter: TasbeehSkin = {
    id: FREE_STARTER_TASBEEH_ID,
    name: 'سبحة الزمرد الكلاسيكية',
    subtitle: 'السبحة الأساسية المجانية — خرز كروي أخضر زمردي أصيل',
    price: 0,
    shape: 'sphere',
    shapeLabel: BEAD_SHAPE_LABELS.sphere,
    finish: 'glossy',
    tier: 'classic',
    primaryColor: '#059669',
    secondaryColor: '#064e3b',
    highlightColor: '#6ee7b7',
    cordColor: '#d97706',
    tasselColor: '#f59e0b',
    ringAccent: '#fbbf24',
    glowColor: 'rgba(16, 185, 129, 0.35)',
  };

  // 27 palettes * 4 series = 108 unique shop tasbeehs (109 total including starter)
  const totalShopItems = MATERIAL_PALETTES.length * SERIES_MODIFIERS.length; // 108 items
  const shopItems: TasbeehSkin[] = [];

  let globalIndex = 0;
  for (let sIdx = 0; sIdx < SERIES_MODIFIERS.length; sIdx++) {
    const series = SERIES_MODIFIERS[sIdx];
    const countInSeries = MATERIAL_PALETTES.length;

    for (let pIdx = 0; pIdx < countInSeries; pIdx++) {
      const palette = MATERIAL_PALETTES[pIdx];
      // Spread shape evenly and uniquely across all combinations
      const shape = SHAPES_ORDER[(pIdx + sIdx * 3) % SHAPES_ORDER.length];
      const ratio = countInSeries > 1 ? pIdx / (countInSeries - 1) : 0;
      const rawPrice = series.minPrice + ratio * (series.maxPrice - series.minPrice);
      // Clean multiples of 50 between 500 and 7000
      let price = Math.round(rawPrice / 50) * 50;
      if (globalIndex === 0) price = 500;
      if (globalIndex === totalShopItems - 1) price = 7000;
      price = Math.min(7000, Math.max(500, price));

      shopItems.push({
        id: `tasbeeh_${palette.key}_${sIdx + 1}`,
        name: `سبحة ${palette.name} ${series.suffix}`,
        subtitle: `${palette.subtitle} · شكل ${BEAD_SHAPE_LABELS[shape]}`,
        price,
        shape,
        shapeLabel: BEAD_SHAPE_LABELS[shape],
        finish: palette.finish,
        tier: series.tier,
        primaryColor: palette.primary,
        secondaryColor: palette.secondary,
        highlightColor: palette.highlight,
        cordColor: palette.cord,
        tasselColor: palette.tassel,
        ringAccent: palette.ring,
        glowColor: palette.glow,
        shimmer: series.shimmer,
      });

      globalIndex += 1;
    }
  }

  return [starter, ...shopItems];
}

export const TASBEEH_CATALOG: TasbeehSkin[] = buildTasbeehCatalog();

export function getTasbeehSkinById(id?: string): TasbeehSkin {
  if (!id) return TASBEEH_CATALOG[0];
  return TASBEEH_CATALOG.find((item) => item.id === id) || TASBEEH_CATALOG[0];
}
