import type { MathCourseId } from '../../../data/courses/mathCourses';
import type { MathEditSpec } from '../../../utils/math/mathInputEditor';

export interface CalcSnippetPreset {
  readonly label: string;
  readonly code: string;
}

export interface CalcKeyFace {
  readonly label: string;
  readonly edit: MathEditSpec;
  readonly ariaLabel?: string;
}

export interface CalcDualKey {
  readonly primary: CalcKeyFace;
  readonly shift: CalcKeyFace;
}

export interface CourseCalcConfig {
  readonly placeholder: string;
  readonly snippets: readonly CalcSnippetPreset[];
  readonly domainKeys: readonly CalcDualKey[];
}

const ins = (label: string, text: string, ariaLabel?: string): CalcKeyFace => ({
  label,
  edit: { kind: 'insert', text },
  ariaLabel,
});

const wrap = (label: string, open: string, close = ')', ariaLabel?: string): CalcKeyFace => ({
  label,
  edit: { kind: 'wrap', open, close },
  ariaLabel,
});

const IEEE_CONFIG: CourseCalcConfig = {
  placeholder: 'Type expression (e.g. 127 - 2, 0x7D, 2^(-23), bias(8))',
  snippets: [
    { label: 'Bias B', code: 'bias(8)' },
    { label: 'Exponent E', code: 'bias(8) + (-2)' },
    { label: 'ULP(e)', code: 'ulp(-2)' },
    { label: 'Hex → Dec', code: '0x3F800000' },
  ],
  domainKeys: [
    { primary: ins('2^', '2^', 'Two to the power'), shift: ins('<<', ' << ', 'Left bit shift') },
    { primary: ins('0x', '0x', 'Hexadecimal prefix'), shift: ins('>>', ' >> ', 'Right bit shift') },
    { primary: ins('0b', '0b', 'Binary prefix'), shift: wrap('ulp32', 'ulp32(', ')', 'Binary32 ULP') },
    { primary: wrap('bias', 'bias(', ')', 'Bias formula'), shift: wrap('ulp64', 'ulp64(', ')', 'Binary64 ULP') },
    { primary: wrap('ulp', 'ulp(', ')', 'ULP spacing'), shift: wrap('exp2', 'exp2(', ')', '2 to power x') },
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
    { primary: wrap('nCr', 'comb(', ')', 'Combination nCr'), shift: wrap('nPr', 'perm(', ')', 'Permutation nPr') },
    { primary: wrap('Φ(z)', 'phi(', ')', 'Standard normal CDF'), shift: wrap('Φ⁻¹', 'phi_inv(', ')', 'Inverse normal CDF') },
    { primary: wrap('Q(z)', 'qfunc(', ')', 'Gaussian Q-function'), shift: wrap('Pois', 'poisson(', ')', 'Poisson PMF') },
    { primary: wrap('bin', 'binom(', ')', 'Binomial PMF'), shift: wrap('bCDF', 'binom_cdf(', ')', 'Binomial CDF') },
    { primary: ins('n!', '!', 'Factorial'), shift: wrap('e^x', 'exp(', ')', 'Exponential e^x') },
  ],
};

const LINALG_CONFIG: CourseCalcConfig = {
  placeholder: 'Type expression (e.g. sqrt(3^2 + 4^2), hypot(3, 4))',
  snippets: [
    { label: 'L2 Norm', code: 'sqrt(3^2 + 4^2)' },
    { label: 'Cosine θ', code: 'dot = 1*2 + 2*4\ndot / (sqrt(1^2+2^2) * sqrt(2^2+4^2))' },
    { label: 'Proj Scale', code: 'aTb = 10\naTa = 5\naTb / aTa' },
    { label: 'Angle °', code: 'deg(acos(0.5))' },
  ],
  domainKeys: [
    { primary: ins('x²', '^2', 'Square'), shift: wrap('∛', 'cbrt(', ')', 'Cube root') },
    { primary: wrap('hypot', 'hypot(', ')', 'Euclidean norm hypot'), shift: wrap('deg', 'deg(', ')', 'Radians to degrees') },
    { primary: wrap('acos', 'acos(', ')', 'Inverse cosine'), shift: wrap('rad', 'rad(', ')', 'Degrees to radians') },
    { primary: wrap('atan2', 'atan2(', ')', 'Four-quadrant arctan'), shift: wrap('ln', 'ln(', ')', 'Natural log') },
    { primary: wrap('|x|', 'abs(', ')', 'Absolute value'), shift: ins('π', 'pi', 'Pi constant') },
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
    { primary: ins('∠', '∠', 'Phasor angle'), shift: ins('π', 'pi', 'Pi constant') },
    { primary: ins('j', 'j', 'Imaginary unit j'), shift: wrap('mag', 'mag(', ')', 'Complex magnitude') },
    { primary: wrap('dB', 'db(', ')', 'Decibel magnitude'), shift: wrap('dB→', 'db2mag(', ')', 'dB to linear magnitude') },
    { primary: wrap('sinc', 'sinc(', ')', 'Sinc function'), shift: wrap('∠°', 'phase_deg(', ')', 'Phase in degrees') },
    { primary: wrap('sin', 'sin(', ')', 'Sine'), shift: wrap('cos', 'cos(', ')', 'Cosine') },
  ],
};

