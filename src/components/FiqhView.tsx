import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  HelpCircle,
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Scale,
} from 'lucide-react';
import { FIQH_TOPICS } from '../data/islamicData';
import { toArabicDigits } from '../utils/prayerTimes';

interface FiqhViewProps {
  initialTopicId?: string | null;
}

export const FiqhView: React.FC<FiqhViewProps> = ({ initialTopicId = null }) => {
  const [selectedTopicId, setSelectedTopicId] = useState<string>(
    initialTopicId || FIQH_TOPICS[0].id
  );
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  useEffect(() => {
    if (initialTopicId && FIQH_TOPICS.some((t) => t.id === initialTopicId)) {
      setSelectedTopicId(initialTopicId);
    }
  }, [initialTopicId]);

  const activeIndex = FIQH_TOPICS.findIndex((t) => t.id === selectedTopicId);
  const activeTopic = activeIndex >= 0 ? FIQH_TOPICS[activeIndex] : FIQH_TOPICS[0];

  const prevTopic = activeIndex > 0 ? FIQH_TOPICS[activeIndex - 1] : null;
  const nextTopic =
    activeIndex >= 0 && activeIndex < FIQH_TOPICS.length - 1
      ? FIQH_TOPICS[activeIndex + 1]
      : null;

  // Cross-chapter search across all Fiqh rulings & FAQs
  const trimmedSearch = searchQuery.trim();
  const searchMatches =
    trimmedSearch.length >= 2
      ? FIQH_TOPICS.flatMap((topic) => {
          const matchingRulings = topic.rulings
            .filter(
              (r) =>
                r.title.includes(trimmedSearch) ||
                r.content.includes(trimmedSearch) ||
                (r.evidence && r.evidence.includes(trimmedSearch))
            )
            .map((r) => ({
              topicId: topic.id,
              category: topic.category,
              title: r.title,
              content: r.content,
              evidence: r.evidence,
              kind: 'حكم فقهي' as const,
            }));

          const matchingFaqs = topic.faqs
            .filter((f) => f.q.includes(trimmedSearch) || f.a.includes(trimmedSearch))
            .map((f) => ({
              topicId: topic.id,
              category: topic.category,
              title: `س: ${f.q}`,
              content: `ج: ${f.a}`,
              evidence: undefined,
              kind: 'فتوى ومسألة' as const,
            }));

          return [...matchingRulings, ...matchingFaqs];
        })
      : [];

  return (
    <div className="space-y-6 pb-28">
      {/* Top Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-teal-900 via-emerald-900 to-slate-900 text-white p-6 shadow-xl relative overflow-hidden">
        <div className="absolute inset-0 bg-islamic-pattern opacity-15 pointer-events-none" />
        <div className="relative z-10 text-center space-y-1.5">
          <span className="text-xs text-amber-300 font-semibold tracking-wider">
            الموسوعة الفقهية التعليمية الميسرة ({toArabicDigits(FIQH_TOPICS.length)} أبواب كاملة)
          </span>
          <h2 className="text-2xl font-bold font-cairo">
            الفقه الإسلامي الميسر الشامل
          </h2>
          <p className="text-xs text-emerald-100/90">
            «مَن يُرِدِ اللَّهُ بِهِ خَيْرًا يُفَقِّهْهُ فِي الدِّينِ» — أحكام العبادات والمعاملات والأسرة والأطعمة بالأدلة
          </p>
        </div>
      </div>

      {/* Search Across All Fiqh Chapters */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="ابحث في كل أبواب الفقه (الوضوء، سجود السهو، الربا، الطلاق، الزكاة، الصيام...)"
          className="w-full pl-4 pr-10 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-sm"
        />
      </div>

      {trimmedSearch.length >= 2 ? (
        /* Search Results Mode */
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap px-1 text-xs font-bold text-slate-600 dark:text-slate-300">
            <span>نتائج البحث في الفقه ({toArabicDigits(searchMatches.length)})</span>
            <button
              onClick={() => setSearchQuery('')}
              className="text-emerald-600 dark:text-emerald-400 hover:underline"
            >
              عرض الأبواب الفقهية
            </button>
          </div>

          {searchMatches.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 text-center text-xs text-slate-500 border border-slate-100 dark:border-slate-800">
              لم يتم العثور على مسائل مطابقة لكلمة «{trimmedSearch}». جرب كلمة أخرى أو تصفح الأبواب.
            </div>
          ) : (
            searchMatches.map((item, idx) => (
              <div
                key={idx}
                className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-100 dark:border-slate-800 shadow-sm space-y-2"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-0.5 rounded-full">
                    {item.category} · {item.kind}
                  </span>
                  <button
                    onClick={() => {
                      setSelectedTopicId(item.topicId);
                      setSearchQuery('');
                      setOpenFaqIndex(null);
                    }}
                    className="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline"
                  >
                    فتح الباب كاملاً ←
                  </button>
                </div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 font-cairo">
                  {item.title}
                </h4>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {item.content}
                </p>
                {item.evidence && (
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-quran bg-emerald-50/50 dark:bg-emerald-950/30 p-2.5 rounded-xl">
                    {item.evidence}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      ) : (
        <>
          {/* Topics Selector Grid/Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {FIQH_TOPICS.map((topic, idx) => {
              const isSelected = activeTopic.id === topic.id;
              return (
                <button
                  key={topic.id}
                  onClick={() => {
                    setSelectedTopicId(topic.id);
                    setOpenFaqIndex(0);
                  }}
                  className={`min-w-0 p-3 rounded-2xl text-right transition-all border shadow-sm flex flex-col justify-between gap-1 ${
                    isSelected
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-emerald-700/20'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-100 dark:border-slate-800 hover:border-emerald-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 flex-wrap w-full">
                    <span
                      className={`text-[10px] font-mono font-bold ${
                        isSelected ? 'text-amber-200' : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      الباب {toArabicDigits(idx + 1)}
                    </span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-md ${
                        isSelected
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                      }`}
                    >
                      {toArabicDigits(topic.rulings.length)} مسائل
                    </span>
                  </div>
                  <span className="text-xs font-bold leading-snug break-words w-full">{topic.category}</span>
                </button>
              );
            })}
          </div>

          {/* Main Topic Content Card */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-7 border border-slate-100 dark:border-slate-800 shadow-sm space-y-6">
            <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-400 mb-1">
                <Scale className="w-4 h-4" />
                <span>{activeTopic.category}</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 font-cairo">
                {activeTopic.title}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                {activeTopic.intro}
              </p>
            </div>

            {/* Detailed Rulings */}
            <div className="space-y-4">
              <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-emerald-600" />
                <span>
                  الأحكام والشروط الفقهية بالتفصيل ({toArabicDigits(activeTopic.rulings.length)} محاور):
                </span>
              </h4>

              {activeTopic.rulings.map((r, idx) => (
                <div
                  key={idx}
                  className="p-4 sm:p-5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 space-y-2.5"
                >
                  <h5 className="text-sm sm:text-base font-bold text-emerald-900 dark:text-emerald-300 font-cairo">
                    {r.title}
                  </h5>
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed text-justify">
                    {r.content}
                  </p>
                  {r.evidence && (
                    <div className="text-xs text-emerald-800 dark:text-emerald-300 font-quran bg-emerald-50/70 dark:bg-emerald-950/35 p-3 rounded-xl border border-emerald-100 dark:border-emerald-900/40">
                      <strong className="font-cairo text-[11px] block text-amber-700 dark:text-amber-300 mb-0.5">
                        الدليل الشرعي:
                      </strong>
                      {r.evidence}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* FAQs Accordion */}
            {activeTopic.faqs.length > 0 && (
              <div className="space-y-2.5 pt-4 border-t border-slate-100 dark:border-slate-800">
                <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 text-amber-500" />
                  <span>أسئلة وفتاوى شائعة للمراجعة ({toArabicDigits(activeTopic.faqs.length)}):</span>
                </h4>

                {activeTopic.faqs.map((faq, idx) => {
                  const isOpen = openFaqIndex === idx;
                  return (
                    <div
                      key={idx}
                      className="rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/30 overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                        className="w-full p-3.5 text-right flex items-center justify-between gap-2"
                      >
                        <span className="text-xs sm:text-sm font-bold text-amber-950 dark:text-amber-300">
                          س: {faq.q}
                        </span>
                        {isOpen ? (
                          <ChevronUp className="w-4 h-4 text-amber-600 shrink-0" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-amber-600 shrink-0" />
                        )}
                      </button>
                      {isOpen && (
                        <div className="px-3.5 pb-3.5 pt-1 text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed border-t border-amber-200/40 dark:border-amber-900/30">
                          <strong>ج:</strong> {faq.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Next / Prev Fiqh Chapter Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
              {prevTopic ? (
                <button
                  onClick={() => {
                    setSelectedTopicId(prevTopic.id);
                    setOpenFaqIndex(0);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="max-w-full px-3.5 sm:px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-emerald-50 flex items-center gap-1.5"
                >
                  <ChevronRight className="w-4 h-4 shrink-0" />
                  <span className="truncate">{prevTopic.category}</span>
                </button>
              ) : (
                <div />
              )}

              {nextTopic ? (
                <button
                  onClick={() => {
                    setSelectedTopicId(nextTopic.id);
                    setOpenFaqIndex(0);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="max-w-full px-3.5 sm:px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-bold text-white flex items-center gap-1.5 shadow-sm"
                >
                  <span className="truncate">الباب التالي: {nextTopic.category}</span>
                  <ChevronLeft className="w-4 h-4 shrink-0" />
                </button>
              ) : (
                <div />
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
