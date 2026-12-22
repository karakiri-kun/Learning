/**
 * Closed-Loop Sandboxed AlphaEvolve Mutation Runner, Pareto Dominance Verifier,
 * and Gemini Mutation Proposer.
 *
 * Implements the full AlphaEvolve evolutionary loop:
 *   1. Propose candidate mutation (via Gemini respecting `GEMINI_MODEL_REASONING` and `GEMINI_USER_AGENT`,
 *      or via deterministic offline ablation/self-test).
 *   2. Surgically patch ONLY the interior of `# EVOLVE-BLOCK-START: <id>` ... `# EVOLVE-BLOCK-END: <id>`
 *      while enforcing line-count ceilings.
 *   3. Run verification gates (`tsc --noEmit`, `npm test`, and 4-axis `runAlphaEvolveEvaluation` including held-out F1).
 *   4. Check strict Pareto dominance against baseline: keep if strictly better, or auto-revert byte-for-byte on regression.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {
  EVOLVE_BLOCK_REGISTRY,
  runAlphaEvolveEvaluation,
  type AlphaEvolveEvaluationReport,
  type EvolveBlockSpec,
} from './alphaEvolveEngine.ts';
import {
  GLOBAL_DEFAULT_LINE_CEILING,
  LEGACY_LINE_CEILINGS,
  MODULAR_LINE_CEILINGS,
} from './integrationDoctor.ts';

export interface SandboxedMutationOutcome {
  blockId: EvolveBlockSpec['id'];
  sourceLabel: string;
  accepted: boolean;
  reverted: boolean;
  reason: string;
  baselineScore: number;
  candidateScore: number | null;
  baselineAxisScore: number;
  candidateAxisScore: number | null;
  baselineHeldOutF1: number;
  candidateHeldOutF1: number | null;
}

/**
 * Surgically replaces the interior of `# EVOLVE-BLOCK-START: <blockId>` ... `# EVOLVE-BLOCK-END: <blockId>`
 * without touching any lines outside the block markers.
 */
export function patchEvolveBlockInSource(
  source: string,
  blockId: EvolveBlockSpec['id'],
  newBlockInterior: string
): { ok: true; patchedSource: string; totalLines: number } | { ok: false; reason: string } {
  const lineEnding = source.includes('\r\n') ? '\r\n' : '\n';
  const lines = source.split(/\r?\n/);
  const startMarker = `# EVOLVE-BLOCK-START: ${blockId}`;
  const endMarker = `# EVOLVE-BLOCK-END: ${blockId}`;

  const startIdx = lines.findIndex((l) => l.includes(startMarker));
  const endIdx = lines.findIndex((l, i) => i > startIdx && l.includes(endMarker));

  if (startIdx === -1 || endIdx === -1) {
    return { ok: false, reason: `Missing EVOLVE-BLOCK markers for ${blockId}.` };
  }

  const cleanedInterior = newBlockInterior
    .replace(/^```(?:ts|typescript|js)?\r?\n?/i, '')
    .replace(/\r?\n?```$/i, '')
    .split(/\r?\n/)
    .filter((l) => !l.includes(startMarker) && !l.includes(endMarker));

  const patchedLines = [
    ...lines.slice(0, startIdx + 1),
    ...cleanedInterior,
    ...lines.slice(endIdx),
  ];

  return {
    ok: true,
    patchedSource: patchedLines.join(lineEnding),
    totalLines: patchedLines.length,
  };
}

/**
 * Compares a candidate evaluation report against the baseline report for Pareto dominance.
 * A candidate is accepted ONLY if:
 *  - Every axis score is >= baseline axis score (zero regression across all 4 axes)
 *  - Every axis held-out F1 is >= baseline held-out F1 (defeats Goodhart overfitting)
 *  - And at least one objective strictly improves (higher compositeScore, higher target axis score,
 *    higher held-out F1, or fewer lines in the evolved block at equal 100/100 score).
 */
