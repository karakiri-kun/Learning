/**
 * Unified Client & Server Deterministic Offline Fallback Engine (`/shared/offlineFallbacks.ts`).
 *
 * Consolidates `explain-error`, `check-code`, and `ask-quirk` deterministic fallbacks into one
 * pure shared module so client resilience and server offline/degraded paths never drift.
 */
import type {
  ActiveDrillContext,
  ActiveTaskSpecContext,
  CurriculumRules,
  LessonSpec,
  RustExecuteResult,
  TaskSpecCheck,
  TutorResponse,
} from './types.ts';
import {
  ALL_CURATED_CODING_DRILLS,
  DEFAULT_LESSONS,
  getQuickErrorCard,
} from './curriculum.ts';
import {
  normalizeStdoutForHarness,
  parseRustcStderr,
  runDeterministicDrillPreChecks,
  verifyMiniTask,
} from './verifiers.ts';
export {
  buildDeterministicMathMentorFallback,
  inferMathMentorCourseId,
  pickBestMathModuleForQuery,
  type SharedMathMentorFallback,
} from './mathMentorFallback.ts';

function retrieveCrossLessonNotes(
  activeLesson: LessonSpec,
  question: string,
  code: string
): string[] {
  const combined = `${question}\n${code}`;
  const notes: string[] = [];

  for (const candidate of DEFAULT_LESSONS) {
    if (candidate.id === activeLesson.id) continue;
    if (!candidate.crossLessonKeywords.test(combined)) continue;
    notes.push(
      `Lesson ${candidate.id} (${candidate.title} — ${candidate.sections.join(', ')}): ${candidate.summary} Key rule: ${candidate.referenceNotes[0] ?? ''}`
    );
  }
  return notes.slice(0, 3);
}

/**
 * Single source of truth for deterministic `explain-error` fallback across server & client.
 */
export function buildDeterministicExplainFallback(
  lesson: LessonSpec,
  compilerStderr?: string
): TutorResponse {
  const stderr = (compilerStderr || '').trim();
  const diagnostics = parseRustcStderr(stderr);
  const primaryDiag = diagnostics.find((d) => d.severity === 'error') ?? diagnostics[0];
  const quickCard = getQuickErrorCard(diagnostics, stderr);

  const linePrefix = primaryDiag?.line ? `On line ${primaryDiag.line}, ` : '';
  const codeBadge = primaryDiag?.code ? ` (${primaryDiag.code})` : '';

  const explanationParts: string[] = [];
  if (quickCard) {
    const diagLead = primaryDiag?.message
      ? `${linePrefix}rustc reported \`${primaryDiag.message}\`. `
      : linePrefix;
    explanationParts.push(
      `**${quickCard.code} — ${quickCard.headline}:** ${diagLead}${quickCard.plainEnglish}`
    );
  } else if (primaryDiag) {
    explanationParts.push(
      `**Compiler diagnostic${codeBadge}:** ${linePrefix}rustc reported \`${primaryDiag.message}\`.`
    );
  } else if (stderr) {
    explanationParts.push(
      `**Compiler output:** \`${stderr.split('\n').slice(0, 3).join(' | ')}\`.`
    );
  } else {
    explanationParts.push(
      `Run your code with **Run Code** first so \`rustc\` emits a concrete diagnostic for Lesson ${lesson.id} (${lesson.title}).`
    );
  }

  if (primaryDiag?.help) {
    explanationParts.push(`**rustc help:** \`${primaryDiag.help}\``);
  }
  explanationParts.push(`**Compiler Mental Model:** ${lesson.compilerMentalModel}`);

  const hints: string[] = [];
  if (quickCard) {
    hints.push(quickCard.quickCheck);
  }
  if (primaryDiag?.detail) {
    hints.push(`Check the span detail: ${primaryDiag.detail}`);
  }
  hints.push(
    lesson.howToCode[0] ??
      `Verify types and bindings against Lesson ${lesson.id} (${lesson.sections.join(', ')}).`
  );
  if (lesson.referenceNotes[0]) {
    hints.push(lesson.referenceNotes[0]);
  }

  return {
    mode: 'explain-error',
    title: quickCard
      ? `${quickCard.code}: ${quickCard.headline}`
      : primaryDiag?.code
        ? `rustc ${primaryDiag.code} Diagnostic`
        : `Lesson ${lesson.id} Compiler Diagnostic Guide`,
    explanation: explanationParts.join('\n\n'),
    specCitations: [
      ...(quickCard ? [quickCard.specRef] : []),
      ...lesson.sections,
    ].slice(0, 4),
    hints: hints.slice(0, 3),
    verdict: 'needs-work',
    fallback: true,
  };
}

