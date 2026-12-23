import type { InterpretiveTopicProgress } from '../../types/interpretive.ts';
import { Button } from '../ui/Button';
import { SurfaceCard } from '../ui/SurfaceCard';

export interface InsightLogEntry {
  readonly topicId: string;
  readonly number: number;
  readonly title: string;
  readonly progress: InterpretiveTopicProgress;
}

export interface InterpretiveInsightLogProps {
  breakthroughItems: readonly InsightLogEntry[];
  foggyItems: readonly InsightLogEntry[];
  onOpenTopic: (topicId: string) => void;
}

function formatRevisitDate(iso: string | null): string {
  if (!iso) return 'Scheduled soon';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return 'Scheduled soon';
  return new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function InterpretiveInsightLog({
  breakthroughItems,
  foggyItems,
  onOpenTopic,
}: InterpretiveInsightLogProps) {
  return (
    <main className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <header className="space-y-1">
          <h2 className="text-2xl font-semibold text-ink-primary">Insight Log</h2>
          <p className="text-sm text-ink-secondary">
            Saved breakthroughs and passages resting for a second reading.
          </p>
        </header>

        <section className="space-y-3" aria-label="Saved breakthroughs">
          <h3 className="text-sm font-semibold text-tone-ok">
            Breakthroughs ({breakthroughItems.length})
          </h3>
          {breakthroughItems.length === 0 ? (
            <SurfaceCard elevation="inset" padding="md">
              <p className="text-xs text-ink-muted">
                No breakthroughs saved yet. Mark a passage Breakthrough when a shift clicks.
              </p>
            </SurfaceCard>
          ) : (
            <div className="space-y-3">
              {breakthroughItems.map((item) => (
                <SurfaceCard key={item.topicId} elevation="panel" padding="md" className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-semibold text-ink-primary">
                      #{item.number} · {item.title}
                    </h4>
                    <Button variant="ghost" size="sm" onClick={() => onOpenTopic(item.topicId)}>
                      Revisit
                    </Button>
                  </div>
                  {item.progress.breakthroughSummary && (
                    <p className="text-sm text-ink-primary">{item.progress.breakthroughSummary}</p>
                  )}
                  {item.progress.reflectionNote && (
                    <p className="text-xs text-ink-secondary leading-relaxed">
                      {item.progress.reflectionNote}
                    </p>
                  )}
                </SurfaceCard>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3" aria-label="Scheduled second readings">
          <h3 className="text-sm font-semibold text-tone-warn">
            Second Reading Queue ({foggyItems.length})
          </h3>
          {foggyItems.length === 0 ? (
            <SurfaceCard elevation="inset" padding="md">
              <p className="text-xs text-ink-muted">
                No passages waiting for a second reading right now.
              </p>
            </SurfaceCard>
          ) : (
            <div className="space-y-3">
              {foggyItems.map((item) => (
                <SurfaceCard key={item.topicId} elevation="panel" padding="md" className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-semibold text-ink-primary">
                        #{item.number} · {item.title}
                      </h4>
                      <p className="text-xs text-ink-muted">
                        Revisit after {formatRevisitDate(item.progress.revisitAfterIso)}
                      </p>
                    </div>
                    <Button variant="secondary" size="sm" onClick={() => onOpenTopic(item.topicId)}>
                      Open passage
                    </Button>
                  </div>
                </SurfaceCard>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
