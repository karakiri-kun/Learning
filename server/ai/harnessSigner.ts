import crypto from 'node:crypto';
import {
  CURATED_BUG_SURGERY,
  CURATED_WRITE_SCRATCH,
} from '../../src/data/mastery/camp/campCuratedCodingDrills.ts';
import {
  MAX_HARNESS_STDOUT_LENGTH,
  normalizeStdoutForHarness,
  validateRustAssertions,
} from '../../src/utils/drillHarness.ts';
import type { ActiveDrillContext, DrillVerificationHarness } from '../../src/types/workbench.ts';

// Process-scoped ephemeral HMAC key; clients cannot forge or mutate verification harnesses.
const HARNESS_HMAC_KEY = crypto.randomBytes(32);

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