/**
 * Single source of truth for deterministic `ask-quirk` fallback across server & client.
 */
export function buildDeterministicQuirkFallback(
  lesson: LessonSpec,
  quirkQuestion?: string,
  userCode?: string
): TutorResponse {
  const question = (quirkQuestion || '').trim();
  const qLower = question.toLowerCase();

  const matchedGlossary = lesson.glossaryTerms.filter(
    (g) =>
      qLower.includes(g.term.toLowerCase()) ||
      g.plainEnglish
        .toLowerCase()
        .split(/\W+/)
        .some((w) => w.length > 4 && qLower.includes(w))
  );

  const matchedSpecRows = lesson.specTable.filter(
    (row) =>
      qLower.includes(row.item.toLowerCase()) ||
      qLower.includes(row.specDetail.toLowerCase())
  );

  const crossNotes = retrieveCrossLessonNotes(lesson, question, userCode || '');
  const parsedQuestionDiags = parseRustcStderr(question);
  const explicitErrorCodeMatch = question.match(/\b(E\d{4})\b/i);
  const effectiveDiags =
    parsedQuestionDiags.length > 0
      ? parsedQuestionDiags
      : explicitErrorCodeMatch
        ? [
            {
              severity: 'error' as const,
              code: explicitErrorCodeMatch[1].toUpperCase(),
              message: question,
              line: null,
              column: null,
            },
          ]
        : [];
  const quickCard = getQuickErrorCard(effectiveDiags, question);

  const paragraphs: string[] = [
    `**${lesson.title} (${lesson.sections.join(', ')}):** ${lesson.summary}`,
  ];

  if (quickCard) {
    paragraphs.push(
      `**${quickCard.code} — ${quickCard.headline} (${quickCard.specRef}):** ${quickCard.plainEnglish} (${quickCard.quickCheck})`
    );
  }

  if (matchedGlossary.length > 0) {
    paragraphs.push(
      matchedGlossary
        .slice(0, 3)
        .map(
          (g) =>
            `- **${g.term}:** ${g.plainEnglish}${g.example ? ` (Example: \`${g.example}\`)` : ''}`
        )
        .join('\n')
    );
  }

  if (matchedSpecRows.length > 0) {
    paragraphs.push(
      matchedSpecRows
        .slice(0, 3)
        .map((r) => `- **${r.item}:** ${r.specDetail} — *${r.rangeOrRule}*`)
        .join('\n')
    );
  }

  if (lesson.referenceNotes.length > 0) {
    paragraphs.push(
      lesson.referenceNotes.map((n) => `- ${n}`).join('\n')
    );
  }

  paragraphs.push(`**Compiler Mental Model:** ${lesson.compilerMentalModel}`);

  if (crossNotes.length > 0) {
    paragraphs.push(`**Related Curriculum Rules:**\n- ${crossNotes.join('\n- ')}`);
  }

  const followUps = lesson.glossaryTerms
    .slice(0, 3)
    .map((g) => `How does ${g.term} work in ${lesson.shortLabel}?`);

  return {
    mode: 'ask-quirk',
    title: `Spec Reference: ${lesson.title}`,
    explanation: paragraphs.join('\n\n'),
    specCitations: lesson.sections,
    hints: lesson.howToCode.slice(0, 3),
    followUpSuggestions: followUps,
    verdict: 'info',
    fallback: true,
  };
}

export interface DeterministicCheckCodeFallbackInput {
  lesson: LessonSpec;
  /** Server-side precomputed checks (optional when client passes `code`/`userCode` + `executeResult`/`execResult`). */
  compiledCleanly?: boolean;
  compilerStdout?: string;
  compilerStderr?: string;
  deterministicChecks?: TaskSpecCheck[];
  /** Client-side or full-context evaluation parameters. */
  rules?: CurriculumRules;
  code?: string;
  userCode?: string;
  execResult?: RustExecuteResult | null;
  executeResult?: RustExecuteResult | null;
  activeDrill?: ActiveDrillContext | null;
  activeTask?: ActiveTaskSpecContext | null;
}

/**
 * Single source of truth for deterministic `check-code` fallback across server & client.
 */
export function buildDeterministicCheckCodeFallback(
  params: DeterministicCheckCodeFallbackInput
): TutorResponse {
  const {
    lesson,
    activeDrill,
    activeTask,
  } = params;
  const userCode = params.userCode ?? params.code;
  const execResult: RustExecuteResult | null | undefined =
    params.execResult ??
    params.executeResult ??
    (params.compiledCleanly !== undefined ||
    params.compilerStdout !== undefined ||
    params.compilerStderr !== undefined
      ? {
          success:
            params.compiledCleanly ??
            !/\berror(?:\[E\d{4}\])?:/i.test(params.compilerStderr ?? ''),
          stdout: params.compilerStdout ?? '',
          stderr: params.compilerStderr ?? '',
          durationMs: 0,
        }
      : undefined);

  // 1. If full code + execResult are provided, run full task / drill / curated harness evaluation
  if (typeof userCode === 'string' && execResult) {
    if (!activeDrill && activeTask?.id) {
      const taskResult = verifyMiniTask(activeTask.id, userCode, execResult);
      if (taskResult) {
        const passed = taskResult.status === 'pass';
        const failedChecks = taskResult.checks.filter((c) => !c.passed);
        return {
          mode: 'check-code',
          title: passed
            ? `Step ${activeTask.stepNumber} Verified (${activeTask.title})`
            : `Step ${activeTask.stepNumber} Needs Work (${activeTask.title})`,
          explanation: `${taskResult.message}\n\n**Compiler Mental Model:** ${lesson.compilerMentalModel}`,
          specCitations: lesson.sections,
          hints: passed
            ? ['All deterministic spec checks and rustc output checks passed.']
            : failedChecks
                .map((c) => c.detail || `Satisfy requirement: ${c.label}`)
                .slice(0, 3),
          checks: taskResult.checks,
          verdict: passed ? 'pass' : 'needs-work',
          compilerVerified: execResult.success,
          fallback: true,
        };
      }
    }

    if (activeDrill) {
      const preCheck = runDeterministicDrillPreChecks({
        activeDrill,
        code: userCode,
        result: execResult,
      });

      if (!preCheck.allPreChecksPassed) {
        const failed = preCheck.checks.filter((c) => !c.passed);
        return {
          mode: 'check-code',
          title: `Drill Needs Work: ${activeDrill.title}`,
          explanation: !execResult.success
            ? 'Your drill submission has a `rustc` compile or runtime error. Fix the compiler error first.'
            : `Your submission compiled, but ${failed.length} deterministic pre-check${failed.length === 1 ? '' : 's'} still need attention.`,
          specCitations: lesson.sections,
          hints: failed.map((c) => c.detail || c.label).slice(0, 3),
          checks: preCheck.checks,
          verdict: 'needs-work',
          compilerVerified: false,
          fallback: true,
        };
      }

      const matchedCurated = ALL_CURATED_CODING_DRILLS.find(
        (d) => d.drill.title === activeDrill.title && d.mode === activeDrill.mode
      );
      const expectedStdout =
        activeDrill.verificationHarness?.expectedStdout ??
        matchedCurated?.drill.verificationHarness?.expectedStdout;

      if (typeof expectedStdout === 'string' && expectedStdout.trim().length > 0) {
        const actualNorm = normalizeStdoutForHarness(execResult.stdout);
        const expectedNorm = normalizeStdoutForHarness(expectedStdout);
        const stdoutMatches = actualNorm === expectedNorm;
        const checks: TaskSpecCheck[] = [
          ...preCheck.checks,
          {
            label: `Prints exact expected output (${expectedNorm.replace(/\n/g, ' ↵ ').slice(0, 64)})`,
            passed: stdoutMatches,
            ...(stdoutMatches
              ? {}
              : {
                  detail: `Expected stdout ${JSON.stringify(expectedNorm)}, but program printed ${JSON.stringify(actualNorm)}.`,
                }),
          },
        ];
        return {
          mode: 'check-code',
          title: stdoutMatches
            ? `Drill Verified Offline: ${activeDrill.title}`
            : `Drill Output Mismatch: ${activeDrill.title}`,
          explanation: stdoutMatches
            ? `Your solution compiled cleanly with \`rustc\`, respected all curriculum scope guards, and produced the exact expected output (\`${actualNorm}\`).`
            : `Your code compiled with \`rustc\`, but its stdout (\`${actualNorm}\`) did not match the expected drill output (\`${expectedNorm}\`).`,
          specCitations: matchedCurated?.drill.specCitations ?? lesson.sections,
          hints: stdoutMatches
            ? ['All deterministic offline rustc checks passed.']
            : [
                `Check your printed output: expected \`${expectedNorm}\`, got \`${actualNorm}\`.`,
                ...(matchedCurated?.drill.hints ?? []).slice(0, 2),
              ],
          checks,
          verdict: stdoutMatches ? 'pass' : 'needs-work',
          compilerVerified: stdoutMatches,
          fallback: true,
        };
      }

      return {
        mode: 'check-code',
        title: `Drill Pre-Checks Passed: ${activeDrill.title}`,
        explanation: `Your solution compiled cleanly with \`rustc\` and passed deterministic scope and structure checks.${
          execResult.stdout.trim() ? `\n\n**Program stdout:** \`${execResult.stdout.trim()}\`` : ''
        }`,
        specCitations: lesson.sections,
        hints: ['All deterministic pre-checks passed.'],
        checks: preCheck.checks,
        verdict: 'pass',
        compilerVerified: true,
        fallback: true,
      };
    }
  }

  // 2. Precomputed checks path (used by server stream fallback & free-editor checks)
  const checks = params.deterministicChecks ?? [];
  const rawStderr = params.compilerStderr ?? execResult?.stderr ?? '';
  const compiled =
    params.compiledCleanly ??
    execResult?.success ??
    !/\berror(?:\[E\d{4}\])?:/i.test(rawStderr);
  const failedItems = checks.filter((c) => !c.passed);

  if (!compiled) {
    const explainFb = buildDeterministicExplainFallback(lesson, rawStderr);
    return {
      ...explainFb,
      mode: 'check-code',
      checks:
        checks.length > 0
          ? checks
          : [
              {
                label: 'Compiles and runs cleanly with rustc',
                passed: false,
              },
            ],
      verdict: 'needs-work',
      compilerVerified: false,
      fallback: true,
    };
  }

  if (failedItems.length > 0) {
    return {
      mode: 'check-code',
      title: `${failedItems.length} Item${failedItems.length === 1 ? '' : 's'} Still Need Attention`,
      explanation: `Your code compiled with \`rustc\`, but ${failedItems.length} deterministic check${failedItems.length === 1 ? '' : 's'} still need work.\n\n**Compiler Mental Model:** ${lesson.compilerMentalModel}`,
      specCitations: lesson.sections,
      checks,
      hints: failedItems.map((c) => c.detail || c.label).slice(0, 3),
      verdict: 'needs-work',
      compilerVerified: false,
      fallback: true,
    };
  }

  return {
    mode: 'check-code',
    title: `Compiled Cleanly (${lesson.shortLabel})`,
    explanation: `Your code compiled cleanly with \`rustc\` and passed all deterministic checks for **${lesson.title} (${lesson.sections.join(', ')})**.\n\n**Compiler Mental Model:** ${lesson.compilerMentalModel}`,
    specCitations: lesson.sections,
    checks:
      checks.length > 0
        ? checks
        : [
            {
              label: 'Compiles and runs cleanly with rustc',
              passed: true,
            },
          ],
    hints: [
      lesson.howToCode[0] ?? 'All deterministic checks passed.',
    ],
    verdict: 'info',
    compilerVerified: true,
    fallback: true,
  };
}
