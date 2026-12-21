import type { ModuleBridgeSpec } from './moduleBridgeRegistry.ts';

/**
 * Atomic-stepper bridges for previously unbridged course cliffs:
 * ieee-m1, mp-m1, sns-m5, sns-m7, la-m10, prob-m5, and prob-m10.
 */
export const EXTRA_MODULE_BRIDGE_SPECS: readonly ModuleBridgeSpec[] = [
  {
    chapterId: 'bridge',
    moduleId: 'ieee-m1',
    label: 'Normal Format & Bias Bridge',
    shortLabel: 'Bias Bridge',
    headline: 'Why IEEE 754 Reserves Exponents & Picks a Centered Bias',
    subtitle:
      'Build the three core rules of every IEEE 754 binary format from zero prior knowledge before practicing.',
    fromPrior:
      'An unsigned w-bit integer holds values from 0 up to 2^w − 1 (e.g., 5 bits hold 0..31; 8 bits hold 0..255).',
    toNewIdea:
      'IEEE 754 reserves E = 0 and E = 2^w − 1, centers signed exponents with bias B = 2^(w−1) − 1, and reaches max normal finite value (2 − 2^(−t)) × 2^(e_max).',
    steps: [
      {
        title: 'What "Normal" Means (Reserved Exponent Codes)',
        fromPrior:
          'An unsigned w-bit integer holds values from 0 up to 2^w − 1 (e.g., 5 bits hold 0..31; 8 bits hold 0..255).',
        toNewIdea:
          'IEEE 754 reserves the two extremes: E = 0 (zeros & tiny subnormals) and E = 2^w − 1 (±∞ & NaN). Every exponent strictly in between (1 ≤ E ≤ 2^w − 2) is a normal number, which always has an implicit hidden leading 1. (1 + f in [1, 2)).',
      },
      {
        title: 'Where the Bias B = 2^(w−1) − 1 Comes From',
        fromPrior:
          'Exponents need to be both negative (tiny fractions like 2^(−10)) and positive (huge numbers like 2^(+10)), yet stored as a single unsigned integer E = e + B.',
        toNewIdea:
          'Center zero right in the middle of the w-bit unsigned range: half of 2^w minus 1, giving B = 2^(w−1) − 1. That automatically fixes the bias for every IEEE 754 binary format — and the largest normal exponent is e_max = (2^w − 2) − B = B.',
        anchorTable: {
          title: 'IEEE 754 Binary Formats — How w Sets the Bias',
          headers: ['Format', 'Exponent bits (w)', 'Bias B = 2^(w−1) − 1', 'Normal e range'],
          rows: [
            ['binary16 (half)', 'w = 5', '2⁴ − 1 = 15', '−14 to +15'],
            ['binary32 (float)', 'w = 8', '2⁷ − 1 = 127', '−126 to +127'],
            ['binary64 (double)', 'w = 11', '2¹⁰ − 1 = 1023', '−1022 to +1023'],
          ],
        },
        quickCheck: {
          prompt:
            'Using B = 2^(w−1) − 1, what is the exponent bias for binary16 (w = 5 exponent bits)?',
          choices: [
            '15 (because 2^4 − 1 = 16 − 1 = 15)',
            '16 (2^4)',
            '31 (2^5 − 1)',
          ],
          correctIndex: 0,
          ahaText:
            'Spot on! Half of 2⁵ = 32 is 16, minus 1 gives B = 15 — the exact same rule gives 127 for float32 (w=8) and 1023 for float64 (w=11).',
        },
      },
      {
        title: 'Maximum Normal Finite Value (2 − 2^(−t)) × 2^(e_max)',
        fromPrior:
          'A normal number has hidden leading 1. plus t trailing fraction bits (1/2 + 1/4 + ... + 1/2^t).',
        toNewIdea:
          'Turning ALL t fraction bits to 1 stops just one tiny step (2^(−t)) shy of 2, so max significand = 2 − 2^(−t). Pairing it with the largest normal exponent e_max = B gives the max finite value: (2 − 2^(−t)) × 2^(e_max).',
        quickCheck: {
          prompt:
            'If a format has t = 10 fraction bits and all 10 bits are 1, what is its normal significand (1 + f)?',
          choices: [
            '2 − 2^(−10) (= 2047 / 1024)',
            '1 − 2^(−10) (= 1023 / 1024)',
            '2.0 exactly',
          ],
          correctIndex: 0,
          ahaText:
            'Exactly! Adding 1/2 + 1/4 + ... + 1/1024 to the hidden leading 1 lands just 1/1024 below 2, so (1 + f) = 2 − 2^(−10).',
        },
      },
    ],
    quickCheck: {
      prompt:
        'Using B = 2^(w−1) − 1, what is the exponent bias for binary16 (w = 5 exponent bits)?',
      choices: [
        '15 (because 2^4 − 1 = 16 − 1 = 15)',
        '16 (2^4)',
        '31 (2^5 − 1)',
      ],
      correctIndex: 0,
      ahaText:
        'Spot on! Half of 2⁵ = 32 is 16, minus 1 gives B = 15 — the exact same rule gives 127 for float32 (w=8) and 1023 for float64 (w=11).',
    },
  },
  {
    chapterId: 'bridge',
    moduleId: 'mp-m1',
    label: 'Bus & Clock Warm-Up',
    shortLabel: 'MCU Warm-Up',
    headline: 'How Address Wires Count Memory & Clocks Measure Deadlines',
    subtitle: 'Two 30-second hardware ideas before sizing microcontroller buses and real-time deadlines.',
    fromPrior: 'Every digital wire carries 1 bit (0 or 1), so k wires have 2^k combinations.',
    toNewIdea: 'A k-bit address bus reaches 2^k unique bytes (divide by 1024 = 2^10 for KiB), and a clock of f_clk Hz ticks every T_clk = 1/f_clk seconds.',
    steps: [
      {
        title: 'Address Lines → Memory Capacity',
        fromPrior: '1 wire has 2 states (0 or 1); 2 wires have 4 states; each added wire doubles the count.',
        toNewIdea: 'A k-bit byte-addressable bus reaches 2^k unique byte addresses. Since 1 KiB = 1024 = 2^10 bytes, capacity in KiB is simply 2^(k − 10).',
      },
      {
        title: 'Clock Period & Real-Time Deadlines',
        fromPrior: 'A microcontroller executes instructions in sync with a crystal clock running at frequency f_clk (Hz).',
        toNewIdea: 'One clock tick lasts T_clk = 1/f_clk. Hard real-time systems (airbags, ABS) fail completely if a deadline is missed; Soft real-time (audio/video) merely degrades.',
        quickCheck: {
          prompt: 'How many KiB (1 KiB = 1024 bytes) can a 14-bit byte-addressable bus reach?',
          choices: ['16 KiB (2^(14−10) = 2^4)', '14 KiB', '28 KiB'],
          correctIndex: 0,
          ahaText: 'Exactly! 2^14 bytes ÷ 2^10 = 2^4 = 16 KiB — every extra address wire doubles memory capacity.',
        },
      },
    ],
    quickCheck: {
      prompt: 'How many KiB (1 KiB = 1024 bytes) can a 14-bit byte-addressable bus reach?',
      choices: ['16 KiB (2^(14−10) = 2^4)', '14 KiB', '28 KiB'],
      correctIndex: 0,
      ahaText: 'Exactly! 2^14 bytes ÷ 2^10 = 2^4 = 16 KiB — every extra address wire doubles memory capacity.',
    },
  },
  {
    chapterId: 'bridge',
    moduleId: 'sns-m5',
    label: 'ℛ → Complex z-Plane Bridge',
    shortLabel: 'z-Plane Bridge',
    headline: 'Mapping Digital Filter Stability on a 2D Plane (The Z-Transform)',
    subtitle: 'To tell at a glance whether any digital filter stays stable or blows up, we replace the delay operator ℛ with complex z⁻¹ and plot its poles on a 2D circle in 2 short steps.',
    fromPrior: 'Topic 3: H(ℛ) = 1/(1 − p₀ℛ) with delay ℛ{x[n]} = x[n−1] and decay when |p₀| < 1.',
    toNewIdea: 'Replacing ℛ with z⁻¹ maps poles onto the complex z-plane, where the ROC tells you which values of |z| make Σ x[n]z^(−n) converge.',
    steps: [
      {
        title: 'Delay ℛ Becomes z⁻¹ on the Complex Plane',
        fromPrior: 'Topic 3 used ℛ for a 1-sample delay: y[n−1] = ℛ·y[n].',
        toNewIdea: 'The Z-transform simply sets ℛ = z⁻¹ where z = r·e^(jΩ) is a complex number. The circle |z| = 1 is the unit circle where pure sinusoids live.',
      },
      {
        title: 'Region of Convergence (ROC) & Stability',
        fromPrior: 'A geometric sum Σ (p₀/z)^n converges only when the ratio magnitude is strictly < 1.',
        toNewIdea: 'Causal right-sided signals converge OUTSIDE the outermost pole (|z| > |p_max|). A causal DT system is BIBO stable iff its ROC contains the unit circle (all |p_k| < 1).',
        quickCheck: {
          prompt: 'A causal DT system has a single pole at z = 0.6. What is its ROC and is it BIBO stable?',
          choices: [
            '|z| > 0.6 — includes |z| = 1, so BIBO stable',
            '|z| < 0.6 — unstable',
            '|z| > 1.6 — unstable',
          ],
          correctIndex: 0,
          ahaText: 'Spot on! Causal ROC extends outward from the pole (|z| > 0.6), which covers the unit circle |z| = 1.',
        },
      },
    ],
    quickCheck: {
      prompt: 'A causal DT system has a single pole at z = 0.6. What is its ROC and is it BIBO stable?',
      choices: [
        '|z| > 0.6 — includes |z| = 1, so BIBO stable',
        '|z| < 0.6 — unstable',
        '|z| > 1.6 — unstable',
      ],
      correctIndex: 0,
      ahaText: 'Spot on! Causal ROC extends outward from the pole (|z| > 0.6), which covers the unit circle |z| = 1.',
    },
  },
  {
    chapterId: 'bridge',
    moduleId: 'sns-m7',
    label: 's = σ + jω Bridge',
    shortLabel: 'Laplace Bridge',
    headline: 'Tracking Both Decay and Oscillation at Once (The Laplace Transform)',
    subtitle: 'Real circuits and springs both vibrate and fade out over time. See how complex frequency s = σ + jω tracks both behaviors at once in 2 short steps.',
    fromPrior: 'Pure sinusoids oscillate at frequency jω without growing or decaying.',
    toNewIdea: 'Laplace uses s = σ + jω so e^(st) = e^(σt)·e^(jωt) captures BOTH exponential damping (σ) and oscillation (ω), with causal stability requiring all poles in the left half-plane (Re(p) < 0).',
    steps: [
      {
        title: 'Splitting s = σ + jω Into Decay + Oscillation',
        fromPrior: 'In continuous time, e^(jωt) oscillates forever at constant amplitude 1.',
        toNewIdea: 'Adding a real part σ gives e^((σ+jω)t) = e^(σt)·e^(jωt). Negative σ decays to 0; positive σ blows up!',
      },
      {
        title: 'Right-Half-Plane ROC & LHP Stability',
        fromPrior: 'In discrete time, causal ROC was outside the outermost pole circle |z| > |p|.',
        toNewIdea: 'In continuous time, causal ROC is a vertical half-plane to the RIGHT of the rightmost pole: Re(s) > Re(p_max). It includes the jω-axis (BIBO stable) iff every pole has Re(p_k) < 0.',
        quickCheck: {
          prompt: 'A causal continuous-time system has poles at s = −3 and s = −1. Where is its ROC?',
          choices: [
            'Re(s) > −1 (includes the jω-axis, so BIBO stable)',
            'Re(s) < −3 (unstable)',
            '−3 < Re(s) < −1 (two-sided)',
          ],
          correctIndex: 0,
          ahaText: 'Yes! Rightmost pole is −1, so causal ROC is Re(s) > −1, which includes Re(s) = 0 (the jω-axis).',
        },
      },
    ],
    quickCheck: {
      prompt: 'A causal continuous-time system has poles at s = −3 and s = −1. Where is its ROC?',
      choices: [
        'Re(s) > −1 (includes the jω-axis, so BIBO stable)',
        'Re(s) < −3 (unstable)',
        '−3 < Re(s) < −1 (two-sided)',
      ],
      correctIndex: 0,
      ahaText: 'Yes! Rightmost pole is −1, so causal ROC is Re(s) > −1, which includes Re(s) = 0 (the jω-axis).',
    },
  },
  {
    chapterId: 'bridge',
    moduleId: 'la-m10',
    label: 'Ridge → KKT Bridge',
    shortLabel: 'KKT Bridge',
    headline: 'Finding the Best Fit When Some Rules Cannot Be Broken',
    subtitle: 'Sometimes a budget or portfolio weight must sum to 100% exactly — a soft penalty is not enough. Bridge Ridge regression to exact equality constraints (KKT) in 2 calm steps.',
    fromPrior: 'Topic 9: Ridge adds a soft penalty λ‖x‖² to nudge x toward small values.',
    toNewIdea: 'When x must satisfy an EXACT linear rule Cx = d, we introduce p Lagrange multipliers z and solve one (n+p)×(n+p) block KKT system.',
    steps: [
      {
        title: 'Soft Penalty vs Hard Constraint Cx = d',
        fromPrior: 'Topic 9 traded off data fit ‖Ax − b‖² against a soft penalty λ‖x‖².',
        toNewIdea: 'Sometimes a physical law (like portfolio weights summing to 1, 1ᵀx = 1) cannot be violated at all: we minimize ‖Ax − b‖² subject to exact equality Cx = d.',
      },
      {
        title: 'Lagrange Multipliers z & The Block KKT Matrix',
        fromPrior: 'Unconstrained Least Squares solved the n×n system (AᵀA)x̂ = Aᵀb.',
        toNewIdea: 'Adding p exact equations Cx = d adds p multiplier unknowns z, stacking into one square (n + p) × (n + p) KKT system [2AᵀA  Cᵀ ; C  0][x̂ ; z] = [2Aᵀb ; d].',
        quickCheck: {
          prompt: 'If x has n = 5 unknowns and there are p = 2 hard linear constraints Cx = d, what is the size of the square KKT matrix?',
          choices: ['7 × 7 (n + p = 5 + 2)', '5 × 5', '10 × 10'],
          correctIndex: 0,
          ahaText: 'Spot on! You solve for n primal weights x̂ plus p Lagrange multipliers z simultaneously in an (n + p) × (n + p) block system.',
        },
      },
    ],
    quickCheck: {
      prompt: 'If x has n = 5 unknowns and there are p = 2 hard linear constraints Cx = d, what is the size of the square KKT matrix?',
      choices: ['7 × 7 (n + p = 5 + 2)', '5 × 5', '10 × 10'],
      correctIndex: 0,
      ahaText: 'Spot on! You solve for n primal weights x̂ plus p Lagrange multipliers z simultaneously in an (n + p) × (n + p) block system.',
    },
  },
  {
    chapterId: 'bridge',
    moduleId: 'prob-m5',
    label: '1D Area → 2D Volume Bridge',
    shortLabel: 'Joint PDF Bridge',
    headline: 'Measuring Two Continuous Variables at Once',
    subtitle: 'When two continuous measurements (like arrival time and service time) vary together, probability becomes volume under a 2D surface f_{X,Y}(x,y). Unpack it in 2 steps.',
    fromPrior: 'Topic 4: A 1D PDF f(x) has total area ∫ f(x) dx = 1.',
    toNewIdea: 'A 2D joint PDF f_{X,Y}(x, y) is a surface whose total VOLUME ∬ f(x,y) dx dy = 1; integrating out y collapses the 2D hill back into the 1D marginal f_X(x).',
    steps: [
      {
        title: 'Area Under a Curve → Volume Under a Surface',
        fromPrior: 'In 1D, P(a ≤ X ≤ b) is the shaded area under f(x).',
        toNewIdea: 'For two continuous measurements (X, Y), f_{X,Y}(x, y) is a 2D surface over the (x, y) plane. Probability of a region R is the volume ∬_R f(x, y) dx dy, and total volume = 1.',
      },
      {
        title: 'Marginalizing & Coupled Integration Limits',
        fromPrior: 'In discrete tables, you summed across a row to get a marginal PMF.',
        toNewIdea: 'For continuous (X, Y), summing becomes integrating out the unwanted variable: f_X(x) = ∫ f_{X,Y}(x, y) dy — always matching the region’s y-bounds for that fixed x!',
        quickCheck: {
          prompt: 'If (X, Y) is uniform on the triangle 0 ≤ y ≤ x ≤ 1 (area 1/2), what constant height c makes total volume = 1?',
          choices: ['c = 2 (area 1/2 × height 2 = volume 1)', 'c = 1', 'c = 1/2'],
          correctIndex: 0,
          ahaText: 'Exactly! Just like 1D Uniform, constant density is always 1 / (support area) = 1 / (1/2) = 2.',
        },
      },
    ],
    quickCheck: {
      prompt: 'If (X, Y) is uniform on the triangle 0 ≤ y ≤ x ≤ 1 (area 1/2), what constant height c makes total volume = 1?',
      choices: ['c = 2 (area 1/2 × height 2 = volume 1)', 'c = 1', 'c = 1/2'],
      correctIndex: 0,
      ahaText: 'Exactly! Just like 1D Uniform, constant density is always 1 / (support area) = 1 / (1/2) = 2.',
    },
  },
  {
    chapterId: 'bridge',
    moduleId: 'prob-m10',
    label: 'State → Markov Chain Bridge',
    shortLabel: 'Markov Bridge',
    headline: 'How Transition Probabilities Step Forward & Reach Balance',
    subtitle: 'Bridge single-step conditional probabilities to Markov transition matrices P and steady-state π in 2 steps.',
    fromPrior: 'Conditional probability P(next = j | now = i) describes jumping from state i to state j.',
    toNewIdea: 'Packing all jump probabilities into row-stochastic matrix P lets one matrix step update the state vector p(n+1) = p(n)·P until inflow = outflow (πP = π).',
    steps: [
      {
        title: 'Transition Matrix P (Rows Sum to 1)',
        fromPrior: 'Given you are in state i today, the probabilities of all possible states tomorrow sum to 1.',
        toNewIdea: 'Write those outgoing probabilities as row i of matrix P (P_{ij} = P(next j | now i)). Multiplying state row vector p(n) by P advances the chain 1 step: p(n+1) = p(n)·P.',
      },
      {
        title: 'Steady-State Balance (πP = π)',
        fromPrior: 'After many steps, a well-behaved chain forgets its starting state and settles into fixed long-run fractions π.',
        toNewIdea: 'At steady state, taking one more step changes nothing: πP = π (with Σ π_i = 1). For 2 states, flow out of State 1 equals flow in: α·π₁ = β·π₂ ⇒ π₁ = β/(α+β)!',
        quickCheck: {
          prompt: 'In any valid Markov transition matrix P, what must every ROW sum to?',
          choices: ['1 (total probability of moving somewhere on the next step)', '0', 'The number of states n'],
          correctIndex: 0,
          ahaText: 'Right! Each row represents a complete conditional distribution out of state i, so every row sums to 1.',
        },
      },
    ],
    quickCheck: {
      prompt: 'In any valid Markov transition matrix P, what must every ROW sum to?',
      choices: ['1 (total probability of moving somewhere on the next step)', '0', 'The number of states n'],
      correctIndex: 0,
      ahaText: 'Right! Each row represents a complete conditional distribution out of state i, so every row sums to 1.',
    },
  },
];