export function evaluateParetoDominance(params: {
  blockId: EvolveBlockSpec['id'];
  baseline: AlphaEvolveEvaluationReport;
  candidate: AlphaEvolveEvaluationReport;
}): { dominates: boolean; reason: string } {
  const { blockId, baseline, candidate } = params;
  if (!candidate.allBlocksPresent) {
    return { dominates: false, reason: 'Candidate removed or corrupted an EVOLVE-BLOCK marker.' };
  }

  for (const baseAxis of baseline.axes) {
    const candAxis = candidate.axes.find((a) => a.axis === baseAxis.axis);
    if (!candAxis) {
      return { dominates: false, reason: `Missing axis ${baseAxis.axis} in candidate report.` };
    }
    if (candAxis.score < baseAxis.score) {
      return {
        dominates: false,
        reason: `Axis '${baseAxis.axis}' regressed from ${baseAxis.score} to ${candAxis.score}.`,
      };
    }
    if (
      baseAxis.heldOutF1 !== undefined &&
      candAxis.heldOutF1 !== undefined &&
      candAxis.heldOutF1 < baseAxis.heldOutF1
    ) {
      return {
        dominates: false,
        reason: `Held-out F1 on '${baseAxis.axis}' regressed from ${baseAxis.heldOutF1} to ${candAxis.heldOutF1} (Goodhart overfitting guard).`,
      };
    }
  }

  const spec = EVOLVE_BLOCK_REGISTRY.find((s) => s.id === blockId)!;
  const baseTargetAxis = baseline.axes.find((a) => a.axis === spec.axis)!;
  const candTargetAxis = candidate.axes.find((a) => a.axis === spec.axis)!;

  if (candidate.compositeScore > baseline.compositeScore) {
    return {
      dominates: true,
      reason: `Composite fitness improved from ${baseline.compositeScore} to ${candidate.compositeScore}.`,
    };
  }
  if (candTargetAxis.score > baseTargetAxis.score) {
    return {
      dominates: true,
      reason: `Target axis '${spec.axis}' improved from ${baseTargetAxis.score} to ${candTargetAxis.score}.`,
    };
  }
  if ((candTargetAxis.heldOutF1 ?? 0) > (baseTargetAxis.heldOutF1 ?? 0)) {
    return {
      dominates: true,
      reason: `Target axis held-out F1 improved from ${baseTargetAxis.heldOutF1} to ${candTargetAxis.heldOutF1}.`,
    };
  }

  return {
    dominates: false,
    reason: `Candidate tied baseline (${candidate.compositeScore}/100) without a strict Pareto improvement.`,
  };
}

/**
 * Executes a sandboxed mutation trial on disk:
 * patches the target EVOLVE-BLOCK, runs `tsc --noEmit` + in-process 4-axis evaluation
 * (and optional `npm test`), and automatically reverts the file byte-for-byte unless
 * `keepIfImproved` is true and the candidate strictly Pareto-dominates the baseline.
 */
