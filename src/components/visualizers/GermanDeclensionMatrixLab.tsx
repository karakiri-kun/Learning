import { memo, useMemo, useState } from 'react';
import type { GermanDeclensionMatrixSpec } from '../math/conceptEngine/types';

export type GermanCase = 'nom' | 'acc' | 'dat' | 'gen';
export type GermanGender = 'masc' | 'fem' | 'neut' | 'pl';
export type DeterminerKind = 'der-word' | 'ein-word' | 'strong-adj';

export interface DeclensionSlot {
  readonly caseId: GermanCase;
  readonly genderId: GermanGender;
  readonly form: string;
}

export const GERMAN_CASES: readonly { id: GermanCase; label: string; role: string }[] = [
  { id: 'nom', label: 'Nom', role: 'Subject (who acts)' },
  { id: 'acc', label: 'Acc', role: 'Direct object (what is acted on)' },
  { id: 'dat', label: 'Dat', role: 'Indirect object (to/for whom)' },
  { id: 'gen', label: 'Gen', role: 'Possession / "of the …"' },
];

export const GERMAN_GENDERS: readonly { id: GermanGender; label: string }[] = [
  { id: 'masc', label: 'Masc' },
  { id: 'fem', label: 'Fem' },
  { id: 'neut', label: 'Neut' },
  { id: 'pl', label: 'Plural' },
];

export const GERMAN_DECLENSION_TABLES: Record<
  DeterminerKind,
  Record<GermanCase, Record<GermanGender, string>>
> = {
  'der-word': {
    nom: { masc: 'der', fem: 'die', neut: 'das', pl: 'die' },
    acc: { masc: 'den', fem: 'die', neut: 'das', pl: 'die' },
    dat: { masc: 'dem', fem: 'der', neut: 'dem', pl: 'den' },
    gen: { masc: 'des', fem: 'der', neut: 'des', pl: 'der' },
  },
  'ein-word': {
    nom: { masc: 'kein', fem: 'keine', neut: 'kein', pl: 'keine' },
    acc: { masc: 'keinen', fem: 'keine', neut: 'kein', pl: 'keine' },
    dat: { masc: 'keinem', fem: 'keiner', neut: 'keinem', pl: 'keinen' },
    gen: { masc: 'keines', fem: 'keiner', neut: 'keines', pl: 'keiner' },
  },
  'strong-adj': {
    nom: { masc: '-er', fem: '-e', neut: '-es', pl: '-e' },
    acc: { masc: '-en', fem: '-e', neut: '-es', pl: '-e' },
    dat: { masc: '-em', fem: '-er', neut: '-em', pl: '-en' },
    gen: { masc: '-en', fem: '-er', neut: '-en', pl: '-er' },
  },
};

export function findAmbiguitySlots(
  determiner: DeterminerKind,
  surfaceForm: string
): readonly DeclensionSlot[] {
  const table = GERMAN_DECLENSION_TABLES[determiner];
  const target = surfaceForm.trim().toLowerCase();
  const matches: DeclensionSlot[] = [];
  for (const c of GERMAN_CASES) {
    for (const g of GERMAN_GENDERS) {
      const form = table[c.id][g.id];
      if (form.toLowerCase() === target) {
        matches.push({ caseId: c.id, genderId: g.id, form });
      }
    }
  }
  return matches;
}

interface ExampleSentence {
  readonly german: string;
  readonly highlight: string;
  readonly english: string;
  readonly clue: string;
}

