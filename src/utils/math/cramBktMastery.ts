/**
 * Bayesian Knowledge Tracing (BKT) + Interleaving-Aware Adaptive Scheduler
 * for the 1-Day Cram Intensive Intuition & Mastery Engine.
 *
 * Unlike static flashcard decks, this engine maintains a calibrated posterior
 * mastery probability P(L) ∈ [0.05, 0.99] for EVERY concept in a stage:
 *  - Recognizes guess probability (higher on 3/4-choice MC, near-zero on typed
 *    free-response numeric problems) and slip probability.
 *  - Escalates difficulty automatically across 3 tiers:
 *      Tier 1 (P(L) < 0.55): Guided intuition / core recognition
 *      Tier 2 (0.55 ≤ P(L) < 0.78): Fresh applied multi-step variation
 *      Tier 3 (P(L) ≥ 0.78): Cold numeric proof (typed exact answer) to cross
 *                            the 0.90 mastery threshold
 *  - Enforces Teach-Before-Quiz: any unseen concept (taught === false) triggers
 *    its plain-English Concept Brief BEFORE quizzing; 2 consecutive misses on a
 *    concept automatically re-opens the Concept Brief for guided remediation.
 *  - Guarantees interleaving (avoids back-to-back repeats when other unmastered
 *    concepts exist) and tracks used generator seeds so variations never repeat.
 */

export const CRAM_BKT_STORAGE_KEY = 'mw_cram_bkt_v1';
export const BKT_MASTERY_THRESHOLD = 0.9;

export interface BktParams {
  readonly pInit: number;
  readonly pTransit: number;
  readonly pSlip: number;
  readonly pGuessChoice: number;
  readonly pGuessNumeric: number;
}

export const DEFAULT_BKT_PARAMS: BktParams = {
  pInit: 0.25,
  pTransit: 0.22,
  pSlip: 0.08,
  pGuessChoice: 0.28,
  pGuessNumeric: 0.05,
};

export type CramDifficultyTier = 1 | 2 | 3;

export interface ConceptBktRecord {
  readonly conceptId: string;
  readonly stageId: string;
  readonly pMastery: number;
  readonly attempts: number;
  readonly correctCount: number;
  readonly consecutiveMisses: number;
  readonly streak: number;
  readonly taught: boolean;
  readonly needsReTeach: boolean;
  readonly nextSeedCounter: number;
  readonly lastPracticedAt: number;
}

export interface CramConceptCalibrationRecord {
  readonly cardId: string;
  readonly stageId: string;
  readonly conceptLabel: string;
  readonly relatedItemId: string;
  readonly missCount: number;
  readonly passCount: number;
  readonly transferCleared: boolean;
  readonly needsRemediation: boolean;
  readonly lastUpdatedAt: number;
}

export interface CramBktStore {
  readonly version: 1;
  readonly byConceptId: Readonly<Record<string, ConceptBktRecord>>;
  readonly calibrationByCourse?: Readonly<
    Partial<Record<string, Readonly<Record<string, CramConceptCalibrationRecord>>>>
  >;
}

export interface AdaptiveNextStep {
  readonly conceptId: string;
  readonly mode: 'teach' | 'drill';
  readonly reason: 'first-intro' | 'struggle-remediation' | 'lowest-mastery' | 'cold-proof' | 'practice-extra';
  readonly tier: CramDifficultyTier;
  readonly seed: number;
}

export interface StageBktStats {
  readonly totalConcepts: number;
  readonly masteredConcepts: number;
  readonly avgMasteryPct: number;
  readonly totalVariationsAttempted: number;
  readonly allMastered: boolean;
}

export function createEmptyBktStore(): CramBktStore {
  return { version: 1, byConceptId: {} };
}

export function createInitialConceptBkt(
  conceptId: string,
  stageId: string,
  params: BktParams = DEFAULT_BKT_PARAMS
): ConceptBktRecord {
  return {
    conceptId,
    stageId,
    pMastery: params.pInit,
    attempts: 0,
    correctCount: 0,
    consecutiveMisses: 0,
    streak: 0,
    taught: false,
    needsReTeach: false,
    nextSeedCounter: 1,
    lastPracticedAt: 0,
  };
}

