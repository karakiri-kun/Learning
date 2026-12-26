/**
 * Ground-Truth Oracle Contract Auditor (`scripts/doctor/groundTruthOracleAudit.ts`).
 *
 * Permanent Doctor Check [15] verifying that:
 *  1. `scripts/doctor/rustcTruthOracle.ts` exists and covers all 7 Rust banks.
 *  2. `package.json` defines `"test:rustc-oracle"`.
 *  3. `.github/workflows/ci-quality-gate.yml` runs `npm run test:rustc-oracle`
 *     inside a job that installs `dtolnay/rust-toolchain`.
 */
import { createRepoSnapshot, type RepoSnapshot } from './repoSnapshot.ts';

export const REQUIRED_ORACLE_RUST_BANKS: readonly string[] = [
  'MASTERY_PREDICT_BANK',
  'CURATED_VERDICT_BLITZ',
  'CURATED_EXACT_RECALL',
  'CURATED_SPOT_FAULT',
  'CURATED_EXPLAIN_WHY',
  'CURATED_BUG_SURGERY',
  'DEFAULT_LESSONS',
];

export interface GroundTruthOracleAuditResult {
  issues: string[];
  coveredBankCount: number;
}

/**
 * Pure structural contract audit for Doctor Check [15] (no `rustc` execution).
 */
export function auditGroundTruthOracleContract(
  rootDir: string,
  snapshot?: RepoSnapshot
): GroundTruthOracleAuditResult {
  const snap = snapshot ?? createRepoSnapshot(rootDir);
  const issues: string[] = [];
  let coveredBankCount = 0;

  const oracleFile = snap.getFile('scripts/doctor/rustcTruthOracle.ts');
  if (!oracleFile) {
    issues.push('Missing scripts/doctor/rustcTruthOracle.ts for Ground-Truth Oracle.');
  } else {
    const oracleSource = oracleFile.content;
    for (const bankName of REQUIRED_ORACLE_RUST_BANKS) {
      if (oracleSource.includes(bankName)) {
        coveredBankCount += 1;
      } else {
        issues.push(
          `scripts/doctor/rustcTruthOracle.ts does not reference required Rust bank "${bankName}".`
        );
      }
    }
  }

  const pkgFile = snap.getFile('package.json');
  if (!pkgFile) {
    issues.push('package.json is missing; cannot verify "test:rustc-oracle" script.');
  } else {
    const pkg = JSON.parse(pkgFile.content) as {
      scripts?: Record<string, string>;
    };
    if (!pkg.scripts || typeof pkg.scripts['test:rustc-oracle'] !== 'string') {
      issues.push('package.json is missing required script "test:rustc-oracle".');
    }
  }

  const ciFile = snap.getFile('.github/workflows/ci-quality-gate.yml');
  if (!ciFile) {
    issues.push('Missing .github/workflows/ci-quality-gate.yml CI quality gate workflow.');
  } else {
    const ciSource = ciFile.content;
    const hasRustToolchain = ciSource.includes('dtolnay/rust-toolchain');
    const hasOracleRun = ciSource.includes('npm run test:rustc-oracle');
    if (!hasOracleRun) {
      issues.push(
        '.github/workflows/ci-quality-gate.yml does not invoke "npm run test:rustc-oracle".'
      );
    }
    if (!hasRustToolchain) {
      issues.push(
        '.github/workflows/ci-quality-gate.yml must install "dtolnay/rust-toolchain" for the Rustc oracle.'
      );
    }
    if (hasRustToolchain && hasOracleRun) {
      // Ensure `npm run test:rustc-oracle` sits inside a job that installs `dtolnay/rust-toolchain`.
      const jobBlocks = ciSource.split(/\r?\n(?=  [a-zA-Z0-9_-]+:\s*$)/m);
      const hasSameJob = jobBlocks.some(
        (block) =>
          block.includes('dtolnay/rust-toolchain') &&
          block.includes('npm run test:rustc-oracle')
      );
      if (!hasSameJob) {
        issues.push(
          '.github/workflows/ci-quality-gate.yml must invoke "npm run test:rustc-oracle" inside a job that installs "dtolnay/rust-toolchain".'
        );
      }
    }
  }

  return { issues, coveredBankCount };
}
