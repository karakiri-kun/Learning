import crypto from 'node:crypto';
import {
  CURATED_BUG_SURGERY,
  CURATED_EXPLAIN_WHY,
  CURATED_WRITE_SCRATCH,
} from '../../shared/curriculum.ts';
import {
  MAX_HARNESS_STDOUT_LENGTH,
  normalizeStdoutForHarness,
  validateRustAssertions,
} from '../../shared/verifiers.ts';
import type { ActiveDrillContext, DrillVerificationHarness } from '../../shared/types.ts';

// Optional shared HMAC secret for multi-instance consistency; falls back to an ephemeral 32-byte key.
const HARNESS_HMAC_KEY: Buffer =
  typeof process.env.HARNESS_HMAC_SECRET === 'string' &&
  process.env.HARNESS_HMAC_SECRET.trim().length >= 32
    ? crypto.createHash('sha256').update(process.env.HARNESS_HMAC_SECRET.trim()).digest()
    : crypto.randomBytes(32);

export interface DrillHarnessMeta {
  mode: 'scratch-challenge' | 'fix-bug';
  title: string;
}

function normalizeTitleKey(title: string): string {
  return title.trim().toLowerCase().replace(/\s+/g, ' ');
}

function canonicalizeHarness(
  meta: DrillHarnessMeta,
  harness: DrillVerificationHarness
): {
  clean: Omit<DrillVerificationHarness, 'signature'>;
  payload: string;
} | null {
  const expectedStdout =
    typeof harness.expectedStdout === 'string' && harness.expectedStdout.trim().length > 0
      ? normalizeStdoutForHarness(harness.expectedStdout).slice(0, MAX_HARNESS_STDOUT_LENGTH)
      : undefined;

  const validated = harness.rustAssertions
    ? validateRustAssertions(harness.rustAssertions)
    : { valid: true, assertions: [] as string[], rejected: [] as string[] };
  if (!validated.valid) {
    return null;
  }

  const forbidMut = harness.forbidMut === true ? true : undefined;
  const requireExplicitCast = harness.requireExplicitCast === true ? true : undefined;

  if (
    !expectedStdout &&
    validated.assertions.length === 0 &&
    !forbidMut &&
    !requireExplicitCast
  ) {
    return null;
  }

  const clean: Omit<DrillVerificationHarness, 'signature'> = {
    ...(expectedStdout ? { expectedStdout } : {}),
    ...(validated.assertions.length > 0 ? { rustAssertions: validated.assertions } : {}),
    ...(forbidMut ? { forbidMut: true } : {}),
    ...(requireExplicitCast ? { requireExplicitCast: true } : {}),
  };

  const payload = JSON.stringify({
    mode: meta.mode,
    title: normalizeTitleKey(meta.title),
    expectedStdout: clean.expectedStdout ?? '',
    rustAssertions: clean.rustAssertions ?? [],
    forbidMut: Boolean(clean.forbidMut),
    requireExplicitCast: Boolean(clean.requireExplicitCast),
  });

  return { clean, payload };
}

/**
 * Signs a validated server-generated `DrillVerificationHarness` with HMAC-SHA256
 * bound to `(mode, title)` so it cannot be tampered with or replayed across drills.
 */
export function signDrillHarness(
  meta: DrillHarnessMeta,
  harness: DrillVerificationHarness
): DrillVerificationHarness | undefined {
  const canonical = canonicalizeHarness(meta, harness);
  if (!canonical) return undefined;
  const signature = crypto
    .createHmac('sha256', HARNESS_HMAC_KEY)
    .update(canonical.payload)
    .digest('hex');
  return {
    ...canonical.clean,
    signature,
  };
}

/**
 * Verifies a client-returned `DrillVerificationHarness` using constant-time HMAC comparison.
 * Returns the clean validated harness if authentic, or `null` if missing/unsigned/tampered.
 */
export function verifySignedDrillHarness(
  meta: DrillHarnessMeta,
  harness: DrillVerificationHarness | undefined | null
): DrillVerificationHarness | null {
  if (!harness || typeof harness.signature !== 'string') return null;
  const sigHex = harness.signature.trim();
  if (!/^[0-9a-f]{64}$/i.test(sigHex)) return null;

  const canonical = canonicalizeHarness(meta, harness);
  if (!canonical) return null;

  const expectedSig = crypto
    .createHmac('sha256', HARNESS_HMAC_KEY)
    .update(canonical.payload)
    .digest();
  const actualSig = Buffer.from(sigHex, 'hex');

  if (expectedSig.length !== actualSig.length) return null;
  if (!crypto.timingSafeEqual(expectedSig, actualSig)) return null;

  return {
    ...canonical.clean,
    signature: sigHex.toLowerCase(),
  };
}

const CURATED_HARNESS_MAP = new Map<string, DrillVerificationHarness>();
for (const entry of [...CURATED_BUG_SURGERY, ...CURATED_WRITE_SCRATCH]) {
  if (entry.drill.verificationHarness) {
    const key = `${entry.mode}:${normalizeTitleKey(entry.drill.title)}`;
    CURATED_HARNESS_MAP.set(key, entry.drill.verificationHarness);
  }
}

