/**
 * Ground-Truth Oracle Contract Auditor (`scripts/doctor/groundTruthOracleAudit.ts`).
 *
 * Permanent Doctor Check [15] verifying that:
 *  1. `scripts/doctor/rustcTruthOracle.ts` exists and covers all 7 Rust banks.
 *  2. `package.json` defines `"test:rustc-oracle"`.
 *  3. `.github/workflows/ci-quality-gate.yml` runs `npm run test:rustc-oracle`
 *     inside a job that installs `dtolnay/rust-toolchain`.
 */
import fs from 'node:fs';
import path from 'node:path';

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
  rootDir: string
): GroundTruthOracleAuditResult {
  const issues: string[] = [];
  let coveredBankCount = 0;

  const oraclePath = path.join(rootDir, 'scripts', 'doctor', 'rustcTruthOracle.ts');
  if (!fs.existsSync(oraclePath)) {
    issues.push('Missing scripts/doctor/rustcTruthOracle.ts for Ground-Truth Oracle.');
  } else {
    const oracleSource = fs.readFileSync(oraclePath, 'utf8');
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

  const pkgPath = path.join(rootDir, 'package.json');
  if (!fs.existsSync(pkgPath)) {
    issues.push('package.json is missing; cannot verify "test:rustc-oracle" script.');
  } else {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as {
      scripts?: Record<string, string>;
    };
    if (!pkg.scripts || typeof pkg.scripts['test:rustc-oracle'] !== 'string') {
      issues.push('package.json is missing required script "test:rustc-oracle".');
    }
  }

  const ciPath = path.join(rootDir, '.github', 'workflows', 'ci-quality-gate.yml');
  if (!fs.existsSync(ciPath)) {
    issues.push('Missing .github/workflows/ci-quality-gate.yml CI quality gate workflow.');
  } else {
    const ciSource = fs.readFileSync(ciPath, 'utf8');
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
