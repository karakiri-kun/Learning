/**
 * Curated publication-grade KaTeX LaTeX overrides for all 50 IEEE Std 754-2019
 * mathematical formulas (Modules 1–10) and primary-formula links for all 34 problems.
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

  // Module 5: NaN Payloads, Signed Zero, Comparisons & totalOrder
  'ieee-m5-f1': String.raw`E = 2^w - 1,\; f \ne 0:\quad \begin{cases} d_1 = 1 \implies \mathrm{qNaN} \\ d_1 = 0,\; \text{payload} \ne 0 \implies \mathrm{sNaN} \end{cases}`,
  'ieee-m5-f2': String.raw`-\infty < x < +\infty,\qquad \operatorname{sign}(x \cdot y) = \operatorname{sign}(x) \oplus \operatorname{sign}(y),\qquad (+0)+(-0) = +0`,
  'ieee-m5-f3': String.raw`\operatorname{negate}(x) = \operatorname{flipSign}(x),\qquad \operatorname{abs}(x) = \operatorname{clearSign}(x),\qquad \operatorname{copySign}(x, y)`,
  'ieee-m5-f4': String.raw`\mathrm{NaN}\text{ unordered} \;\Longrightarrow\; \neg(x < y) = \mathrm{true}\;\;\text{while}\;\;(x \ge y) = \mathrm{false}`,
  'ieee-m5-f5': String.raw`-\mathrm{qNaN} < -\mathrm{sNaN} < -\infty < -1 < -0 < +0 < +1 < +\infty < +\mathrm{sNaN} < +\mathrm{qNaN}`,

  // Module 6: FMA, IEEE remainder, scaleB & Pmin Round-Trip
  'ieee-m6-f1': String.raw`\operatorname{fma}(x, y, z) = \operatorname{round}\!\bigl(x \cdot y + z\bigr)\qquad (\text{single rounding})`,
  'ieee-m6-f2': String.raw`\operatorname{remainder}(x, y) = x - y \cdot n,\qquad n = \operatorname{roundTiesToEven}\!\left(\frac{x}{y}\right)`,
  'ieee-m6-f3': String.raw`\operatorname{scaleB}(x, N) = x \cdot b^{N},\qquad \operatorname{logB}(x) = \lfloor \log_b |x| \rfloor`,
  'ieee-m6-f4': String.raw`P_{\min}(bf) = 1 + \bigl\lceil p \log_{10}(2) \bigr\rceil \;\in\; \{5,\, 9,\, 17,\, 36\}`,
  'ieee-m6-f5': String.raw`\pm\mathtt{0x1.}H\mathtt{p}\!\pm\!e \;=\; \pm\!\left(1 + \frac{H}{16^k}\right) \cdot 2^{e}`,

  // Module 7: Exceptions, Sticky Status Flags & Alternate Handling
  'ieee-m7-f1': String.raw`\mathrm{Flags} = \{\mathrm{INV},\, \mathrm{DZ},\, \mathrm{OFL},\, \mathrm{UFL},\, \mathrm{INX}\},\qquad \lvert\operatorname{raised}(\mathrm{op})\rvert \le 2`,
  'ieee-m7-f2': String.raw`\tfrac{0}{0},\; \infty-\infty,\; 0\cdot\infty,\; \tfrac{\infty}{\infty},\; \sqrt{x<0},\; \mathrm{sNaN} \;\Longrightarrow\; \mathrm{qNaN} + \mathrm{INV}`,
  'ieee-m7-f3': String.raw`\frac{x \ne 0}{\pm 0} \;\Longrightarrow\; \pm\infty + \mathrm{DZ}\qquad (\text{exact pole, no }\mathrm{INV}/\mathrm{INX})`,
  'ieee-m7-f4': String.raw`\mathrm{OFL} \;\Longrightarrow\; \mathrm{INX};\qquad \mathrm{RNE}/\mathrm{RNA} \to \pm\infty,\quad \mathrm{RTZ} \to \pm x_{\max}`,
  'ieee-m7-f5': String.raw`\mathrm{UFL} \;\Longleftrightarrow\; \text{tiny} \wedge \text{inexact}\qquad (\text{exact subnormal} \implies 0\text{ flags})`,

  // Module 8: Decimal Cohorts, DPD Encodings & quantize(x, y)
  'ieee-m8-f1': String.raw`x = (-1)^s \cdot 10^{q} \cdot c,\qquad \text{max cohort size} = p - n + 1`,
  'ieee-m8-f2': String.raw`B = e_{\max} + p - 2:\quad \text{d32}\;(7,96,101),\;\; \text{d64}\;(16,384,398),\;\; \text{d128}\;(34,6144,6176)`,
  'ieee-m8-f3': String.raw`3\text{ digits}\;(1000) \;\longrightarrow\; 10\text{ bits}\;(1024 = 1000\text{ canonical} + 24\text{ non-canonical})`,
  'ieee-m8-f4': String.raw`Q_{\mathrm{pref}}(x \pm y) = \min\bigl(Q(x),\, Q(y)\bigr),\qquad Q_{\mathrm{pref}}(x \cdot y) = Q(x) + Q(y)`,
  'ieee-m8-f5': String.raw`\operatorname{quantize}(x, y) \approx x\;\;\text{with}\;\; Q(\mathrm{res}) = Q(y)\quad \bigl(\text{overflow} \implies \mathrm{qNaN} + \mathrm{INV}\bigr)`,

  // Module 9: 2019 Augmented Arithmetic, min/max, π-Trig, pow Variants & Reductions
  'ieee-m9-f1': String.raw`\operatorname{augmentedAddition}(x, y) = (h, t),\quad h = \operatorname{roundTiesTowardZero}(x+y),\quad h + t = x + y`,
  'ieee-m9-f2': String.raw`\operatorname{minimum}(-0,+0)=-0,\;\; \operatorname{minimum}(\mathrm{qNaN},1)=\mathrm{qNaN},\;\; \operatorname{minimumNumber}(\mathrm{qNaN},1)=1`,
  'ieee-m9-f3': String.raw`\operatorname{sinPi}(x) = \sin(\pi x),\qquad \operatorname{cosPi}(x) = \cos(\pi x),\qquad \operatorname{cosPi}\!\left(n + \tfrac{1}{2}\right) = +0`,
  'ieee-m9-f4': String.raw`\operatorname{pow}(1,\mathrm{qNaN})=1,\;\; \operatorname{pow}(\mathrm{qNaN},0)=1 \;\big|\; \operatorname{powr}(1,\mathrm{qNaN})=\mathrm{qNaN},\;\; \operatorname{powr}(0,0)=\mathrm{qNaN}`,
  'ieee-m9-f5': String.raw`\mathrm{sum},\; \mathrm{dot},\; \mathrm{scaledProd}\;(\text{1 rounding});\quad \operatorname{getPayload}(x),\; \operatorname{setPayload}(pl)`,

  // Module 10: Expression Evaluation Rules, Value-Changing Optimizations & Reproducibility
  'ieee-m10-f1': String.raw`\mathrm{preferredWidthNone} \to \text{operand width}\;\big|\; \mathrm{preferredWidthFormat} \to \text{widened}\;(\text{double rounding})`,
  'ieee-m10-f2': String.raw`(a+b)+c \ne a+(b+c),\qquad a\cdot b+c \ne \operatorname{fma}(a,b,c),\qquad (+0)+(-0) = +0 \ne -0`,
  'ieee-m10-f3': String.raw`\text{Reproducible Formats} = \text{Arithmetic Formats} \cap \text{Interchange Formats}`,
  'ieee-m10-f4': String.raw`\text{Reproducible Flags} = \{\mathrm{INV},\, \mathrm{DZ},\, \mathrm{OFL}\},\qquad \text{Non-Reproducible} = \{\mathrm{UFL},\, \mathrm{INX}\}`,
  'ieee-m10-f5': String.raw`\neg\text{value-changing opt} \;\wedge\; \neg\mathrm{sNaN} \;\wedge\; \neg\operatorname{fma}(0,\infty,\mathrm{qNaN}) \;\wedge\; \text{unbounded } H`,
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
  'ieee-m5-p1': 'ieee-m5-f1',
  'ieee-m5-p2': 'ieee-m5-f3',
  'ieee-m5-p3': 'ieee-m5-f5',
  'ieee-m6-p1': 'ieee-m6-f1',
  'ieee-m6-p2': 'ieee-m6-f2',
  'ieee-m6-p3': 'ieee-m6-f4',
  'ieee-m7-p1': 'ieee-m7-f1',
  'ieee-m7-p2': 'ieee-m7-f4',
  'ieee-m7-p3': 'ieee-m7-f5',
  'ieee-m8-p1': 'ieee-m8-f1',
  'ieee-m8-p2': 'ieee-m8-f2',
  'ieee-m8-p3': 'ieee-m8-f5',
  'ieee-m9-p1': 'ieee-m9-f4',
  'ieee-m9-p2': 'ieee-m9-f3',
  'ieee-m9-p3': 'ieee-m9-f1',
  'ieee-m9-p4': 'ieee-m9-f2',
  'ieee-m10-p1': 'ieee-m10-f2',
  'ieee-m10-p2': 'ieee-m10-f4',
  'ieee-m10-p3': 'ieee-m10-f5',
  'ieee-m10-p4': 'ieee-m10-f3',
};
