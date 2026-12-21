/**
 * Typed Concept-DAG & Atomic Concept-Budget Metadata for Math Foundations and Module Bridges.
 *
 * Used by Doctor Check [12] (`scripts/doctor/conceptBudgetGuard.ts`) to enforce:
 *   1. Every non-progressive foundation lab teaches <= 2 concepts.
 *   2. Every foundation lab teaching >= 3 concepts opts into `progressiveDisclosure: true`.
 *   3. Every bridge micro-step teaches <= 2 concepts.
 *   4. Every foundation lab and bridge step obeys the prerequisite DAG in learner order.
 */

export type PedagogyConceptId =
  // IEEE 754
  | 'ieee-unsigned-bits'
  | 'ieee-binary-fractions'
  | 'ieee-dyadic-error'
  | 'ieee-binary-point-slide'
  | 'ieee-implicit-one'
  | 'ieee-exp-bias-127'
  | 'ieee-hex-nibbles'
  | 'ieee-hex-field-slice'
  | 'ieee-normal-range'
  | 'ieee-general-bias'
  | 'ieee-max-finite'
  | 'ieee-nan-payloads'
  | 'ieee-total-order'
  | 'ieee-fma-single-round'
  | 'ieee-rem-scale-pmin'
  | 'ieee-sticky-flags'
  | 'ieee-underflow-ftz'
  | 'ieee-decimal-cohorts'
  | 'ieee-dpd-quantize'
  | 'ieee-min-max-nan'
  | 'ieee-pow-trig-pi'
  | 'ieee-eval-nonassoc'
  | 'ieee-repro-flags'
  // Probability
  | 'prob-sample-space'
  | 'prob-complement'
  | 'prob-and-or'
  | 'prob-inclusion-exclusion'
  | 'prob-cond-shrink'
  | 'prob-bayes-base-rate'
  | 'prob-random-variable'
  | 'prob-pmf-cdf'
  | 'prob-discrete-families'
  | 'prob-binom-poisson-limit'
  | 'prob-pdf-area'
  | 'prob-joint-pdf-volume'
  | 'prob-marginal-limits'
  | 'prob-cov-corr'
  | 'prob-uncorr-vs-indep'
  | 'prob-cov-matrix'
  | 'prob-markov-matrix'
  | 'prob-markov-steady'
  // Linear Algebra
  | 'la-vector-addition'
  | 'la-linear-combination'
  | 'la-matrix-col-blend'
  | 'la-ls-orthogonality'
  | 'la-hard-constraint'
  | 'la-kkt-block'
  // Signals & Systems
  | 'sns-time-shift'
  | 'sns-time-reversal'
  | 'sns-even-odd-cosh'
  | 'sns-delay-operator-pole'
  | 'sns-z-plane'
  | 'sns-z-roc-stability'
  | 'sns-laplace-s-plane'
  | 'sns-laplace-roc'
  | 'sns-fourier-2x2-map'
  | 'sns-dft-zero-pad'
  // Microprocessor Systems (EL3012)
  | 'mp-addr-bus-kib'
  | 'mp-clock-rt-deadlines'
  | 'mp-bitmask-shift'
  | 'mp-ddrc-direction'
  | 'mp-gpio-power-driver'
  | 'mp-adc-quant-flash'
  | 'mp-dac-vout'
  | 'mp-timer-pwm-duty'
  | 'mp-quad-encoder-4x'
  | 'mp-zinv-xprev'
  | 'mp-bilinear-alpha'
  | 'mp-c-diff-eq'
  | 'mp-rtos-utilization'
  | 'mp-rtos-rms-mutex'
  | 'mp-ulp-sleep-budget'
  | 'mp-wireless-isr-queue'
  // Engineering Mathematics IA (MA2072)
  | 'em-row-ops'
  | 'em-rref-consistency'
  | 'em-subspace-axioms'
  | 'em-weighted-rhkd'
  | 'em-linear-map-basis'
  | 'em-eigen-geometry'
  | 'em-grad-normal'
  | 'em-jacobian-area'
  | 'em-boundary-theorems';

