/**
 * Curated publication-grade KaTeX LaTeX overrides for all 20 IEEE Std 754-2019
 * mathematical formulas (Modules 1–4) and primary-formula links for all 12 problems.
 */

export const IEEE754_FORMULA_LATEX_OVERRIDES: Record<string, string> = {
  // Module 1: Representation, Sign, Bias & Normalization
  'ieee-m1-f1': String.raw`x = (-1)^s \cdot (1 + f) \cdot 2^{E - B}`,
  'ieee-m1-f2': String.raw`B = 2^{w - 1} - 1`,
  'ieee-m1-f3': String.raw`e_{\max} = B,\qquad e_{\min} = 1 - e_{\max}`,
  'ieee-m1-f4': String.raw`E = e + B`,
  'ieee-m1-f5': String.raw`f = \sum_{k=1}^{t} b_k \, 2^{-k} \in \bigl[0,\, 1 - 2^{-t}\bigr]`,

  // Module 2: binary32 & binary64 Encoding, Precision & Hex Decoding
  'ieee-m2-f1': String.raw`\text{binary32:}\quad k=32,\; w=8,\; t=23,\; p=24,\; B=127`,
  'ieee-m2-f2': String.raw`\text{binary64:}\quad k=64,\; w=11,\; t=52,\; p=53,\; B=1023`,
  'ieee-m2-f3': String.raw`N_{\text{exact}} = 2^{p}\quad (\text{first skipped integer} = 2^{p} + 1)`,
  'ieee-m2-f4': String.raw`\frac{m}{10^d}\text{ exact in base }2 \;\Longleftrightarrow\; \text{reduced denominator} = 2^{a}`,
  'ieee-m2-f5': String.raw`d_{\text{dec}} \approx p \log_{10}(2) \approx 0.30103\,p`,

  // Module 3: Subnormals, Gradual Underflow, ULP & Machine Epsilon
  'ieee-m3-f1': String.raw`x = (-1)^s \cdot (0 + f) \cdot 2^{e_{\min}},\qquad e_{\min} = 1 - B`,
  'ieee-m3-f2': String.raw`x_{\min,\text{sub}} = 2^{e_{\min} - (p - 1)} = 2^{1 - B - t}`,
  'ieee-m3-f3': String.raw`\operatorname{ulp}(x) = 2^{e - (p - 1)} = 2^{e - t},\qquad e = \lfloor \log_2 |x| \rfloor`,
  'ieee-m3-f4': String.raw`\varepsilon_{\text{mach}} = \operatorname{ulp}(1) = 2^{1 - p},\qquad u = \tfrac{1}{2}\varepsilon_{\text{mach}} = 2^{-p}`,
  'ieee-m3-f5': String.raw`x \ne y \;\Longrightarrow\; \operatorname{fl}(x - y) \ne 0`,

  // Module 4: Rounding Modes, Special Values (±∞, NaN, −0) & Decimal Formats
  'ieee-m4-f1': String.raw`\operatorname{roundTiesToEven}\bigl(x + \tfrac{1}{2}\operatorname{ulp}(x)\bigr) \;\longrightarrow\; \text{neighbor with } \mathrm{LSB} = 0`,
  'ieee-m4-f2': String.raw`E = 2^w - 1:\quad \begin{cases} f = 0 \implies (-1)^s \infty \\ f \ne 0 \implies \mathrm{NaN}\; (\mathrm{NaN} = \mathrm{NaN}\text{ is false}) \end{cases}`,
  'ieee-m4-f3': String.raw`(+0.0 = -0.0)\text{ is true},\qquad \frac{1}{+0.0} = +\infty,\qquad \frac{1}{-0.0} = -\infty`,
  'ieee-m4-f4': String.raw`\frac{0}{0},\;\; \infty - \infty,\;\; 0 \cdot \infty,\;\; \frac{\infty}{\infty},\;\; \sqrt{-1} \;\longrightarrow\; \mathrm{qNaN}`,
  'ieee-m4-f5': String.raw`x = (-1)^s \cdot c \cdot 10^{q}\qquad (\text{decimal64: } p = 16\text{ digits})`,
};

export const IEEE754_PROBLEM_PRIMARY_FORMULA_MAP: Record<string, string> = {
  'ieee-m1-p1': 'ieee-m1-f4',
  'ieee-m1-p2': 'ieee-m1-f1',
  'ieee-m1-p3': 'ieee-m1-f2',
  'ieee-m2-p1': 'ieee-m2-f1',
  'ieee-m2-p2': 'ieee-m2-f3',
  'ieee-m2-p3': 'ieee-m2-f4',
  'ieee-m2-p4': 'ieee-m2-f1',
  'ieee-m3-p1': 'ieee-m3-f3',
  'ieee-m3-p2': 'ieee-m3-f1',
  'ieee-m3-p3': 'ieee-m3-f2',
  'ieee-m4-p1': 'ieee-m4-f1',
  'ieee-m4-p2': 'ieee-m4-f3',
  'ieee-m4-p3': 'ieee-m4-f5',
  'ieee-m4-p4': 'ieee-m4-f2',
};
