import type { SyntaxToken } from '../../data/courses/germanReading/germanSyntaxLabData.ts';

export const CUSTOM_PASSAGE_STORAGE_KEY = 'rbw.germanCustomPassages.v1';
export const MAX_CUSTOM_PASSAGES = 30;
export const MAX_CUSTOM_PASSAGE_CHARS = 8_000;

export interface GermanCustomPassage {
  readonly id: string;
  readonly title: string;
  readonly text: string;
  readonly updatedAt: number;
}

export const FREUD_SAMPLE_PASSAGE = {
  title: 'Freud — Die Traumdeutung (1900)',
  text: 'Die Traumdeutung aber ist die Via regia zur Kenntnis des Unbewußten im Seelenleben. Wenn wir den verdrängten Wunsch erkennen, verstehen wir die verborgene Bedeutung des Traumes.',
} as const;

type StorageReader = Pick<Storage, 'getItem'>;
type StorageReadWriter = Pick<Storage, 'getItem' | 'setItem'>;

function getDefaultStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function clampPassageText(raw: string): string {
  return raw.replace(/\r\n/g, '\n').trim().slice(0, MAX_CUSTOM_PASSAGE_CHARS);
}

function derivePassageTitle(title: string | undefined, text: string): string {
  const cleanTitle = (title ?? '').trim().slice(0, 120);
  if (cleanTitle) return cleanTitle;
  const firstLine = text.split('\n')[0]?.trim() ?? '';
  if (!firstLine) return 'Untitled German Passage';
  return firstLine.length > 48 ? `${firstLine.slice(0, 48).trimEnd()}…` : firstLine;
}