const MICROPROCESSOR_CONFIG: CourseCalcConfig = {
  placeholder: 'Try:\nmask = (1 << 2) + (1 << 5)\nQ_mV = 3300 / 2^12\nT_uart = (1000 * 10) / 9600',
  snippets: [
    { label: 'GPIO Mask', code: '(1 << 4) + (1 << 5) + (1 << 6)' },
    { label: 'LED R (Ω)', code: '(3.0 - 2.0) / 0.01' },
    { label: '12b ADC mV', code: '3300 / 2^12' },
    { label: 'Timer 80M', code: '(80e6 / 80) * 0.025' },
    { label: 'UART 8N1', code: '(1000 * 10) / 9600' },
  ],
  domainKeys: [
    { primary: ins('0x', '0x', 'Hexadecimal prefix'), shift: ins('>>', ' >> ', 'Right bit shift') },
    { primary: ins('0b', '0b', 'Binary prefix'), shift: wrap('AND', 'bitand(', ')', 'Bitwise AND') },
    { primary: ins('<<', ' << ', 'Left bit shift'), shift: wrap('OR', 'bitor(', ')', 'Bitwise OR') },
    { primary: ins('2^', '2^', 'Power of two bit weight'), shift: ins('2^12', '4096', '12-bit ADC levels') },
    { primary: ins('80e6', '80e6', '80 MHz ESP32 APB clock'), shift: ins('3300', '3300', '3.3 V in millivolts') },
  ],
};

const ENG_MATH_CONFIG: CourseCalcConfig = {
  placeholder: 'Try:\ndet2 = 4*3 - 1*2\nsum_div = 2 + 2 + 2\nj = abs(2*3 - (-1)*1)',
  snippets: [
    { label: '2×2 Det', code: '4*3 - 1*2' },
    { label: 'det(kA)', code: '(2^3) * 5' },
    { label: 'tr(A)', code: '5 + 2' },
    { label: 'Div ∇·F', code: '2 + 2 + 2' },
  ],
  domainKeys: [
    { primary: ins('π', 'pi', 'Pi constant'), shift: ins('√', 'sqrt(', 'Square root') },
    { primary: wrap('det2', '(', ')', 'Group 2×2 determinant'), shift: ins('^2', '^2', 'Square term') },
    { primary: wrap('‖·‖', 'sqrt(', ')', 'Euclidean norm'), shift: ins('^3', '^3', 'Cube scaling for 3×3 det') },
    { primary: ins('λ₁', '4', 'Sample eigenvalue'), shift: ins('e^', 'exp(', 'Exponential') },
    { primary: wrap('abs', 'abs(', ')', 'Absolute Jacobian |J|'), shift: ins('2*pi', '2*pi', 'Full azimuthal turn') },
  ],
};

const COURSE_CALC_CONFIG_BY_ID: Record<MathCourseId, CourseCalcConfig> = {
  probability: PROB_CONFIG,
  'signals-systems': SIGNALS_CONFIG,
  'linear-algebra': LINALG_CONFIG,
  'engineering-math': ENG_MATH_CONFIG,
  ieee754: IEEE_CONFIG,
  microprocessor: MICROPROCESSOR_CONFIG,
};

export function getCourseCalcConfig(courseId: MathCourseId): CourseCalcConfig {
  return COURSE_CALC_CONFIG_BY_ID[courseId];
}
