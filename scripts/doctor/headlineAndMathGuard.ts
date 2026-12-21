import {
  FOUNDATION_LAB_REGISTRY,
  FOUNDATION_PRIMER_REGISTRY,
} from '../../src/components/math/foundationLabRegistry.tsx';
import { CONCEPT_SEQUENCE_REGISTRY } from '../../src/data/courses/conceptSequenceRegistry.ts';
import { tokenizeMathInlineText } from '../../src/components/math/MathInlineText.tsx';
import { mathExpressionToLatex } from '../../src/utils/math/mathExpressionLatex.ts';
import { resolveLessonChapterPlan } from '../../src/utils/math/foundationsEngine.ts';

const RAW_MATH_HEADLINE_RE = /[A-Za-z0-9]\^|[A-Za-z0-9]_[A-Za-z0-9{]|\b1\.xxx\b/i;

/**
 * Doctor Check [12] Guard:
 * 1) Prevents raw ASCII `^`/`_` placeholders (e.g. `1.xxx`, `2^e`, `C_X`, `z^-1`)
 *    from re-entering top-level foundation or concept-sequence headlines.
 * 2) Verifies foundation headlines stay synced between `foundationLabRegistry.tsx`
 *    and `foundationsEngine.ts` / `courseFoundationLabs.ts`.
 * 3) Verifies `MathInlineText` + `mathExpressionToLatex` cleanly tokenize and convert
 *    numeric powers, parenthesized Unicode-minus exponents, braced subscripts, norms, and delays.
 */
export function auditHeadlineAndInlineMath(issues: string[]): void {
  for (const entry of FOUNDATION_LAB_REGISTRY) {
    const { id, headline } = entry.chapterSpec;
    if (RAW_MATH_HEADLINE_RE.test(headline)) {
      issues.push(
        `Foundation lab "${id}" headline contains raw ASCII math/placeholder ("${headline}"). Use plain-English problem framing.`
      );
    }
  }

  for (const primer of FOUNDATION_PRIMER_REGISTRY) {
    const { id, headline } = primer.chapterSpec;
    if (RAW_MATH_HEADLINE_RE.test(headline)) {
      issues.push(
        `Foundation primer "${id}" headline contains raw ASCII math/placeholder ("${headline}").`
      );
    }
  }

  for (const seq of CONCEPT_SEQUENCE_REGISTRY) {
    if (RAW_MATH_HEADLINE_RE.test(seq.headline)) {
      issues.push(
        `Concept sequence "${seq.moduleId}" headline contains raw ASCII math/placeholder ("${seq.headline}").`
      );
    }
    for (const stage of seq.stages) {
      if (RAW_MATH_HEADLINE_RE.test(stage.headline)) {
        issues.push(
          `Concept sequence "${seq.moduleId}" stage "${stage.id}" headline contains raw ASCII math/placeholder ("${stage.headline}").`
        );
      }
    }
  }

  // Ensure ieee-m1 engine fallback chapters never drift out of sync with FOUNDATION_LAB_REGISTRY
  const ieeeEnginePlan = resolveLessonChapterPlan({
    moduleId: 'ieee-m1',
    moduleNumber: 1,
    moduleTitle: 'Topic 1',
    moduleShortTitle: 'IEEE 754',
    coreIdea: 'Core idea',
    isIeee: true,
    doneCount: 0,
  });
  for (const ch of ieeeEnginePlan.chapters) {
    if (!ch.id.startsWith('found-')) continue;
    if (RAW_MATH_HEADLINE_RE.test(ch.headline)) {
      issues.push(
        `foundationsEngine chapter "${ch.id}" headline contains raw ASCII math/placeholder ("${ch.headline}").`
      );
    }
    const reg = FOUNDATION_LAB_REGISTRY.find((r) => r.id === ch.id);
    if (reg && reg.chapterSpec.headline !== ch.headline) {
      issues.push(
        `Headline drift for "${ch.id}": registry="${reg.chapterSpec.headline}" vs foundationsEngine="${ch.headline}".`
      );
    }
  }

  // Verify MathInlineText tokenizer + LaTeX translation contract
  const probeText =
    'Check 2^e, 2^k, 2^(E−127), e^(−2t), f_{X,Y}(x,y), ‖A‖_F, ||Ax−b||^2, x[n−1], and 10_000.';
  const mathTokens = tokenizeMathInlineText(probeText)
    .filter((seg) => seg.kind === 'math')
    .map((seg) => seg.value);

  const requiredTokens = [
    '2^e',
    '2^k',
    '2^(E−127)',
    'e^(−2t)',
    'f_{X,Y}(x,y)',
    '‖A‖_F',
    '||Ax−b||^2',
    'x[n−1]',
  ];
  for (const tok of requiredTokens) {
    if (!mathTokens.includes(tok)) {
      issues.push(`MathInlineText tokenizer failed to capture "${tok}" (got: ${mathTokens.join(', ')}).`);
    }
  }
  if (mathTokens.includes('10_000')) {
    issues.push('MathInlineText tokenizer falsely matched Rust integer literal "10_000" as math.');
  }

  const latexChecks: readonly [string, string][] = [
    ['2^(E−127)', '2^{E-127}'],
    ['e^(−2t)', 'e^{-2t}'],
    ['‖A‖_F', String.raw`\lVert A \rVert_F`],
    ['z^-1', 'z^{-1}'],
  ];
  for (const [input, expected] of latexChecks) {
    const actual = mathExpressionToLatex(input);
    if (actual !== expected) {
      issues.push(`mathExpressionToLatex("${input}") returned "${actual}" (expected "${expected}").`);
    }
  }
}
