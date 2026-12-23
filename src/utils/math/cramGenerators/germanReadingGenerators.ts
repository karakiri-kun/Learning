import { buildNormalizedChoices, createSeededRng, type ProceduralConceptFamily } from './types.ts';
import {
  GERMAN_READING_GENERATORS_ADVANCED,
  makeGermanLookupFamily,
} from './germanReadingGeneratorsAdvanced.ts';
import { GERMAN_READING_GENERATORS_G2 } from './germanReadingGeneratorsG2.ts';

const COMPOUND_ITEMS = [
  { word: 'das Krankenhaus', head: '-haus (das)', meaning: 'hospital', mod: 'Kranken- (sick)', parts: 2 },
  { word: 'der Handschuh', head: '-schuh (der)', meaning: 'glove', mod: 'Hand- (hand)', parts: 2 },
  { word: 'die Unfallversicherungsgesellschaft', head: '-gesellschaft (die)', meaning: 'accident insurance company', mod: 'Unfall-versicherungs-', parts: 3 },
  { word: 'das Lustprinzip', head: '-prinzip (das)', meaning: 'pleasure principle', mod: 'Lust- (pleasure)', parts: 2 },
] as const;

const FALSE_COGNATE_ITEMS = [
  { word: 'das Gift', meaning: 'poison', trap: 'present / gift' },
  { word: 'das Tier', meaning: 'animal', trap: 'row / tier' },
  { word: 'der Tisch', meaning: 'table', trap: 'serving dish' },
  { word: 'der Rock', meaning: 'coat / skirt', trap: 'stone / boulder' },
] as const;

const V2_ITEMS = [
  { sent: 'Heute fliegt sie nach Italien.', slot1: 'Heute', verb: 'fliegt', kind: 'Inverted V2 statement', verbSlot: 2 },
  { sent: 'Seit Jahren liest er Kant.', slot1: 'Seit Jahren', verb: 'liest', kind: 'Inverted V2 statement', verbSlot: 2 },
  { sent: 'Ich weiß, daß er geht.', slot1: 'daß', verb: 'geht', kind: 'Dependent verb-final clause', verbSlot: 4 },
  { sent: 'Sei vorsichtig!', slot1: 'Sei', verb: 'Sei', kind: 'Verb-first command', verbSlot: 1 },
] as const;

const SIE_ITEMS = [
  { sent: 'Warum liest sie nicht?', meaning: 'she (3rd sg., -t ending)' },
  { sent: 'Warum lesen sie nicht?', meaning: 'they (3rd pl., -en ending)' },
  { sent: 'Lesen Sie das Buch!', meaning: 'you formal (capital S + -en)' },
  { sent: 'Es gibt drei Bücher.', meaning: 'there are (es gibt idiom)' },
] as const;

const CASE_ITEMS = [
  { sent: 'Den Mann tötet der Wolf.', actor: 'der Wolf', role: 'Nom subject', nounCount: 2 },
  { sent: 'Der Frau hilft der Mann.', actor: 'der Mann', role: 'Nom subject', nounCount: 2 },
  { sent: 'Den Freund des Arztes liebt die Frau.', actor: 'die Frau', role: 'Nom subject', nounCount: 3 },
  { sent: 'Der Segen der Eltern baut den Kindern Häuser.', actor: 'Der Segen', role: 'Nom subject', nounCount: 4 },
] as const;

const GENITIVE_ITEMS = [
  { phrase: 'des Arztes', meaning: 'of the doctor (Gen sg.)' },
  { phrase: 'der Eltern', meaning: 'of the parents (Gen pl.)' },
  { phrase: 'Homers Student', meaning: 'Homer’s student (proper -s)' },
  { phrase: 'den Kindern', meaning: 'for/to the children (Dat pl.)' },
] as const;