const EXAMPLES_BY_SLOT: Record<string, ExampleSentence> = {
  'nom:masc': {
    german: 'Der Forscher analysiert die Daten.',
    highlight: 'Der Forscher',
    english: 'The researcher analyzes the data.',
    clue: 'Singular verb "analysiert" confirms "der Forscher" is Nominative masculine subject.',
  },
  'dat:fem': {
    german: 'Die Studie hilft der Theorie.',
    highlight: 'der Theorie',
    english: 'The study helps the theory.',
    clue: 'Dative verb "hilft" forces feminine "die Theorie" into Dative "der Theorie".',
  },
  'gen:fem': {
    german: 'Die Ergebnisse der Messung sind eindeutig.',
    highlight: 'der Messung',
    english: 'The results of the measurement are clear.',
    clue: 'Noun-after-noun without a preposition signals Genitive feminine ("of the measurement").',
  },
  'gen:pl': {
    german: 'Die Anzahl der Experimente steigt.',
    highlight: 'der Experimente',
    english: 'The number of the experiments rises.',
    clue: 'Plural noun "-e" right after "Anzahl" marks Genitive plural ("of the experiments").',
  },
  'acc:masc': {
    german: 'Den Artikel liest die Studentin heute.',
    highlight: 'Den Artikel',
    english: 'The student reads the article today.',
    clue: '"Den" + singular masculine noun is ALWAYS Accusative object — even in position 1!',
  },
  'dat:pl': {
    german: 'Mit den Ergebnissen zeigt er den Effekt.',
    highlight: 'den Ergebnissen',
    english: 'With the results he shows the effect.',
    clue: 'Dative preposition "mit" + plural "-n" ending confirms Dative plural.',
  },
  'nom:fem': {
    german: 'Die Methode erklärt das Phänomen.',
    highlight: 'Die Methode',
    english: 'The method explains the phenomenon.',
    clue: 'Singular verb "erklärt" pairs with feminine Nominative "die Methode".',
  },
  'nom:pl': {
    german: 'Die Modelle erklären das Phänomen.',
    highlight: 'Die Modelle',
    english: 'The models explain the phenomenon.',
    clue: 'Plural verb "-en" confirms "die Modelle" is Nominative plural subject.',
  },
  'gen:masc': {
    german: 'Die Struktur des Textes bleibt klar.',
    highlight: 'des Textes',
    english: 'The structure of the text remains clear.',
    clue: '"des" + noun "-s/-es" ending is an unmistakable Genitive masc/neut signal.',
  },
};

function getExampleForSlot(caseId: GermanCase, genderId: GermanGender): ExampleSentence {
  const exact = EXAMPLES_BY_SLOT[`${caseId}:${genderId}`];
  if (exact) return exact;
  if (caseId === 'gen') return EXAMPLES_BY_SLOT['gen:masc'];
  if (caseId === 'dat') return EXAMPLES_BY_SLOT['dat:fem'];
  if (caseId === 'acc') return EXAMPLES_BY_SLOT['acc:masc'];
  return EXAMPLES_BY_SLOT['nom:masc'];
}

interface GermanDeclensionMatrixLabProps {
  spec?: GermanDeclensionMatrixSpec;
  onInteract?: () => void;
}

const DETERMINER_LABELS: readonly { id: DeterminerKind; label: string }[] = [
  { id: 'der-word', label: 'der-word (Definite)' },
  { id: 'ein-word', label: 'ein-word (kein-)' },
  { id: 'strong-adj', label: 'Strong Adjective' },
];