export function loadCustomPassages(storage?: StorageReader | null): readonly GermanCustomPassage[] {
  const store = storage === undefined ? getDefaultStorage() : storage;
  if (!store) return [];
  try {
    const raw = store.getItem(CUSTOM_PASSAGE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const valid: GermanCustomPassage[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Partial<GermanCustomPassage>;
      if (typeof rec.id !== 'string' || typeof rec.text !== 'string') continue;
      const text = clampPassageText(rec.text);
      if (!text) continue;
      valid.push({
        id: rec.id,
        title: derivePassageTitle(typeof rec.title === 'string' ? rec.title : undefined, text),
        text,
        updatedAt: typeof rec.updatedAt === 'number' && Number.isFinite(rec.updatedAt) ? rec.updatedAt : 0,
      });
      if (valid.length >= MAX_CUSTOM_PASSAGES) break;
    }
    return valid;
  } catch {
    return [];
  }
}

function persistCustomPassages(
  passages: readonly GermanCustomPassage[],
  storage?: StorageReadWriter | null,
): void {
  const store = storage === undefined ? getDefaultStorage() : storage;
  if (!store) return;
  try {
    store.setItem(CUSTOM_PASSAGE_STORAGE_KEY, JSON.stringify(passages.slice(0, MAX_CUSTOM_PASSAGES)));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function saveCustomPassage(
  input: { readonly id?: string; readonly title?: string; readonly text: string },
  storage?: StorageReadWriter | null,
): { readonly saved: GermanCustomPassage | null; readonly passages: readonly GermanCustomPassage[] } {
  const existing = loadCustomPassages(storage);
  const clampedText = clampPassageText(input.text);
  if (!clampedText) {
    return { saved: null, passages: existing };
  }

  const now = Date.now();
  const id = input.id?.trim() || `ger-byo-${now}-${Math.random().toString(36).slice(2, 7)}`;
  const saved: GermanCustomPassage = {
    id,
    title: derivePassageTitle(input.title, clampedText),
    text: clampedText,
    updatedAt: now,
  };

  const next = [saved, ...existing.filter((p) => p.id !== id)].slice(0, MAX_CUSTOM_PASSAGES);
  persistCustomPassages(next, storage);
  return { saved, passages: next };
}

export function deleteCustomPassage(
  id: string,
  storage?: StorageReadWriter | null,
): readonly GermanCustomPassage[] {
  const next = loadCustomPassages(storage).filter((p) => p.id !== id);
  persistCustomPassages(next, storage);
  return next;
}

const GERMAN_ABBREVIATIONS = new Set([
  'z.b.', 'd.h.', 'u.a.', 'bzw.', 'usw.', 'dr.', 'prof.', 'nr.', 's.', 'vgl.', 'ca.', 'etc.', 'abs.', 'bd.', 'hrsg.',
]);

/**
 * Segments German prose into individual sentences while avoiding false splits
 * on common German abbreviations (`z.B.`, `Dr.`, `Vgl.`) and ordinal numbers (`1900.`).
 */
export function segmentGermanSentences(rawText: string): readonly string[] {
  const clamped = clampPassageText(rawText);
  if (!clamped) return [];

  const paragraphs = clamped.split(/\n+/).map((p) => p.trim()).filter(Boolean);
  const sentences: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    let current: string[] = [];

    for (let i = 0; i < words.length; i += 1) {
      const word = words[i];
      current.push(word);

      const endsSentence = /[.!?]["”»')\]]*$/.test(word);
      if (!endsSentence) continue;

      const bareLower = word.replace(/["”»')\]]+$/g, '').toLowerCase();
      const isAbbrev = GERMAN_ABBREVIATIONS.has(bareLower);
      const isOrdinal = /^\d+\.$/.test(bareLower);
      const nextWord = words[i + 1];
      const nextStartsLower = Boolean(nextWord && /^[a-zäöüß]/.test(nextWord));

      if (isAbbrev || (isOrdinal && nextStartsLower)) {
        continue;
      }

      sentences.push(current.join(' '));
      current = [];
    }

    if (current.length > 0) {
      sentences.push(current.join(' '));
    }
  }

  return sentences;
}

const ARTICLES: Readonly<Record<string, { caseTag: string; lemma: string; rule: string }>> = {
  der: { caseTag: 'Masc. Nom / Fem. Dat', lemma: 'der', rule: 'Definite article — marks masculine nominative subject or feminine dative/genitive.' },
  die: { caseTag: 'Fem. / Pl.', lemma: 'die', rule: 'Definite article — marks feminine singular or any plural noun.' },
  das: { caseTag: 'Neut. Nom/Akk', lemma: 'das', rule: 'Definite article — marks neuter nominative or accusative.' },
  den: { caseTag: 'Masc. Akk / Pl. Dat', lemma: 'der', rule: 'den signals masculine accusative direct object (never singular subject) or plural dative.' },
  dem: { caseTag: 'Masc./Neut. Dat', lemma: 'der', rule: 'dem marks masculine or neuter dative singular (indirect object or dative preposition).' },
  des: { caseTag: 'Masc./Neut. Gen', lemma: 'der', rule: 'des marks masculine or neuter genitive ("of the …").' },
  ein: { caseTag: 'Masc./Neut. Indef.', lemma: 'ein', rule: 'Indefinite article ("a/an") for masculine nominative or neuter.' },
  eine: { caseTag: 'Fem. Indef.', lemma: 'ein', rule: 'Indefinite article ("a/an") for feminine nominative or accusative.' },
  einen: { caseTag: 'Masc. Akk', lemma: 'ein', rule: 'einen marks a masculine accusative direct object.' },
  einem: { caseTag: 'Masc./Neut. Dat', lemma: 'ein', rule: 'einem marks masculine or neuter dative singular.' },
  einer: { caseTag: 'Fem. Dat/Gen', lemma: 'ein', rule: 'einer marks feminine dative or genitive singular.' },
  eines: { caseTag: 'Masc./Neut. Gen', lemma: 'ein', rule: 'eines marks masculine or neuter genitive ("of a …").' },
};

const SUBORDINATORS = new Set([
  'dass', 'daß', 'weil', 'wenn', 'obwohl', 'während', 'indem', 'damit', 'sodass', 'ob', 'als', 'bevor', 'nachdem', 'sobald', 'falls',
]);

const PREPOSITIONS = new Set([
  'in', 'im', 'an', 'am', 'auf', 'aus', 'bei', 'beim', 'mit', 'nach', 'seit', 'von', 'vom', 'zu', 'zum', 'zur',
  'durch', 'für', 'gegen', 'ohne', 'um', 'unter', 'über', 'vor', 'zwischen', 'hinter', 'neben',
]);

const AUX_AND_MODALS: Readonly<Record<string, string>> = {
  ist: 'sein', sind: 'sein', war: 'sein', waren: 'sein', sei: 'sein', wäre: 'sein',
  hat: 'haben', haben: 'haben', hatte: 'haben', hatten: 'haben', habe: 'haben', hätte: 'haben',
  wird: 'werden', werden: 'werden', wurde: 'werden', wurden: 'werden', worden: 'werden', würde: 'werden',
  kann: 'können', können: 'können', konnte: 'können', muss: 'müssen', müssen: 'müssen', musste: 'müssen',
  soll: 'sollen', sollen: 'sollen', will: 'wollen', wollen: 'wollen', darf: 'dürfen', dürfen: 'dürfen',
};

const SEPARABLE_PREFIXES = new Set([
  'vor', 'auf', 'an', 'aus', 'ein', 'mit', 'nach', 'zurück', 'fest', 'dar', 'ab', 'zu', 'weg', 'weiter',
]);

const PRONOUNS = new Set([
  'ich', 'du', 'er', 'sie', 'es', 'wir', 'ihr', 'man', 'mich', 'dich', 'sich', 'uns', 'euch', 'ihm', 'ihn', 'ihnen',
]);

const KNOWN_LEMMAS: Readonly<Record<string, string>> = {
  traumes: 'der Traum', träume: 'der Traum', träumen: 'träumen', traumdeutung: 'die Traumdeutung',
  unbewußten: 'das Unbewusste', unbewussten: 'das Unbewusste', seelenleben: 'das Seelenleben',
  verdrängten: 'verdrängen', verdrängte: 'verdrängen', verborgene: 'verbergen',
  bedeutung: 'die Bedeutung', kenntnis: 'die Kenntnis', wunsch: 'der Wunsch', wünsche: 'der Wunsch',
  erkennen: 'erkennen', erkennt: 'erkennen', verstehen: 'verstehen', versteht: 'verstehen',
};

function stripPunctuation(word: string): string {
  return word.replace(/^[„“”"'(\[«—–-]+|[.,;:!?„“”"')\]»—–-]+$/g, '');
}

function inferLemma(cleanWord: string, isCapitalizedNoun: boolean): string {
  const lower = cleanWord.toLowerCase();
  if (KNOWN_LEMMAS[lower]) return KNOWN_LEMMAS[lower];
  if (AUX_AND_MODALS[lower]) return AUX_AND_MODALS[lower];
  if (ARTICLES[lower]) return ARTICLES[lower].lemma;
  if (isCapitalizedNoun) return cleanWord;
  if (lower.length > 5 && lower.startsWith('ge') && (lower.endsWith('en') || lower.endsWith('t'))) {
    return lower.endsWith('t') ? `${lower.slice(2, -1)}en` : lower.slice(2);
  }
  return lower;
}

/**
 * Deterministic Satzklammer & clause-folding analyzer for arbitrary pasted German sentences.
 * Outputs SyntaxToken[] compatible with `groupFoldableTokens` so custom passages get
 * clause folding, case/verb highlighting, and click-to-capture FSRS lemmas.
 */
export function analyzeGermanSentenceTokens(sentence: string): readonly SyntaxToken[] {
  const rawWords = sentence.trim().split(/\s+/).filter(Boolean);
  if (rawWords.length === 0) return [];

  let inSubClause = false;
  let prepSpanRemaining = 0;

  return rawWords.map((raw, idx) => {
    const clean = stripPunctuation(raw);
    const lower = clean.toLowerCase();
    const prevRaw = idx > 0 ? rawWords[idx - 1] : '';
    const startsAfterComma = idx > 0 && /[,;:]$/.test(prevRaw);
    const endsWithComma = /[,;:]$/.test(raw);
    const isClauseEnd = idx === rawWords.length - 1 || endsWithComma;

    if (idx === 0 && SUBORDINATORS.has(lower)) {
      inSubClause = true;
    } else if (startsAfterComma && (SUBORDINATORS.has(lower) || ARTICLES[lower])) {
      inSubClause = true;
    }

    const isPrep = PREPOSITIONS.has(lower);
    if (isPrep && !isClauseEnd) {
      prepSpanRemaining = 2;
    }

    const isCapitalizedNoun = idx > 0 && /^[A-ZÄÖÜ]/.test(clean) && clean.length > 1;
    const isFirstWordNoun = idx === 0 && /^[A-ZÄÖÜ]/.test(clean) && !ARTICLES[lower] && !SUBORDINATORS.has(lower) && !PRONOUNS.has(lower) && !PREPOSITIONS.has(lower) && !AUX_AND_MODALS[lower];
    const treatAsNoun = isCapitalizedNoun || isFirstWordNoun;
    const lemma = inferLemma(clean || raw, treatAsNoun);

    let role = 'Word';
    let caseTag = 'Token';
    let rule = 'Inspect how this word links into the German clause frame (Satzklammer).';
    let tone: SyntaxToken['tone'] = 'sky';
    let isCoreSpine = true;
    let foldLabel: string | undefined;

    if (SUBORDINATORS.has(lower)) {
      role = 'Subordinating Conj.';
      caseTag = 'V-FINAL trigger';
      rule = 'Subordinating conjunction kicks the conjugated verb to the end of this clause.';
      tone = 'rose';
      isCoreSpine = false;
      foldLabel = 'subordinate clause';
    } else if (isClauseEnd && SEPARABLE_PREFIXES.has(lower) && idx > 1) {
      role = 'Separable Prefix';
      caseTag = 'Clause end';
      rule = 'Scan back to the V2 verb stem and rejoin this prefix before translating.';
      tone = 'rose';
      isCoreSpine = true;
    } else if (AUX_AND_MODALS[lower]) {
      role = inSubClause && isClauseEnd ? 'Kicked Aux / Modal' : 'Auxiliary / Modal';
      caseTag = inSubClause && isClauseEnd ? 'V-FINAL' : 'V2 Frame';
      rule = 'Opens or closes the verbal bracket (Satzklammer); look for a paired infinitive or participle.';
      tone = 'emerald';
      isCoreSpine = !inSubClause;
      if (inSubClause) foldLabel = 'subordinate clause';
    } else if (ARTICLES[lower]) {
      const info = ARTICLES[lower];
      role = 'Article';
      caseTag = info.caseTag;
      rule = info.rule;
      tone = 'sky';
      isCoreSpine = !inSubClause && prepSpanRemaining <= 0;
      if (!isCoreSpine) foldLabel = inSubClause ? 'subordinate clause' : 'prep. phrase';
    } else if (isPrep) {
      role = 'Preposition';
      caseTag = 'Prep. Phrase';
      rule = 'Introduces a prepositional modifier phrase; check whether it governs accusative, dative, or genitive.';
      tone = 'rose';
      isCoreSpine = false;
      foldLabel = inSubClause ? 'subordinate clause' : 'prep. phrase';
    } else if (PRONOUNS.has(lower)) {
      role = 'Pronoun';
      caseTag = 'Nom / Obj.';
      rule = 'Tracks the subject or object across German word-order shifts.';
      tone = 'sky';
      isCoreSpine = !inSubClause;
      if (inSubClause) foldLabel = 'subordinate clause';
    } else if (treatAsNoun) {
      role = 'Noun';
      caseTag = 'Capitalized';
      rule = 'Capitalized German noun — check the preceding article or adjective ending for its case.';
      tone = 'amber';
      isCoreSpine = !inSubClause && prepSpanRemaining <= 0;
      if (!isCoreSpine) foldLabel = inSubClause ? 'subordinate clause' : 'prep. phrase';
    } else if (
      (lower.startsWith('ge') && (lower.endsWith('t') || lower.endsWith('en')) && lower.length > 5) ||
      (isClauseEnd && (lower.endsWith('en') || lower.endsWith('t') || lower.endsWith('te')))
    ) {
      role = inSubClause && isClauseEnd ? 'Kicked Verb' : 'Verb / Participle';
      caseTag = inSubClause && isClauseEnd ? 'V-FINAL' : 'Predicate';
      rule = 'Action verb or participle anchoring the German verbal bracket.';
      tone = 'emerald';
      isCoreSpine = !inSubClause;
      if (inSubClause) foldLabel = 'subordinate clause';
    } else {
      role = 'Modifier / Adverb';
      caseTag = 'Modifier';
      rule = 'Modifies the verb, noun, or clause — can be folded to reveal the core spine.';
      tone = 'amber';
      isCoreSpine = false;
      foldLabel = inSubClause ? 'subordinate clause' : prepSpanRemaining > 0 ? 'prep. phrase' : 'modifier';
    }

    if (prepSpanRemaining > 0 && !isPrep) {
      prepSpanRemaining -= 1;
    }
    if (inSubClause && endsWithComma) {
      inSubClause = false;
    }

    return {
      text: raw,
      role,
      caseTag,
      rule,
      tone,
      isCoreSpine,
      ...(foldLabel ? { foldLabel } : {}),
      lemma,
    };
  });
}
