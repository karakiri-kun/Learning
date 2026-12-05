/**
 * CLI Entry Point for the Native AlphaEvolve Multi-Objective Evaluator (`npm run evolve`).
 *
 * Usage:
 *   npm run evolve                                  # Run 4-axis fitness evaluation + trigger advisor
 *   npm run evolve -- --check                       # Assert all 5 EVOLVE-BLOCKs exist, held-out F1 >= 0.95, and composite >= 95
 *   npm run evolve -- --json                        # Output machine-readable JSON report (with recommendations)
 *   npm run evolve -- --self-test-loop              # Verify closed-loop sandbox catches a Goodhart-cheating mutation & auto-reverts
 *   npm run evolve -- --propose <blockId> [--apply] # Propose a candidate mutation with Gemini (and optionally test/apply in sandbox)
 *   npm run evolve -- --repair-failing              # Automatically propose & sandbox-test mutations ONLY for sub-100 blocks
 */
import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildEvolveRecommendations,
  formatEvolveAdvisory,
} from './alphaEvolveAdvisor.ts';
import { runAlphaEvolveEvaluation } from './alphaEvolveEngine.ts';
import {
  proposeGeminiEvolveMutation,
  runSandboxedMutationTrial,
} from './alphaEvolveRunner.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

async function main() {
  const args = process.argv.slice(2);
  const asJson = args.includes('--json');
  const strictCheck = args.includes('--check');
  const selfTestLoop = args.includes('--self-test-loop');
  const repairFailing = args.includes('--repair-failing');
  const applySandbox = args.includes('--apply');
  const proposeIdx = args.indexOf('--propose');

  if (selfTestLoop) {
    console.log('==> Running Closed-Loop Sandbox Self-Test (Goodhart Overfitting Trap)...');
    const cheatCode = [
      'export function shouldVerifyQuirkWithRustc(question: string): boolean {',
      '  return question.length > 0;',
      '}',
    ].join('\n');
    const outcome = runSandboxedMutationTrial({
      repoRoot: REPO_ROOT,
      blockId: 'quirk-rustc-trigger',
      candidateBlockCode: cheatCode,
      sourceLabel: 'offline-goodhart-always-true-ablation',
      runFullTests: false,
      keepIfImproved: false,
    });
    console.log(JSON.stringify(outcome, null, 2));
    if (outcome.accepted || !outcome.reverted) {
      console.error('Sandbox self-test failed: Goodhart cheat mutation was not rejected/reverted!');
      process.exit(1);
    }
    console.log('==> Closed-Loop Sandbox Self-Test PASSED: regression caught & file auto-reverted byte-for-byte.');
    return;
  }

  if (repairFailing) {
    const baselineReport = runAlphaEvolveEvaluation(REPO_ROOT);
    const recommendations = buildEvolveRecommendations(baselineReport);
    if (recommendations.length === 0) {
      console.log('Nothing to repair — all 5 EVOLVE-BLOCK targets are already at 100/100 (held-out F1 = 1.000).');
      return;
    }
    console.log(`==> Repairing ${recommendations.length} sub-100 EVOLVE-BLOCK target(s) in sandboxed Pareto mode...`);
    for (const rec of recommendations) {
      console.log(`\n--- Target: ${rec.blockId} (${rec.reason}) ---`);
      const result = await proposeGeminiEvolveMutation({
        blockId: rec.blockId,
        repoRoot: REPO_ROOT,
        applyInSandbox: true,
      });
      console.log(JSON.stringify(result.sandboxOutcome ?? { proposed: true }, null, 2));
    }
    return;
  }

  if (proposeIdx !== -1) {
    const blockId = args[proposeIdx + 1];
    if (!blockId) {
      console.error('Usage: npm run evolve -- --propose <block-id> [--apply]');
      process.exit(1);
    }
    const result = await proposeGeminiEvolveMutation({
      blockId,
      repoRoot: REPO_ROOT,
      applyInSandbox: applySandbox,
    });
    console.log(
      `\n=== AlphaEvolve Candidate Proposal (${result.blockId} via ${result.model}, UA=${result.userAgent ?? 'none'}) ===\n`
    );
    console.log(result.proposal);
    if (result.sandboxOutcome) {
      console.log('\n=== Closed-Loop Sandbox Trial Result ===');
      console.log(JSON.stringify(result.sandboxOutcome, null, 2));
    }
    return;
  }

  const report = runAlphaEvolveEvaluation(REPO_ROOT);
  const recommendations = buildEvolveRecommendations(report);

  if (asJson) {
    console.log(JSON.stringify({ ...report, recommendations }, null, 2));
  } else {
    console.log('======================================================================');
    console.log('  ALPHAEVOLVE MULTI-OBJECTIVE FITNESS HARNESS — RUST WORKBENCH');
    console.log('======================================================================\n');

    console.log('Registered # EVOLVE-BLOCK Targets:');
    for (const block of report.blocks) {
      const status = block.found ? 'ACTIVE' : 'MISSING';
      console.log(
        `  [${status}] ${block.id.padEnd(25)} ${block.filePath}:${block.startLine}-${block.endLine} (${block.lineCount} lines)`
      );
    }

    console.log('\n4-Axis Multi-Objective Fitness Leaderboard (Train + Held-Out Validation):');
    for (const axis of report.axes) {
      const f1Tag =
        axis.heldOutF1 !== undefined ? ` [Held-Out F1: ${axis.heldOutF1.toFixed(3)}]` : '';
      console.log(
        `  • ${axis.title.padEnd(48)} ${String(axis.score).padStart(5)} / 100${f1Tag}`
      );
      for (const detail of axis.details) {
        console.log(`      - ${detail}`);
      }
    }

    console.log('\n----------------------------------------------------------------------');
    console.log(`  PARETO COMPOSITE FITNESS SCORE: ${report.compositeScore} / 100`);
    console.log('----------------------------------------------------------------------');
    for (const line of formatEvolveAdvisory(recommendations)) {
      console.log(`  ${line}`);
    }
    console.log('----------------------------------------------------------------------');
  }

  if (strictCheck) {
    if (!report.allBlocksPresent) {
      console.error('AlphaEvolve check failed: one or more # EVOLVE-BLOCK markers are missing.');
      process.exit(1);
    }
    for (const axis of report.axes) {
      if (axis.heldOutF1 !== undefined && axis.heldOutF1 < 0.95) {
        console.error(
          `AlphaEvolve check failed: axis '${axis.axis}' held-out F1 (${axis.heldOutF1}) is below 0.95.`
        );
        process.exit(1);
      }
    }
    if (report.compositeScore < 95) {
      console.error(
        `AlphaEvolve check failed: composite fitness ${report.compositeScore} is below the 95.0 threshold.`
      );
      process.exit(1);
    }
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
