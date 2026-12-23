import { memo, useState } from 'react';
import { SurfaceCard } from '../ui/SurfaceCard';

interface SyntaxToken {
  readonly text: string;
  readonly role: string;
  readonly caseTag: string;
  readonly rule: string;
  readonly tone: 'sky' | 'amber' | 'emerald' | 'rose';
}

interface SyntaxSentence {
  readonly id: string;
  readonly moduleId: string;
  readonly topicLabel: string;
  readonly translation: string;
  readonly tokens: readonly SyntaxToken[];
}

const SYNTAX_SENTENCES: readonly SyntaxSentence[] = [
  {
    id: 'ger-m1-sent',
    moduleId: 'ger-m1',
    topicLabel: 'T1 · Compound & Gender',
    translation: 'the dream and the hospital',
    tokens: [
      { text: 'Der', role: 'Article', caseTag: 'Masc. Nom', rule: 'Matches masculine noun Traum (default nominative).', tone: 'sky' },
      { text: 'Traum', role: 'Noun', caseTag: 'Masc. sg.', rule: 'Cognate shift t → d reveals English "dream".', tone: 'amber' },
      { text: '/', role: 'Pair', caseTag: '—', rule: 'Compare a simple cognate noun with a compound noun.', tone: 'emerald' },
      { text: 'das', role: 'Article', caseTag: 'Neut. Nom', rule: 'Gender comes from the LAST word: das Haus.', tone: 'sky' },
      { text: 'Krankenhaus', role: 'Compound', caseTag: 'Neut. sg.', rule: 'Split right-to-left: Kranken- (sick) + -haus (house) → hospital.', tone: 'rose' },
    ],
  },
  {
    id: 'ger-m2-sent',
    moduleId: 'ger-m2',
    topicLabel: 'T2 · Inverted V2',
    translation: 'Today she is flying to Italy again.',
    tokens: [
      { text: 'Heute', role: 'Slot 1 (Topic)', caseTag: 'Time Adv.', rule: 'Non-subject fills slot 1, triggering V2 inversion (NOT a question).', tone: 'amber' },
      { text: 'fliegt', role: 'Slot 2 (V2)', caseTag: '3rd sg. -t', rule: 'Conjugated verb stays anchored in slot 2.', tone: 'emerald' },
      { text: 'sie', role: 'Slot 3 (Subj.)', caseTag: 'Nom sg.', rule: 'Lowercase sie + -t ending means "she" (not "they").', tone: 'sky' },
      { text: 'wieder', role: 'Adverb', caseTag: 'Manner', rule: 'Means "again" — modifies the action.', tone: 'amber' },
      { text: 'nach Italien', role: 'Prep. Phrase', caseTag: 'Dat. (place)', rule: 'nach + country/city without article = "to Italy".', tone: 'rose' },
    ],
  },
  {
    id: 'ger-m3-sent',
    moduleId: 'ger-m3',
    topicLabel: 'T3 · Inverted Cases',
    translation: 'The wolf kills the man.',
    tokens: [
      { text: 'Den', role: 'Object Article', caseTag: 'Masc. Akk', rule: 'den can NEVER be the subject of a verb!', tone: 'rose' },
      { text: 'Mann', role: 'Direct Object', caseTag: 'Masc. Akk', rule: 'Receives the action despite sitting first in the sentence.', tone: 'amber' },
      { text: 'tötet', role: 'Slot 2 (V2)', caseTag: '3rd sg. -t', rule: 'Singular verb agrees with singular der Wolf.', tone: 'emerald' },
      { text: 'der', role: 'Subject Article', caseTag: 'Masc. Nom', rule: 'Marks masculine nominative performer.', tone: 'sky' },
      { text: 'Wolf', role: 'Subject', caseTag: 'Masc. Nom', rule: 'Performs the action → goes first in English SVO.', tone: 'sky' },
    ],
  },
  {
    id: 'ger-m4-sent',
    moduleId: 'ger-m4',
    topicLabel: 'T4 · Adj vs. Adverb',
    translation: 'She has a beautifully painted picture.',
    tokens: [
      { text: 'Sie', role: 'Subject', caseTag: 'Nom sg.', rule: 'Capitalized only at sentence start; verb hat confirms "she".', tone: 'sky' },
      { text: 'hat', role: 'Slot 2 (V2)', caseTag: '3rd sg.', rule: 'Irregular present of haben ("has").', tone: 'emerald' },
      { text: 'ein', role: 'Article', caseTag: 'Neut. Akk', rule: 'Ambiguous neuter article — adjective ending supplies gender clue.', tone: 'sky' },
      { text: 'schön', role: 'Adverb (∅)', caseTag: 'No ending', rule: 'Bare stem before participle gemaltes → "beautifully" (not "beautiful").', tone: 'rose' },
      { text: 'gemaltes', role: 'Participle Adj.', caseTag: 'Strong -es', rule: 'Strong neuter -es matches Bild ("painted").', tone: 'amber' },
      { text: 'Bild', role: 'Direct Object', caseTag: 'Neut. Akk', rule: 'Core noun: das Bild ("picture").', tone: 'amber' },
    ],
  },
  {
    id: 'ger-m5-sent',
    moduleId: 'ger-m5',
    topicLabel: 'T5 · Two-Way Prep',
    translation: 'The student is sitting at the desk.',
    tokens: [
      { text: 'Der', role: 'Subject Article', caseTag: 'Masc. Nom', rule: 'Subject performer before masculine noun Student.', tone: 'sky' },
      { text: 'Student', role: 'Subject', caseTag: 'Masc. Nom', rule: 'Singular noun matching verb sitzt.', tone: 'sky' },
      { text: 'sitzt', role: 'Slot 2 (V2)', caseTag: 'Static verb', rule: 'Static position (no boundary crossed) forces two-way prep into dative.', tone: 'emerald' },
      { text: 'an', role: 'Two-Way Prep.', caseTag: '→ Dative', rule: 'an + static location = dative ("at"); contraction an dem = am.', tone: 'rose' },
      { text: 'dem', role: 'Prep. Article', caseTag: 'Masc. Dat', rule: 'dem marks masc./neut. dative singular.', tone: 'amber' },
      { text: 'Schreibtisch', role: 'Compound Obj.', caseTag: 'Masc. Dat', rule: 'Write + table (Schreib- + -tisch) → desk.', tone: 'amber' },
    ],
  },
];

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
