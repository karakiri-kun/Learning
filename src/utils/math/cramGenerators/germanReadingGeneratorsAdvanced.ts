import { buildNormalizedChoices, createSeededRng, type ProceduralConceptFamily } from './types.ts';

export function makeGermanLookupFamily(args: {
  conceptId: string;
  stageId: string;
  relatedItemId: string;
  title: string;
  shortTag: string;
  plainEnglish: string;
  formula: string;
  symbolA: string;
  meaningA: string;
  symbolB: string;
  meaningB: string;
  workedExample: string;
  examTrap: string;
  promptPrefix: string;
  items: ReadonlyArray<{ readonly key: string; readonly answer: string }>;
  seedMul: number;
  seedAdd: number;
  why: string;
}): ProceduralConceptFamily {
  return {
    conceptId: args.conceptId,
    stageId: args.stageId,
    courseId: 'german-reading',
    relatedItemId: args.relatedItemId,
    title: args.title,
    shortTag: args.shortTag,
    lesson: {
      plainEnglish: args.plainEnglish,
      formula: args.formula,
      symbolGlossary: [
        { symbol: args.symbolA, meaning: args.meaningA },
        { symbol: args.symbolB, meaning: args.meaningB },
      ],
      workedExample: args.workedExample,
      examTrap: args.examTrap,
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * args.seedMul + tier * args.seedAdd);
      const item = rng.pick(args.items);
      const others = args.items.filter((x) => x.key !== item.key);
      const { choices, correctChoiceId } = buildNormalizedChoices(rng, [
        { label: item.answer, isCorrect: true },
        { label: others[0].answer, isCorrect: false, diagnosticBug: 'Check the ending or case trigger carefully.' },
        { label: others[1].answer, isCorrect: false, diagnosticBug: 'Watch for false friends or inverted word order.' },
        { label: others[2].answer, isCorrect: false, diagnosticBug: 'Apply the chapter shortcut rule before choosing.' },
      ]);
      return {
        conceptId: args.conceptId,
        stageId: args.stageId,
        seed,
        tier,
        tag: args.shortTag,
        inputMode: 'choice',
        prompt: `${args.promptPrefix} "${item.key}"?`,
        choices,
        correctChoiceId,
        canonicalAnswer: item.answer,
        stepByStepSolution: [`Item: ${item.key}`, `Accurate reading: ${item.answer}`],
        why: args.why,
      };
    },
  };
}

const ADV_ITEMS = [
  { phrase: 'ein schön gemaltes Bild', meaning: 'a beautifully painted picture', kind: 'Adverb (no ending)', endingLen: 0 },
  { phrase: 'ein schönes, gemaltes Bild', meaning: 'a beautiful, painted picture', kind: 'Adjective (-es ending)', endingLen: 2 },
  { phrase: 'die alten Katzen', meaning: 'the old cats (plural)', kind: 'Plural weak -en', endingLen: 2 },
  { phrase: 'ein guter Mann', meaning: 'a good man (strong -er)', kind: 'Strong masc. Nom', endingLen: 2 },
] as const;

const FALSE_ADV_ITEMS = [
  { word: 'also', meaning: 'therefore / thus' },
  { word: 'fast', meaning: 'almost / nearly' },
  { word: 'schon', meaning: 'already (no umlaut)' },
  { word: 'noch', meaning: 'still / yet' },
] as const;

const PREP_ITEMS = [
  { phrase: 'Vor sechs Minuten', meaning: 'Six minutes ago', rule: 'vor + time = ago', pct: 6 },
  { phrase: 'Seit drei Jahren liest er', meaning: 'He has been reading for three years', rule: 'seit + present = has been', pct: 3 },
  { phrase: 'an der Tür', meaning: 'at the door (fem. dat.)', rule: 'prep + der = fem. dat. (95%)', pct: 95 },
  { phrase: 'mit den Büchern', meaning: 'with the books (dat. pl.)', rule: 'prep + den + -n = dat. pl. (80%)', pct: 80 },
] as const;

