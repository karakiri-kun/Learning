import { getLessonById, isValidLessonId } from '../shared/curriculum.ts';
import { stripRustComments } from '../shared/verifiers.ts';

/**
 * Pure no-spoiler validator for `scratch-challenge` starter templates:
 * confirms `fn main()` exists and rejects templates that already implement the solution
 * (e.g. `println!` calls or >= 2 `let` declarations) instead of `// TODO` guidance.
 */
export function validateScratchStarterTemplate(code: string): {
  valid: boolean;
  reason?: string;
} {
  if (!/\bfn\s+main\s*\(\s*\)/.test(code)) {
    return { valid: false, reason: 'Starter template must include fn main().' };
  }

  const withoutComments = stripRustComments(code);

  const mainStart = withoutComments.indexOf('{');
  const mainEnd = withoutComments.lastIndexOf('}');
  const body =
    mainStart !== -1 && mainEnd > mainStart
      ? withoutComments.slice(mainStart + 1, mainEnd).trim()
      : '';

  if (/\b(?:println|print|eprintln|dbg)!\s*\(/.test(body)) {
    return {
      valid: false,
      reason:
        'Starter template already contains a println! macro call. Keep it a minimal fn main() { // TODO ... } template without giving away the solution.',
    };
  }

  const letCount = (body.match(/\blet\b/g) ?? []).length;
  if (letCount >= 2) {
    return {
      valid: false,
      reason:
        'Starter template already defines multiple let bindings. Replace solution code with // TODO comments so the learner writes the code from scratch.',
    };
  }

  const hasTodo = /\/\/\s*TODO\b/i.test(code);
  if (!hasTodo && body.length > 0) {
    return {
      valid: false,
      reason:
        'Starter template should include clear // TODO comments instead of pre-written solution statements.',
    };
  }

  return { valid: true };
}

function checkSingleLessonTopic(
  lessonId: number,
  stripped: string
): { relevant: boolean; reason?: string } {
  const lesson = getLessonById(lessonId);
  if (!lesson?.topicCheck) {
    return { relevant: true };
  }
  return lesson.topicCheck.match(stripped)
    ? { relevant: true }
    : { relevant: false, reason: lesson.topicCheck.mismatchReason };
}

/**
 * Verifies that a generated `fix-bug` or `predict-quiz` candidate exercises the active lesson's core type
 * (or at least 2 targeted lessons when a multi-lesson synthesis mix is configured).
 */
export function validateLessonTopicRelevance(
  lessonIdOrIds: number | number[],
  code: string
): { relevant: boolean; reason?: string } {
  const stripped = stripRustComments(code);

  const ids = Array.isArray(lessonIdOrIds)
    ? [...new Set(lessonIdOrIds.filter((id) => isValidLessonId(id)))]
    : [lessonIdOrIds];

  if (ids.length <= 1) {
    return checkSingleLessonTopic(ids[0] ?? 1, stripped);
  }

  const matched = ids.filter((id) => checkSingleLessonTopic(id, stripped).relevant);
  const requiredMatches = Math.min(2, ids.length);
  if (matched.length >= requiredMatches) {
    return { relevant: true };
  }
  return {
    relevant: false,
    reason: `Cross-lesson bug drill must combine constructs from at least ${requiredMatches} of the selected lessons (${ids.join(', ')}).`,
  };
}

// # EVOLVE-BLOCK-START: quirk-rustc-trigger
/**
 * Detects empirical "what happens if / does this compile / why does X fail / what does X print / IEEE-754 bit pattern"
 * quirk questions where a 1-turn real rustc verification makes the explanation measurably more accurate.
 */
export function shouldVerifyQuirkWithRustc(question: string): boolean {
  const q = question.trim();
  if (q.length < 10) return false;
  return (
    /\b(what happens (?:if|when)|what (?:(?:value|result|type|error)\s+)?(?:does|will|would)\s+.+\s+(?:print|output|evaluate|return|produce|compile)|does\s+.+\s+(?:compile|work|overflow|panic|equal|saturate|truncate|evaluate|print|return|wrap)|will\s+.+\s+(?:compile|work|overflow|panic|equal|saturate|truncate|evaluate|print|return|wrap)|can (?:i|you|rust|a tuple|an array|a char)\s+(?:write|assign|add|mix|index|shadow|mutate|hold|store|contain|cast)|is\s+(?:`[^`]+`|'[^']+')\s+(?:a\s+)?valid|why (?:does|is)\s+.+\s+(?:fail|error|panic|not compile|rejected|invalid|print|return)|what is the (?:size|byte size|bit pattern|output|value) of)\b/i.test(
      q
    ) ||
    /\b(?:to_bits|from_bits|is_nan|is_infinite|is_sign_negative|size_of_val)\s*\(/i.test(q) ||
    /\bas\s+(?:u8|i8|u16|i16|u32|i32|u64|i64|usize|isize|f32|f64|char|bool)\b/.test(q) ||
    /'[^'\n]{0,8}'.*(?:work|valid|compile|error|rejected)/i.test(q)
  );
}
// # EVOLVE-BLOCK-END: quirk-rustc-trigger
