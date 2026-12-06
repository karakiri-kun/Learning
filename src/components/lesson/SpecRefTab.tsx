import { memo, useMemo } from 'react';
import type { LessonSpec } from '../../types/workbench';

interface SpecRefTabProps {
  lesson: LessonSpec;
  customNote: string;
  lessonErrorCounts: Record<string, number>;
  onClearErrorCounts: () => void;
}

export const SpecRefTab = memo(function SpecRefTab({
  lesson,
  customNote,
  lessonErrorCounts,
  onClearErrorCounts,
}: SpecRefTabProps) {
  const sortedCompilerFocus = useMemo(
    () =>
      Object.entries(lessonErrorCounts)
        .filter(([, count]) => count > 0)
        .sort((a, b) => b[1] - a[1]),
    [lessonErrorCounts]
  );

  return (
    <div className="space-y-5">
      <section aria-labelledby="how-to-code-ref-heading">
        <h2
          id="how-to-code-ref-heading"
          className="text-sm font-semibold text-[#ECEEF2] mb-2"
        >
          Quick Coding Rules
        </h2>
        <ul className="space-y-2 text-[13px] leading-relaxed text-[#C4C9D4]">
          {lesson.howToCode.map((point, idx) => (
            <li key={idx} className="flex items-start gap-2.5">
              <span className="font-mono text-xs text-[var(--course-accent)] mt-0.5 tabular-nums shrink-0">
                0{idx + 1}.
              </span>
              <span>{point}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="ref-notes-heading">
        <h2
          id="ref-notes-heading"
          className="text-sm font-semibold text-[#ECEEF2] mb-2.5"
        >
          Official Rust Reference Rules ({lesson.sections.join(', ')})
        </h2>
        <ul className="space-y-2.5 text-[13px] leading-relaxed text-[#C4C9D4]">
          {lesson.referenceNotes.map((note, idx) => (
            <li
              key={idx}
              className="p-3 rounded-md bg-[#1B1E24] border border-[#282C35]"
            >
              {note}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="ref-table-heading">
        <h2
          id="ref-table-heading"
          className="text-sm font-semibold text-[#ECEEF2] mb-2.5"
        >
          {lesson.specTableHeading}
        </h2>
        <div className="overflow-x-auto border border-[#282C35] rounded-md">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#1B1E24] border-b border-[#282C35] text-[#9CA3AF]">
                <th className="py-2 px-3 font-medium">Type / Syntax</th>
                <th className="py-2 px-3 font-medium">Size / Rule</th>
                <th className="py-2 px-3 font-medium">Validity &amp; Range</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#23262E]">
              {lesson.specTable.map((row) => (
                <tr key={row.item}>
                  <td className="py-2 px-3 font-mono text-[#F3F4F6] break-words [overflow-wrap:anywhere]">
                    {row.item}
                  </td>
                  <td className="py-2 px-3 text-[#C4C9D4] tabular-nums break-words">
                    {row.specDetail}
                  </td>
                  <td className="py-2 px-3 text-[#9CA3AF] font-mono tabular-nums break-words [overflow-wrap:anywhere]">
                    {row.rangeOrRule}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {sortedCompilerFocus.length > 0 && (
        <section
          aria-labelledby="compiler-focus-heading"
          className="p-3.5 rounded-md bg-[#1B1E25] border border-[#2C313D] space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <h2
              id="compiler-focus-heading"
              className="text-xs font-semibold text-[#F3F4F6]"
            >
              Your Compiler Focus (Lesson {lesson.id})
            </h2>
            <button
              type="button"
              onClick={onClearErrorCounts}
              className="text-[11px] font-medium text-[#9CA3AF] hover:text-[#ECEEF2] transition-colors focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] rounded px-1"
            >
              Clear
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {sortedCompilerFocus.map(([code, count]) => (
              <span
                key={code}
                className="px-2 py-1 text-[11px] font-mono tabular-nums text-[#F3A683] bg-[#131518] border border-[#2E3340] rounded-[4px]"
              >
                {code} ×{count}
              </span>
            ))}
          </div>

          <p className="text-xs leading-relaxed text-[#9CA3AF]">
            Future AI drills for Lesson {lesson.id} gently reinforce these compiler patterns.
          </p>
        </section>
      )}

      {customNote.trim() && (
        <section
          aria-labelledby="custom-note-heading"
          className="p-3.5 rounded-md bg-[#1C1F26] border border-[#2C313D]"
        >
          <h2
            id="custom-note-heading"
            className="text-xs font-semibold text-[var(--course-accent)] mb-1"
          >
            Your Active Curriculum Note (Lesson {lesson.id})
          </h2>
          <p className="text-[13px] leading-relaxed text-[#CBD1DC]">
            {customNote}
          </p>
        </section>
      )}
    </div>
  );
});
