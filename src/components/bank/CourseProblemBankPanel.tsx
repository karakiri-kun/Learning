import { memo, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Database,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  queryUnifiedProblemBank,
  type ActiveBankCourseId,
  type UnifiedProblemModality,
  type UnifiedProblemRecord,
} from '../../data/unifiedProblemBankDb';
import type {
  CloudCustomProblemRecord,
  CloudProblemAttemptRecord,
} from '../../utils/cloudSyncMerge';

export interface CourseProblemBankPanelProps {
  courseId: ActiveBankCourseId;
  courseTitle: string;
  customProblems: readonly CloudCustomProblemRecord[];
  recentAttempts: readonly CloudProblemAttemptRecord[];
  isSolved: (record: UnifiedProblemRecord) => boolean;
  onSelectRecord: (record: UnifiedProblemRecord) => void;
  onEditCustom?: (record: UnifiedProblemRecord) => void;
  onDeleteCustom?: (problemId: string) => void;
  onOpenAddCustom?: () => void;
  activeRecordId?: string;
}

const MODALITY_LABELS: Record<UnifiedProblemModality, string> = {
  'guided-task': 'Guided Step',
  'predict-rustc': 'Predict',
  'coding-drill': 'Coding Drill',
  'camp-diagnostic': 'Camp Check',
  'math-problem': 'Problem',
  'exam-trap': 'Concept Check',
};

const MODALITY_OPTIONS_BY_COURSE: Record<ActiveBankCourseId, readonly UnifiedProblemModality[]> = {
  rust: ['guided-task', 'predict-rustc', 'coding-drill', 'camp-diagnostic'],
  ieee754: ['math-problem', 'exam-trap'],
  probability: ['math-problem', 'exam-trap'],
  'signals-systems': ['math-problem', 'exam-trap'],
  'linear-algebra': ['math-problem', 'exam-trap'],
  'engineering-math': ['math-problem', 'exam-trap'],
  microprocessor: ['math-problem', 'exam-trap'],
};

