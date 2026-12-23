import type { CourseId } from '../../types/course.ts';

export interface ReleaseChangelogEntry {
  readonly version: string;
  readonly date: string;
  readonly title: string;
  readonly scope: 'platform' | CourseId;
  readonly changes: readonly string[];
}

export const RELEASE_CHANGELOG: readonly ReleaseChangelogEntry[] = [
  {
    version: '2.19.0',
    date: '2026-12-23',
    title: 'German for Reading (GER-101) Phase G2 Complete (Topics 1–12, 84 Curated Items)',
    scope: 'german-reading',
    changes: [
      'Completed German for Reading (GER-101) Topics 6–12 (ger-m6..m12): 35 new deterministic parsing problems + 14 traps (84 total curated items across 12 modules) grounded in Wilson (Ch. 7–36) and Sandberg & Wendel (Ch. 4–24, §§16–80)',
      'Added 7 new visual concept sequences (21 stages including 7 assembly-pipeline sentence parsers), 7 Faded Completion Checks, 7 topic intuition entries, 7 KaTeX grammar pattern groups, 7 SVG specimens, and 7 procedural Blitz/Cram families',
      'Extracted GermanSyntaxLab sentence data into germanSyntaxLabData.ts keeping GermanSyntaxLab.tsx slim (92 lines) and covering all 12 authentic scholarly sentences through Freud and Nietzsche',
    ],
  },
  {
    version: '2.18.0',
    date: '2026-12-23',
    title: 'German for Reading (GER-101) Phase G1 Launch (Topics 1–5, 35 Curated Items)',
    scope: 'german-reading',
    changes: [
      'Launched German for Reading (GER-101) as the 8th course with 5 modules (ger-m1..m5), 25 curated parsing problems, and 10 trap checks grounded in Sandberg & Wendel (Ch. 1–3) and Wilson (Ch. 1–6)',
      'Added interactive GermanSyntaxLab Clause & Case Decoder, 5 visual concept sequences with assembly-pipeline synthesis stages, 5 Faded Completion Checks, and language-tailored chapter labels (Clause Lab / Grammar Pattern)',
      'Quarantined German Reading data and procedural generators into an independent lazy chunk with full parity across FSRS, Sync, Planner, and Doctor audits',
    ],
  },
  {
    version: '2.17.0',
    date: '2026-12-20',
    title: 'IEEE Std 754-2019 Complete 10-Module Expansion (Clauses 3–11, 54 Curated Items)',
    scope: 'ieee754',
    changes: [
      'Expanded IEEE Std 754-2019 from 4 to 10 modules (ieee-m1..m10), 50 KaTeX formulas, and 54 curated items covering NaN payloads & totalOrder, FMA/remainder/Pmin, sticky exception flags, DPD decimal cohorts & quantize, 2019 augmented arithmetic & min/max/sinPi/powr, and Clause 10–11 reproducibility',
      'Added 6 new procedural concept families (ieee-s5-nan-totalorder, ieee-s6-fma-pmin, ieee-s7-exceptions, ieee-s8-decimal-cohort, ieee-s9-2019-ops, ieee-s10-repro) covering Clauses 5–11 and expanded the 1-Day Exam Cram Studio & Blitz templates across all 10 modules',
      'Added Recall-Only cross-course callbacks linking IEEE 754 (M5/M6/M10) to Microprocessor Systems (mp-m7) and Linear Algebra (la-m7)',
    ],
  },
  {
    version: '2.16.0',
    date: '2026-12-15',
    title: 'EL3012 Microprocessor Systems v5 Blueprint Expansion (Module 9 Wireless/ULP & 3 Flagship Labs)',
    scope: 'microprocessor',
    changes: [
      'Expanded Microprocessor Systems (EL3012) from 8 to 9 modules and 45 to 62 curated items covering the full concept + implementation exam blueprint: 3-tier compute classes, Dual-Core LX6 & ULP, GPIO 34–39 pull-ups, 28 mA sink limits, 10 V divider + 4 V LED conditioning (mp-m3-p5), ADC attenuation & DAC LPF, EXTI/PCNT/Superloop/RTOS flowchart (mp-m5-p5), MOSFET I²C shifters & RS-485, and Embedded C FSM / Sismik vs. PSD LTI boundary',
      'Added Module 9 (mp-m9: BLE, Wi-Fi STA/AP, HTTP Client/Server, NVS config, ULP deep-sleep I_avg, and Capstone IoT Design Lab mp-m9-p4) + modular ESP32 SoC Block Diagram & Deep-Sleep Visualizer (MpSocWirelessLab.tsx)',
      'Added 5 new procedural concept families (21 total), 4 Blitz templates (12 total), Recall-Only Signals ↔ Microprocessor callbacks (cb-mp4-from-sns6, cb-mp7-from-sns), and synced docs/ARCHITECTURE.md',
    ],
  },
  {
    version: '2.15.0',
    date: '2026-12-15',
    title: 'Engineering Mathematics IA (MA2072) Course Launch & Recall-Only Cross-Course Callbacks',
    scope: 'engineering-math',
    changes: [
      'Launched Engineering Mathematics IA (MA2072 · Kreyszig Ch. 7–10 & Anton Ch. 1–7) with 12 modules, 48 curated KaTeX formulas, 38 worked problems, 24 exam-trap checks (62 curated items), Foundation Row-Ops Lab, 6 atomic bridges, and full bilingual EN/ID support',
      'Built 5 lazy-loaded interactive SVG visualizers (RREF & Row-Op Pivot Lab, 2D Eigenvalue Transform Lab, Div/Curl Vector Field Lab, Jacobian & Line-Integral Lab, Green/Gauss/Stokes Flux Lab) plus 2 Flagship Synthesis Labs (Diagonalization Design Matrix em-m6-p4 & Theorem Selector Flowchart em-m12-p4)',
      'Added Recall-Only Conditional Cross-Course Callbacks (engineering-math ↔ linear-algebra ↔ probability) with zero lock-outs, plus a full 5-stage 1-Day Exam Cram Studio with 24 procedural concept families and 12 disguised Blitz templates',
    ],
  },
  {
    version: '2.14.0',
    date: '2026-12-14',
    title: 'Signal-Flow & Structural Diagram Evaluator (kind: "diagram") + Procedural Design Variations',
    scope: 'platform',
    changes: [
      'Built deterministic 0ms Signal-Flow & Structural Diagram Evaluator (signalFlowEvaluator.ts) + SVG DiagramWorkbenchForm for Direct Form II impulse-response verification, z-Plane conjugate pole-zero filter placement, and symmetric KKT block-matrix assembly',
      'Shipped 3 flagship Structural Diagram labs: Signals Canonical Direct Form II (sns-m3-p4), z-Plane Resonator Filter (sns-m4-p4), and Linear Algebra KKT Block Assembler (la-m10-p5)',
      'Added seeded procedural Design Lab spec generators (proceduralDesignGenerators.ts) wired into MathLab variation drilling for infinite fresh ESP32 Timer, Relay BJT, ADC Frontend, and Ridge Pareto specs',
    ],
  },
  {
    version: '2.13.0',
    date: '2026-12-14',
    title: '6-Course Design & Flowchart Parity (Bayes Tree, Markov Graph, FreeRTOS & Rust Labs)',
    scope: 'platform',
    changes: [
      'Added Interactive 2-Stage Bayes Event-Tree Builder (prob-m1-p4), 4-State Augmented Markov Chain Graph (prob-m10-p6), and FreeRTOS Priority/Drift/Mutex Architecture Lab (mp-m8-p4)',
      'Added shared RustDesignFlowchartTab modality adapter inside MasteryView with Lesson 6 `as`-Cast Flowchart, Lesson 8 Short-Circuit Launch-Gate Flowchart, and Lesson 10 Packed u16 Telemetry Bitfield Designer',
      'Achieved 100% 6-course parity for deterministic 0ms Design & Flowchart synthesis labs across Rust, IEEE 754, Probability, Linear Algebra, Signals & Systems, and Microprocessor Systems',
    ],
  },
  {
    version: '2.12.0',
    date: '2026-12-14',
    title: 'Interactive Flowchart / FSM Builder & Trace Simulator (4 Flagship Labs)',
    scope: 'platform',
    changes: [
      'Built pure 0ms Flowchart & Extended FSM Trace Simulator (kind: "flowchart") with cycle/dead-end detection, state-count budgets, and counter-guard thresholds',
      'Built SVG FlowchartBuilderForm reusing Bezier/self-loop primitives plus a live step-through Trace Debugger',
      'Shipped 4 flagship Flowchart & FSM labs: EL3012 4-State Switch Debouncer (mp-m7-p4), 20% Duty Extended FSM (mp-m7-p5), IEEE 754 Binary32 Classifier Flowchart (ieee-m4-p4), and Probability Discrete Distribution Tree (prob-m3-p5)',
    ],
  },
  {
    version: '2.11.0',
    date: '2026-12-14',
    title: 'Parametric Engineering Design Engine & 5 Flagship Design Labs',
    scope: 'platform',
    changes: [
      'Added deterministic 0ms Parametric Engineering Design Engine (kind: "design") with itemized constraint checklists, live physical readouts, and non-unique solution grading',
      'Shipped 5 flagship Design Labs across 4 courses: EL3012 12 V Relay BJT Driver (mp-m3-p4), ESP32 25 ms Hardware Timer (P, N_alarm) (mp-m5-p4), IEEE 754 Custom FP8 Bit-Budget (ieee-m2-p4), Signals Anti-Aliasing & PCM Frontend (sns-m6-p5), and Linear Algebra Ridge Pareto Tuner (la-m9-p4)',
      'Extended Curriculum Doctor solvability audits to verify both canonical passing designs and canonical flawed attempts automatically',
    ],
  },
  {
    version: '2.10.0',
    date: '2026-12-14',
    title: 'Pure Mathematical IEEE 754 Course & Dynamic Procedural Rust Engine',
    scope: 'platform',
    changes: [
      'Rebuilt IEEE Std 754-2019 as a pure mathematical concepts course (labMode: math, zero coding editor or Rust snippets) with 4 modules, 20 KaTeX formulas, 20 curated problems & traps, procedural problem generation, and a full 5-stage 1-Day Exam Cram Studio',
      'Built an instant 0ms Procedural Rust Engine across all 14 Rust lessons: mastery-calibrated dynamic Concept Briefs with live re-parameterizable Rust traces, instant procedural Predict-rustc variations, and instant procedural Coding Drills & Fix-the-Bug challenges',
      'Expanded procedural practice, non-spoiling dynamic concept briefs, and dynamic Blitz/Diagnostic/Surgical Recall modals across all active mathematical tracks',
    ],
  },
  {
    version: '2.9.0',
    date: '2026-12-10',
    title: '2-Step Signal Ops Lab & 15-Stage Guided 1-Day Cram Intuition Overhaul',
    scope: 'platform',
    changes: [
      'Rebuilt SignalOpsVisualizer (x(at - b)) as a 2-step Shift-then-Scale progression on an unclipped wide axis with directional shift/scale arrows, 1-click question presets, and a Wrong-Order Trap overlay',
      'Added Core Intuition & How-to-Read-This-Graph primers and aligned default visualizers across all 15 Guided 1-Day Cram Stage Lessons (Probability, Signals & Systems, and Linear Algebra)',
      'Added de-meaned correlation ρ(ã, b̃) and Orthogonal Trap preset to Linear Algebra VectorGeometryLab, explicit color legends across math visualizers, and default-open sandboxes in MathProblemLab',
    ],
  },
  {
    version: '2.8.0',
    date: '2026-12-14',
    title: 'Linear Algebra (VMLS) Interactive Course & 1-Day Exam Cram Studio',
    scope: 'linear-algebra',
    changes: [
      'Launched Linear Algebra (EE-ALIN · Boyd & Vandenberghe VMLS Ch. 1–16) with 10 modules, 32 worked problems, 20 exam-trap rapid checks (52 curated items), and 50 curated KaTeX formulas',
      'Built 4 lazy-loaded interactive SVG labs: Vector Angle/Projection/Cauchy-Schwarz, 2D Linear Map & SIRD Epidemic Dynamics, Least Squares & Tikhonov Pareto Curve, and Constrained LS / Least Norm / KKT Geometry',
      'Added Linear Algebra 1-Day Exam Cram Studio with 5-stage 8h Survival Spine, 10-leaf VMLS Method Finder, 4 Guided Stage Lessons, 18-item Disguised Blitz, and Timed Mock Exam',
    ],
  },
  {
    version: '2.7.0',
    date: '2026-12-14',
    title: 'Probability 1-Day Exam Cram Studio & Multi-Course Planner Backup Parity',
    scope: 'platform',
    changes: [
      'Added Probability 1-Day Exam Cram Studio (1-Day tab) with a 5-stage 8h Survival Spine, 15-leaf Distribution Decision Tree, and cross-module No-Hints Mock Exam',
      'Added 1-Day Cram · 9h study planner pace preset (up to 600m/day) with 7-day schedules and full multi-course backup/import/reconciliation parity across Rust, IEEE 754, Probability, and Signals & Systems',
      'Strengthened doctor freshness & governance audits across README.md, AGENTS.md, and multi-course planner snapshots',
    ],
  },
  {
    version: '2.6.0',
    date: '2026-12-14',
    title: 'App Architecture, Complex Signals Engine & Curriculum Hardening',
    scope: 'platform',
    changes: [
      'Eliminated eager mastery-problem-bank bundle bleed from the initial HTML preload and lazy-loaded runtime governance diagnostics',
      'Normalized multi-course backup/import/reset, Strict Lock-In across courses & modules, URL popstate sync, and Midterm/Final synthesis + spaced-review blocks in Study Planner',
      'Added complex/phasor evaluator & verifier, implicit multiplication, postfix factorials, Acklam phi_inv, and Signals-aware Scratchpad',
      'Built 3 new visualizers (Discrete PMF/CDF, Laplace s-Plane/ROC, CTFT Sinc Duality), upgraded ADC/z-Plane/Convolution/DFT labs, and expanded Probability (62 items) & Signals (60 items)',
    ],
  },
  {
    version: '2.5.0',
    date: '2026-12-14',
    title: 'Signals & Systems Interactive Course Launch (Lectures 01–11)',
    scope: 'signals-systems',
    changes: [
      'Launched Signals & Systems (EE-SNS) with 11 modules, 33 worked problems, 22 exam-trap rapid checks (55 curated items), and 100% curated KaTeX coverage across 55 formulas',
      'Built 6 interactive SVG visualizers: Signal Shift/Scale & Even-Odd, z-Plane Pole-Zero & Impulse Modes, ADC Nyquist Aliasing & PCM Quantizer, Flip-and-Slide Convolution, Fourier Gibbs/RC Filter, and 4-Point DFT/FFT Speedup Explorer',
      'Generalized Math Workbench, partitioned Problem Bank, Study Planner, URL routing, and Firestore cloud sync across both Probability and Signals & Systems',
    ],
  },
  {
    version: '2.4.0',
    date: '2026-12-14',
    title: 'Meta-Governance, Runtime Integrity & Release Reconciliation',
    scope: 'platform',
    changes: [
      'Added unified multi-course release manifest and returning-learner update detection',
      'Added live browser runtime integrity diagnostics for curriculum, Problem Bank, KaTeX, and storage hygiene',
      'Added Firestore-backed Maintainer Console (/governance/runtime) for maintenance notices, feature flags, and course lifecycle controls',
    ],
  },
  {
    version: '2.3.0',
    date: '2026-12-05',
    title: 'Probability & Stochastics Full Semester Expansion (Weeks 7–14)',
    scope: 'probability',
    changes: [
      'Added Modules 7–10 (Derived RVs, Random Vectors/MMSE, LLN/CLT, Markov Chains) bringing Probability to 10 modules and 59 curated items',
      'Built 4 interactive visualizers: Conditional Expectation Tower, Linear MMSE Predictor, CLT Sampling Explorer, and Markov Pⁿ Explorer',
      'Completed 100% KaTeX formula override coverage across all 10 Probability modules',
    ],
  },
  {
    version: '2.2.0',
    date: '2026-12-04',
    title: 'Dedicated Course Problem Banks & Per-Course Cloud Isolation',
    scope: 'platform',
    changes: [
      'Unified Rust (260), IEEE 754 (64), and Probability (59) into strictly partitioned Problem Banks',
      'Added custom problem authoring, editing, deletion tombstones, and per-course Firestore progress documents',
      'Added course-aware Study Plan & Calendar scheduling across all active tracks',
    ],
  },
  {
    version: '2.1.0',
    date: '2026-12-03',
    title: 'Rust Curriculum v4 Mandatory Mastery Gates',
    scope: 'rust',
    changes: [
      'Introduced Mandatory Deep Mastery Gates and Cumulative 1..K Synthesis progression across Lessons 1–14',
      'Added automated curriculum v2/v3 -> v4 migration with stale-task reconciliation',
    ],
  },
];