export function runSandboxedMutationTrial(params: {
  repoRoot: string;
  blockId: EvolveBlockSpec['id'];
  candidateBlockCode: string;
  sourceLabel: string;
  runFullTests?: boolean;
  keepIfImproved?: boolean;
}): SandboxedMutationOutcome {
  const {
    repoRoot,
    blockId,
    candidateBlockCode,
    sourceLabel,
    runFullTests = false,
    keepIfImproved = false,
  } = params;

  const spec = EVOLVE_BLOCK_REGISTRY.find((s) => s.id === blockId);
  if (!spec) {
    throw new Error(`Unknown EVOLVE-BLOCK id: ${blockId}`);
  }

  const absPath = path.join(repoRoot, spec.filePath);
  const originalContent = fs.readFileSync(absPath, 'utf8');
  const baseline = runAlphaEvolveEvaluation(repoRoot);
  const baseAxis = baseline.axes.find((a) => a.axis === spec.axis)!;

  const patched = patchEvolveBlockInSource(originalContent, blockId, candidateBlockCode);
  if (!patched.ok) {
    return {
      blockId,
      sourceLabel,
      accepted: false,
      reverted: true,
      reason: patched.reason,
      baselineScore: baseline.compositeScore,
      candidateScore: null,
      baselineAxisScore: baseAxis.score,
      candidateAxisScore: null,
      baselineHeldOutF1: baseAxis.heldOutF1 ?? 1,
      candidateHeldOutF1: null,
    };
  }

  const modularCeiling = MODULAR_LINE_CEILINGS.find(([p]) => p === spec.filePath)?.[1];
  const ceiling = Math.min(
    modularCeiling ?? GLOBAL_DEFAULT_LINE_CEILING,
    LEGACY_LINE_CEILINGS[spec.filePath] ?? GLOBAL_DEFAULT_LINE_CEILING,
    GLOBAL_DEFAULT_LINE_CEILING
  );
  if (patched.totalLines > ceiling) {
    return {
      blockId,
      sourceLabel,
      accepted: false,
      reverted: true,
      reason: `Candidate exceeds line ceiling for ${spec.filePath} (${patched.totalLines} > ${ceiling}).`,
      baselineScore: baseline.compositeScore,
      candidateScore: null,
      baselineAxisScore: baseAxis.score,
      candidateAxisScore: null,
      baselineHeldOutF1: baseAxis.heldOutF1 ?? 1,
      candidateHeldOutF1: null,
    };
  }

  const rejectTrial = (reason: string, reverted = true) => ({
    blockId,
    sourceLabel,
    accepted: false,
    reverted,
    reason,
    baselineScore: baseline.compositeScore,
    candidateScore: null,
    baselineAxisScore: baseAxis.score,
    candidateAxisScore: null,
    baselineHeldOutF1: baseAxis.heldOutF1 ?? 1,
    candidateHeldOutF1: null,
  });

  try {
    fs.writeFileSync(absPath, patched.patchedSource, 'utf8');

    const npxBin = process.platform === 'win32' ? 'npx.cmd' : 'npx';
    const npmBin = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    const winShell = process.platform === 'win32';

    // Gate 1: TypeScript compilation check
    const tscRes = spawnSync(npxBin, ['tsc', '--noEmit'], { cwd: repoRoot, encoding: 'utf8', timeout: 30_000, shell: winShell });
    if (tscRes.status !== 0) {
      fs.writeFileSync(absPath, originalContent, 'utf8');
      return rejectTrial(`TypeScript check failed (exit ${tscRes.status}). Auto-reverted.`);
    }

    // Gate 2: Optional full unit test suite check
    if (runFullTests) {
      const testRes = spawnSync(npmBin, ['test'], { cwd: repoRoot, encoding: 'utf8', timeout: 60_000, shell: winShell });
      if (testRes.status !== 0) {
        fs.writeFileSync(absPath, originalContent, 'utf8');
        return rejectTrial(`Unit test suite failed (exit ${testRes.status}). Auto-reverted.`);
      }
    }

    if (blockId === 'vite-chunk-topology') {
      const buildRes = spawnSync(npxBin, ['vite', 'build'], { cwd: repoRoot, encoding: 'utf8', timeout: 45_000, shell: winShell });
      if (buildRes.status !== 0) {
        fs.writeFileSync(absPath, originalContent, 'utf8');
        return rejectTrial(`Vite production build failed (exit ${buildRes.status}). Auto-reverted.`);
      }
    }

    // Gate 3: Multi-objective evaluation in fresh child process so ESM imports reload the mutated file
    const evalRes = spawnSync(npxBin, ['tsx', 'scripts/evolve.mjs', '--json'], { cwd: repoRoot, encoding: 'utf8', timeout: 30_000, shell: winShell });
    if (evalRes.status !== 0) {
      fs.writeFileSync(absPath, originalContent, 'utf8');
      return {
        blockId,
        sourceLabel,
        accepted: false,
        reverted: true,
        reason: `Evaluator subprocess failed. Auto-reverted.`,
        baselineScore: baseline.compositeScore,
        candidateScore: null,
        baselineAxisScore: baseAxis.score,
        candidateAxisScore: null,
        baselineHeldOutF1: baseAxis.heldOutF1 ?? 1,
        candidateHeldOutF1: null,
      };
    }

    const candidate: AlphaEvolveEvaluationReport = JSON.parse(evalRes.stdout);
    const candAxis = candidate.axes.find((a) => a.axis === spec.axis)!;
    const pareto = evaluateParetoDominance({ blockId, baseline, candidate });

    if (pareto.dominates && keepIfImproved) {
      return {
        blockId,
        sourceLabel,
        accepted: true,
        reverted: false,
        reason: pareto.reason,
        baselineScore: baseline.compositeScore,
        candidateScore: candidate.compositeScore,
        baselineAxisScore: baseAxis.score,
        candidateAxisScore: candAxis.score,
        baselineHeldOutF1: baseAxis.heldOutF1 ?? 1,
        candidateHeldOutF1: candAxis.heldOutF1 ?? 1,
      };
    }

    fs.writeFileSync(absPath, originalContent, 'utf8');
    return {
      blockId,
      sourceLabel,
      accepted: pareto.dominates,
      reverted: true,
      reason: pareto.reason,
      baselineScore: baseline.compositeScore,
      candidateScore: candidate.compositeScore,
      baselineAxisScore: baseAxis.score,
      candidateAxisScore: candAxis.score,
      baselineHeldOutF1: baseAxis.heldOutF1 ?? 1,
      candidateHeldOutF1: candAxis.heldOutF1 ?? 1,
    };
  } catch (err) {
    fs.writeFileSync(absPath, originalContent, 'utf8');
    throw err;
  }
}

/**
 * Cloud Gemini mutation proposals were removed when the workbench transitioned to local-only AI.
 */
export async function proposeGeminiEvolveMutation(_params: {
  blockId: EvolveBlockSpec['id'];
  repoRoot: string;
  applyInSandbox?: boolean;
}): Promise<{
  blockId: string;
  model: string;
  userAgent: string | null;
  proposal: string;
  sandboxOutcome?: SandboxedMutationOutcome;
}> {
  throw new Error(
    'Cloud Gemini mutation proposals (--propose / --repair-failing) were removed in local-only mode. Run `npm run evolve -- --check` or `--self-test-loop` instead.'
  );
}