/**
 * Looks up a server-authoritative harness for any curated Training Camp coding drill
 * (survives server restarts without requiring HMAC re-issuance).
 */
export function findCuratedDrillHarness(meta: DrillHarnessMeta): DrillVerificationHarness | null {
  const key = `${meta.mode}:${normalizeTitleKey(meta.title)}`;
  return CURATED_HARNESS_MAP.get(key) ?? null;
}

/**
 * Resolves a trusted `DrillVerificationHarness` for `POST /api/tutor/stream`.
 * 1. Curated drills always use the server's authoritative built-in harness (ignoring client edits).
 * 2. AI-generated drills are accepted ONLY when their HMAC-SHA256 signature validates cleanly.
 */
export function resolveTrustedDrillHarness(
  activeDrill: ActiveDrillContext | null | undefined
): DrillVerificationHarness | null {
  if (!activeDrill) return null;
  const meta: DrillHarnessMeta = {
    mode: activeDrill.mode,
    title: activeDrill.title,
  };

  const curated = findCuratedDrillHarness(meta);
  if (curated) {
    return curated;
  }

  return verifySignedDrillHarness(meta, activeDrill.verificationHarness);
}

export interface CampExplainRubric {
  code: string;
  prompt: string;
  canonicalRule: string;
  requiredConcepts: string[];
}

function canonicalizeCampRubric(rubric: CampExplainRubric): {
  clean: CampExplainRubric;
  payload: string;
} | null {
  const code = rubric.code.trim().slice(0, 4000);
  const prompt = rubric.prompt.trim().slice(0, 600);
  const canonicalRule = rubric.canonicalRule.trim().slice(0, 800);
  const requiredConcepts = rubric.requiredConcepts
    .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
    .map((s) => s.trim().slice(0, 80))
    .slice(0, 6);

  if (!code || !prompt || !canonicalRule) return null;

  const clean: CampExplainRubric = { code, prompt, canonicalRule, requiredConcepts };
  const payload = JSON.stringify({
    kind: 'camp-explain-rubric-v1',
    code: clean.code,
    prompt: clean.prompt,
    canonicalRule: clean.canonicalRule,
    requiredConcepts: clean.requiredConcepts,
  });
  return { clean, payload };
}

export function signCampExplainRubric(rubric: CampExplainRubric): string | undefined {
  const canonical = canonicalizeCampRubric(rubric);
  if (!canonical) return undefined;
  return crypto.createHmac('sha256', HARNESS_HMAC_KEY).update(canonical.payload).digest('hex');
}

export function verifySignedCampExplainRubric(
  rubric: CampExplainRubric,
  signature: string | undefined | null
): CampExplainRubric | null {
  if (typeof signature !== 'string') return null;
  const sigHex = signature.trim();
  if (!/^[0-9a-f]{64}$/i.test(sigHex)) return null;

  const canonical = canonicalizeCampRubric(rubric);
  if (!canonical) return null;

  const expectedSig = crypto
    .createHmac('sha256', HARNESS_HMAC_KEY)
    .update(canonical.payload)
    .digest();
  const actualSig = Buffer.from(sigHex, 'hex');
  if (expectedSig.length !== actualSig.length) return null;
  if (!crypto.timingSafeEqual(expectedSig, actualSig)) return null;

  return canonical.clean;
}

const CURATED_EXPLAIN_BY_ID = new Map<string, CampExplainRubric>();
const CURATED_EXPLAIN_BY_CONTENT = new Map<string, CampExplainRubric>();
for (const item of CURATED_EXPLAIN_WHY) {
  const rubric: CampExplainRubric = {
    code: item.code.trim(),
    prompt: item.prompt.trim(),
    canonicalRule: item.canonicalRule.trim(),
    requiredConcepts: [...item.requiredConcepts],
  };
  CURATED_EXPLAIN_BY_ID.set(item.id, rubric);
  CURATED_EXPLAIN_BY_CONTENT.set(`${rubric.code}\0${rubric.prompt}`, rubric);
}

/**
 * Resolves a server-authoritative grading rubric for `POST /api/camp/grade-explanation`.
 * 1. Curated challenges always use the server's built-in rubric (ignoring client tampering).
 * 2. AI-generated challenges require a valid HMAC-SHA256 `rubricSignature`.
 */
export function resolveTrustedCampExplainRubric(input: {
  challengeId?: string;
  code: string;
  prompt: string;
  canonicalRule: string;
  requiredConcepts: string[];
  rubricSignature?: string;
}): CampExplainRubric | null {
  if (typeof input.challengeId === 'string' && input.challengeId.trim()) {
    const curatedById = CURATED_EXPLAIN_BY_ID.get(input.challengeId.trim());
    if (curatedById) return curatedById;
  }
  const curatedByContent = CURATED_EXPLAIN_BY_CONTENT.get(
    `${input.code.trim()}\0${input.prompt.trim()}`
  );
  if (curatedByContent) return curatedByContent;

  return verifySignedCampExplainRubric(
    {
      code: input.code,
      prompt: input.prompt,
      canonicalRule: input.canonicalRule,
      requiredConcepts: input.requiredConcepts,
    },
    input.rubricSignature
  );
}
