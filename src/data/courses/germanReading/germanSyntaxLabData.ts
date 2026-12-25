export interface SyntaxToken {
  readonly text: string;
  readonly role: string;
  readonly caseTag: string;
  readonly rule: string;
  readonly tone: 'sky' | 'amber' | 'emerald' | 'rose';
  readonly isCoreSpine?: boolean;
  readonly foldLabel?: string;
  readonly lemma?: string;
}

export interface SyntaxSentence {
  readonly id: string;
  readonly moduleId: string;
  readonly topicLabel: string;
  readonly translation: string;
  readonly tokens: readonly SyntaxToken[];
}

export const SYNTAX_SENTENCES: readonly SyntaxSentence[] = [
  {
    id: 'ger-m1-sent',
    moduleId: 'ger-m1',
    topicLabel: 'T1 · Compound & Gender',
    translation: 'the dream and the hospital',
    tokens: [
      { text: 'Der', role: 'Article', caseTag: 'Masc. Nom', rule: 'Matches masculine noun Traum (default nominative).', tone: 'sky', isCoreSpine: false, foldLabel: 'masc. article', lemma: 'der' },
      { text: 'Traum', role: 'Noun', caseTag: 'Masc. sg.', rule: 'Cognate shift t → d reveals English "dream".', tone: 'amber', isCoreSpine: true, lemma: 'der Traum' },
      { text: '/', role: 'Pair', caseTag: '—', rule: 'Compare a simple cognate noun with a compound noun.', tone: 'emerald', isCoreSpine: true },
      { text: 'das', role: 'Article', caseTag: 'Neut. Nom', rule: 'Gender comes from the LAST word: das Haus.', tone: 'sky', isCoreSpine: false, foldLabel: 'neut. article', lemma: 'das' },
      { text: 'Krankenhaus', role: 'Compound', caseTag: 'Neut. sg.', rule: 'Split right-to-left: Kranken- (sick) + -haus (house) → hospital.', tone: 'rose', isCoreSpine: true, lemma: 'das Krankenhaus' },
    ],
  },
  {
    id: 'ger-m2-sent',
    moduleId: 'ger-m2',
    topicLabel: 'T2 · Inverted V2',
    translation: 'Today she is flying to Italy again.',
    tokens: [
      { text: 'Heute', role: 'Slot 1 (Topic)', caseTag: 'Time Adv.', rule: 'Non-subject fills slot 1, triggering V2 inversion (NOT a question).', tone: 'amber', isCoreSpine: false, foldLabel: 'time topic', lemma: 'heute' },
      { text: 'fliegt', role: 'Slot 2 (V2)', caseTag: '3rd sg. -t', rule: 'Conjugated verb stays anchored in slot 2.', tone: 'emerald', isCoreSpine: true, lemma: 'fliegen' },
      { text: 'sie', role: 'Slot 3 (Subj.)', caseTag: 'Nom sg.', rule: 'Lowercase sie + -t ending means "she" (not "they").', tone: 'sky', isCoreSpine: true, lemma: 'sie' },
      { text: 'wieder', role: 'Adverb', caseTag: 'Manner', rule: 'Means "again" — modifies the action.', tone: 'amber', isCoreSpine: false, foldLabel: 'prep. phrase', lemma: 'wieder' },
      { text: 'nach Italien', role: 'Prep. Phrase', caseTag: 'Dat. (place)', rule: 'nach + country/city without article = "to Italy".', tone: 'rose', isCoreSpine: false, foldLabel: 'prep. phrase', lemma: 'nach' },
    ],
  },
  {
    id: 'ger-m3-sent',
    moduleId: 'ger-m3',
    topicLabel: 'T3 · Inverted Cases',
    translation: 'The wolf kills the man.',
    tokens: [
      { text: 'Den', role: 'Object Article', caseTag: 'Masc. Akk', rule: 'den can NEVER be the subject of a verb!', tone: 'rose', isCoreSpine: false, foldLabel: 'obj. article', lemma: 'der' },
      { text: 'Mann', role: 'Direct Object', caseTag: 'Masc. Akk', rule: 'Receives the action despite sitting first in the sentence.', tone: 'amber', isCoreSpine: true, lemma: 'der Mann' },
      { text: 'tötet', role: 'Slot 2 (V2)', caseTag: '3rd sg. -t', rule: 'Singular verb agrees with singular der Wolf.', tone: 'emerald', isCoreSpine: true, lemma: 'töten' },
      { text: 'der', role: 'Subject Article', caseTag: 'Masc. Nom', rule: 'Marks masculine nominative performer.', tone: 'sky', isCoreSpine: false, foldLabel: 'subj. article', lemma: 'der' },
      { text: 'Wolf', role: 'Subject', caseTag: 'Masc. Nom', rule: 'Performs the action → goes first in English SVO.', tone: 'sky', isCoreSpine: true, lemma: 'der Wolf' },
    ],
  },
  {
    id: 'ger-m4-sent',
    moduleId: 'ger-m4',
    topicLabel: 'T4 · Adj vs. Adverb',
    translation: 'She has a beautifully painted picture.',
    tokens: [
      { text: 'Sie', role: 'Subject', caseTag: 'Nom sg.', rule: 'Capitalized only at sentence start; verb hat confirms "she".', tone: 'sky', isCoreSpine: true, lemma: 'sie' },
      { text: 'hat', role: 'Slot 2 (V2)', caseTag: '3rd sg.', rule: 'Irregular present of haben ("has").', tone: 'emerald', isCoreSpine: true, lemma: 'haben' },
      { text: 'ein', role: 'Article', caseTag: 'Neut. Akk', rule: 'Ambiguous neuter article — adjective ending supplies gender clue.', tone: 'sky', isCoreSpine: true, lemma: 'ein' },
      { text: 'schön', role: 'Adverb (∅)', caseTag: 'No ending', rule: 'Bare stem before participle gemaltes → "beautifully" (not "beautiful").', tone: 'rose', isCoreSpine: false, foldLabel: 'modifier', lemma: 'schön' },
      { text: 'gemaltes', role: 'Participle Adj.', caseTag: 'Strong -es', rule: 'Strong neuter -es matches Bild ("painted").', tone: 'amber', isCoreSpine: false, foldLabel: 'modifier', lemma: 'malen' },
      { text: 'Bild', role: 'Direct Object', caseTag: 'Neut. Akk', rule: 'Core noun: das Bild ("picture").', tone: 'amber', isCoreSpine: true, lemma: 'das Bild' },
    ],
  },
  {
    id: 'ger-m5-sent',
    moduleId: 'ger-m5',
    topicLabel: 'T5 · Two-Way Prep',
    translation: 'The student is sitting at the desk.',
    tokens: [
      { text: 'Der', role: 'Subject Article', caseTag: 'Masc. Nom', rule: 'Subject performer before masculine noun Student.', tone: 'sky', isCoreSpine: true, lemma: 'der' },
      { text: 'Student', role: 'Subject', caseTag: 'Masc. Nom', rule: 'Singular noun matching verb sitzt.', tone: 'sky', isCoreSpine: true, lemma: 'der Student' },
      { text: 'sitzt', role: 'Slot 2 (V2)', caseTag: 'Static verb', rule: 'Static position (no boundary crossed) forces two-way prep into dative.', tone: 'emerald', isCoreSpine: true, lemma: 'sitzen' },
      { text: 'an', role: 'Two-Way Prep.', caseTag: '→ Dative', rule: 'an + static location = dative ("at"); contraction an dem = am.', tone: 'rose', isCoreSpine: false, foldLabel: 'prep. phrase', lemma: 'an' },
      { text: 'dem', role: 'Prep. Article', caseTag: 'Masc. Dat', rule: 'dem marks masc./neut. dative singular.', tone: 'amber', isCoreSpine: false, foldLabel: 'prep. phrase', lemma: 'der' },
      { text: 'Schreibtisch', role: 'Compound Obj.', caseTag: 'Masc. Dat', rule: 'Write + table (Schreib- + -tisch) → desk.', tone: 'amber', isCoreSpine: false, foldLabel: 'prep. phrase', lemma: 'der Schreibtisch' },
    ],
  },
  {
    id: 'ger-m6-sent',
    moduleId: 'ger-m6',
    topicLabel: 'T6 · Separable Prefix',
    translation: 'Freud introduces a new theory in order to understand the dream.',
    tokens: [
      { text: 'Freud', role: 'Subject', caseTag: 'Masc. Nom', rule: 'Proper noun performing the action in slot 1.', tone: 'sky', isCoreSpine: true },
      { text: 'stellt', role: 'Verb Stem (V2)', caseTag: 'vor·stellen', rule: 'Always scan to the clause end before translating stellt ("places" vs. "introduces")!', tone: 'emerald', isCoreSpine: true, lemma: 'vorstellen' },
      { text: 'eine neue Theorie', role: 'Direct Object', caseTag: 'Fem. Akk', rule: 'Feminine accusative object bracketed between stem and prefix.', tone: 'amber', isCoreSpine: true, lemma: 'die Theorie' },
      { text: 'vor,', role: 'Separable Prefix', caseTag: 'End of clause', rule: 'Rejoins stellt → vorstellen = "to introduce / imagine" (Wilson §13.6).', tone: 'rose', isCoreSpine: true, lemma: 'vorstellen' },
      { text: 'um', role: 'Purpose Marker', caseTag: 'um … zu', rule: 'Pairs with zu + infinitive at the end → "in order to".', tone: 'sky', isCoreSpine: false, foldLabel: 'purpose clause', lemma: 'um … zu' },
      { text: 'den Traum', role: 'Object', caseTag: 'Masc. Akk', rule: 'den marks masculine accusative object of verstehen.', tone: 'amber', isCoreSpine: false, foldLabel: 'purpose clause', lemma: 'der Traum' },
      { text: 'zu verstehen.', role: 'zu-Infinitive', caseTag: 'Infinitive', rule: 'Completes um … zu → "in order to understand".', tone: 'emerald', isCoreSpine: false, foldLabel: 'purpose clause', lemma: 'verstehen' },
    ],
  },
  {
    id: 'ger-m7-sent',
    moduleId: 'ger-m7',
    topicLabel: 'T7 · Perfekt & Strong Past',
    translation: 'The physician saw the symptom and understood the cause.',
    tokens: [
      { text: 'Der Arzt', role: 'Subject', caseTag: 'Masc. Nom', rule: 'Masculine nominative subject ("the physician").', tone: 'sky', isCoreSpine: true, lemma: 'der Arzt' },
      { text: 'hat', role: 'Auxiliary (V2)', caseTag: 'Perfekt', rule: 'Pairs with gesehen at clause end — translate German Perfekt as simple past!', tone: 'emerald', isCoreSpine: true, lemma: 'haben' },
      { text: 'das Symptom', role: 'Direct Object', caseTag: 'Neut. Akk', rule: 'Cognate neuter noun bracketed inside the Perfekt frame.', tone: 'amber', isCoreSpine: false, foldLabel: 'bracketed object', lemma: 'das Symptom' },
      { text: 'gesehen', role: 'Past Participle', caseTag: 'sehen (strong)', rule: 'ge- + strong stem + -en → "saw" (Wilson §14.3–4).', tone: 'rose', isCoreSpine: true, lemma: 'sehen' },
      { text: 'und', role: 'Coordinator', caseTag: '0-shift', rule: 'Coordinating conjunction keeps normal word order.', tone: 'sky', isCoreSpine: false, foldLabel: '2nd clause', lemma: 'und' },
      { text: 'die Ursache', role: 'Direct Object', caseTag: 'Fem. Akk', rule: 'Means "the cause" (lit. primal-thing).', tone: 'amber', isCoreSpine: false, foldLabel: '2nd clause', lemma: 'die Ursache' },
      { text: 'verstanden.', role: 'Participle (no ge-)', caseTag: 'ver- prefix', rule: 'Inseparable ver- blocks ge-: verstehen → verstanden ("understood").', tone: 'rose', isCoreSpine: true, lemma: 'verstehen' },
    ],
  },
  {
    id: 'ger-m8-sent',
    moduleId: 'ger-m8',
    topicLabel: 'T8 · Relative Clause',
    translation: 'The dream, in which the repressed wish appears, is meaningful.',
    tokens: [
      { text: 'Der Traum,', role: 'Main Subject', caseTag: 'Masc. Nom', rule: 'Comma strictly opens an embedded relative clause (Wilson Ch. 35).', tone: 'sky', isCoreSpine: true, lemma: 'der Traum' },
      { text: 'in dem', role: 'Rel. Pronoun', caseTag: 'Masc. Dat', rule: 'Matches antecedent der Traum (masc.); in + static = dative ("in which").', tone: 'rose', isCoreSpine: false, foldLabel: 'subordinate clause', lemma: 'in' },
      { text: 'der verdrängte Wunsch', role: 'Sub. Subject', caseTag: 'Masc. Nom', rule: 'Subject inside the relative clause ("the repressed wish").', tone: 'amber', isCoreSpine: false, foldLabel: 'subordinate clause', lemma: 'verdrängen' },
      { text: 'erscheint,', role: 'Kicked Verb', caseTag: 'V-FINAL', rule: 'Relative pronoun kicks conjugated verb erschein-t to the comma!', tone: 'emerald', isCoreSpine: false, foldLabel: 'subordinate clause', lemma: 'erscheinen' },
      { text: 'ist sinnvoll.', role: 'Main Predicate', caseTag: 'V2 completion', rule: 'Finishes the interrupted main clause: "Der Traum … ist sinnvoll."', tone: 'emerald', isCoreSpine: true, lemma: 'sinnvoll' },
    ],
  },
  {
    id: 'ger-m9-sent',
    moduleId: 'ger-m9',
    topicLabel: 'T9 · Verb-First If-Then',
    translation: 'If one understands the dream, then one recognizes the wish.',
    tokens: [
      { text: 'Versteht', role: 'Verb-First (V1)', caseTag: 'Implicit "If"', rule: 'Clause-initial verb with NO question mark signals "If …" (Wilson Ch. 33)!', tone: 'rose', isCoreSpine: false, foldLabel: 'subordinate clause', lemma: 'verstehen' },
      { text: 'man', role: 'Subject', caseTag: 'Impersonal', rule: 'man = "one / people / we" (never "the man", which is der Mann).', tone: 'sky', isCoreSpine: false, foldLabel: 'subordinate clause', lemma: 'man' },
      { text: 'den Traum,', role: 'Direct Object', caseTag: 'Masc. Akk', rule: 'Object of verstehen; comma separates condition from result.', tone: 'amber', isCoreSpine: false, foldLabel: 'subordinate clause', lemma: 'der Traum' },
      { text: 'so', role: 'Result Marker', caseTag: '"then"', rule: 'After a verb-first condition, so (or dann) translates as "then".', tone: 'rose', isCoreSpine: true, lemma: 'so' },
      { text: 'erkennt', role: 'Main Verb (V2)', caseTag: 'Slot 2', rule: 'Inseparable er- + kennen → "recognizes" (whole if-clause counts as slot 1).', tone: 'emerald', isCoreSpine: true, lemma: 'erkennen' },
      { text: 'man den Wunsch.', role: 'Subj. + Obj.', caseTag: 'Nom / Akk', rule: 'Subject man + masculine accusative object den Wunsch.', tone: 'sky', isCoreSpine: true, lemma: 'der Wunsch' },
    ],
  },
  {
    id: 'ger-m10-sent',
    moduleId: 'ger-m10',
    topicLabel: 'T10 · Overloaded Adjective',
    translation: 'The interpretation of dreams published by Freud in the year 1900 changed psychology.',
    tokens: [
      { text: 'Die', role: 'Step 1: Article', caseTag: 'Fem. Nom', rule: 'Hold this article and JUMP past the middle straight to the noun (Wilson §27.4–8).', tone: 'sky', isCoreSpine: true, lemma: 'die' },
      { text: 'von Freud im Jahre 1900', role: 'Step 4: Middle', caseTag: 'Modifier Phrase', rule: 'Read LAST inside the bracket: "by Freud in the year 1900".', tone: 'amber', isCoreSpine: false, foldLabel: 'extended attribute', lemma: 'das Jahr' },
      { text: 'veröffentlichte', role: 'Step 3: Participle', caseTag: 'Past Part. -e', rule: 'Read right before the noun: "(which was) published".', tone: 'rose', isCoreSpine: false, foldLabel: 'extended attribute', lemma: 'veröffentlichen' },
      { text: 'Traumdeutung', role: 'Step 2: Head Noun', caseTag: 'Fem. Nom', rule: 'JUMP here second! Core noun matching Die ("interpretation of dreams").', tone: 'sky', isCoreSpine: true, lemma: 'die Traumdeutung' },
      { text: 'veränderte die Psychologie.', role: 'Main Verb + Obj.', caseTag: 'Präteritum', rule: 'Outside the bracket: "changed psychology."', tone: 'emerald', isCoreSpine: true, lemma: 'verändern' },
    ],
  },
  {
    id: 'ger-m11-sent',
    moduleId: 'ger-m11',
    topicLabel: 'T11 · Passive + worden',
    translation: 'The repressed impulse has been recognized by the analyst.',
    tokens: [
      { text: 'Der verdrängte Trieb', role: 'Passive Subject', caseTag: 'Masc. Nom', rule: 'Receives the action in a passive clause ("the repressed drive/impulse").', tone: 'sky', isCoreSpine: true, lemma: 'der Trieb' },
      { text: 'ist', role: 'Auxiliary (V2)', caseTag: 'sein (Perfekt)', rule: 'Pairs with worden at end to build present-perfect passive.', tone: 'emerald', isCoreSpine: true, lemma: 'sein' },
      { text: 'vom Analytiker', role: 'Agent Phrase', caseTag: 'von + Dat', rule: 'von (contracted vom = von dem) names the agent: "by the analyst".', tone: 'amber', isCoreSpine: false, foldLabel: 'prep. phrase', lemma: 'der Analytiker' },
      { text: 'erkannt', role: 'Past Participle', caseTag: 'erkennen', rule: 'Core action verb ("recognized") in passive bracket.', tone: 'rose', isCoreSpine: true, lemma: 'erkennen' },
      { text: 'worden.', role: 'Passive Marker', caseTag: '"been" (§28.6)', rule: 'worden (never geworden!) ALWAYS signals passive "been".', tone: 'rose', isCoreSpine: true, lemma: 'werden' },
    ],
  },
  {
    id: 'ger-m12-sent',
    moduleId: 'ger-m12',
    topicLabel: 'T12 · Konjunktiv I (Freud)',
    translation: 'Freud writes that the dream fulfills a repressed wish.',
    tokens: [
      { text: 'Freud', role: 'Author Subject', caseTag: 'Masc. Nom', rule: 'Introduces indirect discourse — reporting another claim.', tone: 'sky', isCoreSpine: true },
      { text: 'schreibt,', role: 'Reporting Verb', caseTag: 'V2', rule: 'Triggers Konjunktiv I in the following subordinate clause.', tone: 'emerald', isCoreSpine: true, lemma: 'schreiben' },
      { text: 'der Traum', role: 'Sub. Subject', caseTag: 'Masc. Nom', rule: 'Implicit "dass" dropped; subject leads the indirect quote.', tone: 'sky', isCoreSpine: false, foldLabel: 'subordinate clause', lemma: 'der Traum' },
      { text: 'erfülle', role: 'Konjunktiv I', caseTag: '3rd sg. -e', rule: 'Mood ending -e (not indicative -t!) signals reported speech without endorsement (Wilson §30.3).', tone: 'rose', isCoreSpine: false, foldLabel: 'subordinate clause', lemma: 'erfüllen' },
      { text: 'einen verdrängten Wunsch.', role: 'Direct Object', caseTag: 'Masc. Akk', rule: 'Translate into English indicative: "fulfills a repressed wish."', tone: 'amber', isCoreSpine: false, foldLabel: 'subordinate clause', lemma: 'der Wunsch' },
    ],
  },
];

export { groupFoldableTokens, type FoldableTokenItem } from '../../../utils/germanClauseFold.ts';