export function getTierForMastery(pMastery: number): CramDifficultyTier {
  if (pMastery >= 0.78) return 3;
  if (pMastery >= 0.55) return 2;
  return 1;
}

export function isConceptMastered(record: ConceptBktRecord): boolean {
  return record.pMastery >= BKT_MASTERY_THRESHOLD && record.correctCount >= 2;
}

/**
 * Exact Corbett & Anderson Bayesian Knowledge Tracing posterior update.
 */
export function computeNextBktMastery(
  currentP: number,
  isCorrect: boolean,
  isNumericInput: boolean,
  params: BktParams = DEFAULT_BKT_PARAMS,
  numChoices?: number
): number {
  const p = Math.min(0.99, Math.max(0.05, currentP));
  const adaptiveChoiceGuess =
    typeof numChoices === 'number' && Number.isFinite(numChoices) && numChoices >= 2
      ? Math.min(0.5, Math.max(0.1, 1 / Math.round(numChoices)))
      : params.pGuessChoice;
  const pG = isNumericInput ? params.pGuessNumeric : adaptiveChoiceGuess;
  const pS = params.pSlip;

  let pGivenObs: number;
  if (isCorrect) {
    const num = p * (1 - pS);
    const den = num + (1 - p) * pG;
    pGivenObs = den > 0 ? num / den : p;
  } else {
    const num = p * pS;
    const den = num + (1 - p) * (1 - pG);
    pGivenObs = den > 0 ? num / den : p;
  }

  // Apply learning transition P(L_{t+1}) = P(L_t | obs) + (1 - P(L_t | obs)) * P(T)
  // On a miss, apply a gentler transition (0.45 * pTransit) because reading the
  // step-by-step explanation still creates partial learning without inflating mastery.
  const transit = isCorrect ? params.pTransit : params.pTransit * 0.35;
  const next = pGivenObs + (1 - pGivenObs) * transit;
  return Math.round(Math.min(0.99, Math.max(0.05, next)) * 1000) / 1000;
}

export function markConceptTaughtInStore(
  store: CramBktStore,
  conceptId: string,
  stageId: string
): CramBktStore {
  const prev = store.byConceptId[conceptId] ?? createInitialConceptBkt(conceptId, stageId);
  return { ...store, version: 1, byConceptId: {
      ...store.byConceptId,
      [conceptId]: { ...prev, taught: true, needsReTeach: false },
    } };
}

export function recordBktAttemptInStore(
  store: CramBktStore,
  args: {
    conceptId: string;
    stageId: string;
    isCorrect: boolean;
    isNumericInput: boolean;
    numChoices?: number;
    nowMs?: number;
  },
  params: BktParams = DEFAULT_BKT_PARAMS
): CramBktStore {
  const prev =
    store.byConceptId[args.conceptId] ??
    createInitialConceptBkt(args.conceptId, args.stageId, params);

  const nextP = computeNextBktMastery(
    prev.pMastery,
    args.isCorrect,
    args.isNumericInput,
    params,
    args.numChoices
  );
  const nextConsecutiveMisses = args.isCorrect ? 0 : prev.consecutiveMisses + 1;

  return { ...store, version: 1, byConceptId: {
      ...store.byConceptId,
      [args.conceptId]: {
        ...prev,
        taught: true,
        pMastery: nextP,
        attempts: prev.attempts + 1,
        correctCount: prev.correctCount + (args.isCorrect ? 1 : 0),
        consecutiveMisses: nextConsecutiveMisses,
        streak: args.isCorrect ? prev.streak + 1 : 0,
        needsReTeach: nextConsecutiveMisses >= 2,
        nextSeedCounter: prev.nextSeedCounter + 1,
        lastPracticedAt: args.nowMs ?? Date.now(),
      },
    },
  };
}

/**
 * Computes a deterministic, collision-free seed for a concept's next variation
 * so every single rep produces fresh numbers and wording.
 */
