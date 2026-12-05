import { Type } from '@google/genai';

export const CAMP_CHALLENGE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: {
      type: Type.STRING,
      description: 'Short crisp title naming the exact Rust nuance or multi-concept collision.',
    },
    code: {
      type: Type.STRING,
      description:
        'Multi-line Rust fn main() { ... } snippet (5-9 lines) using ONLY Ch. 8 & 10 + IEEE 754 Clause 3 beginner syntax (bool, integer/float literals, char, tuples, fixed arrays, as casts, comparisons, logical/bitwise ops including << and >>, f32/f64::to_bits/from_bits/INFINITY/NEG_INFINITY/NAN/MIN_POSITIVE, let/let mut, println!). NO if, loops, fn helpers, String, Vec, match, or slices.',
    },
    prompt: {
      type: Type.STRING,
      description: 'Concise 1-sentence interrogation prompt tailored to the requested format.',
    },
    formatHint: {
      type: Type.STRING,
      description:
        'For exact-recall only: short format hint without spoiling the answer (e.g. "Two space-separated integers"). Empty string otherwise.',
    },
    faultSummary: {
      type: Type.STRING,
      description:
        'For spot-fault only: 1-sentence summary of why the faulting line fails rustc. Empty string otherwise.',
    },
    canonicalRule: {
      type: Type.STRING,
      description:
        'For explain-why only: 1-2 sentence authoritative Rust Reference explanation of the exact underlying invariant. Empty string otherwise.',
    },
    requiredConcepts: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        'For explain-why only: 2-4 essential technical concepts a proven explanation must mention.',
    },
    specRefs: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Rust Reference citations (e.g. "§8.2.7", "§10.1.3").',
    },
    explanation: {
      type: Type.STRING,
      description: 'Concise, sharp explanation referencing real rustc behavior.',
    },
    propertyTakeaway: {
      type: Type.STRING,
      description: 'One-sentence reusable mental-model invariant.',
    },
  },
  required: [
    'title',
    'code',
    'prompt',
    'specRefs',
    'explanation',
    'propertyTakeaway',
  ],
};

export const GRADE_EXPLANATION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    verdict: {
      type: Type.STRING,
      description: 'One of "proven", "partial", or "missed".',
    },
    critique: {
      type: Type.STRING,
      description:
        'Direct, honest 1-2 sentence assessment naming what was nailed or what exact Rust Reference nuance was missing or wrong.',
    },
    followUpChallenge: {
      type: Type.STRING,
      description:
        'When verdict is "partial" on attempt 1: a razor-specific 1-sentence pushback question forcing the learner to state the exact missing mechanism. Empty string otherwise.',
    },
    canonicalRule: {
      type: Type.STRING,
      description: 'Concise authoritative 1-2 sentence Rust Reference invariant.',
    },
  },
  required: ['verdict', 'critique', 'canonicalRule'],
};