export const GermanDeclensionMatrixLab = memo(function GermanDeclensionMatrixLab({
  spec,
  onInteract,
}: GermanDeclensionMatrixLabProps) {
  const [determiner, setDeterminer] = useState<DeterminerKind>(
    spec?.defaultDeterminer ?? 'der-word'
  );
  const [selectedForm, setSelectedForm] = useState<string>(
    spec?.defaultHighlightForm ?? 'der'
  );
  const [activeSlot, setActiveSlot] = useState<{ caseId: GermanCase; genderId: GermanGender }>({
    caseId: 'nom',
    genderId: 'masc',
  });

  const table = GERMAN_DECLENSION_TABLES[determiner];
  const matches = useMemo(
    () => findAmbiguitySlots(determiner, selectedForm),
    [determiner, selectedForm]
  );
  const matchKeySet = useMemo(
    () => new Set(matches.map((m) => `${m.caseId}:${m.genderId}`)),
    [matches]
  );

  const example = getExampleForSlot(activeSlot.caseId, activeSlot.genderId);
  const touch = () => onInteract?.();

  const handleSwitchDeterminer = (next: DeterminerKind) => {
    setDeterminer(next);
    const nextForm = GERMAN_DECLENSION_TABLES[next][activeSlot.caseId][activeSlot.genderId];
    setSelectedForm(nextForm);
    touch();
  };

  return (
    <div
      data-testid="german-declension-matrix-lab"
      className="rounded-xl bg-surface-panel border border-subtle p-4 space-y-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex flex-wrap rounded-lg bg-surface-elevated border border-subtle p-0.5 text-xs font-mono">
          {DETERMINER_LABELS.map((item) => (
            <button
              key={item.id}
              type="button"
              data-testid={`ger-det-${item.id}`}
              onClick={() => handleSwitchDeterminer(item.id)}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                determiner === item.id
                  ? 'bg-sky-500/25 text-ink-primary font-semibold'
                  : 'text-ink-secondary hover:text-ink-primary'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <span
          data-testid="ger-ambiguity-badge"
          className={`px-2.5 py-1 rounded-full border text-xs font-mono font-semibold ${
            matches.length >= 3
              ? 'bg-amber-500/15 border-amber-400/50 text-amber-200'
              : matches.length === 2
                ? 'bg-sky-500/15 border-sky-400/50 text-sky-200'
                : 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
          }`}
        >
          “{selectedForm}” → {matches.length} {matches.length === 1 ? 'slot' : 'slots (Ambiguity Trap)'}
        </span>
      </div>

      {/* Case x Gender Matrix */}
      <div className="overflow-x-auto rounded-lg bg-surface-elevated border border-subtle p-2.5">
        <table className="w-full text-xs font-mono border-separate border-spacing-1.5">
          <thead>
            <tr>
              <th className="text-left text-ink-muted font-normal px-1">Case \ Gender</th>
              {GERMAN_GENDERS.map((g) => (
                <th key={g.id} className="text-center text-ink-secondary font-semibold px-1">
                  {g.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {GERMAN_CASES.map((c) => (
              <tr key={c.id}>
                <td className="text-ink-secondary font-semibold px-1 whitespace-nowrap">
                  {c.label}
                </td>
                {GERMAN_GENDERS.map((g) => {
                  const form = table[c.id][g.id];
                  const key = `${c.id}:${g.id}`;
                  const isMatch = matchKeySet.has(key);
                  const isActive = activeSlot.caseId === c.id && activeSlot.genderId === g.id;
                  return (
                    <td key={g.id} className="text-center">
                      <button
                        type="button"
                        data-testid={`ger-cell-${c.id}-${g.id}`}
                        onClick={() => {
                          setSelectedForm(form);
                          setActiveSlot({ caseId: c.id, genderId: g.id });
                          touch();
                        }}
                        className={`w-full py-1.5 px-2 rounded-lg border transition-colors ${
                          isActive
                            ? 'bg-amber-500/30 border-amber-300 text-ink-primary font-bold'
                            : isMatch
                              ? 'bg-amber-500/15 border-amber-400/55 text-amber-200 font-semibold'
                              : 'bg-surface-panel border-subtle text-ink-secondary hover:bg-surface-interactive hover:text-ink-primary'
                        }`}
                      >
                        {form}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Matched Slots Summary */}
      <div className="flex flex-wrap gap-1.5 text-[11px] font-mono">
        {matches.map((m) => (
          <span
            key={`${m.caseId}-${m.genderId}`}
            className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/40 text-amber-200"
          >
            {m.caseId.toUpperCase()} · {m.genderId.toUpperCase()}
          </span>
        ))}
      </div>

      {/* Annotated Academic German Example */}
      <div className="rounded-lg bg-surface-elevated border border-subtle p-3 space-y-1">
        <div className="text-xs font-semibold text-ink-primary">{example.german}</div>
        <div className="text-xs text-ink-secondary italic">{example.english}</div>
        <div className="text-xs text-emerald-200 pt-0.5">
          Clue ({example.highlight}): {example.clue}
        </div>
      </div>

      {spec?.focusCaption && (
        <p className="text-xs text-ink-secondary leading-relaxed">{spec.focusCaption}</p>
      )}
    </div>
  );
});

export default GermanDeclensionMatrixLab;
