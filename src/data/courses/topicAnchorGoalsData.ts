export interface TopicAnchorGoal {
  readonly target: string;
  readonly summary: string;
}

/**
 * Complete 76/76 Continuity & Running Anchor Goals across all 7 courses
 * (62 Math/Engineering topics + 14 Rust lessons).
 *
 * - Every Topic 1 entry (and ieee-m2) keeps its established mission statement.
 * - Every subsequent Topic 2..N opens with a concrete target artifact and a
 *   1-sentence "Building on Topic N−1…" continuity thread.
 */
export const TOPIC_ANCHOR_GOALS: Readonly<Record<string, TopicAnchorGoal>> = {
  // ── IEEE 754 (10) ──────────────────────────────────────────────────────────
  'ieee-m1': {
    target: 'Store −6.5 With Switches',
    summary:
      'Mission: store a negative decimal like −6.5 using only ON/OFF switches — and see how big a number can fit.',
  },
  'ieee-m2': {
    target: '0x3DCCCCCD (0.1)',
    summary:
      'Mission: read 32-bit floats in compact hexadecimal and see why decimal 0.1 rounds in binary.',
  },
  'ieee-m3': {
    target: 'E = 0 Subnormal & 2⁻¹⁴⁹',
    summary:
      'Building on Topic 2’s exponent slots, drop the hidden leading 1 inside slot 0 to step smoothly to 2⁻¹⁴⁹ and measure how ULP doubles every octave.',
  },
  'ieee-m4': {
    target: '2.5 → 2 & 0x7FC00000',
    summary:
      'Building on Topic 3’s finite neighbor gaps, snap unrepresentable values fairly with Ties-to-Even while reserving ±∞, qNaN, and −0.',
  },
  'ieee-m5': {
    target: 'totalOrder & −0 vs +0',
    summary:
      'Building on Topic 4’s special bit patterns, compare signaling vs quiet NaNs, signed zeros under division, and place every pattern on one strict line.',
  },
  'ieee-m6': {
    target: 'fma(1+2⁻²³, 1−2⁻²³, −1)',
    summary:
      'Building on Topic 5’s exact rounding and ordering rules, keep full product precision in a single FMA round and center leftovers with IEEE remainder.',
  },
  'ieee-m7': {
    target: '5-Bit Status Flags',
    summary:
      'Building on Topic 6’s operations, track invalid, divide-by-zero, overflow, underflow, and inexact alerts as sticky status bits without crashing.',
  },
  'ieee-m8': {
    target: '1.20 vs 1.2 (DPD 10-bit)',
    summary:
      'Building on Topic 7’s flag discipline, preserve financial trailing zeros in decimal cohorts and pack three base-10 digits cleanly into 10 bits.',
  },
  'ieee-m9': {
    target: 'minimumNumber & sinPi(2)',
    summary:
      'Building on Topic 8’s format guarantees, apply 2019 helpers that choose numbers over quiet NaNs and eliminate π rounding error at exact turns.',
  },
  'ieee-m10': {
    target: '(a+b)+c ≠ a+(b+c)',
    summary:
      'Building on Topic 9’s operation contracts, spot compiler shortcuts that silently change float bits and check which 4 status flags stay reproducible.',
  },

  // ── Probability (10) ───────────────────────────────────────────────────────
  'prob-m1': {
    target: '100-Person Rare Test (1%)',
    summary:
      'Mission: trace 100 people through a 1% rare disease test to see why a positive alert is still mostly false alarms.',
  },
  'prob-m2': {
    target: 'PMF → E[X] & Var(X)',
    summary:
      'Building on Topic 1’s outcome counting, turn ordered/unordered trials into discrete probability bars, cumulative staircases, and spread.',
  },
  'prob-m3': {
    target: 'Binomial(n, p) → Poisson(λ)',
    summary:
      'Building on Topic 2’s discrete PMF tools, match stories to Binomial, Geometric, Pascal, and Poisson families and spot the rare-event limit.',
  },
  'prob-m4': {
    target: 'Exp(λ) & N(μ, σ²)',
    summary:
      'Building on Topic 3’s arrival counts, shift from discrete bars to smooth PDF area, memoryless Exponential waits, Erlang duality, and Gaussians.',
  },
  'prob-m5': {
    target: 'Joint Grid f(x, y) & Marginals',
    summary:
      'Building on Topic 4’s single-variable area, slice two variables together on a joint region to extract edge marginals and conditional slices.',
  },
  'prob-m6': {
    target: 'Z = (X−μ)/σ & Cov(X, Y)',
    summary:
      'Building on Topic 5’s joint distributions, score straight-line co-movement with covariance/correlation and link ρ = 0 to independence on joint bells.',
  },
  'prob-m7': {
    target: 'E[E[Y|X]] & MGF Sums',
    summary:
      'Building on Topic 6’s expectations and Gaussian pairs, handle nonlinear transforms, two-layer conditional averages, and closed-family sums.',
  },
  'prob-m8': {
    target: 'C_X & a = C_{XX}⁻¹ c_{XY}',
    summary:
      'Building on Topic 7’s derived sums, pack variances and cross-covariances into one symmetric matrix to price shared drift and build LMMSE predictors.',
  },
  'prob-m9': {
    target: 'SE = σ/√n (n = 100 CLT)',
    summary:
      'Building on Topic 8’s variance scaling, watch sample averages tighten by 1/√n, bound tails with Chebyshev, and converge to a bell curve.',
  },
  'prob-m10': {
    target: '2-State Weather Chain Pⁿ',
    summary:
      'Building on Topic 9’s long-run sequences, step forward with row-stochastic transition matrices when only the current state predicts the next.',
  },

  // ── Signals & Systems (11) ─────────────────────────────────────────────────
  'sns-m1': {
    target: 'Reshape One Pulse Wave',
    summary:
      'Mission: delay, speed up, and grow one pulse wave step by step without mixing up timing and height.',
  },
  'sns-m2': {
    target: 'LTI & Causal Tests',
    summary:
      'Building on Topic 1’s signal transformations, test whether systems stay linear, time-invariant, causal, and memoryless before picking transform tools.',
  },
  'sns-m3': {
    target: 'y[n] = a·y[n−1] + x[n]',
    summary:
      'Building on Topic 2’s system rules, write discrete-time difference equations using delay operators and trace impulse responses step by step.',
  },
  'sns-m4': {
    target: 'Pole |p| < 1 Decay Mode',
    summary:
      'Building on Topic 3’s delay operators, locate feedback poles to predict whether natural modes shrink smoothly, ring, or blow up.',
  },
  'sns-m5': {
    target: 'X(z) & Unit-Circle ROC',
    summary:
      'Building on Topic 4’s discrete poles, map sequences into the z-plane and read the Region of Convergence to judge causality and stability.',
  },
  'sns-m6': {
    target: 'f_s ≥ 2 f_max & PCM Bits',
    summary:
      'Building on Topic 5’s discrete representations, sample continuous waves above the Nyquist rate and quantize each reading into binary PCM levels.',
  },
  'sns-m7': {
    target: 'H(s) & Left-Half s-Plane',
    summary:
      'Building on Topic 6’s continuous-to-discrete bridge, move differential equations into the s-plane to solve modes and check stability via ROC.',
  },
  'sns-m8': {
    target: 'y = x * h Flip-and-Slide',
    summary:
      'Building on Topic 7’s transfer functions, compute system outputs directly in time by flipping, sliding, and accumulating impulse responses.',
  },
  'sns-m9': {
    target: 'RC Filter & Gibbs Ripples',
    summary:
      'Building on Topic 8’s linear responses, break periodic waves into harmonic sines and watch an RC filter trim high-frequency edges.',
  },
  'sns-m10': {
    target: 'Rect(t) ↔ sinc(f)',
    summary:
      'Building on Topic 9’s periodic harmonics, stretch the period to infinity to analyze aperiodic pulses across a continuous frequency spectrum.',
  },
  'sns-m11': {
    target: 'N-Point DFT & FFT Bins',
    summary:
      'Building on Topic 10’s continuous Fourier spectrum, discretize and window frequency bins so computers compute real spectra fast with the FFT.',
  },

  // ── Linear Algebra (10) ────────────────────────────────────────────────────
  'la-m1': {
    target: 'Two 2D Arrows',
    summary:
      'Mission: stretch, combine, and compare two 2D arrows until one alignment score tells you their angle.',
  },
  'la-m2': {
    target: 'f̂(x) = f(a) + ∇f(a)ᵀ(x−a)',
    summary:
      'Building on Topic 1’s inner products, turn linear combinations into flat tangent approximations and simple straight-line predictors.',
  },
  'la-m3': {
    target: '‖x‖₂, RMS & cos θ',
    summary:
      'Building on Topic 2’s affine comparisons, measure vector length, root-mean-square error, Chebyshev bounds, and correlation angles.',
  },
  'la-m4': {
    target: 'Ax: Incidence & Toeplitz',
    summary:
      'Building on Topic 3’s vector norms, stack vectors into matrices to express graph differences, energy, and sliding convolution in one multiply.',
  },
  'la-m5': {
    target: 'Jacobian J_f & Stoichiometry',
    summary:
      'Building on Topic 4’s matrix templates, interpret matrix rows and columns as sensitivities, elasticities, and balanced linear equations.',
  },
  'la-m6': {
    target: 'x_{t+1} = A x_t (SIRD)',
    summary:
      'Building on Topic 5’s linear maps, apply the same transition matrix repeatedly to forecast Leslie populations and epidemic waves.',
  },
  'la-m7': {
    target: 'Ax ≈ b via QR',
    summary:
      'Building on Topic 6’s overdetermined models, find the closest solution using normal equations, orthogonal QR factors, and the pseudo-inverse.',
  },
  'la-m8': {
    target: 'Train/Test CV Error',
    summary:
      'Building on Topic 7’s least-squares solver, fit curves to real data, guard against overfitting with cross-validation, and draw classifiers.',
  },
  'la-m9': {
    target: 'min ‖Ax−b‖² + λ‖x‖²',
    summary:
      'Building on Topic 8’s fitted models, balance competing objectives along a Pareto curve and tame wild weights with ridge regularization.',
  },
  'la-m10': {
    target: 'KKT & Least-Norm x̂',
    summary:
      'Building on Topic 9’s multi-objective trade-offs, enforce hard equality constraints exactly using Lagrange multipliers and KKT block systems.',
  },

  // ── Engineering Math (12) ──────────────────────────────────────────────────
  'em-m1': {
    target: 'Two Linked Equations',
    summary:
      'Mission: simplify two linked equations with three legal row moves until both unknown values pop right out.',
  },
  'em-m2': {
    target: 'det(A), adj(A) & Cramer',
    summary:
      'Building on Topic 1’s row pivots, compute determinants to test invertibility, measure volume scaling, and solve small systems directly.',
  },
  'em-m3': {
    target: 'rank(A) & Independence',
    summary:
      'Building on Topic 2’s nonzero determinants, test when columns truly span a fresh direction and measure a matrix’s independent rank.',
  },
  'em-m4': {
    target: 'dim(col) + dim(null) = n',
    summary:
      'Building on Topic 3’s rank count, identify basis vectors, describe free-variable nullspaces, and verify the Rank-Nullity conservation rule.',
  },
  'em-m5': {
    target: '⟨u, v⟩_W & RHKD Map',
    summary:
      'Building on Topic 4’s basis coordinates, measure angles and projections inside weighted inner product spaces and general linear maps.',
  },
  'em-m6': {
    target: 'Av = λv & P D P⁻¹',
    summary:
      'Building on Topic 5’s linear transformations, find invariant eigenvector directions that turn matrix powers into simple scalar diagonal scaling.',
  },
  'em-m7': {
    target: '∇f · û & Arc Length',
    summary:
      'Building on Topic 6’s geometric directions, switch to curved parametric paths, compute arc length, and point straight uphill with the gradient.',
  },
  'em-m8': {
    target: 'div F, curl F & ∇φ',
    summary:
      'Building on Topic 7’s gradient field, measure whether a 3D vector field spreads out (divergence), swirls (curl), or hides a scalar potential.',
  },
  'em-m9': {
    target: '∬ r dr dθ & ∭ ρ² sin φ',
    summary:
      'Building on Topic 8’s 3D fields, integrate across curved regions by rewriting bounds and Jacobian area/volume factors in polar or spherical coords.',
  },
  'em-m10': {
    target: '∮ F · dr = ∬ (∂Q/∂x − ∂P/∂y)',
    summary:
      'Building on Topic 9’s 2D area integrals, link work along a boundary loop directly to interior curl via path independence and Green’s Theorem.',
  },
  'em-m11': {
    target: '∬_S F · n dS (3D Flux)',
    summary:
      'Building on Topic 10’s 2D line work, tilt up into 3D to construct surface normals, tangent planes, and outward fluid flux across shells.',
  },
  'em-m12': {
    target: 'Gauss ∭ div F vs Stokes ∬ curl F',
    summary:
      'Building on Topic 11’s surface flux, trade closed shells for interior divergence and open caps for boundary circulation to pick the fastest theorem.',
  },

  // ── Microprocessors (9) ────────────────────────────────────────────────────
  'mp-m1': {
    target: 'One Tiny Controller Chip',
    summary:
      'Mission: see how one tiny chip packs working memory, saved memory, and strict timing deadlines into a loop that never stops.',
  },
  'mp-m2': {
    target: 'GPIO_OUT |= (1 << 5)',
    summary:
      'Building on Topic 1’s memory-mapped peripherals, flip single hardware pins cleanly using bitwise set, clear, and toggle masks.',
  },
  'mp-m3': {
    target: 'LED R, BJT Relay & H-Bridge',
    summary:
      'Building on Topic 2’s GPIO logic levels, drive high-current LEDs, inductive relays, and reversing DC motors safely without burning chip pins.',
  },
  'mp-m4': {
    target: '12-Bit ADC (3.3 V / 4096)',
    summary:
      'Building on Topic 3’s discrete I/O drivers, bridge real analog sensor voltages into binary codes using SAR/Flash ADCs and conditioning.',
  },
  'mp-m5': {
    target: '1 kHz Timer ISR',
    summary:
      'Building on Topic 4’s continuous sampling, pace exact deadlines with hardware prescalers, interrupt handlers, and quadrature pulse counters.',
  },
  'mp-m6': {
    target: 'UART 8N1, SPI & I²C Frame',
    summary:
      'Building on Topic 5’s timed pulses, wire serial links between chips by comparing framing overhead, baud throughput, and bus addressing.',
  },
  'mp-m7': {
    target: 'Bilinear Filter & Debounce FSM',
    summary:
      'Building on Topic 6’s incoming data streams, smooth noisy readings digitally and organize reactive control logic into clean finite state machines.',
  },
  'mp-m8': {
    target: 'FreeRTOS Tasks & Mutex',
    summary:
      'Building on Topic 7’s state machines, split competing deadlines into prioritized RTOS tasks protected with non-blocking delays and mutexes.',
  },
  'mp-m9': {
    target: 'BLE / Wi-Fi HTTP & ULP Sleep',
    summary:
      'Building on Topic 8’s scheduled firmware, connect the ESP32 node over wireless protocols while stretching battery life with deep-sleep coprocessors.',
  },

  // ── Rust (14) ──────────────────────────────────────────────────────────────
  'rust-1': {
    target: 'Safe Counter & Flag',
    summary:
      'Mission: build a locked value, an editable counter, and a yes-or-no flag that the Rust compiler accepts cleanly.',
  },
  'rust-2': {
    target: 'u8 (0..255) vs i8 (−128..127)',
    summary:
      'Building on Lesson 1’s typed bindings, pick exact bit widths and signedness so integers never overflow or waste space silently.',
  },
  'rust-3': {
    target: "char '🦀' (4 Bytes U+1F980)",
    summary:
      'Building on Lesson 2’s fixed integer widths, store every Unicode letter or emoji inside one uniform 4-byte scalar box.',
  },
  'rust-4': {
    target: '(i32, char, bool) & ()',
    summary:
      'Building on Lesson 3’s scalar primitives, bundle mixed types into numbered tuple slots and return the empty unit () when nothing comes back.',
  },
  'rust-5': {
    target: '[i32; 4] & Bounds Check',
    summary:
      'Building on Lesson 4’s mixed tuples, pack identical types side by side in fixed arrays where Rust guards every index from walking past N − 1.',
  },
  'rust-6': {
    target: '300_i32 as u8 → 44',
    summary:
      'Building on Lesson 5’s strict slot types, convert explicitly with as to trace lossless widening versus low-byte truncation.',
  },
  'rust-7': {
    target: '(1 < 2) && (2 < 3)',
    summary:
      'Building on Lesson 6’s matching types, ask strict ordered comparisons that always take identical types and emit one bool flag.',
  },
  'rust-8': {
    target: 'false && check() Short-Circuit',
    summary:
      'Building on Lesson 7’s boolean outputs, combine flags safely with short-circuit gates and separate them from lane-by-lane bit operators.',
  },
  'rust-9': {
    target: '0xA5 & 0.1₂ Repeating Tail',
    summary:
      'Building on Lesson 8’s bit-lane thinking, group four bits into one hex nibble and flip fractional switches to see why 0.1 repeats in binary.',
  },
  'rust-10': {
    target: 'x.to_bits() >> 23 & 0xFF',
    summary:
      'Building on Lesson 9’s raw binary layout, peek inside untouched float bits with .to_bits(), shift fields down, and isolate them using masks.',
  },
  'rust-11': {
    target: 'Exact Real → Datum → Bits',
    summary:
      'Building on Lesson 10’s raw bit view, separate ideal math values from rounded floats and see why spacing stretches at larger scales.',
  },
  'rust-12': {
    target: '0x40C0_0000 → +6.0_f32',
    summary:
      'Building on Lesson 11’s quantum gaps, decode every sign, biased exponent, and trailing fraction field inside a 32-bit float in Rust.',
  },
  'rust-13': {
    target: 'E = 0 Subnormal & −0.0 == 0.0',
    summary:
      'Building on Lesson 12’s three-field layout, handle gradual underflow with leading 0. and inspect why signed zeros share == yet differ in bit 31.',
  },
  'rust-14': {
    target: 'x.is_nan() & Decimal64',
    summary:
      'Building on Lesson 13’s edge encodings, detect ±Inf and NaN safely without == traps and switch to exact decimals for financial cents.',
  },
};