export const CourseProblemBankPanel = memo(function CourseProblemBankPanel({
  courseId,
  courseTitle,
  customProblems,
  recentAttempts,
  isSolved,
  onSelectRecord,
  onEditCustom,
  onDeleteCustom,
  onOpenAddCustom,
  activeRecordId,
}: CourseProblemBankPanelProps) {
  const [search, setSearch] = useState('');
  const [modalityFilter, setModalityFilter] = useState<UnifiedProblemModality | 'case-study' | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unsolved' | 'verified' | 'custom'>('all');

  const allCourseItems = useMemo(
    () => queryUnifiedProblemBank({ courseId }, customProblems),
    [courseId, customProblems]
  );

  const attemptCountByProblemId = useMemo(() => {
    const map = new Map<string, number>();
    for (const att of recentAttempts) {
      map.set(att.problemId, (map.get(att.problemId) ?? 0) + 1);
    }
    return map;
  }, [recentAttempts]);

  const filteredItems = useMemo(() => {
    const base = queryUnifiedProblemBank(
      {
        courseId,
        modality:
          modalityFilter === 'all' || modalityFilter === 'case-study'
            ? undefined
            : modalityFilter,
        source: statusFilter === 'custom' ? 'custom' : undefined,
        search,
      },
      customProblems
    );

    const bySubMode =
      modalityFilter === 'case-study'
        ? base.filter((r) => r.subMode === 'case-study')
        : base;

    if (statusFilter === 'unsolved') return bySubMode.filter((r) => !isSolved(r));
    if (statusFilter === 'verified') return bySubMode.filter((r) => isSolved(r));
    return bySubMode;
  }, [courseId, customProblems, isSolved, modalityFilter, search, statusFilter]);

  const verifiedCount = useMemo(
    () => allCourseItems.filter((r) => isSolved(r)).length,
    [allCourseItems, isSolved]
  );
  const customCount = useMemo(
    () => allCourseItems.filter((r) => r.source === 'custom').length,
    [allCourseItems]
  );

  const modalityOptions = MODALITY_OPTIONS_BY_COURSE[courseId];
  const hasCaseStudies = useMemo(
    () => allCourseItems.some((r) => r.subMode === 'case-study'),
    [allCourseItems]
  );

  return (
    <section
      aria-label={`${courseTitle} Dedicated Problem Bank`}
      data-testid={`course-problem-bank-${courseId}`}
      className="space-y-3"
    >
      {/* Header Summary Strip */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-primary">
            <Database
              className="w-3.5 h-3.5 shrink-0"
              style={{ color: 'var(--course-accent)' }}
              aria-hidden="true"
            />
            <span>Browse &amp; Filter Problems</span>
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
            Search across all topics in {courseTitle}
            {verifiedCount > 0 ? ` · ${verifiedCount} of ${allCourseItems.length} solved` : ` · ${allCourseItems.length} problems`}
            {customCount > 0 ? ` · ${customCount} personal` : ''}
          </div>
        </div>

        {onOpenAddCustom && (
          <button
            type="button"
            data-testid="bank-add-custom-btn"
            onClick={onOpenAddCustom}
            className="px-2.5 py-1 rounded text-xs font-medium bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.1] text-ink-primary inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Plus className="w-3.5 h-3.5" style={{ color: 'var(--course-accent)' }} aria-hidden="true" />
            <span>Add Problem</span>
          </button>
        )}
      </div>

      {/* Search & Filter Row */}
      <div className="space-y-2">
        <div className="relative">
          <Search
            className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            data-testid="bank-search-input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${courseTitle} problems, skills, or units...`}
            aria-label={`Search ${courseTitle} problem bank`}
            className="w-full pl-8 pr-3 py-1.5 rounded-md bg-surface-canvas border border-white/[0.09] text-xs text-ink-primary placeholder:text-[var(--text-muted)] focus:outline-none focus:border-white/25"
          />
        </div>

        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1 flex-wrap">
            <button
              type="button"
              data-testid="bank-filter-all"
              onClick={() => setModalityFilter('all')}
              className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                modalityFilter === 'all'
                  ? 'bg-white/[0.1] text-white'
                  : 'text-[var(--text-muted)] hover:text-ink-primary'
              }`}
            >
              All Types
            </button>
            {modalityOptions.map((mod) => (
              <button
                key={mod}
                type="button"
                data-testid={`bank-filter-${mod}`}
                onClick={() => setModalityFilter(mod)}
                className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                  modalityFilter === mod
                    ? 'bg-white/[0.1] text-white'
                    : 'text-[var(--text-muted)] hover:text-ink-primary'
                }`}
              >
                {MODALITY_LABELS[mod]}
              </button>
            ))}
            {hasCaseStudies && (
              <button
                type="button"
                data-testid="bank-filter-case-study"
                onClick={() => setModalityFilter('case-study')}
                className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                  modalityFilter === 'case-study'
                    ? 'bg-white/[0.1] text-white'
                    : 'text-[var(--text-muted)] hover:text-ink-primary'
                }`}
              >
                Case Studies
              </button>
            )}
          </div>

          <select
            aria-label="Filter by completion status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | 'unsolved' | 'verified' | 'custom')
            }
            className="px-2 py-1 rounded bg-surface-canvas border border-white/[0.09] text-[11px] text-ink-secondary focus:outline-none"
          >
            <option value="all">All Status</option>
            <option value="unsolved">Not yet solved</option>
            <option value="verified">Solved</option>
            {(onOpenAddCustom || customCount > 0) && (
              <option value="custom">Personal ({customCount})</option>
            )}
          </select>
        </div>
      </div>

      {/* Problem Bank List */}
      {filteredItems.length === 0 ? (
        <div className="py-8 text-center text-xs text-[var(--text-muted)] border-y border-white/[0.06]">
          No problems match these filters in the {courseTitle} bank.
        </div>
      ) : (
        <div
          data-testid="course-problem-bank-list"
          className="divide-y divide-white/[0.06] border-y border-white/[0.06] max-h-[520px] overflow-y-auto"
        >
          {filteredItems.slice(0, 80).map((record) => {
            const solved = isSolved(record);
            const isActive = activeRecordId === record.id;
            const attempts = attemptCountByProblemId.get(record.id) ?? 0;

            return (
              <div
                key={`${record.courseId}:${record.id}`}
                className={`flex items-center justify-between gap-2 py-2.5 px-2.5 transition-colors ${
                  isActive ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'
                }`}
              >
                <button
                  type="button"
                  data-testid={`bank-item-${record.id}`}
                  onClick={() => onSelectRecord(record)}
                  className="flex-1 min-w-0 text-left space-y-0.5"
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-mono text-[var(--text-muted)] flex-wrap">
                    <span style={{ color: 'var(--course-accent)' }}>{record.unitLabel}</span>
                    <span aria-hidden="true" className="text-white/20">·</span>
                    <span>{MODALITY_LABELS[record.modality]}</span>
                    <span aria-hidden="true" className="text-white/20">·</span>
                    <span>{record.microSkillCode}</span>
                    {record.source === 'custom' && (
                      <>
                        <span aria-hidden="true" className="text-white/20">·</span>
                        <span className="text-sky-300">Personal</span>
                      </>
                    )}
                    {attempts > 0 && (
                      <>
                        <span aria-hidden="true" className="text-white/20">·</span>
                        <span>{attempts}x logged</span>
                      </>
                    )}
                  </div>
                  <div className="text-xs font-medium text-ink-primary truncate">{record.title}</div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  {record.source === 'custom' && onEditCustom && (
                    <button
                      type="button"
                      data-testid={`bank-edit-${record.id}`}
                      aria-label={`Edit custom problem ${record.title}`}
                      onClick={() => onEditCustom(record)}
                      className="p-1 rounded text-[var(--text-muted)] hover:text-sky-300 hover:bg-white/[0.06] transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                  {record.source === 'custom' && onDeleteCustom && (
                    <button
                      type="button"
                      data-testid={`bank-delete-${record.id}`}
                      aria-label={`Delete custom problem ${record.title}`}
                      onClick={() => onDeleteCustom(record.id)}
                      className="p-1 rounded text-[var(--text-muted)] hover:text-rose-300 hover:bg-white/[0.06] transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                  {solved ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  ) : (
                    <ArrowRight className="w-3.5 h-3.5 text-ink-muted shrink-0" aria-hidden="true" />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
});
