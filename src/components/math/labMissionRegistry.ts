export interface GuidedLabMissionSpec {
  readonly id: string;
  readonly moduleId: string;
  readonly prompt: string;
  readonly ahaText: string;
}

/**
 * Declarative guided lab missions extending active discovery beyond IEEE 754 and Bayes
 * to Linear Algebra, Signals & Systems, Probability, and Microprocessor Systems.
 */
export const LAB_MISSION_REGISTRY: readonly GuidedLabMissionSpec[] = [
  {
    id: 'la-m1-dot-zero',
    moduleId: 'la-m1',
    prompt: 'Drag vectors a and b until they point at right angles (e.g. a=(3,0), b=(0,3)) and watch aᵀb.',
    ahaText: 'When two vectors are perpendicular (orthogonal), their dot product aᵀb equals exactly 0.',
  },
  {
    id: 'la-m4-det-flip',
    moduleId: 'la-m4',
    prompt: 'Adjust the 2×2 matrix entries in the Transform tab and watch how the unit square stretches or flips.',
    ahaText: 'The columns of A show exactly where the basis vectors e₁ and e₂ land, and |det(A)| equals the area scaling factor.',
  },
  {
    id: 'la-m7-ols-resid',
    moduleId: 'la-m7',
    prompt: 'Inspect the red vertical residual bars r = y − Aθ on the Ordinary Least Squares fit line.',
    ahaText: 'OLS chooses the unique line minimizing Σ r_i², which makes the residual vector perpendicular to every column of A (Aᵀr = 0).',
  },
  {
    id: 'sns-m1-delay',
    moduleId: 'sns-m1',
    prompt: 'Shift the signal forward in time and compare how x(t − t₀) moves right while x(t + t₀) moves left.',
    ahaText: 'Subtracting t₀ inside the argument delays the waveform to the right because it reaches the same feature t₀ seconds later.',
  },
  {
    id: 'sns-m3-pole-stability',
    moduleId: 'sns-m3',
    prompt: 'Drag the pole radius r inside vs outside the unit circle (r < 1 vs r > 1) and watch h[n].',
    ahaText: 'When |p₀| < 1 the impulse response h[n] = p₀^n u[n] decays to 0 (BIBO stable); outside the unit circle it grows unboundedly.',
  },
  {
    id: 'prob-m4-pdf-area',
    moduleId: 'prob-m4',
    prompt: 'Drag the interval bounds on the continuous curve and observe how shaded area gives probability.',
    ahaText: 'For continuous RVs, single points have zero width (P(X = c) = 0); probability always equals the area ∫ f(x) dx under the PDF.',
  },
  {
    id: 'mp-m1-bus-clock',
    moduleId: 'mp-m1',
    prompt: 'Slide Address Bus Width k from 12 to 16 bits and watch addressable memory double every +1 bit.',
    ahaText: 'Every extra address wire doubles addressable bytes: 2^k bytes = 2^(k−10) KiB, while clock period T_clk = 1 / f_clk.',
  },
  {
    id: 'mp-m2-ddr-port',
    moduleId: 'mp-m2',
    prompt: 'Toggle DDRx and PORTx bits to see how (DDR=1, PORT=1) drives OUT HIGH while (DDR=0, PORT=1) enables IN + Pull-Up.',
    ahaText: 'DDRx selects direction (1 = Output, 0 = Input), and PORTx drives the output level or enables the internal pull-up resistor.',
  },
  {
    id: 'mp-m6-uart-8n1',
    moduleId: 'mp-m6',
    prompt: 'Switch UART framing between 8N1 (10 bits/byte) and 8E1 (11 bits/byte) at 9600 bps and compare T_tx.',
    ahaText: 'Asynchronous UART wraps every 8 data bits with start, optional parity, and stop bits — never divide by 8 for 8N1!',
  },
  {
    id: 'mp-m8-rtos-rms',
    moduleId: 'mp-m8',
    prompt: 'Increase Task 1/Task 2 execution times C₁, C₂ until U crosses 0.828 and then 1.00.',
    ahaText: 'For 2 periodic tasks, U ≤ 0.828 guarantees Rate-Monotonic schedulability, while U > 1.00 guarantees missed deadlines.',
  },
  {
    id: 'mp-m9-ulp-sleep',
    moduleId: 'mp-m9',
    prompt: 'Click the RTC/ULP block on the ESP32 SoC diagram and compare I_avg for t_active = 1 s vs. 5 s.',
    ahaText: 'Short Wi-Fi bursts paired with ~0.15 mA ULP deep sleep shrink average battery draw from 120 mA down to ~2 mA.',
  },
  {
    id: 'em-m1-rref-zero',
    moduleId: 'em-m1',
    prompt: 'Apply R₂ − 2R₁, R₃ − R₁, and R₃ + R₂ in the RREF Matrix Lab to verify rank(A) = 2.',
    ahaText: 'When the bottom row becomes [0 0 0 | c − 2], consistency forces c = 2.',
  },
  {
    id: 'em-m6-eigen-align',
    moduleId: 'em-m6',
    prompt: 'Slide probe angle θ to 45° and 135° on [[2,1],[1,2]] to watch Av align parallel with v.',
    ahaText: 'Parallel alignment Av = λv reveals eigenvectors visually (λ = 3 at 45° and λ = 1 at 135°).',
  },
  {
    id: 'em-m9-jac-scale',
    moduleId: 'em-m9',
    prompt: 'Slide parameter a in the Jacobian Lab to watch |∂(x,y)/∂(u,v)| shrink as the uv-map stretches.',
    ahaText: 'Because dx dy = |1 / det(∂(u,v)/∂(x,y))| du dv, stronger uv stretching shrinks the inverse area factor.',
  },
  {
    id: 'em-m12-gauss-hemi',
    moduleId: 'em-m12',
    prompt: 'Switch the Surface & Flux Lab to Gauss mode and toggle Full Sphere vs. Closed Hemisphere.',
    ahaText: 'A closed hemisphere has half the volume (2/3)πR³ of a full sphere, halving constant-div(F) flux.',
  },
];

export function getGuidedLabMissionsForModule(moduleId: string): readonly GuidedLabMissionSpec[] {
  return LAB_MISSION_REGISTRY.filter((m) => m.moduleId === moduleId);
}