export interface ConceptNodeSpec {
  readonly label: string;
  readonly prerequisites: readonly PedagogyConceptId[];
}

export const CONCEPT_DAG: Record<PedagogyConceptId, ConceptNodeSpec> = {
  // IEEE 754
  'ieee-unsigned-bits': { label: 'Unsigned Binary Bits (2^k)', prerequisites: [] },
  'ieee-binary-fractions': { label: 'Binary Fractions (2^-k)', prerequisites: ['ieee-unsigned-bits'] },
  'ieee-dyadic-error': { label: 'Dyadic vs Repeating Fractions', prerequisites: ['ieee-binary-fractions'] },
  'ieee-binary-point-slide': { label: 'Sliding Binary Point (Normalization)', prerequisites: ['ieee-unsigned-bits', 'ieee-binary-fractions'] },
  'ieee-implicit-one': { label: 'Implicit Leading 1 & Scaling 2^e', prerequisites: ['ieee-binary-point-slide'] },
  'ieee-exp-bias-127': { label: 'Unsigned Exponent Bias (+127)', prerequisites: ['ieee-unsigned-bits', 'ieee-implicit-one'] },
  'ieee-hex-nibbles': { label: '4-Bit Nibbles & Hexadecimal', prerequisites: ['ieee-unsigned-bits'] },
  'ieee-hex-field-slice': { label: 'Slicing 8 Hex Digits into 1|8|23', prerequisites: ['ieee-hex-nibbles', 'ieee-exp-bias-127'] },
  'ieee-normal-range': { label: 'Reserved Exponents & Normal Numbers', prerequisites: ['ieee-unsigned-bits', 'ieee-implicit-one'] },
  'ieee-general-bias': { label: 'Centered Bias B = 2^(w−1) − 1', prerequisites: ['ieee-normal-range'] },
  'ieee-max-finite': { label: 'Max Normal Finite Value', prerequisites: ['ieee-general-bias', 'ieee-binary-fractions'] },
  'ieee-nan-payloads': { label: 'qNaN vs. sNaN Quiet Bit & Payloads', prerequisites: ['ieee-normal-range'] },
  'ieee-total-order': { label: 'Canonical totalOrder Chain', prerequisites: ['ieee-nan-payloads'] },
  'ieee-fma-single-round': { label: 'Single-Rounding fma(a, b, c)', prerequisites: ['ieee-binary-fractions'] },
  'ieee-rem-scale-pmin': { label: 'IEEE remainder, scaleB & Pmin', prerequisites: ['ieee-fma-single-round'] },
  'ieee-sticky-flags': { label: 'Five Sticky Exception Flags', prerequisites: ['ieee-fma-single-round'] },
  'ieee-underflow-ftz': { label: 'Exact Subnormal Underflow & FTZ', prerequisites: ['ieee-sticky-flags'] },
  'ieee-decimal-cohorts': { label: 'Decimal Cohorts & Quantum Exponents', prerequisites: ['ieee-unsigned-bits'] },
  'ieee-dpd-quantize': { label: 'DPD 10-Bit Declets & quantize', prerequisites: ['ieee-decimal-cohorts'] },
  'ieee-min-max-nan': { label: 'minimum vs. minimumNumber (2019)', prerequisites: ['ieee-total-order'] },
  'ieee-pow-trig-pi': { label: 'pow/pown/powr & Exact sinPi/cosPi', prerequisites: ['ieee-min-max-nan'] },
  'ieee-eval-nonassoc': { label: 'Non-Associativity & Signed-Zero Traps', prerequisites: ['ieee-fma-single-round'] },
  'ieee-repro-flags': { label: 'Clause 11 Reproducible Flags', prerequisites: ['ieee-sticky-flags'] },

  // Probability
  'prob-sample-space': { label: 'Sample Space & Counting Probability', prerequisites: [] },
  'prob-complement': { label: 'Complement Rule (1 − P(A))', prerequisites: ['prob-sample-space'] },
  'prob-and-or': { label: 'Intersection (AND) vs Union (OR)', prerequisites: ['prob-sample-space'] },
  'prob-inclusion-exclusion': { label: 'Inclusion–Exclusion Overlap', prerequisites: ['prob-and-or'] },
  'prob-cond-shrink': { label: 'Sample-Space Shrinkage P(A | B)', prerequisites: ['prob-and-or'] },
  'prob-bayes-base-rate': { label: 'Bayes Base-Rate Updating', prerequisites: ['prob-cond-shrink'] },
  'prob-random-variable': { label: 'Random Variable X (Outcome → Number)', prerequisites: ['prob-sample-space'] },
  'prob-pmf-cdf': { label: 'Discrete PMF P_X(x) & CDF F_X(x)', prerequisites: ['prob-random-variable'] },
  'prob-discrete-families': { label: 'Discrete Family Story Selector', prerequisites: ['prob-pmf-cdf'] },
  'prob-binom-poisson-limit': { label: 'Binomial–Poisson Limit (λ = np)', prerequisites: ['prob-discrete-families'] },
  'prob-pdf-area': { label: 'Continuous PDF Density & Area', prerequisites: ['prob-pmf-cdf'] },
  'prob-joint-pdf-volume': { label: '2D Joint PDF Surface & Volume', prerequisites: ['prob-pdf-area'] },
  'prob-marginal-limits': { label: 'Marginalizing & Coupled Limits', prerequisites: ['prob-joint-pdf-volume'] },
  'prob-cov-corr': { label: 'Covariance & Correlation ρ ∈ [−1, 1]', prerequisites: ['prob-joint-pdf-volume'] },
  'prob-uncorr-vs-indep': { label: 'Uncorrelated (Cov = 0) vs. Independent', prerequisites: ['prob-cov-corr'] },
  'prob-cov-matrix': { label: 'Covariance Matrix C_X & aᵀC_Xa', prerequisites: ['prob-joint-pdf-volume'] },
  'prob-markov-matrix': { label: 'Row-Stochastic Transition Matrix P', prerequisites: ['prob-sample-space'] },
  'prob-markov-steady': { label: 'Steady-State Balance (πP = π)', prerequisites: ['prob-markov-matrix'] },

  // Linear Algebra
  'la-vector-addition': { label: 'Tip-to-Tail Vector Addition (u + v)', prerequisites: [] },
  'la-linear-combination': { label: 'Scaled Linear Combination (au + bv)', prerequisites: ['la-vector-addition'] },
  'la-matrix-col-blend': { label: 'Matrix-Vector Product as Column Blend', prerequisites: ['la-linear-combination'] },
  'la-ls-orthogonality': { label: 'Least-Squares Orthogonality Aᵀr = 0', prerequisites: ['la-matrix-col-blend'] },
  'la-hard-constraint': { label: 'Exact Equality Constraint Cx = d', prerequisites: ['la-ls-orthogonality'] },
  'la-kkt-block': { label: 'Lagrange Multipliers & Block KKT', prerequisites: ['la-hard-constraint'] },

  // Signals & Systems
  'sns-time-shift': { label: 'Time Shift x(t − t₀)', prerequisites: [] },
  'sns-time-reversal': { label: 'Time Reversal x(−t)', prerequisites: ['sns-time-shift'] },
  'sns-even-odd-cosh': { label: 'Even/Odd Decomposition & cosh', prerequisites: ['sns-time-reversal'] },
  'sns-delay-operator-pole': { label: 'Delay Operator ℛ & Pole Stability', prerequisites: ['sns-time-shift'] },
  'sns-z-plane': { label: 'Complex z-Plane & Unit Circle', prerequisites: ['sns-delay-operator-pole'] },
  'sns-z-roc-stability': { label: 'Z-Transform ROC & BIBO Stability', prerequisites: ['sns-z-plane'] },
  'sns-laplace-s-plane': { label: 'Complex Frequency s = σ + jω', prerequisites: [] },
  'sns-laplace-roc': { label: 'Vertical-Strip ROC & LHP Stability', prerequisites: ['sns-laplace-s-plane'] },
  'sns-fourier-2x2-map': { label: '2×2 Fourier Family Map', prerequisites: [] },
  'sns-dft-zero-pad': { label: 'Circular Wrap-Around & Zero-Padding', prerequisites: ['sns-fourier-2x2-map'] },

  // Microprocessor Systems (EL3012)
  'mp-addr-bus-kib': { label: 'Address Bus 2^k Bytes & KiB', prerequisites: [] },
  'mp-clock-rt-deadlines': { label: 'Clock Period & Hard/Soft Real-Time', prerequisites: ['mp-addr-bus-kib'] },
  'mp-bitmask-shift': { label: 'GPIO Bit Weights & (1 << k)', prerequisites: ['mp-addr-bus-kib'] },
  'mp-ddrc-direction': { label: 'DDRC Direction (1=OUT, 0=IN)', prerequisites: ['mp-bitmask-shift'] },
  'mp-gpio-power-driver': { label: 'LED Resistors & BJT/Relay Drivers', prerequisites: ['mp-ddrc-direction'] },
  'mp-adc-quant-flash': { label: 'ADC Step Q & Flash Comparators', prerequisites: ['mp-addr-bus-kib'] },
  'mp-dac-vout': { label: 'Ideal N-Bit DAC Output V_out', prerequisites: ['mp-adc-quant-flash'] },
  'mp-timer-pwm-duty': { label: 'PWM Period T, T_ON & T_OFF', prerequisites: ['mp-clock-rt-deadlines'] },
  'mp-quad-encoder-4x': { label: '4× Quadrature Encoder (CPR = 4·PPR)', prerequisites: ['mp-timer-pwm-duty'] },
  'mp-zinv-xprev': { label: '1-Sample Delay Register z⁻¹ = x_prev', prerequisites: ['mp-clock-rt-deadlines'] },
  'mp-bilinear-alpha': { label: 'Bilinear Ratio α = ω_c·T_s/2 & b₀', prerequisites: ['mp-zinv-xprev'] },
  'mp-c-diff-eq': { label: '1-Line C Difference Equation', prerequisites: ['mp-bilinear-alpha'] },
  'mp-rtos-utilization': { label: 'CPU Utilization U & Hyperperiod H', prerequisites: ['mp-clock-rt-deadlines'] },
  'mp-rtos-rms-mutex': { label: 'Rate-Monotonic Priority & Mutexes', prerequisites: ['mp-rtos-utilization'] },
  'mp-ulp-sleep-budget': { label: 'ULP Deep-Sleep Duty-Cycle I_avg', prerequisites: ['mp-rtos-rms-mutex'] },
  'mp-wireless-isr-queue': { label: 'Wi-Fi STA/AP & xQueueFromISR Handoff', prerequisites: ['mp-ulp-sleep-budget'] },

  // Engineering Mathematics IA (MA2072)
  'em-row-ops': { label: 'Elementary Row Operations (OBE)', prerequisites: [] },
  'em-rref-consistency': { label: 'RREF Consistency & Inconsistent Row [0 0 | c]', prerequisites: ['em-row-ops'] },
  'em-subspace-axioms': { label: 'Subspace Axioms (0 ∈ W & Closure)', prerequisites: ['em-rref-consistency'] },
  'em-weighted-rhkd': { label: 'Weighted Inner Products (w_i > 0)', prerequisites: ['em-subspace-axioms'] },
  'em-linear-map-basis': { label: 'Linear Map Matrix Columns T(e_i)', prerequisites: ['em-subspace-axioms'] },
  'em-eigen-geometry': { label: 'Invariant Directions (Ax = λx)', prerequisites: ['em-linear-map-basis'] },
  'em-grad-normal': { label: 'Gradient ∇f Perpendicular to Level Curves', prerequisites: [] },
  'em-jacobian-area': { label: 'Jacobian Determinant Area Scaling |J|', prerequisites: ['em-grad-normal'] },
  'em-boundary-theorems': { label: 'Closed vs. Open Boundary Topology (Gauss & Stokes)', prerequisites: ['em-jacobian-area'] },
};

