import type {
  DecisionTreeNode,
  ProbabilityCramStage,
} from '../probability/cramData.ts';

export const GERMAN_READING_CRAM_STAGES: readonly ProbabilityCramStage[] = [
  {
    id: 'ger-cram-s1',
    stageNumber: 1,
    timeWindow: 'Block 1 · 20 min',
    durationMinutes: 20,
    title: 'Cognates, Gender, Plurals & Compounds',
    moduleIds: ['ger-m1'],
    mentalModel:
      'Split compounds right-to-left (last noun sets gender and plural), apply the 11 consonant shifts (t→d, cht→ght, ss→t), flag false friends (Gift, Tier, Tisch, Rock), and trust die + -en as plural.',
    keyFormulaId: 'ger-m1-f4',
    keyFormulaFallback: 'Compound = [Modifier] + [Head Noun] → gender & plural from LAST element',
    anchors: [
      { moduleId: 'ger-m1', itemId: 'ger-m1-p1', kind: 'problem', label: 'Consonant Shift: Macht der Träume' },
      { moduleId: 'ger-m1', itemId: 'ger-m1-p2', kind: 'problem', label: 'Compound Split: Krankenhaus' },
    ],
    examTrapIds: ['ger-m1-t1', 'ger-m1-t2'],
  },
  {
    id: 'ger-cram-s2',
    stageNumber: 2,
    timeWindow: 'Block 2 · 20 min',
    durationMinutes: 20,
    title: 'Present Tense, sie/Sie, es gibt & V2 Word Order',
    moduleIds: ['ger-m2'],
    mentalModel:
      'Main statements lock the conjugated verb in slot 2 (even after front time adverbs!), questions/commands put it first, and subordinators (daß/weil/obwohl) kick it to the end.',
    keyFormulaId: 'ger-m2-f3',
    keyFormulaFallback: 'Main = V2 · Q/Cmd = V1 · Dependent (daß/weil/obwohl) = V-FINAL',
    anchors: [
      { moduleId: 'ger-m2', itemId: 'ger-m2-p2', kind: 'problem', label: 'Inverted V2 Word Order' },
      { moduleId: 'ger-m2', itemId: 'ger-m2-p3', kind: 'problem', label: 'Dependent Verb-Final (daß)' },
    ],
    examTrapIds: ['ger-m2-t1', 'ger-m2-t2'],
  },
  {
    id: 'ger-cram-s3',
    stageNumber: 3,
    timeWindow: 'Block 3 · 25 min',
    durationMinutes: 25,
    title: 'The Four Cases (Nom / Akk / Dat / Gen)',
    moduleIds: ['ger-m3'],
    mentalModel:
      'den is NEVER subject; des + -(e)s is ALWAYS singular genitive; dative plural ALWAYS adds -n. Check noun gender before interpreting der.',
    keyFormulaId: 'ger-m3-f2',
    keyFormulaFallback: 'den ≠ Nom · des(+s) = Gen sg. · Dat pl. = den + -n',
    anchors: [
      { moduleId: 'ger-m3', itemId: 'ger-m3-p1', kind: 'problem', label: 'Inverted Accusative: Den Mann tötet der Wolf' },
      { moduleId: 'ger-m3', itemId: 'ger-m3-p4', kind: 'problem', label: 'Four-Case Proverb' },
    ],
    examTrapIds: ['ger-m3-t1', 'ger-m3-t2'],
  },
  {
    id: 'ger-cram-s4',
    stageNumber: 4,
    timeWindow: 'Block 4 · 20 min',
    durationMinutes: 20,
    title: 'Adjectives, Adverbs & Dual-Role Traps',
    moduleIds: ['ger-m4'],
    mentalModel:
      'Bare adjectives act as predicates or -ly adverbs (ein schön gemaltes Bild), die + adjective-en is ALWAYS plural, and false friends like also (thus), fast (almost), and schon (already) shift meaning.',
    keyFormulaId: 'ger-m4-f3',
    keyFormulaFallback: 'bare stem = adverb (-ly) · die + adj-en = ALWAYS plural',
    anchors: [
      { moduleId: 'ger-m4', itemId: 'ger-m4-p1', kind: 'problem', label: 'schönes vs. schön gemaltes' },
      { moduleId: 'ger-m4', itemId: 'ger-m4-p2', kind: 'problem', label: 'False Friend: Also sprach Zarathustra' },
    ],
    examTrapIds: ['ger-m4-t1', 'ger-m4-t2'],
  },
  {
    id: 'ger-cram-s5',
    stageNumber: 5,
    timeWindow: 'Block 5 · 25 min',
    durationMinutes: 25,
    title: 'Prepositions, Contractions & Full-Sentence Check',
    moduleIds: ['ger-m5'],
    mentalModel:
      'Wilson’s Golden Rules: prep + der is feminine dative 95% of the time; prep + den + -n is plural dative 80% of the time. vor + time = ago; seit + present = has/have been; beim + infinitive noun = while doing.',
    keyFormulaId: 'ger-m5-f2',
    keyFormulaFallback: 'prep + der = fem. Dat (95%) · vor + time = ago · seit + pres. = has been',
    anchors: [
      { moduleId: 'ger-m5', itemId: 'ger-m5-p1', kind: 'problem', label: 'Wilson 95% Rule: an der Tür' },
      { moduleId: 'ger-m5', itemId: 'ger-m5-p2', kind: 'problem', label: 'seit + present: Kants Philosophie' },
      { moduleId: 'ger-m5', itemId: 'ger-m5-p3', kind: 'problem', label: 'beim Kaffeetrinken' },
    ],
    examTrapIds: ['ger-m5-t1', 'ger-m5-t2'],
  },
];

