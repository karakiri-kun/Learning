/**
 * AlphaEvolve Trigger Advisor (`scripts/alphaEvolveAdvisor.ts`).
 *
 * Translates a 4-axis `AlphaEvolveEvaluationReport` into actionable, human-in-the-loop
 * recommendations so developers know *exactly* when to invoke `--propose <blockId>`
 * (or `--repair-failing`) and never waste mutations on already-saturated 100/100 blocks.
 */
import {
  EVOLVE_BLOCK_REGISTRY,
  type AlphaEvolveEvaluationReport,
  type AxisFitnessReport,
  type EvolveBlockSpec,
} from './alphaEvolveEngine.ts';

export type EvolveAdvisorySeverity = 'required' | 'advisory';

export interface EvolveRecommendation {
  blockId: EvolveBlockSpec['id'];
  filePath: string;
  axis: EvolveBlockSpec['axis'];
  axisTitle: string;
  severity: EvolveAdvisorySeverity;
  currentScore: number;
  heldOutF1: number | null;
  reason: string;
  command: string;
}

const REQUIRED_SCORE_FLOOR = 95;
const REQUIRED_F1_FLOOR = 0.95;

function describeAxisGap(axis: AxisFitnessReport): string {
  const parts: string[] = [];
  if (axis.score < 100) {
    parts.push(`score ${axis.score}/100`);
  }
  if (axis.heldOutF1 !== undefined && axis.heldOutF1 < 1) {
    parts.push(`held-out F1 ${axis.heldOutF1.toFixed(3)}`);
  }
  const summary = parts.length > 0 ? parts.join(', ') : 'below target';
  const detail = axis.details[0] ? ` (${axis.details[0]})` : '';
  return `${axis.title} degraded: ${summary}${detail}`;
}

/**
 * Computes the exact set of `# EVOLVE-BLOCK` targets that warrant `--propose`.
 * Returns an empty list when all 5 blocks are present and every axis is 100/100
 * with held-out F1 = 1.000.
 */
export function buildEvolveRecommendations(
  report: AlphaEvolveEvaluationReport
): EvolveRecommendation[] {
  const recommendations: EvolveRecommendation[] = [];
  const seenBlockIds = new Set<EvolveBlockSpec['id']>();

  for (const block of report.blocks) {
    if (!block.found || block.lineCount === 0) {
      seenBlockIds.add(block.id);
      recommendations.push({
        blockId: block.id,
        filePath: block.filePath,
        axis: block.axis,
        axisTitle: block.axis,
        severity: 'required',
        currentScore: 0,
        heldOutF1: null,
        reason: `Missing or empty # EVOLVE-BLOCK markers in ${block.filePath}. Restore markers before evolving.`,
        command: `npm run evolve -- --propose ${block.id} --apply`,
      });
    }
  }

  for (const axis of report.axes) {
    const scoreBelowPerfect = axis.score < 100;
    const f1BelowPerfect = axis.heldOutF1 !== undefined && axis.heldOutF1 < 1;
    if (!scoreBelowPerfect && !f1BelowPerfect) continue;

    const isRequired =
      axis.score < REQUIRED_SCORE_FLOOR ||
      (axis.heldOutF1 !== undefined && axis.heldOutF1 < REQUIRED_F1_FLOOR);
    const owningBlocks = EVOLVE_BLOCK_REGISTRY.filter((b) => b.axis === axis.axis);
    const reason = describeAxisGap(axis);

    for (const spec of owningBlocks) {
      if (seenBlockIds.has(spec.id)) continue;
      seenBlockIds.add(spec.id);
      recommendations.push({
        blockId: spec.id,
        filePath: spec.filePath,
        axis: spec.axis,
        axisTitle: axis.title,
        severity: isRequired ? 'required' : 'advisory',
        currentScore: axis.score,
        heldOutF1: axis.heldOutF1 ?? null,
        reason,
        command: `npm run evolve -- --propose ${spec.id} --apply`,
      });
    }
  }

  return recommendations;
}

/**
 * Renders concise terminal lines explaining whether `--propose` should be raised right now.
 */
export function formatEvolveAdvisory(
  recommendations: readonly EvolveRecommendation[]
): string[] {
  if (recommendations.length === 0) {
    return [
      'Trigger Advisor: All 5 EVOLVE-BLOCK targets are at 100/100 (held-out F1 = 1.000).',
      '  -> Do NOT run --propose right now; add harder corpus edge cases first if you want to evolve further.',
    ];
  }

  const lines: string[] = [
    `Trigger Advisor: ${recommendations.length} EVOLVE-BLOCK target(s) below 100/100 — evolution recommended:`,
  ];
  for (const rec of recommendations) {
    const tag = rec.severity === 'required' ? 'REQUIRED' : 'ADVISORY';
    lines.push(`  [${tag}] ${rec.blockId} (${rec.filePath})`);
    lines.push(`    Why : ${rec.reason}`);
    lines.push(`    Next: ${rec.command}`);
  }
  lines.push('  Or run all failing targets in sandboxed Pareto mode: npm run evolve -- --repair-failing');
  return lines;
}