export interface FoundationConceptMeta {
  readonly teachesConcepts: readonly PedagogyConceptId[];
  readonly requiresConcepts: readonly PedagogyConceptId[];
  readonly progressiveDisclosure: boolean;
}

export const FOUNDATION_CONCEPT_META: Record<string, FoundationConceptMeta> = {
  'found-bits': {
    teachesConcepts: ['ieee-unsigned-bits'],
    requiresConcepts: [],
    progressiveDisclosure: false,
  },
  'found-fractions': {
    teachesConcepts: ['ieee-binary-fractions', 'ieee-dyadic-error'],
    requiresConcepts: ['ieee-unsigned-bits'],
    progressiveDisclosure: true,
  },
  'found-sci2': {
    teachesConcepts: ['ieee-binary-point-slide', 'ieee-implicit-one', 'ieee-exp-bias-127'],
    requiresConcepts: ['ieee-unsigned-bits', 'ieee-binary-fractions'],
    progressiveDisclosure: true,
  },
  'found-hex': {
    teachesConcepts: ['ieee-hex-nibbles'],
    requiresConcepts: ['ieee-unsigned-bits'],
    progressiveDisclosure: false,
  },
  'found-prob-chance': {
    teachesConcepts: ['prob-sample-space', 'prob-complement'],
    requiresConcepts: [],
    progressiveDisclosure: false,
  },
  'found-prob-combine': {
    teachesConcepts: ['prob-and-or', 'prob-inclusion-exclusion'],
    requiresConcepts: ['prob-sample-space'],
    progressiveDisclosure: false,
  },
  'found-la-combine': {
    teachesConcepts: ['la-vector-addition', 'la-linear-combination'],
    requiresConcepts: [],
    progressiveDisclosure: true,
  },
  'found-sns-shift': {
    teachesConcepts: ['sns-time-shift', 'sns-time-reversal'],
    requiresConcepts: [],
    progressiveDisclosure: true,
  },
  'found-mp-bitmask': {
    teachesConcepts: ['mp-bitmask-shift', 'mp-ddrc-direction'],
    requiresConcepts: ['mp-addr-bus-kib'],
    progressiveDisclosure: true,
  },
  'found-em-row-ops': {
    teachesConcepts: ['em-row-ops', 'em-rref-consistency'],
    requiresConcepts: [],
    progressiveDisclosure: true,
  },
};

