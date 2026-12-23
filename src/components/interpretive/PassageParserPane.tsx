import { useMemo, useState } from 'react';
import type { InterpretivePassage, PassageGloss } from '../../types/interpretive.ts';
import { SurfaceCard } from '../ui/SurfaceCard';

export interface PassageParserPaneProps {
  passage: InterpretivePassage;
  openedGlossIds: readonly string[];
  onOpenGloss: (glossId: string) => void;
}

type ParagraphSegment =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'gloss'; readonly text: string; readonly gloss: PassageGloss };

function splitParagraphByGlosses(
  paragraph: string,
  glosses: readonly PassageGloss[]
): ParagraphSegment[] {
  const validGlosses = glosses
    .filter((g) => g.phrase.trim().length > 0)
    .sort((a, b) => b.phrase.length - a.phrase.length);
  if (validGlosses.length === 0) {
    return [{ kind: 'text', text: paragraph }];
  }

  const lower = paragraph.toLowerCase();
  const matches: Array<{ start: number; end: number; gloss: PassageGloss }> = [];

  for (const gloss of validGlosses) {
    const needle = gloss.phrase.toLowerCase();
    let searchFrom = 0;
    while (searchFrom < lower.length) {
      const idx = lower.indexOf(needle, searchFrom);
      if (idx === -1) break;
      const end = idx + needle.length;
      const overlaps = matches.some((m) => idx < m.end && end > m.start);
      if (!overlaps) {
        matches.push({ start: idx, end, gloss });
        break;
      }
      searchFrom = idx + 1;
    }
  }

  if (matches.length === 0) {
    return [{ kind: 'text', text: paragraph }];
  }

  matches.sort((a, b) => a.start - b.start);
  const segments: ParagraphSegment[] = [];
  let cursor = 0;
  for (const match of matches) {
    if (match.start > cursor) {
      segments.push({ kind: 'text', text: paragraph.slice(cursor, match.start) });
    }
    segments.push({
      kind: 'gloss',
      text: paragraph.slice(match.start, match.end),
      gloss: match.gloss,
    });
    cursor = match.end;
  }
  if (cursor < paragraph.length) {
    segments.push({ kind: 'text', text: paragraph.slice(cursor) });
  }
  return segments;
}

export function PassageParserPane({
  passage,
  openedGlossIds,
  onOpenGloss,
}: PassageParserPaneProps) {
  const [activeGlossId, setActiveGlossId] = useState<string | null>(null);

  const parsedParagraphs = useMemo(
    () => passage.paragraphs.map((p) => splitParagraphByGlosses(p, passage.glosses)),
    [passage.paragraphs, passage.glosses]
  );

  const activeGloss = useMemo(
    () => passage.glosses.find((g) => g.id === activeGlossId) ?? null,
    [passage.glosses, activeGlossId]
  );

  const openedSet = useMemo(() => new Set(openedGlossIds), [openedGlossIds]);

  const handleToggleGloss = (glossId: string) => {
    setActiveGlossId((prev) => (prev === glossId ? null : glossId));
    onOpenGloss(glossId);
  };

  return (
    <SurfaceCard elevation="panel" padding="lg" className="space-y-4">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-subtle pb-3">
        <div>
          <p className="text-[11px] uppercase tracking-wider text-ink-muted font-medium">
            Primary Passage
          </p>
          <h3 className="text-lg font-semibold text-ink-primary mt-0.5">{passage.title}</h3>
        </div>
        <cite className="not-italic text-xs font-mono text-ink-muted">
          {passage.sourceCitation}
        </cite>
      </header>

      <div className="max-w-[66ch] space-y-4 text-[15px] leading-[1.75] text-ink-secondary">
        {parsedParagraphs.map((segments, pIdx) => (
          <p key={`${passage.id}-p-${pIdx}`}>
            {segments.map((seg, sIdx) => {
              if (seg.kind === 'text') {
                return <span key={sIdx}>{seg.text}</span>;
              }
              const isOpen = activeGlossId === seg.gloss.id;
              const wasOpened = openedSet.has(seg.gloss.id);
              return (
                <button
                  key={`${seg.gloss.id}-${sIdx}`}
                  type="button"
                  data-testid={`passage-gloss-btn-${seg.gloss.id}`}
                  aria-expanded={isOpen}
                  onClick={() => handleToggleGloss(seg.gloss.id)}
                  className={[
                    'inline px-0.5 rounded-sm underline decoration-dotted underline-offset-4 transition-colors',
                    isOpen
                      ? 'bg-surface-interactive text-ink-primary decoration-solid'
                      : wasOpened
                        ? 'text-ink-primary hover:bg-surface-elevated'
                        : 'text-ink-primary decoration-white/40 hover:bg-surface-elevated',
                  ].join(' ')}
                >
                  {seg.text}
                </button>
              );
            })}
          </p>
        ))}
      </div>

      {activeGloss ? (
        <SurfaceCard
          elevation="elevated"
          padding="md"
          data-testid={`passage-gloss-card-${activeGloss.id}`}
          className="max-w-[66ch] space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-ink-primary">
              Gloss: &ldquo;{activeGloss.phrase}&rdquo;
            </span>
            <button
              type="button"
              onClick={() => setActiveGlossId(null)}
              className="text-xs text-ink-muted hover:text-ink-primary transition-colors"
            >
              Close
            </button>
          </div>
          <p className="text-sm leading-relaxed text-ink-secondary">
            {activeGloss.plainContext}
          </p>
          <p className="text-xs leading-relaxed text-ink-muted border-t border-subtle pt-2">
            <span className="font-medium text-ink-secondary">Tension to hold: </span>
            {activeGloss.tensionNote}
          </p>
        </SurfaceCard>
      ) : (
        passage.glosses.length > 0 && (
          <p className="text-xs text-ink-muted">
            Select any underlined phrase to inspect its plain context and interpretive tension.
          </p>
        )
      )}
    </SurfaceCard>
  );
}
