import { memo, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { CORE_RUST_GLOSSARY } from '../../data/curriculum';
import type { LessonSpec } from '../../types/workbench';

interface GlossaryTabProps {
  lesson: LessonSpec;
}

export const GlossaryTab = memo(function GlossaryTab({ lesson }: GlossaryTabProps) {
  const [glossaryQuery, setGlossaryQuery] = useState<string>('');
  const normalizedQuery = glossaryQuery.trim().toLowerCase();

  const filteredLessonTerms = useMemo(() => {
    if (!normalizedQuery) return lesson.glossaryTerms;
    return lesson.glossaryTerms.filter(
      (item) =>
        item.term.toLowerCase().includes(normalizedQuery) ||
        item.plainEnglish.toLowerCase().includes(normalizedQuery)
    );
  }, [lesson.glossaryTerms, normalizedQuery]);

  const filteredCoreTerms = useMemo(() => {
    if (!normalizedQuery) return CORE_RUST_GLOSSARY;
    return CORE_RUST_GLOSSARY.filter(
      (item) =>
        item.term.toLowerCase().includes(normalizedQuery) ||
        item.plainEnglish.toLowerCase().includes(normalizedQuery)
    );
  }, [normalizedQuery]);

  return (
    <div className="space-y-5">
      <div className="relative">
        <label htmlFor="glossary-search" className="sr-only">
          Search Rust beginner terms
        </label>
        <Search
          className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          id="glossary-search"
          type="text"
          value={glossaryQuery}
          onChange={(e) => setGlossaryQuery(e.target.value)}
          placeholder="Filter terms (e.g., mutable, u8, stdout, panic)..."
          className="w-full pl-8 pr-3 py-2 text-xs bg-[#111214] border border-[#282C35] rounded-md text-[#ECEEF2] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--course-accent)]"
        />
      </div>

      <section aria-labelledby="lesson-glossary-heading" className="space-y-2.5">
        <h2
          id="lesson-glossary-heading"
          className="text-xs font-semibold text-[var(--course-accent)]"
        >
          Lesson {lesson.id} Terms ({lesson.shortLabel})
        </h2>
        {filteredLessonTerms.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">No matching terms in this lesson.</p>
        ) : (
          <dl className="space-y-2.5">
            {filteredLessonTerms.map((item) => (
              <div
                key={item.term}
                className="p-3 rounded-md bg-[#1A1C22] border border-[#282C35] space-y-1"
              >
                <dt className="text-xs font-semibold text-[#F3F4F6]">{item.term}</dt>
                <dd className="text-xs leading-relaxed text-[#B8BECB]">
                  {item.plainEnglish}
                </dd>
                {item.example && (
                  <dd className="pt-1">
                    <code className="text-[11px] font-mono text-[#7DD3FC] bg-[#111214] px-2 py-0.5 rounded border border-[#24272E] inline-block max-w-full break-words [overflow-wrap:anywhere]">
                      {item.example}
                    </code>
                  </dd>
                )}
              </div>
            ))}
          </dl>
        )}
      </section>

      <section
        aria-labelledby="core-glossary-heading"
        className="space-y-2.5 pt-2 border-t border-[#24272E]"
      >
        <h2
          id="core-glossary-heading"
          className="text-xs font-semibold text-[#ECEEF2]"
        >
          Essential Rust &amp; Compiler Terms (Start From Zero)
        </h2>
        {filteredCoreTerms.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">No matching core terms.</p>
        ) : (
          <dl className="space-y-2.5">
            {filteredCoreTerms.map((item) => (
              <div
                key={item.term}
                className="p-3 rounded-md bg-[#1A1C22] border border-[#282C35] space-y-1"
              >
                <dt className="text-xs font-semibold text-[#F3F4F6]">{item.term}</dt>
                <dd className="text-xs leading-relaxed text-[#B8BECB]">
                  {item.plainEnglish}
                </dd>
                {item.example && (
                  <dd className="pt-1">
                    <code className="text-[11px] font-mono text-[#7DD3FC] bg-[#111214] px-2 py-0.5 rounded border border-[#24272E] inline-block max-w-full break-words [overflow-wrap:anywhere]">
                      {item.example}
                    </code>
                  </dd>
                )}
              </div>
            ))}
          </dl>
        )}
      </section>
    </div>
  );
});