export const GERMAN_READING_DECISION_TREE_ROOT_ID = 'ger-root';

export const GERMAN_READING_DECISION_TREE: Readonly<Record<string, DecisionTreeNode>> = {
  'ger-root': {
    kind: 'question',
    id: 'ger-root',
    prompt: 'What is confusing you in this German sentence?',
    helper: 'Pick the clue closest to where you got stuck.',
    branches: [
      { label: 'A long word, cognate, or plural', hint: 'Compounds & endings', nextNodeId: 'ger-leaf-compound' },
      { label: 'Who acts / verb position', hint: 'Cases & V2 brackets', nextNodeId: 'ger-leaf-case' },
    ],
  },
  'ger-leaf-compound': {
    kind: 'leaf',
    id: 'ger-leaf-compound',
    name: 'Right-to-Left Compound & Plural Rule',
    category: 'Word Anatomy',
    cueWords: ['compound', 'die + -en', 'suffix'],
    formulaId: 'ger-m1-f4',
    formulaFallback: 'Compound = [Modifier] + [Head Noun] → gender from last element',
    trapWarning: 'Always screen false friends (Gift = poison, Tier = animal, Tisch = table, Rock = coat/skirt).',
    practiceModuleId: 'ger-m1',
    practiceItemId: 'ger-m1-p2',
    practiceKind: 'problem',
    practiceLabel: 'Practice Compound Split',
  },
  'ger-leaf-case': {
    kind: 'leaf',
    id: 'ger-leaf-case',
    name: 'Four Cases & V2 Verb Brackets',
    category: 'Clause Structure',
    cueWords: ['den', 'des', 'daß', 'V2'],
    formulaId: 'ger-m3-f2',
    formulaFallback: 'den ≠ subject · des(+s) = Gen sg. · Main = V2 · Subord. = V-FINAL',
    trapWarning: 'Verb before subject after a time adverb is normal inverted V2, not a question.',
    practiceModuleId: 'ger-m3',
    practiceItemId: 'ger-m3-p1',
    practiceKind: 'problem',
    practiceLabel: 'Practice Inverted Cases',
  },
};