export const GERMAN_READING_GENERATORS_ADVANCED: readonly ProceduralConceptFamily[] = [
  {
    conceptId: 'ger-m4-adj-adv-signal',
    stageId: 'ger-cram-s4',
    courseId: 'german-reading',
    relatedItemId: 'ger-m4-p1',
    title: 'Adjective vs. Adverb Signal',
    shortTag: 'Adj / Adv',
    lesson: {
      plainEnglish: 'Inflected endings mark noun-modifying adjectives; bare stems act as adverbs or predicates.',
      formula: 'bare stem = adverb · die + adj-en = ALWAYS plural',
      symbolGlossary: [
        { symbol: 'also', meaning: 'therefore / thus (NOT English "also")' },
        { symbol: '∅ ending', meaning: 'Adverb (-ly) or predicate adjective after sein/werden' },
      ],
      workedExample: 'ein schön gemaltes Bild → a beautifully painted picture.',
      examTrap: 'Missing endings and false friends (also, fast, schon) flip sentence meaning.',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 43 + tier * 19);
      const item = ADV_ITEMS[Math.abs(seed) % ADV_ITEMS.length];
      if (tier === 3) {
        return {
          conceptId: 'ger-m4-adj-adv-signal',
          stageId: 'ger-cram-s4',
          seed,
          tier,
          tag: 'Adj vs Adv',
          inputMode: 'numeric',
          prompt: `For the key modifier in "${item.phrase}" (${item.kind}), how many ending letters attach to the bare stem? (Enter 0 for bare adverb.)`,
          expectedNumeric: item.endingLen,
          tolerance: 0.01,
          numericPlaceholder: 'Enter count',
          canonicalAnswer: String(item.endingLen),
          stepByStepSolution: [`Classification: ${item.kind}`, `Added ending length: ${item.endingLen} letters`],
          why: 'Two missing letters separate an inflected adjective from a bare-stem adverb.',
        };
      }
      const others = ADV_ITEMS.filter((x) => x.phrase !== item.phrase);
      const { choices, correctChoiceId } = buildNormalizedChoices(rng, [
        { label: item.meaning, isCorrect: true },
        { label: others[0].meaning, isCorrect: false, diagnosticBug: 'Check the ending (or missing ending) carefully.' },
        { label: others[1].meaning, isCorrect: false, diagnosticBug: 'Compare singular -e vs. plural -en and bare stems.' },
        { label: others[2].meaning, isCorrect: false, diagnosticBug: 'Verify whether the word modifies a noun or a participle/verb.' },
      ]);
      return {
        conceptId: 'ger-m4-adj-adv-signal',
        stageId: 'ger-cram-s4',
        seed,
        tier,
        tag: 'Adj vs Adv',
        inputMode: 'choice',
        prompt: `What is the accurate translation of "${item.phrase}"?`,
        choices,
        correctChoiceId,
        canonicalAnswer: item.meaning,
        stepByStepSolution: [`Signal: ${item.kind}`, `Translation: ${item.meaning}`],
        why: 'One adjective ending separates noun descriptions from adverbs and plurals.',
      };
    },
  },
  makeGermanLookupFamily({
    conceptId: 'ger-m4-academic-adverbs',
    stageId: 'ger-cram-s4',
    relatedItemId: 'ger-m4-p5',
    title: 'Academic Adverb False Friends',
    shortTag: 'Adverbs',
    plainEnglish: 'Memorize the four tiny adverbs that carry logical transitions in humanities German.',
    formula: 'also = thus · fast = almost · schon = already · noch = still',
    symbolA: 'schon',
    meaningA: 'Already (vs. schön with umlaut = beautiful)',
    symbolB: 'fast',
    meaningB: 'Almost / nearly (not English "fast")',
    workedExample: 'Also sprach Zarathustra → Thus spoke Zarathustra.',
    examTrap: 'Umlauts change meaning completely: schon ≠ schön.',
    promptPrefix: 'What is the accurate English meaning of the German adverb',
    items: FALSE_ADV_ITEMS.map((x) => ({ key: x.word, answer: x.meaning })),
    seedMul: 61,
    seedAdd: 13,
    why: 'High-frequency adverbs steer logic and time across every academic paragraph.',
  }),
  {
    conceptId: 'ger-m5-prep-shortcuts',
    stageId: 'ger-cram-s5',
    courseId: 'german-reading',
    relatedItemId: 'ger-m5-p1',
    title: 'Preposition Case & Time Idioms',
    shortTag: 'Prepositions',
    lesson: {
      plainEnglish: 'Use Wilson’s shortcuts: prep + der is fem. dat. (95%), vor + time is ago, seit + present is ongoing.',
      formula: 'vor + time = ago · seit + pres. = has been · beim + inf. = while',
      symbolGlossary: [
        { symbol: 'beim', meaning: 'bei + dem contraction ("while doing")' },
        { symbol: 'prep + der', meaning: 'Feminine dative ~95% of the time (Wilson §5.5)' },
      ],
      workedExample: 'Vor sechs Minuten → Six minutes ago.',
      examTrap: 'Never translate vor + time as "for" or "before".',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 47 + tier * 23);
      const item = PREP_ITEMS[Math.abs(seed) % PREP_ITEMS.length];
      if (tier === 3) {
        return {
          conceptId: 'ger-m5-prep-shortcuts',
          stageId: 'ger-cram-s5',
          seed,
          tier,
          tag: 'Prepositions',
          inputMode: 'numeric',
          prompt: `Using the rule for "${item.phrase}" (${item.rule}), enter the key number or percentage stated in the phrase/rule.`,
          expectedNumeric: item.pct,
          tolerance: 0.5,
          numericPlaceholder: 'Enter value',
          canonicalAnswer: String(item.pct),
          stepByStepSolution: [`Rule: ${item.rule}`, `Key numeric cue: ${item.pct}`],
          why: 'Preposition idioms consistently lock case probability and time spans.',
        };
      }
      const others = PREP_ITEMS.filter((x) => x.phrase !== item.phrase);
      const { choices, correctChoiceId } = buildNormalizedChoices(rng, [
        { label: item.meaning, isCorrect: true },
        { label: others[0].meaning, isCorrect: false, diagnosticBug: 'Check the exact preposition idiom (vor vs. seit vs. beim).' },
        { label: others[1].meaning, isCorrect: false, diagnosticBug: 'Remember Wilson’s 95% fem. dat. rule for prep + der.' },
        { label: others[2].meaning, isCorrect: false, diagnosticBug: 'Re-read the preposition + article pairing.' },
      ]);
      return {
        conceptId: 'ger-m5-prep-shortcuts',
        stageId: 'ger-cram-s5',
        seed,
        tier,
        tag: 'Prepositions',
        inputMode: 'choice',
        prompt: `Translate the German prepositional phrase: "${item.phrase}"`,
        choices,
        correctChoiceId,
        canonicalAnswer: item.meaning,
        stepByStepSolution: [`Rule: ${item.rule}`, `English meaning: ${item.meaning}`],
        why: 'Preposition idioms consistently shift tense and lock case in scholarly German.',
      };
    },
  },
  {
    conceptId: 'ger-m5-contractions',
    stageId: 'ger-cram-s5',
    courseId: 'german-reading',
    relatedItemId: 'ger-m5-p3',
    title: 'Preposition Contractions Unpacker',
    shortTag: 'Contractions',
    lesson: {
      plainEnglish: 'Expand common German contractions to reveal the hidden article and case.',
      formula: 'am=an dem · im=in dem · ins=in das · beim=bei dem · vom=von dem · zum=zu dem · zur=zu der',
      symbolGlossary: [
        { symbol: 'zur', meaning: 'zu + der (feminine dative)' },
        { symbol: 'ins', meaning: 'in + das (neuter accusative motion)' },
      ],
      workedExample: 'Er geht ins Haus → in + das Haus (motion accusative).',
      examTrap: 'im = static dative ("in"), ins = motion accusative ("into").',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 53 + tier * 29);
      const pairs = [
        { short: 'beim', full: 'bei + dem (Dat)' },
        { short: 'vom', full: 'von + dem (Dat)' },
        { short: 'zur', full: 'zu + der (fem. Dat)' },
        { short: 'ins', full: 'in + das (neut. Akk)' },
      ] as const;
      const item = rng.pick(pairs);
      const others = pairs.filter((x) => x.short !== item.short);
      const { choices, correctChoiceId } = buildNormalizedChoices(rng, [
        { label: item.full, isCorrect: true },
        { label: others[0].full, isCorrect: false, diagnosticBug: 'Check the ending letter (-m = dem, -r = der, -s = das).' },
        { label: others[1].full, isCorrect: false, diagnosticBug: 'Match the consonant to its preposition.' },
        { label: others[2].full, isCorrect: false, diagnosticBug: 'Verify whether the article is dative or accusative.' },
      ]);
      return {
        conceptId: 'ger-m5-contractions',
        stageId: 'ger-cram-s5',
        seed,
        tier,
        tag: 'Contractions',
        inputMode: 'choice',
        prompt: `Unpack the German contraction "${item.short}" into preposition + article + case.`,
        choices,
        correctChoiceId,
        canonicalAnswer: item.full,
        stepByStepSolution: [
          `Identify the final letter clue (-m → dem, -r → der, -s → das).`,
          `Contraction "${item.short}" expands to ${item.full}.`,
        ],
        why: 'Ending -m signals dem (dative), -r signals der (fem. dative), and -s signals das (neuter accusative).',
      };
    },
  },
];
