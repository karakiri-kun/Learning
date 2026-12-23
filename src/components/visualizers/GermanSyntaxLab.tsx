import { memo, useState } from 'react';
import { SurfaceCard } from '../ui/SurfaceCard';
import {
  SYNTAX_SENTENCES,
  type SyntaxToken,
} from '../../data/courses/germanReading/germanSyntaxLabData';

const TONE_CLASS_MAP: Readonly<Record<SyntaxToken['tone'], string>> = {
  sky: 'border-sky-500/40 bg-sky-500/10 text-sky-200 hover:bg-sky-500/20',
  amber: 'border-amber-500/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20',
  emerald: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20',
  rose: 'border-rose-500/40 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20',
};

interface GermanSyntaxLabProps {
  moduleId?: string;
}

/** Interactive German Clause & Case Decoder styled strictly with @theme tokens. */
export const GermanSyntaxLab = memo(function GermanSyntaxLab({ moduleId }: GermanSyntaxLabProps) {
  const initialIdx = Math.max(0, SYNTAX_SENTENCES.findIndex((s) => s.moduleId === moduleId));
  const [sentenceIdx, setSentenceIdx] = useState<number>(initialIdx);
  const [tokenIdx, setTokenIdx] = useState<number>(0);

  const activeSentence = SYNTAX_SENTENCES[sentenceIdx] ?? SYNTAX_SENTENCES[0];
  const activeToken = activeSentence.tokens[tokenIdx] ?? activeSentence.tokens[0];

  return (
    <SurfaceCard elevation="panel" padding="none" data-testid="german-syntax-lab" className="p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-mono uppercase tracking-wider text-ink-muted">Clause &amp; Case Decoder</div>
        <div className="text-xs text-ink-secondary">Tap any word to inspect its role &amp; case rule</div>
      </div>

      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Sample German sentences">
        {SYNTAX_SENTENCES.map((sent, idx) => {
          const active = idx === sentenceIdx;
          return (
            <button
              key={sent.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => { setSentenceIdx(idx); setTokenIdx(0); }}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors border cursor-pointer ${
                active
                  ? 'bg-surface-interactive border-strong text-ink-primary'
                  : 'bg-surface-elevated border-subtle text-ink-muted hover:text-ink-primary'
              }`}
            >
              {sent.topicLabel}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2 py-2" aria-label="Interactive German sentence tokens">
        {activeSentence.tokens.map((tok, idx) => (
          <button
            key={`${activeSentence.id}-${tok.text}-${idx}`}
            type="button"
            data-testid={`ger-token-${idx}`}
            aria-pressed={idx === tokenIdx}
            onClick={() => setTokenIdx(idx)}
            className={`px-3 py-2 rounded-xl border text-left transition-all cursor-pointer ${TONE_CLASS_MAP[tok.tone]} ${
              idx === tokenIdx ? 'ring-2 ring-white/40 scale-[1.02]' : 'opacity-85'
            }`}
          >
            <div className="text-sm font-semibold leading-tight">{tok.text}</div>
            <div className="text-[11px] font-mono opacity-85 mt-0.5">{tok.caseTag}</div>
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-subtle bg-surface-elevated p-3.5 space-y-1.5" data-testid="ger-token-inspector">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-semibold text-ink-primary">
            <span className="font-mono">{activeToken.text}</span>
            <span className="text-ink-muted font-normal"> · {activeToken.role}</span>
          </div>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded-md border border-subtle bg-surface-canvas text-ink-secondary">
            {activeToken.caseTag}
          </span>
        </div>
        <p className="text-xs sm:text-sm text-ink-secondary leading-relaxed">{activeToken.rule}</p>
        <div className="pt-2 border-t border-subtle text-xs text-ink-muted">
          Translation: <span className="text-ink-primary font-medium">{activeSentence.translation}</span>
        </div>
      </div>
    </SurfaceCard>
  );
});
