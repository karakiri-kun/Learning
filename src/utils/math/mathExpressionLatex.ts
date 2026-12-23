/**
 * Pure deterministic translator from our Unicode curriculum math notation
 * (e.g. `P(A ∪ B) = P(A) + P(B) − P(A ∩ B)`, `∫ₐᵇ f_X(x) dx`, `∑_{k ≤ x} P_X(k)`)
 * into clean KaTeX-compatible LaTeX strings.
 */

import {
  SIGNALS_FORMULA_LATEX_OVERRIDES,
  SIGNALS_PROBLEM_PRIMARY_FORMULA_MAP,
} from './signalsFormulaLatex.ts';
import {
  LINALG_FORMULA_LATEX_OVERRIDES,
  LINALG_PROBLEM_PRIMARY_FORMULA_MAP,
} from './linalgFormulaLatex.ts';
import {
  IEEE754_FORMULA_LATEX_OVERRIDES,
  IEEE754_PROBLEM_PRIMARY_FORMULA_MAP,
} from './ieee754FormulaLatex.ts';
import {
  MICROPROCESSOR_FORMULA_LATEX_OVERRIDES,
  MICROPROCESSOR_PROBLEM_PRIMARY_FORMULA_MAP,
} from './microprocessorFormulaLatex.ts';
import {
  ENG_MATH_FORMULA_LATEX_OVERRIDES,
  ENG_MATH_PROBLEM_PRIMARY_FORMULA_MAP,
} from './engMathFormulaLatex.ts';
import {
  GERMAN_FORMULA_LATEX_OVERRIDES,
  GERMAN_PROBLEM_PRIMARY_FORMULA_MAP,
} from './germanFormulaLatex.ts';

