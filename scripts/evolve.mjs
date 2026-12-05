/**
 * CLI Entry Point for the Native AlphaEvolve Multi-Objective Evaluator (`npm run evolve`).
 *
 * Usage:
 *   npm run evolve                        # Run 4-axis fitness evaluation and print leaderboard
 *   npm run evolve -- --check             # Assert all 5 EVOLVE-BLOCKs exist and composite score >= 95
 *   npm run evolve -- --json              # Output machine-readable JSON report
 *   npm run evolve -- --propose <blockId> # Propose a new candidate mutation with Gemini (requires GEMINI_API_KEY)
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  proposeGeminiEvolveMutation,
  runAlphaEvolveEvaluation,
} from './alphaEvolveEngine.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

async function main() {
  const args = process.argv.slice(2);
  const asJson = args.includes('--json');
  const strictCheck = args.includes('--check');
  const proposeIdx = args.indexOf('--propose');

  if (proposeIdx !== -1) {
    const blockId = args[proposeIdx + 1];
    if (!blockId) {
      console.error('Usage: npm run evolve -- --propose <block-id>');
      process.exit(1);
    }
    const result = await proposeGeminiEvolveMutation({ blockId, repoRoot: REPO_ROOT });
    console.log(`\n=== AlphaEvolve Candidate Proposal (${result.blockId} via ${result.model}) ===\n`);
    console.log(result.proposal);
    return;
  }

  const report = runAlphaEvolveEvaluation(REPO_ROOT);

  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log('======================================================================');
    console.log('  ALPHAEVOLVE MULTI-OBJECTIVE FITNESSHARNESS — RUST WORKBENCH');
    console.log('======================================================================\n');

    console.log('Registered # EVOLVE-BLOCK Targets:');
    for (const block of report.blocks) {
      const status = block.found ? 'ACTIVE' : 'MISSING';
      console.log(
        `  [${status}] ${block.id.padEnd(25)} ${block.filePath}:${block.startLine}-${block.endLine} (${block.lineCount} lines)`
      );
    }

    console.log('\n4-Axis Multi-Objective Fitness Leaderboard:');
    for (const axis of report.axes) {
      console.log(
        `  • ${axis.title.padEnd(48)} ${String(axis.score).padStart(5)} / 100`
      );
      for (const detail of axis.details) {
        console.log(`      - ${detail}`);
      }
    }

    console.log('\n----------------------------------------------------------------------');
    console.log(`  PARETO COMPOSITE FITNESS SCORE: ${report.compositeScore} / 100`);
    console.log('----------------------------------------------------------------------');
  }

  if (strictCheck) {
    if (!report.allBlocksPresent) {
      console.error('AlphaEvolve check failed: one or more # EVOLVE-BLOCK markers are missing.');
      process.exit(1);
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