export const GERMAN_READING_GENERATORS: readonly ProceduralConceptFamily[] = [
  {
    conceptId: 'ger-m1-compounds-shift',
    stageId: 'ger-cram-s1',
    courseId: 'german-reading',
    relatedItemId: 'ger-m1-p2',
    title: 'Compound Splitting & Gender Head',
    shortTag: 'Compounds',
    lesson: {
      plainEnglish: 'Read German compound nouns right-to-left: the final noun determines category, gender, and plural.',
      formula: '[Modifier] + [Head Noun] → gender from Head',
      symbolGlossary: [
        { symbol: 'Head', meaning: 'Rightmost noun controlling article & plural' },
        { symbol: 'Modifier', meaning: 'Leading element describing what kind of noun' },
      ],
      workedExample: 'das Krankenhaus = Kranken- (sick) + -haus (das Haus) → hospital.',
      examTrap: 'Never assign gender from the first word of a compound.',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 31 + tier * 11);
      const item = COMPOUND_ITEMS[Math.abs(seed) % COMPOUND_ITEMS.length];
      if (tier === 3) {
        return {
          conceptId: 'ger-m1-compounds-shift',
          stageId: 'ger-cram-s1',
          seed,
          tier,
          tag: 'Compounds',
          inputMode: 'numeric',
          prompt: `Split "${item.word}" into its component words (${item.mod} + ${item.head}). How many noun/modifier parts form this compound?`,
          expectedNumeric: item.parts,
          tolerance: 0.01,
          numericPlaceholder: 'Enter count',
          canonicalAnswer: String(item.parts),
          stepByStepSolution: [`Modifier segment: ${item.mod}`, `Head noun: ${item.head} → ${item.parts} parts total`],
          why: 'Counting compound pieces from right to left reveals the head noun immediately.',
        };
      }
      const others = COMPOUND_ITEMS.filter((x) => x.word !== item.word);
      const { choices, correctChoiceId } = buildNormalizedChoices(rng, [
        { label: `${item.meaning} — head ${item.head}`, isCorrect: true },
        { label: `${others[0].meaning} — head ${others[0].head}`, isCorrect: false, diagnosticBug: 'Check the final noun element.' },
        { label: `${others[1].meaning} — modifier ${item.mod}`, isCorrect: false, diagnosticBug: 'Gender comes from the rightmost head noun.' },
        { label: `${others[2].meaning} — head ${others[2].head}`, isCorrect: false, diagnosticBug: 'Re-split the compound right-to-left.' },
      ]);
      return {
        conceptId: 'ger-m1-compounds-shift',
        stageId: 'ger-cram-s1',
        seed,
        tier,
        tag: 'Compounds',
        inputMode: 'choice',
        prompt: `Split "${item.word}" right-to-left. Which meaning and head noun match?`,
        choices,
        correctChoiceId,
        canonicalAnswer: `${item.meaning} — head ${item.head}`,
        stepByStepSolution: [`Modifier: ${item.mod}`, `Head noun: ${item.head}`, `Meaning: ${item.meaning}`],
        why: 'The rightmost noun always sets the gender, plural, and core category.',
      };
    },
  },
  makeGermanLookupFamily({
    conceptId: 'ger-m1-false-cognates',
    stageId: 'ger-cram-s1',
    relatedItemId: 'ger-m1-p5',
    title: 'False & Partial Cognate Screen',
    shortTag: 'False Friends',
    plainEnglish: 'Screen visual look-alikes before assuming they keep their English meaning.',
    formula: 'Gift = poison · Tier = animal · Tisch = table · Rock = coat/skirt',
    symbolA: 'Gift',
    meaningA: 'Poison in German (present is das Geschenk)',
    symbolB: 'Tier / Tisch',
    meaningB: 'Partial cognates meaning animal / table',
    workedExample: 'Das Gift liegt auf dem Tisch → The poison lies on the table.',
    examTrap: 'Never translate das Gift as English "gift".',
    promptPrefix: 'What is the true English meaning of the false/partial cognate',
    items: FALSE_COGNATE_ITEMS.map((x) => ({ key: x.word, answer: `${x.meaning} (not ${x.trap})` })),
    seedMul: 29,
    seedAdd: 7,
    why: 'High-frequency German cognates often narrowed or shifted meaning compared to English.',
  }),
  {
    conceptId: 'ger-m2-verb-position',
    stageId: 'ger-cram-s2',
    courseId: 'german-reading',
    relatedItemId: 'ger-m2-p2',
    title: 'German Verb Position Brackets',
    shortTag: 'V2 / V-Final',
    lesson: {
      plainEnglish: 'Main statements anchor the verb at slot 2; commands use slot 1; dependent clauses kick it to the end.',
      formula: 'Main = V2 · Command/Q = V1 · Subord. = V-FINAL',
      symbolGlossary: [
        { symbol: 'V2', meaning: 'Second clause element (not always word #2)' },
        { symbol: 'V-FINAL', meaning: 'End-of-clause slot after daß/weil/obwohl' },
      ],
      workedExample: 'Heute fliegt sie → inverted V2 statement ("Today she flies").',
      examTrap: 'Verb before subject after a time adverb is NOT a question.',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 37 + tier * 13);
      const item = V2_ITEMS[Math.abs(seed) % V2_ITEMS.length];
      if (tier === 3) {
        return {
          conceptId: 'ger-m2-verb-position',
          stageId: 'ger-cram-s2',
          seed,
          tier,
          tag: 'Verb Position',
          inputMode: 'numeric',
          prompt: `In "${item.sent}" (${item.kind}), which numbered clause slot holds the conjugated verb "${item.verb}"? (Use 1 for V1, 2 for V2, 4 for final clause slot.)`,
          expectedNumeric: item.verbSlot,
          tolerance: 0.01,
          numericPlaceholder: 'Enter slot',
          canonicalAnswer: String(item.verbSlot),
          stepByStepSolution: [`Trigger in slot 1: "${item.slot1}"`, `Conjugated verb "${item.verb}" sits in slot ${item.verbSlot}.`],
          why: 'Locating the verb bracket immediately separates statements, commands, and dependent clauses.',
        };
      }
      const labels = ['Inverted V2 statement', 'Dependent verb-final clause', 'Verb-first command', 'Normal SVO main clause'];
      const { choices, correctChoiceId } = buildNormalizedChoices(
        rng,
        labels.map((label) => ({
          label,
          isCorrect: label === item.kind,
          diagnosticBug: label === item.kind ? undefined : 'Check what sits in slot 1 and where the conjugated verb lands.',
        }))
      );
      return {
        conceptId: 'ger-m2-verb-position',
        stageId: 'ger-cram-s2',
        seed,
        tier,
        tag: 'Verb Position',
        inputMode: 'choice',
        prompt: `Classify the clause structure of: "${item.sent}"`,
        choices,
        correctChoiceId,
        canonicalAnswer: item.kind,
        stepByStepSolution: [`Trigger in slot 1: "${item.slot1}"`, `Conjugated verb: "${item.verb}"`, `Clause type: ${item.kind}`],
        why: 'German uses three strict verb brackets to mark statements, commands, and dependent clauses.',
      };
    },
  },
  makeGermanLookupFamily({
    conceptId: 'ger-m2-sie-esgibt',
    stageId: 'ger-cram-s2',
    relatedItemId: 'ger-m2-p1',
    title: 'sie / Sie & es gibt Disambiguator',
    shortTag: 'sie / es gibt',
    plainEnglish: 'Use verb endings (-t vs. -en) and capitalization to resolve sie/Sie, and read es gibt as "there is/are".',
    formula: 'sie+-t = she · sie+-en = they · Sie+-en = you · es gibt = there is/are',
    symbolA: 'Sie',
    meaningA: 'Capitalized formal "you" (always takes -en)',
    symbolB: 'es gibt',
    meaningB: 'Existential idiom meaning "there is / there are"',
    workedExample: 'Warum liest sie nicht? → lowercase + -t = "she".',
    examTrap: 'Never translate es gibt literally as "it gives".',
    promptPrefix: 'Which pronoun/idiom meaning matches',
    items: SIE_ITEMS.map((x) => ({ key: x.sent, answer: x.meaning })),
    seedMul: 31,
    seedAdd: 17,
    why: 'Verb agreement resolves ambiguous German pronouns instantly.',
  }),
  {
    conceptId: 'ger-m3-case-actor',
    stageId: 'ger-cram-s3',
    courseId: 'german-reading',
    relatedItemId: 'ger-m3-p1',
    title: 'Subject Identification by Case',
    shortTag: 'Cases',
    lesson: {
      plainEnglish: 'Use nominative articles and verb number — never English position — to spot the subject.',
      formula: 'den ≠ Nom · der(fem.) = Dat/Gen · Verb -t vs -en',
      symbolGlossary: [
        { symbol: 'Nom', meaning: 'Nominative subject performing the action' },
        { symbol: 'Akk / Dat', meaning: 'Direct / indirect object marked by den or dem' },
      ],
      workedExample: 'Den Mann tötet der Wolf → der Wolf is the subject.',
      examTrap: 'Objects frequently stand before the verb in German.',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 41 + tier * 17);
      const item = CASE_ITEMS[Math.abs(seed) % CASE_ITEMS.length];
      if (tier === 3) {
        return {
          conceptId: 'ger-m3-case-actor',
          stageId: 'ger-cram-s3',
          seed,
          tier,
          tag: 'Four Cases',
          inputMode: 'numeric',
          prompt: `Count the distinct noun phrases carrying grammatical case in: "${item.sent}"`,
          expectedNumeric: item.nounCount,
          tolerance: 0.01,
          numericPlaceholder: 'Enter count',
          canonicalAnswer: String(item.nounCount),
          stepByStepSolution: [`Subject (Nom): ${item.actor}`, `Total case-tagged noun phrases: ${item.nounCount}`],
          why: 'Counting every noun phrase ensures you assign all four cases cleanly before translating.',
        };
      }
      const pool = ['der Wolf', 'der Mann', 'die Frau', 'die Männer', 'den Freund', 'des Arztes'].filter(
        (x) => x !== item.actor
      );
      const { choices, correctChoiceId } = buildNormalizedChoices(rng, [
        { label: item.actor, isCorrect: true },
        { label: pool[0], isCorrect: false, diagnosticBug: 'Check the nominative article and verb ending.' },
        { label: pool[1], isCorrect: false, diagnosticBug: 'Do not pick an accusative, dative, or genitive noun as subject.' },
        { label: pool[2], isCorrect: false, diagnosticBug: 'Match the verb number (-t sg. vs -en pl.) with the subject.' },
      ]);
      return {
        conceptId: 'ger-m3-case-actor',
        stageId: 'ger-cram-s3',
        seed,
        tier,
        tag: 'Four Cases',
        inputMode: 'choice',
        prompt: `In "${item.sent}", which noun phrase is the grammatical subject (${item.role})?`,
        choices,
        correctChoiceId,
        canonicalAnswer: item.actor,
        stepByStepSolution: [`Eliminate den / des / feminine der phrases.`, `Match singular/plural verb ending.`, `Subject: ${item.actor}`],
        why: 'Case endings override word order in German.',
      };
    },
  },
  makeGermanLookupFamily({
    conceptId: 'ger-m3-genitive-dative',
    stageId: 'ger-cram-s3',
    relatedItemId: 'ger-m3-p4',
    title: 'Genitive & Dative Phrase Translation',
    shortTag: 'Gen / Dat',
    plainEnglish: 'Translate genitive with "of / ’s" and dative recipients with "to / for".',
    formula: 'des(+s) = of the · Name+-s = Name’s · den + -n = for/to plural',
    symbolA: 'des',
    meaningA: 'Unique singular genitive article',
    symbolB: 'den + -n',
    meaningB: 'Dative plural marker ("to / for the ___")',
    workedExample: 'den Kindern → for/to the children (dative plural -n).',
    examTrap: 'German proper-noun possessives never use an apostrophe.',
    promptPrefix: 'Select the accurate case role and translation for',
    items: GENITIVE_ITEMS.map((x) => ({ key: x.phrase, answer: x.meaning })),
    seedMul: 59,
    seedAdd: 11,
    why: 'Case markers let you attach owners and recipients accurately without English word order.',
  }),
  ...GERMAN_READING_GENERATORS_ADVANCED,
  ...GERMAN_READING_GENERATORS_G2,
];
