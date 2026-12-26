/**
 * Pure deterministic German speaking & shadowing evaluator.
 * Normalizes German umlauts/ß/punctuation, aligns spoken words against the target sentence
 * via longest-common-subsequence (LCS), and flags common German pronunciation traps.
 */

export type ShadowingWordStatus = 'matched' | 'substituted' | 'missed';

export interface ShadowingWordDiff {
  readonly target: string;
  readonly status: ShadowingWordStatus;
  readonly spoken?: string;
}

export type PronunciationTrapId = 'ch' | 'sch' | 'ei-ie' | 'umlaut' | 'eszett';

export interface PronunciationTrap {
  readonly id: PronunciationTrapId;
  readonly label: string;
  readonly tip: string;
  readonly examples: readonly string[];
}

export interface ShadowingEvaluation {
  readonly accuracyPct: number;
  readonly matchedCount: number;
  readonly totalWords: number;
  readonly words: readonly ShadowingWordDiff[];
  readonly traps: readonly PronunciationTrap[];
  readonly summary: string;
}

const PUNCTUATION_RE = /[.,;:!?„“”"'()[\]{}«»—–\-/\\]+/g;

/**
 * Normalizes a German word for comparison: lowercases, strips punctuation,
 * and folds umlauts & ß (`ä->ae`, `ö->oe`, `ü->ue`, `ß->ss`).
 */
export function normalizeGermanWord(raw: string): string {
  return raw
    .toLowerCase()
    .replace(PUNCTUATION_RE, '')
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .trim();
}

/** Secondary ASCII-stripped fold so ASR outputs like `uber` still match `über`. */
function stripUmlautMarks(raw: string): string {
  return raw
    .toLowerCase()
    .replace(PUNCTUATION_RE, '')
    .replace(/ä/g, 'a')
    .replace(/ö/g, 'o')
    .replace(/ü/g, 'u')
    .replace(/ß/g, 'ss')
    .trim();
}

function wordsEquivalent(targetRaw: string, spokenRaw: string): boolean {
  const normA = normalizeGermanWord(targetRaw);
  const normB = normalizeGermanWord(spokenRaw);
  if (!normA || !normB) return false;
  if (normA === normB) return true;
  return stripUmlautMarks(targetRaw) === stripUmlautMarks(spokenRaw);
}

function tokenizeDisplayWords(sentence: string): readonly string[] {
  return sentence
    .trim()
    .split(/\s+/)
    .map((token) => token.replace(/^[.,;:!?„“”"'()[\]{}«»—–\-/\\]+|[.,;:!?„“”"'()[\]{}«»—–\-/\\]+$/g, ''))
    .filter((token) => normalizeGermanWord(token).length > 0);
}

/**
 * Scans a German sentence for high-frequency learner pronunciation traps:
 * `sch`, `ch` (Ich-/Ach-Laut), `ei`/`ie`, `ä`/`ö`/`ü`, and `ß`.
 */
export function detectGermanPronunciationTraps(targetSentence: string): readonly PronunciationTrap[] {
  const words = tokenizeDisplayWords(targetSentence);
  const buckets: Record<PronunciationTrapId, string[]> = {
    sch: [],
    ch: [],
    'ei-ie': [],
    umlaut: [],
    eszett: [],
  };

  const addUnique = (id: PronunciationTrapId, word: string): void => {
    if (!buckets[id].includes(word) && buckets[id].length < 4) {
      buckets[id].push(word);
    }
  };

  for (const word of words) {
    const lower = word.toLowerCase();
    if (lower.includes('sch')) {
      addUnique('sch', word);
    }
    // Check for `ch` outside `sch`
    const withoutSch = lower.replace(/sch/g, '');
    if (withoutSch.includes('ch')) {
      addUnique('ch', word);
    }
    if (lower.includes('ei') || lower.includes('ie')) {
      addUnique('ei-ie', word);
    }
    if (/[äöü]/.test(lower)) {
      addUnique('umlaut', word);
    }
    if (lower.includes('ß')) {
      addUnique('eszett', word);
    }
  }

  const traps: PronunciationTrap[] = [];
  if (buckets.ch.length > 0) {
    traps.push({
      id: 'ch',
      label: 'ch (Ich- / Ach-Laut)',
      tip: 'Soft palatal [ç] after i/e/ä/ö/ü or consonants; back throaty [x] after a/o/u/au.',
      examples: buckets.ch,
    });
  }
  if (buckets.sch.length > 0) {
    traps.push({
      id: 'sch',
      label: 'sch ([ʃ])',
      tip: 'Always pronounce as a single rounded "sh" sound with protruded lips.',
      examples: buckets.sch,
    });
  }
  if (buckets['ei-ie'].length > 0) {
    traps.push({
      id: 'ei-ie',
      label: 'ei vs. ie',
      tip: 'Say the SECOND vowel: "ei" sounds like English "eye" [aɪ̯]; "ie" is a long "ee" [iː].',
      examples: buckets['ei-ie'],
    });
  }
  if (buckets.umlaut.length > 0) {
    traps.push({
      id: 'umlaut',
      label: 'ä / ö / ü (Umlauts)',
      tip: 'For ö and ü, shape your lips tightly rounded while holding the tongue forward (e/i position).',
      examples: buckets.umlaut,
    });
  }
  if (buckets.eszett.length > 0) {
    traps.push({
      id: 'eszett',
      label: 'ß (Eszett)',
      tip: 'Always a sharp, voiceless [s] after a long vowel or diphthong (never voiced "z").',
      examples: buckets.eszett,
    });
  }

  return traps;
}

/**
 * Evaluates a learner's spoken German transcript against the target sentence
 * using LCS word alignment so a single skipped word does not cascade errors.
 */
export function evaluateGermanShadowing(
  targetSentence: string,
  spokenTranscript: string,
): ShadowingEvaluation {
  const targetWords = tokenizeDisplayWords(targetSentence);
  const spokenWords = tokenizeDisplayWords(spokenTranscript);
  const traps = detectGermanPronunciationTraps(targetSentence);

  const m = targetWords.length;
  const n = spokenWords.length;

  if (m === 0) {
    return {
      accuracyPct: 0,
      matchedCount: 0,
      totalWords: 0,
      words: [],
      traps,
      summary: 'Select a German sentence to begin shadowing.',
    };
  }

  // Build LCS table on targetWords[0..m-1] x spokenWords[0..n-1]
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (wordsEquivalent(targetWords[i], spokenWords[j])) {
        dp[i][j] = 1 + dp[i + 1][j + 1];
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  // Backtrack matched pairs (targetIdx, spokenIdx)
  const matchedTargetToSpoken = new Map<number, number>();
  let ti = 0;
  let si = 0;
  while (ti < m && si < n) {
    if (wordsEquivalent(targetWords[ti], spokenWords[si])) {
      matchedTargetToSpoken.set(ti, si);
      ti += 1;
      si += 1;
    } else if (dp[ti + 1][si] >= dp[ti][si + 1]) {
      ti += 1;
    } else {
      si += 1;
    }
  }

  // Assign matched / substituted / missed per target word
  const usedSpoken = new Set<number>(matchedTargetToSpoken.values());
  const words: ShadowingWordDiff[] = [];
  let spokenCursor = 0;

  for (let i = 0; i < m; i += 1) {
    const matchedSpokenIdx = matchedTargetToSpoken.get(i);
    if (matchedSpokenIdx !== undefined) {
      words.push({
        target: targetWords[i],
        status: 'matched',
        spoken: spokenWords[matchedSpokenIdx],
      });
      spokenCursor = matchedSpokenIdx + 1;
      continue;
    }

    // Look for an unused spoken word before the next matched anchor
    let nextAnchorSpoken = n;
    for (let k = i + 1; k < m; k += 1) {
      const anchor = matchedTargetToSpoken.get(k);
      if (anchor !== undefined) {
        nextAnchorSpoken = anchor;
        break;
      }
    }

    let subIdx = -1;
    for (let s = spokenCursor; s < nextAnchorSpoken; s += 1) {
      if (!usedSpoken.has(s)) {
        subIdx = s;
        break;
      }
    }

    if (subIdx !== -1) {
      usedSpoken.add(subIdx);
      spokenCursor = subIdx + 1;
      words.push({
        target: targetWords[i],
        status: 'substituted',
        spoken: spokenWords[subIdx],
      });
    } else {
      words.push({
        target: targetWords[i],
        status: 'missed',
      });
    }
  }

  const matchedCount = matchedTargetToSpoken.size;
  const accuracyPct = Math.round((matchedCount / m) * 100);
  const missedCount = words.filter((w) => w.status === 'missed').length;
  const subCount = words.filter((w) => w.status === 'substituted').length;

  let summary: string;
  if (n === 0) {
    summary = 'Record or type your spoken German to see word-level accuracy.';
  } else if (accuracyPct === 100) {
    summary = `Exact match (${matchedCount}/${m} words). Try shadowing again at 1.0× speed for natural cadence.`;
  } else if (accuracyPct >= 75) {
    summary = `Strong pass (${accuracyPct}%): ${matchedCount}/${m} matched, ${subCount} substituted, ${missedCount} missed.`;
  } else {
    summary = `Keep drilling (${accuracyPct}%): listen at 0.75× slow speed and focus on the highlighted words.`;
  }

  return {
    accuracyPct,
    matchedCount,
    totalWords: m,
    words,
    traps,
    summary,
  };
}

/** Builds a concise coaching prompt for local Gemma 4 shadowing feedback. */
export function buildShadowingGemmaPrompt(
  targetSentence: string,
  transcript: string,
  evaluation: ShadowingEvaluation | null,
  traps: readonly PronunciationTrap[],
): string {
  const missedWords = evaluation
    ? evaluation.words.filter((w) => w.status !== 'matched').map((w) => w.target)
    : [];
  const trapLabels = traps.map((t) => `${t.label}: ${t.examples.join(', ')}`).join('; ');
  return [
    `Target German sentence: "${targetSentence}"`,
    transcript.trim()
      ? `Learner spoken transcript: "${transcript.trim()}" (Word accuracy: ${evaluation?.accuracyPct ?? 0}%)`
      : 'Learner has not recorded a transcript yet and wants pre-shadowing pronunciation & cadence coaching.',
    missedWords.length > 0 ? `Missed/substituted words: ${missedWords.join(', ')}` : '',
    trapLabels ? `Detected traps: ${trapLabels}` : '',
    'Give concise, practical German shadowing coaching in 3 short bullet points: (1) stress & cadence phrasing, (2) exact mouth/vowel tips for the hardest words, (3) one 5-second drill.',
  ]
    .filter(Boolean)
    .join('\n');
}