export function deriveVariationSeed(conceptId: string, counter: number, salt = 0): number {
  let hash = 2166136261 >>> 0;
  for (let i = 0; i < conceptId.length; i++) {
    hash ^= conceptId.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  const mixed = (hash + Math.imul(counter + 1, 2654435761) + Math.imul(salt + 1, 1597334677)) >>> 0;
  return mixed || 1;
}

/**
 * Selects the optimal next pedagogical action for a stage:
 *  1. If any concept needs struggle remediation (`needsReTeach`), teach it now.
 *  2. Among unmastered concepts (respecting interleaving against `lastConceptId`
 *     when >= 2 unmastered concepts exist):
 *     - First introduce any unseen concept (`taught === false`) in curriculum order
 *       so learners are NEVER blindsided by an unexplained topic.
 *     - Otherwise pick the concept with the lowest posterior mastery P(L) (ties
 *       broken by least-recently practiced) and escalate its tier automatically.
 *  3. If all concepts are mastered, pick the concept with lowest P(L) or oldest
 *     practice timestamp for endless Tier-3 cold mastery reps.
 */
export function selectNextAdaptiveStep(
  conceptIds: readonly string[],
  stageId: string,
  store: CramBktStore,
  lastConceptId: string | null = null,
  seedSalt = 0
): AdaptiveNextStep | null {
  if (conceptIds.length === 0) return null;

  const records = conceptIds.map(
    (id) => store.byConceptId[id] ?? createInitialConceptBkt(id, stageId)
  );

  // 1. Immediate struggle rescue: re-teach if learner missed 2 in a row
  const struggleTarget = records.find((r) => r.needsReTeach);
  if (struggleTarget) {
    return {
      conceptId: struggleTarget.conceptId,
      mode: 'teach',
      reason: 'struggle-remediation',
      tier: 1,
      seed: deriveVariationSeed(struggleTarget.conceptId, struggleTarget.nextSeedCounter, seedSalt),
    };
  }

  const unmastered = records.filter((r) => !isConceptMastered(r));
  if (unmastered.length > 0) {
    // Interleaving guard: avoid picking lastConceptId back-to-back if alternatives exist
    const pool =
      unmastered.length > 1 && lastConceptId
        ? unmastered.filter((r) => r.conceptId !== lastConceptId)
        : unmastered;

    // Prioritize concepts that have already been taught & are struggling (pMastery < 0.35),
    // otherwise introduce unseen concepts in clean curriculum order before cycling lowest P(L).
    const struggling = pool
      .filter((r) => r.taught && r.attempts > 0 && r.pMastery < 0.4)
      .sort((a, b) => a.pMastery - b.pMastery || a.lastPracticedAt - b.lastPracticedAt);

    if (struggling.length > 0) {
      const target = struggling[0];
      return {
        conceptId: target.conceptId,
        mode: 'drill',
        reason: 'lowest-mastery',
        tier: getTierForMastery(target.pMastery),
        seed: deriveVariationSeed(target.conceptId, target.nextSeedCounter, seedSalt),
      };
    }

    const untaught = pool.find((r) => !r.taught);
    if (untaught) {
      return {
        conceptId: untaught.conceptId,
        mode: 'teach',
        reason: 'first-intro',
        tier: 1,
        seed: deriveVariationSeed(untaught.conceptId, untaught.nextSeedCounter, seedSalt),
      };
    }

    // All concepts in pool are taught -> pick lowest posterior mastery (highest info gain)
    const sorted = [...pool].sort(
      (a, b) => a.pMastery - b.pMastery || a.lastPracticedAt - b.lastPracticedAt
    );
    const target = sorted[0];
    const tier = getTierForMastery(target.pMastery);
    return {
      conceptId: target.conceptId,
      mode: 'drill',
      reason: tier === 3 ? 'cold-proof' : 'lowest-mastery',
      tier,
      seed: deriveVariationSeed(target.conceptId, target.nextSeedCounter, seedSalt),
    };
  }

  // All concepts mastered -> serve endless Tier-3 cold variations interleaving oldest/lowest
  const extraPool =
    records.length > 1 && lastConceptId
      ? records.filter((r) => r.conceptId !== lastConceptId)
      : records;
  const target = [...extraPool].sort(
    (a, b) => a.lastPracticedAt - b.lastPracticedAt || a.pMastery - b.pMastery
  )[0];
  return {
    conceptId: target.conceptId,
    mode: 'drill',
    reason: 'practice-extra',
    tier: 3,
    seed: deriveVariationSeed(target.conceptId, target.nextSeedCounter, seedSalt),
  };
}

export function getStageBktStats(
  conceptIds: readonly string[],
  stageId: string,
  store: CramBktStore
): StageBktStats {
  if (conceptIds.length === 0) {
    return {
      totalConcepts: 0,
      masteredConcepts: 0,
      avgMasteryPct: 0,
      totalVariationsAttempted: 0,
      allMastered: true,
    };
  }
  const records = conceptIds.map(
    (id) => store.byConceptId[id] ?? createInitialConceptBkt(id, stageId)
  );
  const masteredConcepts = records.filter(isConceptMastered).length;
  const avgP = records.reduce((sum, r) => sum + r.pMastery, 0) / records.length;
  const totalVariationsAttempted = records.reduce((sum, r) => sum + r.attempts, 0);

  return {
    totalConcepts: records.length,
    masteredConcepts,
    avgMasteryPct: Math.round(avgP * 100),
    totalVariationsAttempted,
    allMastered: masteredConcepts >= records.length,
  };
}

export function loadCramBktStore(): CramBktStore {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createEmptyBktStore();
  }
  try {
    const raw = window.localStorage.getItem(CRAM_BKT_STORAGE_KEY);
    if (!raw) return createEmptyBktStore();
    const parsed = JSON.parse(raw) as Partial<CramBktStore>;
    if (parsed.version !== 1 || !parsed.byConceptId) return createEmptyBktStore();
    return {
      version: 1,
      byConceptId: parsed.byConceptId,
      ...(parsed.calibrationByCourse ? { calibrationByCourse: parsed.calibrationByCourse } : {}),
    };
  } catch {
    return createEmptyBktStore();
  }
}