export interface BridgeStepConceptMeta {
  readonly teachesConcepts: readonly PedagogyConceptId[];
  readonly requiresConcepts: readonly PedagogyConceptId[];
}

export const BRIDGE_STEP_CONCEPT_META: Record<string, readonly BridgeStepConceptMeta[]> = {
  'ieee-m1': [
    { teachesConcepts: ['ieee-normal-range'], requiresConcepts: ['ieee-unsigned-bits', 'ieee-implicit-one'] },
    { teachesConcepts: ['ieee-general-bias'], requiresConcepts: ['ieee-normal-range'] },
    { teachesConcepts: ['ieee-max-finite'], requiresConcepts: ['ieee-general-bias', 'ieee-binary-fractions'] },
  ],
  'ieee-m2': [
    { teachesConcepts: ['ieee-hex-field-slice'], requiresConcepts: ['ieee-hex-nibbles', 'ieee-exp-bias-127'] },
  ],
  'ieee-m5': [
    { teachesConcepts: ['ieee-nan-payloads'], requiresConcepts: ['ieee-normal-range'] },
    { teachesConcepts: ['ieee-total-order'], requiresConcepts: ['ieee-nan-payloads'] },
  ],
  'ieee-m6': [
    { teachesConcepts: ['ieee-fma-single-round'], requiresConcepts: ['ieee-binary-fractions'] },
    { teachesConcepts: ['ieee-rem-scale-pmin'], requiresConcepts: ['ieee-fma-single-round'] },
  ],
  'ieee-m7': [
    { teachesConcepts: ['ieee-sticky-flags'], requiresConcepts: ['ieee-fma-single-round'] },
    { teachesConcepts: ['ieee-underflow-ftz'], requiresConcepts: ['ieee-sticky-flags'] },
  ],
  'ieee-m8': [
    { teachesConcepts: ['ieee-decimal-cohorts'], requiresConcepts: ['ieee-unsigned-bits'] },
    { teachesConcepts: ['ieee-dpd-quantize'], requiresConcepts: ['ieee-decimal-cohorts'] },
  ],
  'ieee-m9': [
    { teachesConcepts: ['ieee-min-max-nan'], requiresConcepts: ['ieee-total-order'] },
    { teachesConcepts: ['ieee-pow-trig-pi'], requiresConcepts: ['ieee-min-max-nan'] },
  ],
  'ieee-m10': [
    { teachesConcepts: ['ieee-eval-nonassoc'], requiresConcepts: ['ieee-fma-single-round'] },
    { teachesConcepts: ['ieee-repro-flags'], requiresConcepts: ['ieee-sticky-flags'] },
  ],
  'prob-m1': [
    { teachesConcepts: ['prob-cond-shrink'], requiresConcepts: ['prob-and-or'] },
    { teachesConcepts: ['prob-bayes-base-rate'], requiresConcepts: ['prob-cond-shrink'] },
  ],
  'prob-m2': [
    { teachesConcepts: ['prob-random-variable'], requiresConcepts: ['prob-sample-space'] },
    { teachesConcepts: ['prob-pmf-cdf'], requiresConcepts: ['prob-random-variable'] },
  ],
  'prob-m3': [
    { teachesConcepts: ['prob-discrete-families'], requiresConcepts: ['prob-pmf-cdf'] },
    { teachesConcepts: ['prob-binom-poisson-limit'], requiresConcepts: ['prob-discrete-families'] },
  ],
  'prob-m4': [
    { teachesConcepts: ['prob-pdf-area'], requiresConcepts: ['prob-pmf-cdf'] },
  ],
  'prob-m5': [
    { teachesConcepts: ['prob-joint-pdf-volume'], requiresConcepts: ['prob-pdf-area'] },
    { teachesConcepts: ['prob-marginal-limits'], requiresConcepts: ['prob-joint-pdf-volume'] },
  ],
  'prob-m6': [
    { teachesConcepts: ['prob-cov-corr'], requiresConcepts: ['prob-joint-pdf-volume'] },
    { teachesConcepts: ['prob-uncorr-vs-indep'], requiresConcepts: ['prob-cov-corr'] },
  ],
  'prob-m8': [
    { teachesConcepts: ['prob-cov-matrix'], requiresConcepts: ['prob-joint-pdf-volume'] },
  ],
  'prob-m10': [
    { teachesConcepts: ['prob-markov-matrix'], requiresConcepts: ['prob-sample-space'] },
    { teachesConcepts: ['prob-markov-steady'], requiresConcepts: ['prob-markov-matrix'] },
  ],
  'la-m4': [
    { teachesConcepts: ['la-matrix-col-blend'], requiresConcepts: ['la-linear-combination'] },
  ],
  'la-m7': [
    { teachesConcepts: ['la-ls-orthogonality'], requiresConcepts: ['la-matrix-col-blend'] },
  ],
  'la-m10': [
    { teachesConcepts: ['la-hard-constraint'], requiresConcepts: ['la-ls-orthogonality'] },
    { teachesConcepts: ['la-kkt-block'], requiresConcepts: ['la-hard-constraint'] },
  ],
  'sns-m1': [
    { teachesConcepts: ['sns-even-odd-cosh'], requiresConcepts: ['sns-time-reversal'] },
  ],
  'sns-m3': [
    { teachesConcepts: ['sns-delay-operator-pole'], requiresConcepts: ['sns-time-shift'] },
  ],
  'sns-m5': [
    { teachesConcepts: ['sns-z-plane'], requiresConcepts: ['sns-delay-operator-pole'] },
    { teachesConcepts: ['sns-z-roc-stability'], requiresConcepts: ['sns-z-plane'] },
  ],
  'sns-m7': [
    { teachesConcepts: ['sns-laplace-s-plane'], requiresConcepts: [] },
    { teachesConcepts: ['sns-laplace-roc'], requiresConcepts: ['sns-laplace-s-plane'] },
  ],
  'sns-m11': [
    { teachesConcepts: ['sns-fourier-2x2-map'], requiresConcepts: [] },
    { teachesConcepts: ['sns-dft-zero-pad'], requiresConcepts: ['sns-fourier-2x2-map'] },
  ],
  'mp-m1': [
    { teachesConcepts: ['mp-addr-bus-kib'], requiresConcepts: [] },
    { teachesConcepts: ['mp-clock-rt-deadlines'], requiresConcepts: ['mp-addr-bus-kib'] },
  ],
  'mp-m3': [
    { teachesConcepts: ['mp-gpio-power-driver'], requiresConcepts: ['mp-ddrc-direction'] },
  ],
  'mp-m4': [
    { teachesConcepts: ['mp-adc-quant-flash'], requiresConcepts: ['mp-addr-bus-kib'] },
    { teachesConcepts: ['mp-dac-vout'], requiresConcepts: ['mp-adc-quant-flash'] },
  ],
  'mp-m5': [
    { teachesConcepts: ['mp-timer-pwm-duty'], requiresConcepts: ['mp-clock-rt-deadlines'] },
    { teachesConcepts: ['mp-quad-encoder-4x'], requiresConcepts: ['mp-timer-pwm-duty'] },
  ],
  'mp-m7': [
    { teachesConcepts: ['mp-zinv-xprev'], requiresConcepts: ['mp-clock-rt-deadlines'] },
    { teachesConcepts: ['mp-bilinear-alpha'], requiresConcepts: ['mp-zinv-xprev'] },
    { teachesConcepts: ['mp-c-diff-eq'], requiresConcepts: ['mp-bilinear-alpha'] },
  ],
  'mp-m8': [
    { teachesConcepts: ['mp-rtos-utilization'], requiresConcepts: ['mp-clock-rt-deadlines'] },
    { teachesConcepts: ['mp-rtos-rms-mutex'], requiresConcepts: ['mp-rtos-utilization'] },
  ],
  'mp-m9': [
    { teachesConcepts: ['mp-ulp-sleep-budget'], requiresConcepts: ['mp-rtos-rms-mutex'] },
    { teachesConcepts: ['mp-wireless-isr-queue'], requiresConcepts: ['mp-ulp-sleep-budget'] },
  ],
  'em-m3': [
    { teachesConcepts: ['em-subspace-axioms'], requiresConcepts: ['em-rref-consistency'] },
  ],
  'em-m5': [
    { teachesConcepts: ['em-weighted-rhkd'], requiresConcepts: ['em-subspace-axioms'] },
    { teachesConcepts: ['em-linear-map-basis'], requiresConcepts: ['em-subspace-axioms'] },
  ],
  'em-m6': [
    { teachesConcepts: ['em-eigen-geometry'], requiresConcepts: ['em-linear-map-basis'] },
  ],
  'em-m7': [
    { teachesConcepts: ['em-grad-normal'], requiresConcepts: [] },
  ],
  'em-m9': [
    { teachesConcepts: ['em-jacobian-area'], requiresConcepts: ['em-grad-normal'] },
  ],
  'em-m12': [
    { teachesConcepts: ['em-boundary-theorems'], requiresConcepts: ['em-jacobian-area'] },
  ],
};
