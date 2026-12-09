import type { MathModuleSpec } from '../../../types/course.ts';

export const SIGNALS_MODULES_10_TO_11: readonly MathModuleSpec[] = [
  {
    id: 'sns-m10',
    number: 10,
    weekLabel: 'Lecture 10',
    title: 'Continuous-Time Fourier Transform (CTFT)',
    shortTitle: 'Fourier Transform',
    summary:
      'Aperiodic T → ∞ limit of Fourier Series, CTFT analysis & synthesis, rect ↔ sinc pair, time-frequency scaling trade-off, area/moment identities, ideal LPF impulse response, duality, convolution-multiplication, and modulation.',
    textbookRef: 'vEMAS Slides 010 · Fourier Transform',
    bilingualTerms: [
      { en: 'Continuous-Time Fourier Transform', id: 'Transformasi Fourier Waktu-Kontinu' },
      { en: 'Sinc Function', id: 'Fungsi Sinc (sin(u)/u)' },
      { en: 'Duality Property', id: 'Sifat Dualitas Waktu–Frekuensi' },
      { en: 'Frequency Modulation / Shift', id: 'Modulasi / Pergeseran Frekuensi' },
    ],
    visualizerKind: 'sns-ctft-sinc',
    formulas: [
      {
        id: 'sns-m10-f1',
        label: 'CTFT Analysis & Synthesis',
        expression: 'X(jω) = ∫_(-∞)^∞ x(t) e^(-jωt) dt,   x(t) = (1/(2π)) ∫_(-∞)^∞ X(jω) e^(jωt) dω',
        note: 'Obtained from Fourier Series in the aperiodic limit T → ∞ (ω₀ → dω).',
      },
      {
        id: 'sns-m10-f2',
        label: 'Rectangular Pulse ↔ Sinc & Ideal LPF',
        expression: 'rect(t/T) ↔ T sinc(ωT/2),   H_LPF(jω) = 1 (|ω| < ω_c) ↔ sin(ω_c t) / (πt)',
        note: 'Using unnormalized sinc(u) = sin(u)/u (slides p.39–63). Ideal LPF is noncausal!',
      },
      {
        id: 'sns-m10-f3',
        label: 'Time Scaling & Moment Properties',
        expression: 'x(at) ↔ (1/|a|) X(ω/a),   X(0) = ∫ x(t) dt,   x(0) = (1/(2π)) ∫ X(jω) dω',
        note: 'Compressing time (a > 1) widens bandwidth; stretching time narrows bandwidth.',
      },
      {
        id: 'sns-m10-f4',
        label: 'Time Shift, Frequency Shift & Duality',
        expression: 'x(t - t₀) ↔ e^(-jωt₀) X(jω),   x(t) e^(jω₀t) ↔ X(j(ω - ω₀)),   X(t) ↔ 2π x(-ω)',
        note: 'Positive modulation e^(+jω₀t) shifts spectrum RIGHT to +ω₀ (fixing the slide box typo).',
      },
      {
        id: 'sns-m10-f5',
        label: 'Convolution–Multiplication Theorem',
        expression: '(x * h)(t) ↔ X(jω) H(jω),   x(t) y(t) ↔ (1/(2π)) (X * Y)(jω)',
      },
    ],
    problems: [
      {
        id: 'sns-m10-p1',
        moduleId: 'sns-m10',
        stepNumber: 1,
        title: 'Rectangular Pulse Spectrum First Zero Crossing',
        category: 'guided',
        prompt:
          'A rectangular pulse equals 1 on [-2, 2] (total width T = 4) and 0 elsewhere, giving X(jω) = 2sin(2ω)/ω = 4·sinc(2ω). Compute the first positive null frequency ω₀ > 0 (in rad/s) where X(jω₀) = 0.',
        givenBullets: [
          'X(jω) = 4·sin(2ω)/(2ω) has DC peak X(0) = 4',
          'Zeros occur where sin(2ω) = 0 with ω ≠ 0',
        ],
        formulaHint: 'Solve 2ω₀ = π for the smallest positive zero.',
        inputLabel: 'First null ω₀ (rad/s)',
        inputPlaceholder: 'e.g. pi/4 or 3.14',
        unitHint: 'Enter a decimal (3+ digits) or exact expression using pi.',
        answerSpec: {
          kind: 'numeric',
          expected: Math.PI / 2,
          tolerance: 0.005,
          canonicalDisplay: 'ω₀ = π/2 ≈ 1.5708 rad/s',
          scale: 'plain',
          commonMistakes: [
            { value: Math.PI, diagnosis: 'sin(2ω) = 0 hits its first positive zero at 2ω = π ⇒ ω = π/2, not ω = π.' },
            { value: 0.5, diagnosis: '0.5 Hz is the cyclic frequency f₀; multiply by 2π to get angular frequency ω₀ = π/2 rad/s (or check T = 4).' },
          ],
        },
        derivationSteps: [
          'Compute X(jω) = ∫_(-2)^2 e^(-jωt) dt = [e^(-jωt)/(-jω)]_(-2)^2 = 2sin(2ω)/ω.',
          'At ω → 0, X(0) = 4 (equals the area of the width-4, height-1 pulse).',
          'Zeros satisfy 2ω = kπ (k = ±1, ±2, …), so the first positive null is ω₀ = π/2 ≈ 1.5708 rad/s.',
        ],
        takeaway:
          'Doubling a pulse’s time duration halves its first spectral null (time-bandwidth reciprocity).',
      },
      {
        id: 'sns-m10-p2',
        moduleId: 'sns-m10',
        stepNumber: 2,
        title: 'DC Spectral Peak via Moment Property & Linearity',
        category: 'guided',
        prompt:
          'A two-level stepped pulse is written as x(t) = rect(t/8) + rect(t/4) (amplitude 1 on [-4, 4] plus an extra +1 on [-2, 2]). Use the DC moment property X(j0) = ∫ x(t) dt to find X(j0).',
        givenBullets: [
          'rect(t/8) has width 8 and height 1 (area 8)',
          'rect(t/4) has width 4 and height 1 (area 4)',
        ],
        formulaHint: 'By linearity, X(jω) = 8·sinc(4ω) + 4·sinc(2ω); evaluate at ω = 0.',
        inputLabel: 'DC spectral value X(j0)',
        inputPlaceholder: 'e.g. 6 or 16',
        unitHint: 'Enter a numeric value.',
        answerSpec: {
          kind: 'numeric',
          expected: 12,
          tolerance: 0.001,
          canonicalDisplay: 'X(j0) = 8 + 4 = 12',
          scale: 'plain',
        },
        derivationSteps: [
          'By linearity, X(jω) = ℱ{rect(t/8)} + ℱ{rect(t/4)} = 8·sinc(4ω) + 4·sinc(2ω).',
          'At ω = 0, sinc(0) = 1, so X(j0) = 8(1) + 4(1) = 12.',
          'Geometrically, this matches the total area under x(t): 8×1 + 4×1 = 12.',
        ],
        takeaway:
          'The zero-frequency Fourier value X(0) always equals the total net area under x(t).',
      },
      {
        id: 'sns-m10-p3',
        moduleId: 'sns-m10',
        stepNumber: 3,
        title: 'Time-Shifted & Scaled Pulse Magnitude Spectrum',
        category: 'case-study',
        caseStudyTitle: 'Shifted Rectangular Pulse Transform',
        prompt:
          'Let g(t) = 3·rect((t - 4)/2) (amplitude 3, width 2, centered at t = 4). Its CTFT is G(jω) = 6·sinc(ω)·e^(-j4ω) where sinc(u) = sin(u)/u. Compute the magnitude |G(jω)| at ω = π/2.',
        givenBullets: [
          '|e^(-j4ω)| = 1 for every real frequency ω (time shift only affects phase!)',
          'sinc(π/2) = sin(π/2) / (π/2) = 2/π',
        ],
        formulaHint: '|G(j·π/2)| = 6 × |sin(π/2) / (π/2)| = 12/π.',
        inputLabel: 'Magnitude |G(j·π/2)|',
        inputPlaceholder: 'e.g. 2.5 or 6/pi',
        unitHint: 'Enter a decimal (3+ digits) or exact expression using pi.',
        answerSpec: {
          kind: 'numeric',
          expected: 12 / Math.PI,
          tolerance: 0.01,
          canonicalDisplay: '12/π ≈ 3.8197',
          scale: 'plain',
          commonMistakes: [
            { value: 6, diagnosis: '6 is the DC peak |G(0)|; at ω = π/2, multiply by |sinc(π/2)| = 2/π to get 12/π.' },
          ],
        },
        derivationSteps: [
          'Base pulse 3·rect(t/2) has width 2 and height 3, giving 6·sinc(ω).',
          'Delaying by t₀ = 4 multiplies the spectrum by pure phase factor e^(-j4ω), which has unit magnitude |e^(-j4ω)| = 1.',
          'Evaluate magnitude at ω = π/2: |G(j·π/2)| = 6 × 1 / (π/2) = 12/π ≈ 3.8197.',
        ],
        takeaway:
          'A pure time shift x(t - t₀) leaves the magnitude spectrum |X(jω)| completely unchanged and adds linear phase -ωt₀.',
      },
      {
        id: 'sns-m10-p4',
        moduleId: 'sns-m10',
        stepNumber: 4,
        title: 'AM Cosine Modulation Upper Sideband Frequency',
        category: 'guided',
        prompt:
          'A baseband voice signal bandlimited to |f| ≤ f_m = 4 kHz is amplitude-modulated by a cosine carrier c(t) = cos(2π f_c t) with f_c = 100 kHz, forming y(t) = x(t)·cos(2π f_c t). Compute the highest positive frequency (in kHz) present in Y(f).',
        givenBullets: [
          'Euler identity: cos(2π f_c t) = ½(e^(+j2πf_c t) + e^(−j2πf_c t))',
          'Modulation property: Y(f) = ½[X(f − f_c) + X(f + f_c)]',
        ],
        formulaHint: 'The right-shifted copy X(f − f_c) spans [f_c − f_m, f_c + f_m].',
        inputLabel: 'Upper sideband edge (kHz)',
        inputPlaceholder: 'Enter your answer',
        unitHint: 'Enter value in kHz.',
        answerSpec: {
          kind: 'numeric',
          expected: 104,
          tolerance: 0.1,
          canonicalDisplay: 'f_USB = f_c + f_m = 100 + 4 = 104 kHz (DSB bandwidth = 8 kHz)',
          scale: 'plain',
          commonMistakes: [
            { value: 96, diagnosis: '96 kHz is the LOWER sideband edge (f_c − f_m); the highest positive frequency is the upper sideband f_c + f_m = 104 kHz.' },
            { value: 100, diagnosis: '100 kHz is the carrier center f_c; baseband sidebands extend ±4 kHz around f_c up to 104 kHz.' },
            { value: 8, diagnosis: '8 kHz is the total double-sideband bandwidth (2 f_m), not the highest positive frequency f_c + f_m = 104 kHz.' },
          ],
        },
        derivationSteps: [
          'Apply CTFT modulation: x(t)cos(2π f_c t) ↔ ½[X(f − f_c) + X(f + f_c)].',
          'The copy centered at +100 kHz spans [100 − 4, 100 + 4] = [96 kHz, 104 kHz].',
          'Therefore the highest positive frequency in the modulated AM spectrum is 104 kHz.',
        ],
        takeaway: 'Cosine AM modulation shifts the baseband spectrum to ±f_c and doubles the positive-frequency transmission bandwidth to 2 f_m.',
      },
    ],
    traps: [
      {
        id: 'sns-m10-t1',
        moduleId: 'sns-m10',
        title: 'Time Compression vs. Spectral Bandwidth',
        statement:
          'You speed up an audio pulse by 2× in time, forming y(t) = x(2t). What happens to its Fourier spectrum Y(jω)?',
        choices: [
          { id: 'a', label: 'Y(jω) becomes 2× narrower in frequency and 2× taller' },
          { id: 'b', label: 'Y(jω) = ½X(jω/2): it becomes 2× WIDER in frequency and ½ as tall' },
          { id: 'c', label: 'Only its phase changes; bandwidth stays the same' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Time scaling x(at) ↔ (1/|a|)X(jω/a) obeys an inverse reciprocity: compressing time by a = 2 stretches frequency by 2× and halves the peak so energy/area relations hold.',
        examRule: 'Shorter pulses in time ALWAYS require wider bandwidth in frequency.',
      },
      {
        id: 'sns-m10-t2',
        moduleId: 'sns-m10',
        title: 'Modulation Sign Trap: x(t)·e^(+jω₀t)',
        statement:
          'Multiplying a baseband signal x(t) by the complex carrier e^(+jω₀t) shifts its Fourier Transform X(jω) in which direction?',
        choices: [
          { id: 'a', label: 'Right (upward in frequency) to X(j(ω - ω₀))' },
          { id: 'b', label: 'Left (downward in frequency) to X(j(ω + ω₀))' },
          { id: 'c', label: 'It does not shift frequency; it shifts time by ω₀' },
        ],
        correctChoiceId: 'a',
        explanation:
          '∫ x(t)e^(+jω₀t)e^(-jωt) dt = ∫ x(t)e^(-j(ω - ω₀)t) dt = X(j(ω - ω₀)), centered at ω = +ω₀. (Watch out: Slides 010 p.66 had a ± sign typo in its bottom summary box, though the proof directly above it is correct!)',
        examRule: 'e^(+jω₀t) ↔ X(ω - ω₀) (shifts RIGHT to +ω₀); e^(-jω₀t) ↔ X(ω + ω₀) (shifts LEFT to -ω₀).',
      },
    ],
  },
  {
    id: 'sns-m11',
    number: 11,
    weekLabel: 'Lecture 11',
    title: 'DTFT, Discrete Fourier Transform (DFT) & FFT',
    shortTitle: 'DTFT, DFT & FFT',
    summary:
      'Discrete-Time Fourier Transform (2π-periodic continuous spectrum), N-point DFT matrix & twiddle factors W_N = e^(-j2π/N), radix-2 FFT sparse factorization & 2N log₂N speedup, end-to-end sampling + DFT, and the Four Fourier Representations.',
    textbookRef: 'vEMAS Slides 011 · DFT & FFT',
    bilingualTerms: [
      { en: 'Twiddle Factor (W_N)', id: 'Faktor Twiddle (e^(-j2π/N))' },
      { en: 'Discrete Fourier Transform (DFT)', id: 'Transformasi Fourier Diskrit' },
      { en: 'Fast Fourier Transform (FFT)', id: 'Transformasi Fourier Cepat' },
      { en: 'Bit-Reversed Order', id: 'Urutan Bit-Terbalik' },
    ],
    visualizerKind: 'sns-dft-fft',
    formulas: [
      {
        id: 'sns-m11-f1',
        label: 'DTFT Analysis & Synthesis',
        expression: 'X(e^(jω)) = ∑_(n=-∞)^∞ x[n] e^(-jωn),   x[n] = (1/(2π)) ∫_(-π)^π X(e^(jω)) e^(jωn) dω',
        note: 'Continuous in ω and always 2π-periodic.',
      },
      {
        id: 'sns-m11-f2',
        label: 'Key DTFT Pairs (Causal Geometric & Ideal DT LPF)',
        expression: 'a^n u[n] ↔ 1 / (1 - a e^(-jω))  (|a| < 1),   H_LPF(|ω| < W) ↔ sin(Wn) / (πn)',
      },
      {
        id: 'sns-m11-f3',
        label: 'N-Point DFT & Inverse DFT',
        expression: 'X[k] = ∑_(n=0)^(N-1) x[n] W_N^(nk),   W_N = e^(-j2π/N),   x[n] = (1/N) ∑ X[k] W_N^(-nk)',
        note: 'Discrete in time AND discrete in frequency — zero integrals needed!',
      },
      {
        id: 'sns-m11-f4',
        label: '4-Point DFT Matrix (W₄ = -j)',
        expression: 'W₄⁰ = 1,  W₄¹ = -j,  W₄² = -1,  W₄³ = +j',
        note: 'Twiddle symmetry: W_N^(k(N-n)) = (W_N^(kn))* and periodicity W_N^(k(n+N)) = W_N^(kn).',
      },
      {
        id: 'sns-m11-f5',
        label: 'DFT vs. Radix-2 FFT Complexity',
        expression: 'M_DFT = 4 N²,   M_FFT = 2 N log₂(N),   Speedup = 2 N / log₂(N)',
        note: 'At N = 1024, FFT is 204.8× faster; at N = 65,536, FFT is ~8,192× faster!',
      },
      {
        id: 'sns-m11-f6',
        label: 'Circular vs. Linear Convolution & Zero-Padding',
        expression: 'DFT{x ⊛_N h} = X[k]·H[k],   Linear match requires N ≥ L_x + L_h - 1',
        note: 'Multiplying N-point DFTs performs N-point circular convolution; zero-pad both sequences to N ≥ L_x + L_h - 1 to prevent time-domain wrap-around aliasing.',
      },
    ],
    problems: [
      {
        id: 'sns-m11-p1',
        moduleId: 'sns-m11',
        stepNumber: 1,
        title: 'DTFT DC Gain of a Causal Geometric Sequence',
        category: 'guided',
        prompt:
          'The sequence x[n] = (0.5)ⁿ u[n] has DTFT X(e^(jω)) = 1 / (1 - 0.5·e^(-jω)). Compute its DC spectral magnitude |X(e^(j0))| at ω = 0.',
        givenBullets: [
          '|a| = 0.5 < 1, so the geometric series converges on the unit circle',
          'At ω = 0, e^(-j0) = 1',
        ],
        formulaHint: 'X(e^(j0)) = 1 / (1 - 0.5) = ∑_(n=0)^∞ (0.5)ⁿ.',
        inputLabel: 'DC magnitude |X(e^(j0))|',
        inputPlaceholder: 'e.g. 1.5 or 4',
        unitHint: 'Enter a numeric value.',
        answerSpec: {
          kind: 'numeric',
          expected: 2,
          tolerance: 0.001,
          canonicalDisplay: '|X(e^(j0))| = 1 / 0.5 = 2',
          scale: 'plain',
        },
        derivationSteps: [
          'Substitute ω = 0 into X(e^(jω)) = 1 / (1 - 0.5·e^(-jω)).',
          'Since e^0 = 1, X(e^(j0)) = 1 / (1 - 0.5) = 2.',
          'This equals the infinite sum 1 + 1/2 + 1/4 + 1/8 + ⋯ = 2 (and at ω = π, X(e^(jπ)) = 1/1.5 = 2/3).',
        ],
        takeaway:
          'At ω = 0, DTFT evaluates the plain sum ∑x[n]; at ω = π (Nyquist), it evaluates the alternating sum ∑(-1)ⁿx[n].',
      },
      {
        id: 'sns-m11-p2',
        moduleId: 'sns-m11',
        stepNumber: 2,
        title: '4-Point DFT of a Sampled Multi-Tone Signal',
        category: 'guided',
        prompt:
          'Sampling f(t) = 5 + 2cos(2πt - 90°) + 3cos(4πt) at f_s = 4 Hz (N = 4) yields samples f[n] = [8, 4, 8, 0]ᵀ. Using the 4-point DFT row k = 1 ([1, -j, -1, +j]), compute the magnitude |F[1]| of the 1 Hz bin.',
        givenTable: {
          caption: '4-Point DFT Matrix Rows (W₄ = -j)',
          headers: ['Bin k', 'Freq (Hz)', 'Matrix Row [W₄^(kn)]'],
          rows: [
            ['k = 0', '0 Hz (DC)', '[1, 1, 1, 1]'],
            ['k = 1', '1 Hz', '[1, -j, -1, +j]'],
            ['k = 2', '2 Hz (Nyquist)', '[1, -1, 1, -1]'],
            ['k = 3', '3 Hz (-1 Hz)', '[1, +j, -1, -j]'],
          ],
        },
        formulaHint: 'F[1] = 8(1) + 4(-j) + 8(-1) + 0(j) = -4j; take |-4j|.',
        inputLabel: 'Magnitude |F[1]|',
        inputPlaceholder: 'e.g. 8 or 12',
        unitHint: 'Enter a non-negative number.',
        answerSpec: {
          kind: 'numeric',
          expected: 4,
          tolerance: 0.001,
          canonicalDisplay: 'F[1] = -4j ⇒ |F[1]| = 4 (full |F[k]| = [20, 4, 12, 4])',
          scale: 'plain',
        },
        derivationSteps: [
          'Dot row k = 1 ([1, -j, -1, +j]) with f = [8, 4, 8, 0]ᵀ:',
          'F[1] = 8(1) + 4(-j) + 8(-1) + 0(j) = (8 - 8) - 4j = -4j.',
          'Take magnitude: |F[1]| = 4 (corresponding to amplitude 2·(N/2) = 4 and -90° phase!).',
          'Full spectrum: F[0] = 20 (5×4), F[1] = -4j, F[2] = 12 (3×4), F[3] = +4j.',
        ],
        takeaway:
          'For real inputs, DFT magnitudes are conjugate-symmetric (|F[3]| = |F[1]|), and bin k corresponds to frequency k·f_s/N.',
      },
      {
        id: 'sns-m11-p3',
        moduleId: 'sns-m11',
        stepNumber: 3,
        title: 'Radix-2 FFT Speedup at N = 1024',
        category: 'case-study',
        caseStudyTitle: 'DFT vs. FFT Operation Count',
        prompt:
          'A direct N-point DFT requires 4N² real multiplications, while a radix-2 FFT requires 2N·log₂(N) real multiplications. Compute the exact speedup ratio M_DFT / M_FFT for N = 1024.',
        givenBullets: [
          'M_DFT = 4 × 1024² = 4,194,304 real multiplications',
          'M_FFT = 2 × 1024 × log₂(1024) = 20,480 real multiplications',
        ],
        formulaHint: 'Simplify (4N²) / (2N·log₂(N)) = 2N / log₂(N) with N = 1024 and log₂(1024) = 10.',
        inputLabel: 'FFT speedup factor at N = 1024',
        inputPlaceholder: 'e.g. 64 or 512',
        unitHint: 'Enter a decimal or ratio expression.',
        answerSpec: {
          kind: 'numeric',
          expected: 204.8,
          tolerance: 0.3,
          canonicalDisplay: '2048 / 10 = 204.8×',
          scale: 'plain',
          commonMistakes: [
            { value: 102.4, tolerance: 0.5, diagnosis: 'Check the constant factor: M_DFT = 4N² and M_FFT = 2N·log₂(N) ⇒ ratio is 2N / log₂(N) = 204.8× (not N / log₂ N).' },
          ],
        },
        derivationSteps: [
          'Compute log₂(1024) = 10.',
          'Compute ratio: M_DFT / M_FFT = (4N²) / (2N·log₂N) = 2N / log₂N.',
          'Substitute N = 1024: 2048 / 10 = 204.8× faster than direct matrix multiplication.',
        ],
        takeaway:
          'FFT computes the EXACT same numbers as the DFT — its massive O(N log N) speedup comes purely from factoring twiddle-factor symmetries.',
      },
      {
        id: 'sns-m11-p4',
        moduleId: 'sns-m11',
        stepNumber: 4,
        title: 'Complex 4-Point DFT Bin Evaluation (Rectangular or Polar)',
        category: 'guided',
        prompt:
          'Compute the complex 4-point DFT bin X[1] = ∑_(n=0)^3 x[n]·W₄ⁿ for the ramp sequence x[n] = [1, 2, 3, 4], where W₄ = -j gives row [1, -j, -1, +j]. Enter the full complex value in rectangular (a + bj) or polar (r∠θ°) form.',
        givenBullets: [
          'x[0] = 1, x[1] = 2, x[2] = 3, x[3] = 4',
          'Twiddle row for k = 1: [1, -j, -1, +j]',
          'Accepts rectangular (a + bj), polar (r∠θ°), or Euler form (r*exp(j*θ))',
        ],
        formulaHint: 'X[1] = 1(1) + 2(-j) + 3(-1) + 4(+j) = (1 - 3) + (-2 + 4)j.',
        inputLabel: 'Complex bin value X[1]',
        inputPlaceholder: 'e.g. 3 - 4j or 5∠-53.1°',
        unitHint: 'Complex number: rectangular (a + bj) or polar (r∠θ°).',
        answerSpec: {
          kind: 'complex',
          expectedRe: -2,
          expectedIm: 2,
          tolerance: 0.02,
          canonicalDisplay: '−2 + 2j  (2√2 ∠ 135°)',
        },
        derivationSteps: [
          'Dot the k = 1 DFT row [1, -j, -1, +j] with x = [1, 2, 3, 4]ᵀ:',
          'Real part: Re(X[1]) = 1(1) + 3(-1) = 1 - 3 = -2.',
          'Imaginary part: Im(X[1]) = 2(-1) + 4(+1) = +2.',
          'Therefore X[1] = -2 + 2j, with magnitude 2√2 ≈ 2.828 and phase +135° (and by conjugate symmetry, X[3] = -2 - 2j).',
        ],
        takeaway: 'Every real-input DFT carries BOTH amplitude and phase inside its complex bins, with X[N − k] = X*[k].',
      },
      {
        id: 'sns-m11-p5',
        moduleId: 'sns-m11',
        stepNumber: 5,
        title: 'Minimum Zero-Padded FFT Length for Linear Convolution',
        category: 'guided',
        prompt:
          'You want to compute the exact linear convolution of a 50-sample sensor signal (L_x = 50) with a 15-tap FIR filter (L_h = 15) using radix-2 FFT multiplication without circular wrap-around aliasing. What is the smallest power-of-2 FFT length N = 2^m that guarantees exact linear convolution?',
        givenBullets: [
          'Linear convolution output length: L_y = L_x + L_h - 1',
          'Zero-pad both x[n] and h[n] to a power-of-2 FFT size N ≥ L_y',
        ],
        formulaHint: 'Compute L_x + L_h - 1 = 50 + 15 - 1, then pick the smallest 2^m ≥ L_y.',
        inputLabel: 'Minimum radix-2 FFT length N',
        inputPlaceholder: 'e.g. 32 or 128',
        unitHint: 'Enter a power-of-2 integer.',
        answerSpec: {
          kind: 'numeric',
          expected: 64,
          tolerance: 0.01,
          canonicalDisplay: 'N = 64 (= 50 + 15 − 1 = 2⁶)',
          scale: 'plain',
          commonMistakes: [
            { value: 128, diagnosis: 'Watch the −1 in L_x + L_h − 1! 50 + 15 − 1 = 64, which already fits exactly in a 64-point FFT.' },
            { value: 65, diagnosis: '65 is L_x + L_h (forgot −1) and is not a power of 2; L_y = 50 + 15 − 1 = 64 = 2⁶.' },
            { value: 32, diagnosis: 'N = 32 < 64 causes severe circular wrap-around aliasing!' },
          ],
        },
        derivationSteps: [
          'Compute linear convolution length: L_y = L_x + L_h - 1 = 50 + 15 - 1 = 64 samples.',
          'Check powers of 2: 2⁵ = 32 < 64 (would alias!), 2⁶ = 64 ≥ 64 (exact fit!).',
          'Zero-padding both sequences to N = 64 computes the exact linear convolution via 64-point FFT.',
        ],
        takeaway: 'Don’t drop the −1 in L_x + L_h − 1 — here 50 + 15 − 1 = 64 fits cleanly in a 64-point FFT instead of wasting a 128-point FFT!',
      },
    ],
    traps: [
      {
        id: 'sns-m11-t1',
        moduleId: 'sns-m11',
        title: 'Four Fourier Representations Duality Rule (Table 3.2)',
        statement:
          'Across the four Fourier representations (FS, FT, DTFS/DFT, DTFT), which universal duality rule ALWAYS holds between the time domain and frequency domain?',
        choices: [
          { id: 'a', label: 'Discrete in one domain ALWAYS corresponds to Periodic in the dual domain; Continuous ↔ Aperiodic' },
          { id: 'b', label: 'Discrete signals always have aperiodic spectra' },
          { id: 'c', label: 'DFT is an approximation of DTFT that introduces random noise' },
        ],
        correctChoiceId: 'a',
        explanation:
          'FS (CT periodic ↔ discrete aperiodic), FT (CT aperiodic ↔ continuous aperiodic), DTFT (DT aperiodic ↔ continuous 2π-periodic), DTFS/DFT (DT periodic ↔ discrete periodic). Sampling in one domain always periodizes the dual domain.',
        examRule: 'Discrete ↔ Periodic, Continuous ↔ Aperiodic across all 4 Fourier representations.',
      },
      {
        id: 'sns-m11-t2',
        moduleId: 'sns-m11',
        title: 'FFT Accuracy vs. Direct DFT',
        statement:
          'Does the Fast Fourier Transform (FFT) trade away mathematical accuracy in order to achieve its ~205× speedup at N = 1024?',
        choices: [
          { id: 'a', label: 'Yes — FFT drops small high-frequency twiddle factors' },
          { id: 'b', label: 'No — FFT is an exact algebraic factorization that produces the identical DFT values' },
          { id: 'c', label: 'Yes — FFT only works for real cosine inputs' },
        ],
        correctChoiceId: 'b',
        explanation:
          'FFT uses exact twiddle-factor periodicity and conjugate symmetry to factor the dense N×N DFT matrix into log₂(N) sparse butterfly stages — zero mathematical approximation!',
        examRule: 'FFT = exact DFT computed in O(N log₂ N) instead of O(N²) operations.',
      },
      {
        id: 'sns-m11-t3',
        moduleId: 'sns-m11',
        title: 'DFT Multiplication Equals Circular Convolution, Not Linear',
        statement:
          'You take the 8-point DFT of two length-8 signals x[n] and h[n], multiply X[k]·H[k] bin-by-bin, and take the 8-point IDFT. Does the output equal linear convolution (x * h)[n]?',
        choices: [
          { id: 'a', label: 'Yes — multiplying N-point DFTs always gives exact linear convolution' },
          { id: 'b', label: 'No — it gives 8-point circular convolution with wrap-around aliasing; you must zero-pad to N ≥ 8 + 8 - 1 = 15 (e.g. 16)' },
          { id: 'c', label: 'Yes, provided both sequences are real-valued' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Because the DFT treats signals as N-periodic, X[k]·H[k] corresponds to N-point circular convolution. Since linear convolution has length 8 + 8 − 1 = 15, samples n = 8..14 wrap around and corrupt n = 0..6 unless you zero-pad to N ≥ 15.',
        examRule: 'Fast FFT linear convolution ALWAYS requires zero-padding both signals to N ≥ L_x + L_h − 1.',
      },
    ],
  },
];