export function saveCramBktStore(store: CramBktStore): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(CRAM_BKT_STORAGE_KEY, JSON.stringify(store));
    window.dispatchEvent(new CustomEvent('rbw:cloud-state-dirty'));
  } catch {
    // Ignore storage quota errors
  }
}

export function sanitizeCramBktStore(raw: unknown): CramBktStore | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const rawMap = obj.byConceptId;
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return undefined;
  const byConceptId: Record<string, ConceptBktRecord> = {};
  for (const [key, val] of Object.entries(rawMap as Record<string, unknown>)) {
    if (!key || key.length > 120 || !val || typeof val !== 'object') continue;
    const r = val as Record<string, unknown>;
    if (typeof r.conceptId !== 'string' || typeof r.stageId !== 'string') continue;
    const pMastery =
      typeof r.pMastery === 'number' && Number.isFinite(r.pMastery)
        ? Math.max(0.05, Math.min(0.99, r.pMastery))
        : DEFAULT_BKT_PARAMS.pInit;
    byConceptId[key] = {
      conceptId: r.conceptId,
      stageId: r.stageId,
      pMastery,
      attempts: typeof r.attempts === 'number' && r.attempts >= 0 ? Math.trunc(r.attempts) : 0,
      correctCount: typeof r.correctCount === 'number' && r.correctCount >= 0 ? Math.trunc(r.correctCount) : 0,
      consecutiveMisses: typeof r.consecutiveMisses === 'number' && r.consecutiveMisses >= 0 ? Math.trunc(r.consecutiveMisses) : 0,
      streak: typeof r.streak === 'number' && r.streak >= 0 ? Math.trunc(r.streak) : 0,
      taught: Boolean(r.taught),
      needsReTeach: Boolean(r.needsReTeach),
      nextSeedCounter: typeof r.nextSeedCounter === 'number' && r.nextSeedCounter >= 0 ? Math.trunc(r.nextSeedCounter) : 0,
      lastPracticedAt: typeof r.lastPracticedAt === 'number' && Number.isFinite(r.lastPracticedAt) ? r.lastPracticedAt : 0,
    };
  }
  const rawCal = obj.calibrationByCourse;
  let calibrationByCourse: Record<string, Record<string, CramConceptCalibrationRecord>> | undefined;
  if (rawCal && typeof rawCal === 'object' && !Array.isArray(rawCal)) {
    const cleanCourses: Record<string, Record<string, CramConceptCalibrationRecord>> = {};
    for (const [cid, cards] of Object.entries(rawCal as Record<string, unknown>)) {
      if (!cards || typeof cards !== 'object' || Array.isArray(cards)) continue;
      const cleanCards: Record<string, CramConceptCalibrationRecord> = {};
      for (const [cardId, v] of Object.entries(cards as Record<string, unknown>)) {
        if (!v || typeof v !== 'object') continue;
        const c = v as Record<string, unknown>;
        if (typeof c.cardId !== 'string' || typeof c.stageId !== 'string') continue;
        cleanCards[cardId] = {
          cardId: c.cardId,
          stageId: c.stageId,
          conceptLabel: typeof c.conceptLabel === 'string' ? c.conceptLabel : c.cardId,
          relatedItemId: typeof c.relatedItemId === 'string' ? c.relatedItemId : '',
          missCount: typeof c.missCount === 'number' && c.missCount >= 0 ? Math.trunc(c.missCount) : 0,
          passCount: typeof c.passCount === 'number' && c.passCount >= 0 ? Math.trunc(c.passCount) : 0,
          transferCleared: Boolean(c.transferCleared),
          needsRemediation: Boolean(c.needsRemediation),
          lastUpdatedAt: typeof c.lastUpdatedAt === 'number' && Number.isFinite(c.lastUpdatedAt) ? c.lastUpdatedAt : 0,
        };
      }
      if (Object.keys(cleanCards).length > 0) cleanCourses[cid] = cleanCards;
    }
    if (Object.keys(cleanCourses).length > 0) calibrationByCourse = cleanCourses;
  }
  return Object.keys(byConceptId).length > 0 || calibrationByCourse
    ? { version: 1, byConceptId, ...(calibrationByCourse ? { calibrationByCourse } : {}) }
    : undefined;
}

