import type { CourseId } from '../../types/course.ts';

export type MethodChoiceIndex = 0 | 1 | 2 | 3;

export interface MethodDiscriminationItem {
  readonly id: string;
  readonly courseId: CourseId;
  readonly stem: string;
  readonly options: readonly [string, string, string, string];
  readonly correctIndex: MethodChoiceIndex;
  readonly structuralCue: string;
  readonly distractorTrap: string;
}

export interface DiscriminationItemOutcome {
  readonly item: MethodDiscriminationItem;
  readonly selectedIndex: number | null;
  readonly timedOut: boolean;
  readonly isCorrect: boolean;
}

export interface DiscriminationRoundScore {
  readonly total: number;
  readonly answered: number;
  readonly correct: number;
  readonly missed: number;
  readonly accuracyPct: number;
  readonly missedItems: readonly MethodDiscriminationItem[];
  readonly outcomes: readonly DiscriminationItemOutcome[];
  readonly byCourse: Readonly<Record<string, { correct: number; total: number }>>;
}

export const DISCRIMINATION_COURSE_ORDER: readonly CourseId[] = [
  'rust',
  'ieee754',
  'probability',
  'linear-algebra',
  'engineering-math',
  'signals-systems',
  'microprocessor',
  'german-reading',
] as const;

type RawItemTuple = readonly [
  id: string,
  courseId: CourseId,
  stem: string,
  options: readonly [string, string, string, string],
  correctIndex: MethodChoiceIndex,
  structuralCue: string,
  distractorTrap: string,
];

