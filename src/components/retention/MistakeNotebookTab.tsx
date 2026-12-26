import { memo, useMemo, useState } from 'react';
import { BookMarked, Radar } from 'lucide-react';
import { getCourseById } from '../../data/courseSummaryCatalog';
import {
  MISTAKE_PATTERN_META,
  MISTAKE_PATTERN_ORDER,
  type MistakeNotebookSummary,
  type MistakePatternCategory,
} from '../../utils/diagnostics/mistakeNotebook';

export interface MistakeNotebookTabProps {
  summary: MistakeNotebookSummary;
  onSaveNote: (key: string, note: string) => void;
}

type CategoryFilter = 'all' | MistakePatternCategory;

const CATEGORY_BADGE_STYLES: Readonly<Record<MistakePatternCategory, string>> = {
  'type-and-borrow': 'bg-orange-500/15 text-orange-200 border-orange-500/35',
  'sign-and-direction': 'bg-rose-500/15 text-rose-200 border-rose-500/35',
  'bounds-and-precision': 'bg-sky-500/15 text-sky-200 border-sky-500/35',
  'syntax-and-case': 'bg-amber-500/15 text-amber-200 border-amber-500/35',
  'conceptual-gap': 'bg-violet-500/15 text-violet-200 border-violet-500/35',
};

const CATEGORY_BAR_STYLES: Readonly<Record<MistakePatternCategory, string>> = {
  'type-and-borrow': 'bg-orange-400/80',
  'sign-and-direction': 'bg-rose-400/80',
  'bounds-and-precision': 'bg-sky-400/80',
  'syntax-and-case': 'bg-amber-400/80',
  'conceptual-gap': 'bg-violet-400/80',
};