const FORMULA_LATEX_OVERRIDES: Record<string, string> = {
  ...SIGNALS_FORMULA_LATEX_OVERRIDES,
  ...LINALG_FORMULA_LATEX_OVERRIDES,
  ...IEEE754_FORMULA_LATEX_OVERRIDES,
  ...MICROPROCESSOR_FORMULA_LATEX_OVERRIDES,
  ...ENG_MATH_FORMULA_LATEX_OVERRIDES,
  ...GERMAN_FORMULA_LATEX_OVERRIDES,
  // Module 1
  'm1-f1': String.raw`P(A) \ge 0,\quad P(S) = 1,\quad P\!\left(\bigcup_i A_i\right) = \sum_i P(A_i)\;\text{(disjoint } A_i\text{)}`,
  'm1-f2': String.raw`P(A \cup B) = P(A) + P(B) - P(A \cap B)`,
  'm1-f3': String.raw`P(A \mid B) = \frac{P(A \cap B)}{P(B)}`,
  'm1-f4': String.raw`P(A) = \sum_{i} P(A \mid B_i)\,P(B_i)`,
  'm1-f5': String.raw`P(B \mid A) = \frac{P(A \mid B)\,P(B)}{P(A)}`,
  'm1-f6': String.raw`P(A \cap B) = P(A)\,P(B)`,
  // Module 2
  'm2-f1': String.raw`P(n, k) = \frac{n!}{(n - k)!}`,
  'm2-f2': String.raw`C(n, k) = \binom{n}{k} = \frac{n!}{(n - k)!\,k!}`,
  'm2-f3': String.raw`\frac{n!}{n_0!\,n_1!\cdots n_{m-1}!}`,
  'm2-f4': String.raw`F_X(x) = \sum_{k \le x} P_X(k),\quad P(X = x_i) = F_X(x_i) - F_X(x_i - \varepsilon)`,
  'm2-f5': String.raw`E[X] = \sum_{x} x\,P_X(x),\quad \operatorname{Var}(X) = E[X^2] - \bigl(E[X]\bigr)^2`,
  // Module 3
  'm3-f1': String.raw`P(k) = (1-p)^{k-1}p,\quad E = \frac{1}{p},\quad \operatorname{Var} = \frac{1-p}{p^2}`,
  'm3-f2': String.raw`P(k) = \binom{n}{k} p^k (1-p)^{n-k},\quad E = np,\quad \operatorname{Var} = np(1-p)`,
  'm3-f3': String.raw`P(k) = \binom{k-1}{r-1} p^r (1-p)^{k-r},\quad E = \frac{r}{p},\quad \operatorname{Var} = \frac{r(1-p)}{p^2}`,
  'm3-f4': String.raw`P(k) = \frac{\lambda^k e^{-\lambda}}{k!},\quad E = \lambda,\quad \operatorname{Var} = \lambda`,
  // Module 4
  'm4-f1': String.raw`f_X(x) = \frac{dF_X(x)}{dx},\quad P(a < X \le b) = \int_a^b f_X(x)\,dx = F_X(b) - F_X(a)`,
  'm4-f2': String.raw`f(x) = \frac{1}{b-a},\quad E = \frac{a+b}{2},\quad \operatorname{Var} = \frac{(b-a)^2}{12}`,
  'm4-f3': String.raw`f(x) = \lambda e^{-\lambda x},\quad P(X > x) = e^{-\lambda x},\quad E = \frac{1}{\lambda},\quad \operatorname{Var} = \frac{1}{\lambda^2}`,
  'm4-f4': String.raw`F_T(x) = P(N_x \ge k) = 1 - \sum_{j=0}^{k-1} \frac{(\lambda x)^j e^{-\lambda x}}{j!},\quad E = \frac{k}{\lambda},\quad \operatorname{Var} = \frac{k}{\lambda^2}`,
  'm4-f5': String.raw`Z = \frac{X - \mu}{\sigma} \sim \mathcal{N}(0, 1),\quad F_X(x) = \Phi\!\left(\frac{x - \mu}{\sigma}\right)`,
  // Module 5
  'm5-f1': String.raw`P(x_1 < X \le x_2,\; y_1 < Y \le y_2) = F(x_2,y_2) - F(x_2,y_1) - F(x_1,y_2) + F(x_1,y_1)`,
  'm5-f2': String.raw`P_X(x) = \sum_{y} P_{X,Y}(x,y),\quad P_{X\mid Y}(x \mid y) = \frac{P_{X,Y}(x,y)}{P_Y(y)}`,
  'm5-f3': String.raw`f_X(x) = \int_{-\infty}^{\infty} f_{X,Y}(x,v)\,dv,\quad f_{X,Y}(x,y) = \frac{\partial^2 F_{X,Y}(x,y)}{\partial x\,\partial y}`,
  'm5-f4': String.raw`f_{Y\mid X}(v \mid x) = \frac{f_{X,Y}(x,v)}{f_X(x)}`,
  'm5-f5': String.raw`\text{Sketch } S \;\to\; S \cap \{u \le x,\; v \le y\} \;\to\; \text{Pick 1-integral sweep} \;\to\; \text{Integrate inner first}`,
  // Module 6
  'm6-f1': String.raw`E[X + Y] = E[X] + E[Y],\quad \operatorname{Var}[X + Y] = \operatorname{Var}[X] + \operatorname{Var}[Y] + 2\operatorname{Cov}[X, Y]`,
  'm6-f2': String.raw`r_{X,Y} = E[XY],\quad \operatorname{Cov}[X, Y] = E[XY] - E[X]E[Y]`,
  'm6-f3': String.raw`\rho_{X,Y} = \frac{\operatorname{Cov}[X, Y]}{\sigma_X \sigma_Y} \in [-1, +1]`,
  'm6-f4': String.raw`\text{Independent} \;\Rightarrow\; \text{Uncorrelated } (\operatorname{Cov} = 0)\quad \bigl(\text{converse fails in general}\bigr)`,
  // Module 7 (Week 7: Derived RVs & Conditional Expectation)
  'm7-f1': String.raw`P_W(w) = \sum_{(x,y):\,g(x,y)=w} P_{X,Y}(x,y),\quad E[g(X,Y)] = \sum_{x}\sum_{y} g(x,y)\,P_{X,Y}(x,y)`,
  'm7-f2': String.raw`E[Y \mid X = x] = \sum_{y} y\,P_{Y\mid X}(y \mid x),\quad E\!\bigl[E[Y \mid X]\bigr] = E[Y]`,
  'm7-f3': String.raw`T = \sum_{i=1}^{N} C_i \;\Rightarrow\; E[T \mid N = n] = n\,E[C],\quad E[T] = E[N]\,E[C]`,
  'm7-f4': String.raw`F_Y(y) = P\bigl(g(X) \le y\bigr),\quad f_Y(y) = \frac{dF_Y(y)}{dy}`,
  'm7-f5': String.raw`f_{X+Y}(w) = \int_{-\infty}^{\infty} f_X(u)\,f_Y(w-u)\,du,\quad M_{X+Y}(t) = M_X(t)\,M_Y(t)`,
  // Module 8 (Week 9: Random Vectors & MMSE)
  'm8-f1': String.raw`\boldsymbol{\mu}_X = E[\mathbf{X}],\quad \mathbf{C}_X = E\!\bigl[(\mathbf{X}-\boldsymbol{\mu}_X)(\mathbf{X}-\boldsymbol{\mu}_X)^{\!\top}\bigr],\quad [\mathbf{C}_X]_{ij} = \operatorname{Cov}(X_i, X_j)`,
  'm8-f2': String.raw`\operatorname{Var}(\mathbf{a}^{\!\top}\mathbf{X}) = \mathbf{a}^{\!\top}\mathbf{C}_X\mathbf{a},\quad \mathbf{V}=\mathbf{A}\mathbf{X}+\mathbf{b} \;\Rightarrow\; \boldsymbol{\mu}_V=\mathbf{A}\boldsymbol{\mu}_X+\mathbf{b},\;\mathbf{C}_V=\mathbf{A}\mathbf{C}_X\mathbf{A}^{\!\top}`,
  'm8-f3': String.raw`\mathbf{R} = \mathbf{S}^{-1}\mathbf{C}_X\mathbf{S}^{-1},\quad f_{\mathbf{X}}(\mathbf{x}) = \frac{1}{(2\pi)^{n/2}|\mathbf{C}|^{1/2}}\exp\!\left(-\tfrac{1}{2}(\mathbf{x}-\boldsymbol{\mu})^{\!\top}\mathbf{C}^{-1}(\mathbf{x}-\boldsymbol{\mu})\right)`,
  'm8-f4': String.raw`E[\mathbf{X}_b \mid \mathbf{X}_a=\mathbf{x}_a] = \boldsymbol{\mu}_b + \mathbf{C}_{ba}\mathbf{C}_{aa}^{-1}(\mathbf{x}_a-\boldsymbol{\mu}_a),\quad \mathbf{C}_{b\mid a} = \mathbf{C}_{bb} - \mathbf{C}_{ba}\mathbf{C}_{aa}^{-1}\mathbf{C}_{ab}`,
  'm8-f5': String.raw`\mathbf{a} = \mathbf{C}_{XX}^{-1}\mathbf{c}_{XY},\quad a_0 = \mu_Y - \mathbf{a}^{\!\top}\boldsymbol{\mu}_X,\quad \operatorname{MSE}^* = \sigma_Y^2 - \mathbf{c}_{XY}^{\!\top}\mathbf{a}`,
  // Module 9 (Week 10: Sequences, LLN & CLT)
  'm9-f1': String.raw`E[M_n] = \mu,\quad \operatorname{Var}(S_n) = n\sigma^2,\quad \operatorname{Var}(M_n) = \frac{\sigma^2}{n}`,
  'm9-f2': String.raw`P(X \ge a) \le \frac{E[X]}{a}\;\;(X \ge 0),\quad P(|X - \mu| \ge k\sigma) \le \frac{1}{k^2}`,
  'm9-f3': String.raw`\text{WLLN: }\lim_{n\to\infty} P(|M_n-\mu|\ge\varepsilon)=0,\quad \text{SLLN: }P\!\left(\lim_{n\to\infty} M_n = \mu\right)=1`,
  'm9-f4': String.raw`\frac{S_n - n\mu}{\sigma\sqrt{n}} = \frac{M_n - \mu}{\sigma/\sqrt{n}} \xrightarrow{\,d\,} \mathcal{N}(0, 1)`,
  'm9-f5': String.raw`\operatorname{Var}(M_A - M_B) = \frac{\sigma_A^2}{n} + \frac{\sigma_B^2}{n},\quad E[\max(M_A, M_B)] \approx \mu + \frac{\sigma}{\sqrt{\pi n}}`,
  // Module 10 (Week 14: Markov Chains & n-Step Probabilities)
  'm10-f1': String.raw`P(X_{n+1}=j \mid X_n=i, X_{n-1},\dots,X_0) = p_{ij},\quad \sum_{j} p_{ij} = 1`,
  'm10-f2': String.raw`p_{ij}(n+m) = \sum_{k} p_{ik}(n)\,p_{kj}(m),\quad \mathbf{P}^{(n)} = \mathbf{P}^n`,
  'm10-f3': String.raw`\mathbf{p}(n+1) = \mathbf{p}(n)\mathbf{P},\quad \mathbf{p}(n) = \mathbf{p}(0)\mathbf{P}^n`,
  'm10-f4': String.raw`s_n = s^* + (s_0 - s^*)(1 - a - b)^n,\quad s^* = \frac{a}{a+b}`,
  'm10-f5': String.raw`X_n = Y_{n-1}+Y_n\;\text{(Non-Markov)} \;\Rightarrow\; V_n = (Y_{n-1}, Y_n)\;\text{(4-state Markov)}`,
  'm10-f6': String.raw`\boldsymbol{\pi} = \boldsymbol{\pi}\mathbf{P},\quad \sum_{i} \pi_i = 1,\quad \text{Absorbing: } p_{ii} = 1`,
};