const RAW_ITEMS: readonly RawItemTuple[] = [
  // Rust (5)
  ['disc-rust-1', 'rust',
    'You need to inspect the raw IEEE 754 exponent bits of an f32 value x using bit-shifts and masks.',
    ['x as u32', 'x.to_bits()', 'f32::from_bits(x)', 'x.wrapping_add(1)'], 1,
    'Bitwise inspection of a float requires reinterpreting its 32-bit pattern without numeric conversion: .to_bits() yields the exact u32 bit layout.',
    'x as u32 performs numeric truncation toward zero (e.g. -3.7 becomes 0), destroying the IEEE 754 sign/exponent/mantissa bit pattern.'],
  ['disc-rust-2', 'rust',
    'An audio sample accumulator of type u16 must clamp at u16::MAX instead of wrapping to 0 when gain pushes it above 65535.',
    ['a.wrapping_add(b)', 'a.saturating_add(b)', 'a as u8', 'a.overflowing_add(b)'], 1,
    'Clamping at the numeric type boundary (preventing wrap-around distortion) is the exact contract of saturating_add.',
    'wrapping_add silently rolls over modulo 2^16, turning peak volume into a sudden zero-crossing click.'],
  ['disc-rust-3', 'rust',
    'You received a 32-bit big-endian bit pattern u32 = 0x40490FDB from a sensor packet and want the corresponding f32 value.',
    ['bits as f32', 'bits.to_bits()', 'f32::from_bits(bits)', 'bits.saturating_sub(0)'], 2,
    'Reconstructing a float from an already-encoded IEEE 754 integer bit pattern requires f32::from_bits(bits).',
    'bits as f32 converts the integer 1078530011 numerically into ~1.0785e9 instead of decoding pi (~3.14159).'],
  ['disc-rust-4', 'rust',
    'A cyclic 8-bit packet sequence counter (u8) must roll over cleanly from 255 back to 0 in both debug and release builds.',
    ['seq + 1', 'seq.saturating_add(1)', 'seq.wrapping_add(1)', 'seq as i8'], 2,
    'Explicit modular arithmetic across debug and release builds requires wrapping_add, which never panics on overflow.',
    'Plain seq + 1 panics in debug mode on overflow, and saturating_add stalls forever at 255.'],
  ['disc-rust-5', 'rust',
    'You must convert a signed i32 offset into a u16 register field, keeping only the low 16 bits intentionally.',
    ['offset as u16', 'offset.to_bits()', 'u16::from(offset)', 'offset.saturating_add(0)'], 0,
    'Intentional low-bit truncation between primitive integers is performed by the `as` cast (offset as u16).',
    'u16::from(offset) fails to compile because i32 -> u16 is lossy and does not implement infallible From.'],

  // IEEE 754 (5)
  ['disc-ieee-1', 'ieee754',
    'A binary32 word has exponent field E = 0x00 and nonzero fraction M != 0. How is its value decoded?',
    ['Normal number (1.M x 2^(E-127))', 'Subnormal number (0.M x 2^(-126))', 'Quiet NaN payload', 'Positive zero'], 1,
    'E = 0 with M != 0 signals a subnormal (denormal) value: implicit leading bit is 0 and effective exponent is fixed at -126.',
    'Using the normal formula 1.M x 2^(0-127) inserts a false leading 1 and causes a 2x jump at the underflow boundary.'],
  ['disc-ieee-2', 'ieee754',
    'An exact binary32 result falls halfway between two adjacent representable floats: one ends in bit 0, the other in bit 1. Which rule breaks the tie by default?',
    ['RoundTowardZero', 'RoundTiesToEven', 'Subnormal flushing', 'qNaN propagation'], 1,
    'IEEE 754 default rounding (RN) is RoundTiesToEven: exact midpoints round to the neighbor whose LSB is 0.',
    'RoundTowardZero systematically biases sums downward instead of canceling tie rounding errors statistically.'],
  ['disc-ieee-3', 'ieee754',
    'A binary32 word has E = 0xFF and fraction MSB = 1 with nonzero lower payload bits. What does it represent?',
    ['Positive infinity', 'Subnormal underflow', 'Quiet NaN (qNaN) with payload', 'Normal number near FLT_MAX'], 2,
    'All-ones exponent (E = 255) with M != 0 is NaN; a leading fraction bit of 1 specifically marks a quiet NaN (qNaN).',
    'Infinity requires E = 0xFF and M = 0 exactly; any nonzero fraction bit turns the word into NaN.'],
  ['disc-ieee-4', 'ieee754',
    'You need the exact spacing between 8.0 and the next larger representable binary32 float.',
    ['Machine epsilon only (2^(-23))', 'Binary32 ULP at 8.0 (2^(3-23) = 2^(-20))', 'Subnormal step (2^(-149))', 'RoundTiesToAway'], 1,
    'ULP scales with the binade exponent e: for 8.0 = 2^3, ulp(8.0) = 2^(e - 23) = 2^(-20).',
    'Machine epsilon 2^(-23) is only ulp(1.0); forgetting to scale by 2^e underestimates spacing by 8x.'],
  ['disc-ieee-5', 'ieee754',
    'A binary32 word has E = 130 (0x82) and fraction M = 0x400000. Which decoding formula applies?',
    ['Normal: (-1)^s x 1.M x 2^(E-127)', 'Subnormal: (-1)^s x 0.M x 2^(-126)', 'Signaling NaN', 'Fixed-point Q8.23'], 0,
    'Whenever 1 <= E <= 254, the number is normal with implicit leading 1 and unbiased exponent E - 127 = 3.',
    'Subnormal decoding applies only when E = 0; applying 0.M here drops the implicit leading 1.'],

  // Probability (5)
  ['disc-prob-1', 'probability',
    'A sensor fires an alarm (event A). Given P(A|F), P(A|F^c), and prior P(F), you need the posterior P(F|A).',
    ['Law of Total Probability', 'Bayes Rule', 'Binomial PMF', 'Markov Steady-State'], 1,
    'Inverting a conditional probability from likelihood P(A|F) to posterior P(F|A) is the signature of Bayes Rule.',
    'Total Probability computes the denominator P(A) alone; stopping there does not yield the posterior P(F|A).'],
  ['disc-prob-2', 'probability',
    'Three disjoint factories supply 20%, 30%, and 50% of chips with known defect rates. You want the overall defect probability P(D).',
    ['Bayes Rule', 'Law of Total Probability', 'Poisson Limit', 'Chebyshev Bound'], 1,
    'Marginalizing P(D) over a complete partition {B_1, B_2, B_3} uses the Law of Total Probability: sum P(D|B_i)P(B_i).',
    'Bayes Rule conditions on D to infer which factory produced a defective chip, not to find unconditional P(D).'],
  ['disc-prob-3', 'probability',
    'An optical link sends n = 10,000 independent bits with bit-error rate p = 2e-4. You want P(K = 3) errors without huge factorials.',
    ['Exact Binomial expansion', 'Poisson Limit (lambda = np = 2)', 'Bayes Rule', 'Markov Steady-State'], 1,
    'Large n, tiny p, and moderate np = lambda = 2 trigger the Poisson approximation to Binomial(n, p).',
    'Direct Binomial(10000, 2e-4) overflows combinatorics unnecessarily when Poisson(2) matches to 4+ decimals.'],
  ['disc-prob-4', 'probability',
    'A 3-state wireless channel is irreducible and aperiodic with transition matrix P. You want the long-run fraction of time spent in state 2.',
    ['Binomial PMF', 'Law of Total Probability', 'Markov Steady-State (pi P = pi)', 'Poisson Limit'], 2,
    'Long-run stationary occupancy of an ergodic Markov chain is solved via pi P = pi with sum(pi_i) = 1.',
    'Single-step Total Probability only advances one time step and does not solve the equilibrium fixed point.'],
  ['disc-prob-5', 'probability',
    'You run exactly n = 12 independent packet transmissions, each succeeding with p = 0.7, and need P(X >= 10).',
    ['Binomial Distribution', 'Poisson Limit', 'Markov Steady-State', 'Bayes Rule'], 0,
    'Fixed small n = 12 independent Bernoulli trials with non-tiny p = 0.7 is an exact Binomial(12, 0.7) problem.',
    'Poisson approximation fails badly when p = 0.7 is not small and n = 12 is not large.'],

  // Linear Algebra (5)
  ['disc-la-1', 'linear-algebra',
    'An overdetermined full-column-rank system A x ~ b (m > n) has no exact solution and no regularization or hard constraints.',
    ['Normal Equations (A^T A x = A^T b)', 'Ridge Regression', 'Least-Norm (A^T(A A^T)^(-1) b)', 'KKT Constrained LS'], 0,
    'Tall full-column-rank A with unconstrained residual minimization ||Ax - b||_2^2 is solved by the Normal Equations.',
    'Least-Norm applies to wide underdetermined systems (m < n) with infinitely many exact solutions.'],
  ['disc-la-2', 'linear-algebra',
    'Columns of A are nearly collinear so A^T A is ill-conditioned, and you must shrink ||x||_2^2 with penalty lambda > 0.',
    ['Unregularized Normal Equations', 'Ridge Regression ((A^T A + lambda I) x = A^T b)', 'Least-Norm', 'Gram-Schmidt only'], 1,
    'Adding a Tikhonov/L2 penalty lambda ||x||_2^2 stabilizes ill-conditioned A^T A via Ridge Regression.',
    'Plain Normal Equations amplify sensor noise along near-zero singular values of A.'],
  ['disc-la-3', 'linear-algebra',
    'A wide full-row-rank matrix A (m < n) has infinitely many exact solutions to Ax = b, and you want the one with minimum ||x||_2.',
    ['Normal Equations', 'Ridge Regression', 'Least-Norm Solution (x = A^T(A A^T)^(-1) b)', 'KKT Constrained LS'], 2,
    'Minimizing ||x||_2^2 subject to exact underdetermined Ax = b yields the right-pseudoinverse Least-Norm formula.',
    'Normal Equations fail because A^T A is singular whenever A has more columns than rows (m < n).'],
  ['disc-la-4', 'linear-algebra',
    'You must minimize ||Ax - b||_2^2 while enforcing exact linear equality constraints Cx = d simultaneously.',
    ['Normal Equations', 'Ridge Regression', 'Least-Norm', 'KKT Constrained Least Squares'], 3,
    'Simultaneous least-squares objective plus hard equality constraints Cx = d forms the KKT block system.',
    'Ridge Regression only softly penalizes ||x||_2^2 and cannot guarantee exact satisfaction of Cx = d.'],
  ['disc-la-5', 'linear-algebra',
    'You need to project b onto col(A) when A has orthogonal columns q_1, ..., q_k without forming A^T A.',
    ['Direct Orthogonal Projection (sum (q_i^T b / q_i^T q_i) q_i)', 'Ridge Regression', 'KKT Block System', 'Least-Norm'], 0,
    'Orthogonal basis columns decouple the projection into independent inner-product terms with no matrix inversion.',
    'Forming A^T A and inverting adds unnecessary work and squares the condition number.'],

  // Engineering Math (5)
  ['disc-em-1', 'engineering-math',
    'You must compute outward flux of a 3D vector field F across a closed sphere S enclosing volume V.',
    ['Gauss Divergence Theorem', 'Stokes Curl Theorem', 'Conservative Potential', 'Greens Theorem'], 0,
    'Flux through a closed 3D surface S converts to a triple integral of div(F) over V via Gauss Divergence Theorem.',
    'Stokes Theorem relates circulation around an open surface boundary curve C to flux of curl(F), not closed-surface flux.'],
  ['disc-em-2', 'engineering-math',
    'You must evaluate the line integral of F around the boundary curve C of a tilted 3D paraboloid cap S.',
    ['Gauss Divergence Theorem', 'Stokes Curl Theorem', 'Eigen-Diagonalization', 'Greens Theorem (2D only)'], 1,
    'Circulation around the 3D boundary curve C of an open surface S converts to surface flux of curl(F) via Stokes Theorem.',
    'Greens Theorem is restricted to flat 2D regions in the xy-plane; Gauss requires a closed surface with no boundary curve.'],
  ['disc-em-3', 'engineering-math',
    'On a simply connected domain, curl(F) = 0 everywhere, and you need the work integral along a complicated curve from P to Q.',
    ['Gauss Divergence Theorem', 'Stokes Curl Theorem', 'Conservative Potential (phi(Q) - phi(P))', 'Direct arc-length parameterization'], 2,
    'curl(F) = 0 on a simply connected domain implies F = grad(phi), making the line integral path-independent: phi(Q) - phi(P).',
    'Parameterizing a messy curve directly wastes effort when the Fundamental Theorem of Line Integrals gives an instant exact value.'],
  ['disc-em-4', 'engineering-math',
    'You need the counterclockwise circulation of a 2D field (P(x,y), Q(x,y)) around a simple closed triangle in the xy-plane.',
    ['Greens Theorem', 'Gauss Divergence Theorem', 'Eigen-Diagonalization', 'Conservative Potential (when Q_x != P_y)'], 0,
    'A closed 2D loop enclosing planar region D converts directly to double integral of (dQ/dx - dP/dy) via Greens Theorem.',
    'Conservative potential only works when dQ/dx - dP/dy = 0 identically; otherwise circulation is nonzero.'],
  ['disc-em-5', 'engineering-math',
    'You must compute A^12 for a 3x3 symmetric matrix A with three distinct real eigenvalues.',
    ['Greens Theorem', 'Stokes Curl Theorem', 'Eigen-Diagonalization (A^12 = P D^12 P^(-1))', 'Gauss Divergence Theorem'], 2,
    'High matrix powers of a diagonalizable matrix collapse to raising diagonal eigenvalues to the 12th power: P D^12 P^(-1).',
    'Repeated matrix multiplication is error-prone and obscures modal growth rates.'],

  // Signals & Systems (5)
  ['disc-sns-1', 'signals-systems',
    'A causal continuous-time RLC circuit has nonzero initial capacitor voltage and an unstable right-half-plane pole.',
    ['Unilateral Laplace Transform', 'Continuous-Time Fourier Transform (CTFT)', 'Z-Transform', 'Discrete-Time Convolution'], 0,
    'Continuous-time causal systems with nonzero initial conditions or RHP poles require the Unilateral Laplace Transform.',
    'CTFT does not converge for unstable RHP-pole signals and cannot directly incorporate initial conditions.'],
  ['disc-sns-2', 'signals-systems',
    'A stable continuous-time LTI filter has poles strictly in the LHP, and you want its steady-state magnitude and phase response vs omega.',
    ['Unilateral Laplace (s = 0 only)', 'Fourier Transform H(jw)', 'Z-Transform', 'DT Convolution'], 1,
    'Evaluating steady-state sinusoidal frequency response for a stable CT LTI system uses the Fourier Transform H(jw).',
    'Z-Transform is for discrete-time sequences x[n], not continuous-time filters.'],
  ['disc-sns-3', 'signals-systems',
    'A causal discrete-time IIR filter is given by y[n] - 0.8 y[n-1] = x[n], and you need its pole-zero stability and ROC.',
    ['Continuous-Time Laplace Transform', 'Continuous-Time Fourier Transform', 'Z-Transform H(z)', 'Gauss Divergence'], 2,
    'Discrete-time difference equations, pole-zero plots inside |z| < 1, and ROC analysis are the domain of the Z-Transform.',
    'Laplace s-plane maps stability to Re(s) < 0, whereas discrete-time stability is determined inside the unit circle |z| < 1.'],
  ['disc-sns-4', 'signals-systems',
    'You are given two short finite-length discrete sequences x[n] (len 3) and h[n] (len 3) and want the exact time-domain output y[n].',
    ['Continuous-Time Fourier Integral', 'Discrete-Time Convolution (x[n] * h[n])', 'Unilateral Laplace Transform', 'Eigen-Diagonalization'], 1,
    'Short finite discrete sequences in the time domain are computed directly and exactly by Discrete-Time Convolution.',
    'Transforming to continuous-time Fourier or Laplace is the wrong domain for discrete sequences.'],
  ['disc-sns-5', 'signals-systems',
    'A bandlimited analog signal with max frequency 4 kHz is sampled into discrete time; you must prevent spectral overlap.',
    ['Nyquist Sampling Criterion (f_s > 2 f_max)', 'Unilateral Laplace Initial Value Theorem', 'DT Convolution', 'Z-Transform Final Value Theorem'], 0,
    'Preventing aliasing when digitizing a bandlimited signal requires Nyquist sampling: f_s > 2 f_max = 8 kHz.',
    'Final/Initial Value Theorems inspect step-response limits, not spectral replication under sampling.'],

  // Microprocessor (5)
  ['disc-mp-1', 'microprocessor',
    'An ADC must stream 200,000 samples/sec into a RAM ring buffer while the CPU runs FFT math without per-sample CPU stalls.',
    ['GPIO Polling Loop', 'Hardware Interrupt per sample', 'DMA (Direct Memory Access)', 'FreeRTOS Software Timer'], 2,
    'High-rate peripheral-to-memory streaming with minimal CPU overhead is the exact purpose of DMA.',
    'Per-sample ISRs at 200 kHz burn huge context-switch overhead, and polling starves the FFT.'],
  ['disc-mp-2', 'microprocessor',
    'An external emergency-stop button fires rarely but must halt a motor driver within 5 microseconds of the falling edge.',
    ['Slow main-loop Polling', 'Hardware External Interrupt (ISR)', 'DMA transfer', 'FreeRTOS Queue timeout'], 1,
    'Rare, latency-critical asynchronous hardware events require a Hardware External Interrupt (ISR).',
    'Main-loop polling has unpredictable latency bounded by the worst-case loop duration.'],
  ['disc-mp-3', 'microprocessor',
    'A producer sensor task and a consumer telemetry task in FreeRTOS must exchange timestamped structs safely with blocking wait.',
    ['Shared global volatile without lock', 'Busy-wait Polling', 'FreeRTOS Queue', 'Hardware Watchdog Reset'], 2,
    'Thread-safe inter-task buffered messaging with automatic blocking/waking is provided by a FreeRTOS Queue.',
    'An unguarded global volatile risks torn reads/writes and cannot block the consumer cleanly.'],
  ['disc-mp-4', 'microprocessor',
    'A control loop must trigger a precise 1.000 ms periodic PWM update independent of variable main-loop execution time.',
    ['Software delay loop', 'Hardware Timer Alarm / Compare Match', 'UART Polling', 'GPIO Pull-Up'], 1,
    'Jitter-free periodic timing independent of CPU workload requires a Hardware Timer Alarm / Compare Match.',
    'Software delay loops drift whenever interrupts or branches change instruction counts.'],
  ['disc-mp-5', 'microprocessor',
    'During early board bring-up, a single boot-mode strap pin is read once at startup before any scheduler or interrupts are enabled.',
    ['Direct GPIO Polling Read', 'DMA Ring Buffer', 'FreeRTOS Queue', 'Nested Vectored Interrupt'], 0,
    'A one-time synchronous status check during startup needs only a simple GPIO Polling Read.',
    'Setting up DMA or RTOS queues for a single boot-time pin read adds pointless complexity.'],

  // German Reading (5)
  ['disc-ger-1', 'german-reading',
    'In a newspaper report: "Die Ministerin sagte, das Gesetz sei bereits verabschiedet." Which grammatical mood is "sei"?',
    ['Konjunktiv I (Indirect Speech)', 'Konjunktiv II (Counterfactual)', 'werden-Passive', 'Future Tense (Futur I)'], 0,
    'Journalistic reporting of another speaker using "sei" (present-stem subjunctive of sein) marks Konjunktiv I (indirect speech).',
    'Konjunktiv II ("waere") would signal a counterfactual or doubt rather than neutral reported speech.'],
  ['disc-ger-2', 'german-reading',
    'In a technical hypothesis: "Haette das System mehr Speicher, wuerde der Prozess schneller laufen." What structure is this?',
    ['Konjunktiv I (Indirect Speech)', 'Konjunktiv II (Counterfactual Condition)', 'werden-Passive', 'Extended Participial Modifier'], 1,
    'Umlauted past-stem "haette" + "wuerde + infinitive" expresses a contrary-to-fact condition: Konjunktiv II.',
    'Konjunktiv I reports someone else\'s claim; it does not construct an unreal "if X had been true, Y would..." clause.'],
  ['disc-ger-3', 'german-reading',
    'Sentence: "Die Messdaten werden automatisch im Labor ausgewertet." Which construction is "werden ... ausgewertet"?',
    ['Future Tense (Futur I)', 'werden-Passive (Vorgangspassiv)', 'Konjunktiv I', 'Extended Participial Modifier'], 1,
    'werden + Past Participle ("ausgewertet") at the end of the clause forms the process passive (werden-Passive).',
    'Futur I pairs werden with an Infinitive ("auswerten"), not a Past Participle ("ausgewertet").'],
  ['disc-ger-4', 'german-reading',
    'Sentence: "Das Team wird die neue Version naechste Woche veroeffentlichen." Which construction is "wird ... veroeffentlichen"?',
    ['werden-Passive', 'Future Tense (Futur I)', 'Konjunktiv II', 'Extended Participial Modifier'], 1,
    'werden + Infinitive ("veroeffentlichen") expresses Future Tense (Futur I).',
    'Do not confuse Futur I with werden-Passive, which requires a Past Participle ("veroeffentlicht").'],
  ['disc-ger-5', 'german-reading',
    'Noun phrase: "die im letzten Jahr erfolgreich getestete Schaltung". What reading strategy decodes the bracketed modifier?',
    ['Konjunktiv I clause', 'werden-Passive', 'Extended Participial Modifier (read right-to-left from head noun)', 'Future Tense'], 2,
    'Article ("die") ... participle ("getestete") + head noun ("Schaltung") is an Extended Participial Modifier: anchor on the noun, then translate the participle phrase.',
    'Treating "getestete" as a main finite verb breaks the sentence parse because it is an adjectival participle modifying "Schaltung".'],
];