export const MistakeNotebookTab = memo(function MistakeNotebookTab({
  summary,
  onSaveNote,
}: MistakeNotebookTabProps) {
  const [activeFilter, setActiveFilter] = useState<CategoryFilter>('all');
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});

  const countsByCategory = useMemo(() => {
    const map: Record<MistakePatternCategory, number> = {
      'type-and-borrow': 0,
      'sign-and-direction': 0,
      'bounds-and-precision': 0,
      'syntax-and-case': 0,
      'conceptual-gap': 0,
    };
    for (const entry of summary.entries) {
      map[entry.category] += 1;
    }
    return map;
  }, [summary.entries]);

  const filteredEntries = useMemo(
    () =>
      activeFilter === 'all'
        ? summary.entries
        : summary.entries.filter((entry) => entry.category === activeFilter),
    [activeFilter, summary.entries]
  );

  if (summary.entries.length === 0) {
    return (
      <div
        data-testid="mistake-notebook-empty"
        className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-6 text-center space-y-2"
      >
        <div className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-emerald-500/15 text-emerald-300 mx-auto">
          <BookMarked className="w-4 h-4" aria-hidden="true" />
        </div>
        <div className="text-sm font-semibold text-emerald-200">
          No Recorded Mistakes Yet
        </div>
        <p className="text-xs text-emerald-200/80 max-w-md mx-auto leading-relaxed">
          Failed problem attempts and Rust compiler errors across all 8 courses will appear here automatically so you can spot recurring patterns and log 1-line takeaways.
        </p>
      </div>
    );
  }

  const topPattern = summary.patternRadar[0];

  return (
    <div data-testid="mistake-notebook-tab" className="space-y-4">
      {/* Error-Pattern Radar */}
      <section className="rounded-xl bg-black/25 border border-subtle p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Radar className="w-4 h-4 text-violet-300 shrink-0" aria-hidden="true" />
            <h3 className="text-xs font-semibold text-ink-primary uppercase tracking-wider font-mono">
              Error-Pattern Radar
            </h3>
          </div>
          <span className="text-[11px] font-mono text-ink-muted tabular-nums">
            {summary.totalMisses} miss{summary.totalMisses === 1 ? '' : 'es'} across{' '}
            {summary.entries.length} item{summary.entries.length === 1 ? '' : 's'}
          </span>
        </div>

        {topPattern && (
          <div className="rounded-lg bg-white/[0.03] border border-subtle px-3 py-2.5 space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-ink-primary">
                #1 Pattern: {topPattern.label}
              </span>
              <span className="font-mono text-violet-300 tabular-nums">
                {topPattern.sharePct}% ({topPattern.missCount}×)
              </span>
            </div>
            <p className="text-[11px] text-ink-muted leading-relaxed">
              Remedy: {topPattern.remedy}
            </p>
          </div>
        )}

        <div className="space-y-2">
          {summary.patternRadar.map((item) => (
            <div key={item.category} className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="text-ink-secondary">{item.label}</span>
                <span className="text-ink-muted tabular-nums">
                  {item.missCount}× · {item.sharePct}%
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                <div
                  className={`h-full rounded-full ${CATEGORY_BAR_STYLES[item.category]}`}
                  style={{ width: `${Math.max(6, item.sharePct)}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 flex-wrap pt-1">
          <button
            type="button"
            onClick={() => setActiveFilter('all')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-mono transition-colors border ${
              activeFilter === 'all'
                ? 'bg-violet-500/20 text-violet-200 border-violet-500/40'
                : 'text-ink-muted hover:text-ink-primary bg-white/[0.04] border-subtle'
            }`}
          >
            All ({summary.entries.length})
          </button>
          {MISTAKE_PATTERN_ORDER.map((category) => {
            const count = countsByCategory[category];
            const isActive = activeFilter === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => setActiveFilter(category)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-mono transition-colors border ${
                  isActive
                    ? 'bg-violet-500/20 text-violet-200 border-violet-500/40'
                    : 'text-ink-muted hover:text-ink-primary bg-white/[0.04] border-subtle'
                }`}
              >
                {MISTAKE_PATTERN_META[category].shortLabel}
                {count > 0 ? ` (${count})` : ''}
              </button>
            );
          })}
        </div>
      </section>

      {/* Personal Mistake List */}
      <section className="space-y-2.5">
        {filteredEntries.length === 0 ? (
          <p className="text-xs text-ink-muted text-center py-4">
            No mistakes recorded in the {MISTAKE_PATTERN_META[activeFilter as MistakePatternCategory].label} category.
          </p>
        ) : (
          filteredEntries.map((entry) => {
            const courseShort = getCourseById(entry.courseId).shortTitle;
            const noteValue = draftNotes[entry.key] ?? entry.note;
            return (
              <div
                key={entry.key}
                className="rounded-xl border border-subtle bg-black/20 p-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2 flex-wrap">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-white/[0.07] text-ink-secondary border border-subtle">
                        {courseShort}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-mono border ${CATEGORY_BADGE_STYLES[entry.category]}`}
                      >
                        {MISTAKE_PATTERN_META[entry.category].shortLabel}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-ink-primary break-words">
                      {entry.title}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-rose-500/15 text-rose-200 border border-rose-500/30 shrink-0 tabular-nums">
                    {entry.missCount}× missed
                  </span>
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px] font-mono text-ink-muted">
                    Why I missed this
                  </span>
                  <input
                    type="text"
                    data-testid="mistake-note-input"
                    value={noteValue}
                    maxLength={240}
                    placeholder="Add a 1-line personal takeaway so you don't repeat this..."
                    onChange={(event) => {
                      const nextVal = event.target.value;
                      setDraftNotes((prev) => ({ ...prev, [entry.key]: nextVal }));
                      onSaveNote(entry.key, nextVal);
                    }}
                    className="w-full rounded-lg bg-black/30 border border-subtle px-3 py-1.5 text-xs text-ink-primary placeholder:text-ink-muted focus:outline-none focus:border-violet-400"
                  />
                </label>
              </div>
            );
          })
        )}
      </section>
    </div>
  );
});