const UNICODE_SUBSCRIPT_CHAR_MAP: Record<string, string> = {
  '₀': '0',
  '₁': '1',
  '₂': '2',
  '₃': '3',
  '₄': '4',
  '₅': '5',
  '₆': '6',
  '₇': '7',
  '₈': '8',
  '₉': '9',
  'ᵢ': 'i',
  'ₐ': 'a',
  'ₘ': 'm',
  '₋': '-',
};

const UNICODE_SUPERSCRIPT_CHAR_MAP: Record<string, string> = {
  '⁰': '0',
  '¹': '1',
  '²': '2',
  '³': '3',
  '⁴': '4',
  '⁵': '5',
  '⁶': '6',
  '⁷': '7',
  '⁸': '8',
  '⁹': '9',
  'ᵇ': 'b',
  'ᶜ': 'c',
  '⁺': '+',
  '⁻': '-',
};

/**
 * Returns the canonical publication-quality LaTeX for a known formula ID,
 * or converts a raw Unicode math expression into KaTeX-safe LaTeX.
 */
export function mathExpressionToLatex(expression: string, formulaId?: string): string {
  if (formulaId && FORMULA_LATEX_OVERRIDES[formulaId]) {
    return FORMULA_LATEX_OVERRIDES[formulaId];
  }

  let out = expression.trim();

  // Common Unicode math operators and Greek letters
  out = out
    .replace(/−/g, '-')
    .replace(/×/g, String.raw`\times `)
    .replace(/·/g, String.raw`\cdot `)
    .replace(/≤/g, String.raw`\le `)
    .replace(/≥/g, String.raw`\ge `)
    .replace(/≠/g, String.raw`\neq `)
    .replace(/≈/g, String.raw`\approx `)
    .replace(/∈/g, String.raw`\in `)
    .replace(/∩/g, String.raw`\cap `)
    .replace(/∪/g, String.raw`\cup `)
    .replace(/⋃/g, String.raw`\bigcup `)
    .replace(/∅/g, String.raw`\emptyset `)
    .replace(/∑/g, String.raw`\sum `)
    .replace(/∫/g, String.raw`\int `)
    .replace(/∞/g, String.raw`\infty `)
    .replace(/∂/g, String.raw`\partial `)
    .replace(/√/g, String.raw`\sqrt `)
    .replace(/⇒/g, String.raw`\Rightarrow `)
    .replace(/⇔/g, String.raw`\Leftrightarrow `)
    .replace(/→/g, String.raw`\to `)
    .replace(/…/g, String.raw`\dots `)
    .replace(/λ/g, String.raw`\lambda `)
    .replace(/μ/g, String.raw`\mu `)
    .replace(/σ/g, String.raw`\sigma `)
    .replace(/ρ/g, String.raw`\rho `)
    .replace(/Φ/g, String.raw`\Phi `)
    .replace(/ε/g, String.raw`\varepsilon `)
    .replace(/π/g, String.raw`\pi `)
    .replace(/ω/g, String.raw`\omega `)
    .replace(/Ω/g, String.raw`\Omega `)
    .replace(/τ/g, String.raw`\tau `)
    .replace(/δ/g, String.raw`\delta `)
    .replace(/θ/g, String.raw`\theta `)
    .replace(/φ/g, String.raw`\varphi `)
    .replace(/α/g, String.raw`\alpha `)
    .replace(/β/g, String.raw`\beta `)
    .replace(/ℛ/g, String.raw`\mathcal{R}`)
    .replace(/ℚ/g, String.raw`\mathbb{Q}`)
    .replace(/ℤ/g, String.raw`\mathbb{Z}`)
    .replace(/Var\b/g, String.raw`\operatorname{Var}`)
    .replace(/Cov\b/g, String.raw`\operatorname{Cov}`);

  // Convert vector/matrix norms (‖A‖, ||Ax-b||) before single-pipe conditional spacing
  out = out
    .replace(/‖([^‖\n]+)‖/g, String.raw`\lVert $1 \rVert`)
    .replace(/\|\|([^\s|\n][^|\n]*?)\|\|/g, String.raw`\lVert $1 \rVert`);

  // Replace consecutive Unicode sub/superscript runs cleanly (e.g. z⁻¹ -> z^{-1}, ω₀ -> \omega_{0})
  out = out.replace(/[₀₁₂₃₄₅₆₇₈₉ᵢₐₘ₋]+/g, (run) => {
    const mapped = [...run].map((ch) => UNICODE_SUBSCRIPT_CHAR_MAP[ch] ?? ch).join('');
    return mapped.length > 1 ? `_{${mapped}}` : `_${mapped}`;
  });
  out = out.replace(/[⁺⁻⁰¹²³⁴⁵⁶⁷⁸⁹ᵇᶜ]+/g, (run) => {
    const mapped = [...run].map((ch) => UNICODE_SUPERSCRIPT_CHAR_MAP[ch] ?? ch).join('');
    return mapped.length > 1 ? `^{${mapped}}` : `^${mapped}`;
  });

  // Convert parenthesized exponents (e.g. 2^(E-127) -> 2^{E-127}, e^(-2t) -> e^{-2t})
  out = out.replace(/\^\(([^()\n]+)\)/g, '^{$1}');

  // Auto-brace multi-character subscripts (e.g. N_comp -> N_{\mathrm{comp}}, V_in -> V_{\mathrm{in}})
  // and signed or multi-character superscripts (e.g. z^-1 -> z^{-1}, 2^-149 -> 2^{-149}) so KaTeX never splits them.
  out = out.replace(/_([A-Za-z0-9]{2,})/g, (_, sub: string) =>
    /^[A-Za-z]{2,}$/.test(sub) ? `_{\\mathrm{${sub}}}` : `_{${sub}}`
  );
  out = out.replace(/\^([+-][A-Za-z0-9]+|[A-Za-z0-9]{2,})/g, '^{$1}');

  // Clean up spacing around pipe in conditional notation
  out = out.replace(/\s*\|\s*/g, String.raw` \mid `);

  return out;
}