export const METHOD_DISCRIMINATION_BANK: readonly MethodDiscriminationItem[] = RAW_ITEMS.map(
  ([id, courseId, stem, options, correctIndex, structuralCue, distractorTrap]) => ({
    id, courseId, stem, options, correctIndex, structuralCue, distractorTrap,
  })
);

function createSeededRng(seed: number): () => number {
  let state = (seed | 0) || 0x6d2b79f5;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function selectDiscriminationRound(
  courseFilter: CourseId | 'all',
  count = 8,
  seed?: number
): MethodDiscriminationItem[] {
  if (count <= 0) return [];
  const effectiveSeed = seed !== undefined ? seed : (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
  const rng = createSeededRng(effectiveSeed);

  if (courseFilter !== 'all') {
    const pool = METHOD_DISCRIMINATION_BANK.filter((item) => item.courseId === courseFilter);
    return shuffleWithRng(pool, rng).slice(0, Math.min(count, pool.length));
  }

  const courseOrder = shuffleWithRng(DISCRIMINATION_COURSE_ORDER, rng);
  const buckets = new Map<CourseId, MethodDiscriminationItem[]>(
    courseOrder.map((cid) => [cid, shuffleWithRng(METHOD_DISCRIMINATION_BANK.filter((i) => i.courseId === cid), rng)])
  );

  const result: MethodDiscriminationItem[] = [];
  for (let depth = 0; result.length < count; depth += 1) {
    let added = false;
    for (const cid of courseOrder) {
      const bucket = buckets.get(cid);
      if (bucket && depth < bucket.length) {
        result.push(bucket[depth]);
        added = true;
        if (result.length >= count) break;
      }
    }
    if (!added) break;
  }
  return result;
}

export function scoreDiscriminationRound(
  items: readonly MethodDiscriminationItem[],
  answers: Readonly<Record<string, number | null | undefined>> | ReadonlyArray<number | null | undefined>
): DiscriminationRoundScore {
  const outcomes: DiscriminationItemOutcome[] = [];
  const missedItems: MethodDiscriminationItem[] = [];
  const byCourse: Record<string, { correct: number; total: number }> = {};
  let answered = 0;
  let correct = 0;

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    const raw = Array.isArray(answers) ? answers[i] : (answers as Record<string, number | null | undefined>)[item.id];
    const timedOut = raw === -1;
    const selectedIndex = typeof raw === 'number' && raw >= 0 && raw <= 3 ? raw : null;
    if (selectedIndex !== null || timedOut) answered += 1;
    const isCorrect = selectedIndex === item.correctIndex;
    if (isCorrect) correct += 1;
    else missedItems.push(item);

    const stats = byCourse[item.courseId] ?? { correct: 0, total: 0 };
    stats.total += 1;
    if (isCorrect) stats.correct += 1;
    byCourse[item.courseId] = stats;
    outcomes.push({ item, selectedIndex, timedOut, isCorrect });
  }

  const total = items.length;
  return {
    total,
    answered,
    correct,
    missed: total - correct,
    accuracyPct: total > 0 ? Math.round((correct / total) * 100) : 0,
    missedItems,
    outcomes,
    byCourse,
  };
}
