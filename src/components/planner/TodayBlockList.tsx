import { CheckCircle2, Circle, Play } from 'lucide-react';
import type {
  FocusTimerState,
  PlannerMetrics,
  ScheduledStudyBlock,
} from '../../types/workbench';

interface TodayBlockListProps {
  isConfigured: boolean;
  todayBlocks: ScheduledStudyBlock[];
  upcomingBlocks: ScheduledStudyBlock[];
  metrics: PlannerMetrics;
  timer: FocusTimerState;
  onLaunchBlock: (block: ScheduledStudyBlock) => void;
  onToggleBlockComplete: (blockId: string) => void;
  onOpenSetup: () => void;
  onOpenCalendar: () => void;
}

const BLOCK_KIND_META: Record<ScheduledStudyBlock['kind'], { label: string; color: string }> = {
  'spaced-review': { label: 'Spaced Review', color: 'text-sky-300' },
  'mastery-gate': { label: 'Mastery Gate', color: 'text-amber-300' },
  'synthesis-sprint': { label: 'Synthesis Sprint', color: 'text-emerald-300' },
  'lesson-tasks': { label: 'Guided Tasks', color: 'text-[#C4C9D4]' },
};

export function TodayBlockList({
  isConfigured,
  todayBlocks,
  upcomingBlocks,
  metrics,
  timer,
  onLaunchBlock,
  onToggleBlockComplete,
  onOpenSetup,
  onOpenCalendar,
}: TodayBlockListProps) {
  const nextPendingBlockId = todayBlocks.find((b) => b.status !== 'completed')?.id ?? null;

  return (
    <>
      <section aria-labelledby="today-queue-heading" className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 id="today-queue-heading" className="text-sm font-semibold text-[#ECEEF2]">
            Today&apos;s Committed Blocks ({metrics.todayKey})
          </h3>
          <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
            {metrics.todayCompletedCount}/{todayBlocks.length} done
          </span>
        </div>

        {todayBlocks.length === 0 ? (
          <div className="p-4 rounded-md bg-[var(--surface-elevated)] border border-white/[0.07] text-xs text-[#9BA3B0] flex items-center justify-between gap-3 flex-wrap">
            <span>
              {isConfigured
                ? 'No blocks scheduled for today (rest day or all today’s blocks completed).'
                : 'No schedule built yet. Curate your mastery plan to populate today’s mission queue.'}
            </span>
            <button
              type="button"
              onClick={isConfigured ? onOpenCalendar : onOpenSetup}
              style={{ color: 'var(--course-accent)' }}
              className="text-xs font-medium hover:brightness-110 whitespace-nowrap shrink-0 transition-all"
            >
              {isConfigured ? 'Inspect Calendar →' : 'Curate Plan →'}
            </button>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06] border border-white/[0.08] rounded-md bg-[var(--surface-elevated)] overflow-hidden">
            {todayBlocks.map((block) => {
              const isActive = timer.activeBlockId === block.id && timer.phase === 'focus';
              const isDone = block.status === 'completed';
              const isNextUp = !isDone && block.id === nextPendingBlockId;
              const isManual = block.kind === 'spaced-review';
              const meta = BLOCK_KIND_META[block.kind];
              const actionHint = isDone
                ? 'Verified by rustc & Mastery Gate'
                : isManual
                  ? `Mark "${block.title}" done`
                  : `Launch "${block.title}" — checks off automatically when verified`;

              return (
                <div
                  key={block.id}
                  data-testid={`today-block-${block.id}`}
                  className={`px-3.5 py-3 flex items-center justify-between gap-3 ${
                    isActive ? 'bg-white/[0.05]' : isNextUp ? 'bg-white/[0.025]' : ''
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => (isManual || isDone ? onToggleBlockComplete(block.id) : onLaunchBlock(block))}
                      title={actionHint}
                      aria-label={actionHint}
                      className="mt-0.5 text-[var(--text-muted)] hover:text-white shrink-0 transition-colors"
                    >
                      {isDone ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                      ) : (
                        <Circle
                          className="w-4 h-4"
                          style={isNextUp ? { color: 'var(--course-accent)' } : undefined}
                          aria-hidden="true"
                        />
                      )}
                    </button>
                    <div className="min-w-0">
                      <div className="text-xs font-mono tabular-nums text-[var(--text-muted)] flex items-center gap-1.5 flex-wrap">
                        <span>{block.startTime}</span>
                        <span aria-hidden="true">·</span>
                        <span>{block.durationMinutes}m</span>
                        <span aria-hidden="true">·</span>
                        <span className={meta.color}>{meta.label}</span>
                        {isDone && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-400 font-medium">Verified</span>
                          </>
                        )}
                        {isNextUp && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium" style={{ color: 'var(--course-accent)' }}>
                              Up next
                            </span>
                          </>
                        )}
                      </div>
                      <div
                        className={`text-[13px] font-semibold mt-0.5 ${
                          isDone ? 'line-through text-[#7B8291]' : 'text-[#F3F4F6]'
                        }`}
                      >
                        {block.title}
                      </div>
                      <div className="text-xs text-[#9CA3AF] mt-0.5 line-clamp-1">{block.subtitle}</div>
                    </div>
                  </div>

                  {!isDone && (
                    <button
                      type="button"
                      data-testid={`launch-block-${block.id}`}
                      onClick={() => onLaunchBlock(block)}
                      style={
                        isActive || isNextUp
                          ? { backgroundColor: 'color-mix(in srgb, var(--course-accent) 82%, #0B0D11)' }
                          : undefined
                      }
                      className={`px-2.5 py-1.5 text-xs font-medium rounded whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-all ${
                        isActive || isNextUp
                          ? 'text-white hover:brightness-110'
                          : 'bg-white/[0.06] hover:bg-white/[0.11] text-[#F3F4F6]'
                      }`}
                    >
                      <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                      <span>{isActive ? 'Active' : isNextUp ? 'Start' : 'Focus'}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Upcoming Preview */}
      {upcomingBlocks.length > 0 && (
        <section aria-labelledby="upcoming-blocks-heading" className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 id="upcoming-blocks-heading" className="text-xs font-semibold text-[#C4C9D4]">
              Coming Up Next
            </h3>
            <button
              type="button"
              onClick={onOpenCalendar}
              style={{ color: 'var(--course-accent)' }}
              className="text-xs hover:brightness-110 whitespace-nowrap shrink-0 transition-all"
            >
              Full Calendar →
            </button>
          </div>
          <div className="divide-y divide-white/[0.05] border border-white/[0.07] rounded-md bg-[#12151C]">
            {upcomingBlocks.map((blk) => (
              <div
                key={blk.id}
                className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0 truncate">
                  <span className="font-mono tabular-nums text-[var(--text-muted)] mr-2">
                    {blk.date} {blk.startTime}
                  </span>
                  <span className="text-[#E5E7EB] font-medium">{blk.title}</span>
                </div>
                <span className="font-mono tabular-nums text-[var(--text-muted)] shrink-0">
                  {blk.durationMinutes}m
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