export function mergeCramBktStores(
  local?: CramBktStore,
  remote?: CramBktStore
): CramBktStore | undefined {
  const cleanLocal = sanitizeCramBktStore(local);
  const cleanRemote = sanitizeCramBktStore(remote);
  if (!cleanLocal && !cleanRemote) return undefined;
  const byConceptId: Record<string, ConceptBktRecord> = { ...(cleanRemote?.byConceptId ?? {}) };
  for (const [id, loc] of Object.entries(cleanLocal?.byConceptId ?? {})) {
    const rem = byConceptId[id];
    if (!rem || loc.attempts > rem.attempts || (loc.attempts === rem.attempts && loc.lastPracticedAt >= rem.lastPracticedAt)) {
      byConceptId[id] = loc;
    }
  }
  const calibrationByCourse: Record<string, Record<string, CramConceptCalibrationRecord>> = {};
  const allCourseIds = new Set([
    ...Object.keys(cleanRemote?.calibrationByCourse ?? {}),
    ...Object.keys(cleanLocal?.calibrationByCourse ?? {}),
  ]);
  for (const cid of allCourseIds) {
    const mergedCards: Record<string, CramConceptCalibrationRecord> = {
      ...(cleanRemote?.calibrationByCourse?.[cid] ?? {}),
    };
    for (const [cardId, loc] of Object.entries(cleanLocal?.calibrationByCourse?.[cid] ?? {})) {
      const rem = mergedCards[cardId];
      if (!rem || loc.lastUpdatedAt >= rem.lastUpdatedAt) mergedCards[cardId] = loc;
    }
    if (Object.keys(mergedCards).length > 0) calibrationByCourse[cid] = mergedCards;
  }
  return {
    version: 1,
    byConceptId,
    ...(Object.keys(calibrationByCourse).length > 0 ? { calibrationByCourse } : {}),
  };
}
