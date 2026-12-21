/** Pure 1PL IRT logit difficulty helper (mirrors SQL trigger formula). */
export function computeIrtDifficultyLogit(passCount: number, totalAttempts: number): number {
  const p = Math.max(0.02, Math.min(0.98, (passCount + 1) / (totalAttempts + 2)));
  return Math.max(-4, Math.min(4, Math.log((1 - p) / p)));
}

/** Pure FSRS-6 stability scale helper (mirrors `compute_my_fsrs_profile` RPC). */
export function computeFittedStabilityScale(
  empiricalPassRate: number,
  targetRetention = 0.9
): number {
  return Math.max(0.75, Math.min(1.35, 1 + (empiricalPassRate - targetRetention) * 1.2));
}
