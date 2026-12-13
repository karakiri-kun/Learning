import type { MathCourseId } from '../../../data/courses/mathCourses';

export interface CalcSnippetPreset {
  readonly label: string;
  readonly code: string;
}

export interface CalcKeypadToken {
  readonly label: string;
  readonly insert: string;
  readonly ariaLabel?: string;
}

export interface CourseCalcConfig {
  readonly placeholder: string;
  readonly snippets: readonly CalcSnippetPreset[];
  readonly domainKeys: readonly CalcKeypadToken[];
}

const IEEE_CONFIG: CourseCalcConfig = {
  placeholder: 'Type expression (e.g. 127 - 2, 0x7D, 2^(-23), bias(8))',
  snippets: [
    { label: 'Bias B', code: 'bias(8)' },
    { label: 'Exponent E', code: 'bias(8) + (-2)' },
    { label: 'ULP(e)', code: 'ulp(-2)' },
    { label: 'Hex → Dec', code: '0x3F800000' },
  ],
  domainKeys: [
    { label: '2^', insert: '2^', ariaLabel: 'Two to the power' },
    { label: '0x', insert: '0x', ariaLabel: 'Hexadecimal prefix' },
    { label: '0b', insert: '0b', ariaLabel: 'Binary prefix' },
    { label: 'bias', insert: 'bias(', ariaLabel: 'Bias formula' },
    { label: 'ulp', insert: 'ulp(', ariaLabel: 'ULP spacing' },
  ],
};

const PROB_CONFIG: CourseCalcConfig = {
  placeholder: 'Type expression (e.g. comb(10,3)*0.5^10, qfunc(2))',
  snippets: [
    { label: 'Binom CDF', code: 'p = 0.25\nbinom_cdf(2, 5, p)' },
    { label: 'Poisson CDF', code: 'lam = 4\npoisson_cdf(3, lam)' },
    { label: 'Bayes', code: 'pA = 0.01\npBA = 0.95\npB = pA*pBA + (1-pA)*0.05\n(pA*pBA) / pB' },
    { label: 'Normal Q', code: 'z = (110 - 100) / 5\nqfunc(z)' },
  ],
  domainKeys: [
    { label: 'nCr', insert: 'comb(', ariaLabel: 'Combination nCr' },
    { label: 'Φ(z)', insert: 'phi(', ariaLabel: 'Standard normal CDF' },
    { label: 'Q(z)', insert: 'qfunc(', ariaLabel: 'Gaussian Q-function' },
    { label: 'bin', insert: 'binom(', ariaLabel: 'Binomial PMF' },
    { label: 'n!', insert: '!', ariaLabel: 'Factorial' },
  ],
};

const LINALG_CONFIG: CourseCalcConfig = {
  placeholder: 'Type expression (e.g. sqrt(3^2 + 4^2), atan2(4, 3))',
  snippets: [
    { label: 'L2 Norm', code: 'sqrt(3^2 + 4^2)' },
    { label: 'Cosine θ', code: 'dot = 1*2 + 2*4\ndot / (sqrt(1^2+2^2) * sqrt(2^2+4^2))' },
    { label: 'Proj Scale', code: 'aTb = 10\naTa = 5\naTb / aTa' },
    { label: 'Angle °', code: 'deg(acos(0.5))' },
  ],
  domainKeys: [
    { label: 'x²', insert: '^2', ariaLabel: 'Square' },
    { label: 'deg', insert: 'deg(', ariaLabel: 'Radians to degrees' },
    { label: 'rad', insert: 'rad(', ariaLabel: 'Degrees to radians' },
    { label: 'acos', insert: 'acos(', ariaLabel: 'Inverse cosine' },
    { label: 'abs', insert: 'abs(', ariaLabel: 'Absolute value' },
  ],
};

const SIGNALS_CONFIG: CourseCalcConfig = {
  placeholder: 'Type expression (e.g. 5∠45° + 3∠-30°, db(0.5))',
  snippets: [
    { label: 'Phasor Sum', code: 'z1 = 5∠45°\nz2 = 3∠-30°\nz1 + z2' },
    { label: 'Filter dB/∠', code: 'H = 1 / (1 + 2j)\ndb(H)\nphase_deg(H)' },
    { label: 'Alias f₀', code: 'alias(700, 1000)' },
    { label: 'Twiddle W', code: 'twiddle(4, 1)' },
  ],
  domainKeys: [
    { label: '∠', insert: '∠', ariaLabel: 'Phasor angle' },
    { label: 'j', insert: 'j', ariaLabel: 'Imaginary unit j' },
    { label: 'dB', insert: 'db(', ariaLabel: 'Decibel magnitude' },
    { label: 'sinc', insert: 'sinc(', ariaLabel: 'Sinc function' },
    { label: 'sin', insert: 'sin(', ariaLabel: 'Sine' },
  ],
};

const MICROPROCESSOR_CONFIG: CourseCalcConfig = {
  placeholder: 'Try:\nmask = 2^2 + 2^5\nQ_mV = 3300 / 2^12\nT_uart = (1000 * 10) / 9600',
  snippets: [
    { label: 'GPIO Mask', code: '2^4 + 2^5 + 2^6' },
    { label: 'LED R (Ω)', code: '(3.0 - 2.0) / 0.01' },
    { label: '12b ADC mV', code: '3300 / 2^12' },
    { label: 'Timer 80M', code: '(80e6 / 80) * 0.025' },
    { label: 'UART 8N1', code: '(1000 * 10) / 9600' },
  ],
  domainKeys: [
    { label: '2^k', insert: '2^', ariaLabel: 'Power of two bit weight' },
    { label: '2^12', insert: '4096', ariaLabel: '12-bit ADC levels' },
    { label: '80e6', insert: '80e6', ariaLabel: '80 MHz ESP32 APB clock' },
    { label: '3300', insert: '3300', ariaLabel: '3.3 V in millivolts' },
    { label: '9600', insert: '9600', ariaLabel: '9600 bps UART baud rate' },
  ],
};

const COURSE_CALC_CONFIG_BY_ID: Record<MathCourseId, CourseCalcConfig> = {
  probability: PROB_CONFIG,
  'signals-systems': SIGNALS_CONFIG,
  'linear-algebra': LINALG_CONFIG,
  ieee754: IEEE_CONFIG,
  microprocessor: MICROPROCESSOR_CONFIG,
};

export function getCourseCalcConfig(courseId: MathCourseId): CourseCalcConfig {
  return COURSE_CALC_CONFIG_BY_ID[courseId];
}