const PROBLEM_PRIMARY_FORMULA_MAP: Record<string, string> = {
  ...SIGNALS_PROBLEM_PRIMARY_FORMULA_MAP,
  ...LINALG_PROBLEM_PRIMARY_FORMULA_MAP,
  ...IEEE754_PROBLEM_PRIMARY_FORMULA_MAP,
  ...MICROPROCESSOR_PROBLEM_PRIMARY_FORMULA_MAP,
  ...ENG_MATH_PROBLEM_PRIMARY_FORMULA_MAP,
  ...GERMAN_PROBLEM_PRIMARY_FORMULA_MAP,
  'prob-m1-p1': 'm1-f3',
  'prob-m1-p2': 'm1-f5',
  'prob-m1-p3': 'm1-f6',
  'prob-m1-p4': 'm1-f5',
  'prob-m2-p1': 'm2-f3',
  'prob-m2-p2': 'm2-f1',
  'prob-m2-p3': 'm2-f5',
  'prob-m3-p1': 'm3-f1',
  'prob-m3-p2': 'm3-f2',
  'prob-m3-p3': 'm3-f4',
  'prob-m3-p4': 'm3-f3',
  'prob-m3-p5': 'm3-f2',
  'prob-m4-p1': 'm4-f3',
  'prob-m4-p2': 'm4-f4',
  'prob-m4-p3': 'm4-f5',
  'prob-m5-p1': 'm5-f2',
  'prob-m5-p2': 'm5-f2',
  'prob-m5-p3': 'm5-f5',
  'prob-m6-p1': 'm6-f2',
  'prob-m6-p2': 'm6-f1',
  'prob-m6-p3': 'm6-f1',
  'prob-m7-p1': 'm7-f1',
  'prob-m7-p2': 'm7-f3',
  'prob-m7-p3': 'm7-f2',
  'prob-m7-p4': 'm7-f5',
  'prob-m8-p1': 'm8-f2',
  'prob-m8-p2': 'm8-f5',
  'prob-m8-p3': 'm8-f2',
  'prob-m8-p4': 'm8-f4',
  'prob-m9-p1': 'm9-f2',
  'prob-m9-p2': 'm9-f4',
  'prob-m9-p3': 'm9-f5',
  'prob-m9-p4': 'm9-f1',
  'prob-m10-p1': 'm10-f2',
  'prob-m10-p2': 'm10-f4',
  'prob-m10-p3': 'm10-f2',
  'prob-m10-p4': 'm10-f3',
  'prob-m10-p5': 'm10-f6',
  'prob-m10-p6': 'm10-f5',
};

export function getPrimaryFormulaIdForProblem(problemId: string): string | undefined {
  return PROBLEM_PRIMARY_FORMULA_MAP[problemId];
}

/**
 * Returns true when a formula condition contains natural-language prose words
 * (e.g. "{Bᵢ} is a partition of S") that should render in crisp monospace rather
 * than italic math-mode variables.
 */
export function isProseCondition(condition: string): boolean {
  return /\b[a-z]{3,}\b/i.test(condition);
}

export function getAllFormulaLatexOverrideIds(): string[] {
  return Object.keys(FORMULA_LATEX_OVERRIDES);
}
