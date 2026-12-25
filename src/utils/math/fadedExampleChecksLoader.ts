import type {
  FadedExampleCheck,
  FadedExampleCheckChoice,
} from '../../data/courses/fadedExampleChecksData.ts';

export type { FadedExampleCheck, FadedExampleCheckChoice };

let cachedChecks: Readonly<Record<string, FadedExampleCheck>> | null = null;
let inflightChecks: Promise<Readonly<Record<string, FadedExampleCheck>>> | null = null;

export function isFadedExampleChecksLoaded(): boolean {
  return cachedChecks !== null;
}

export function getCachedFadedExampleCheck(moduleId: string): FadedExampleCheck | null {
  return cachedChecks?.[moduleId] ?? null;
}

export function loadFadedExampleChecks(): Promise<Readonly<Record<string, FadedExampleCheck>>> {
  if (cachedChecks) return Promise.resolve(cachedChecks);
  if (inflightChecks) return inflightChecks;
  inflightChecks = import('../../data/courses/fadedExampleChecksData.ts')
    .then((mod) => {
      cachedChecks = mod.FADED_EXAMPLE_CHECKS;
      inflightChecks = null;
      return cachedChecks;
    })
    .catch((err) => {
      inflightChecks = null;
      throw err;
    });
  return inflightChecks;
}

export async function loadFadedExampleCheck(moduleId: string): Promise<FadedExampleCheck | null> {
  const checks = await loadFadedExampleChecks();
  return checks[moduleId] ?? null;
}
