/**
 * Curated publication-grade KaTeX LaTeX overrides for all 58 Signals & Systems
 * formulas (Modules 1–11) and primary-formula links for all 37 worked problems.
 */

export const SIGNALS_FORMULA_LATEX_OVERRIDES: Record<string, string> = {
  // Module 1: Signal Classification & Operations
  'sns-m1-f1': String.raw`x_e(t) = \tfrac{1}{2}\bigl[x(t) + x(-t)\bigr],\quad x_o(t) = \tfrac{1}{2}\bigl[x(t) - x(-t)\bigr]`,
  'sns-m1-f2': String.raw`x(t) = x(t + T),\quad x[n] = x[n + N],\quad \frac{\Omega}{2\pi} = \frac{m}{N} \in \mathbb{Q}`,
  'sns-m1-f3': String.raw`v(t) = x(t - b) \;\Rightarrow\; y(t) = v(at) = x(at - b)`,
  'sns-m1-f4': String.raw`e^{j\theta} = \cos(\theta) + j\sin(\theta),\quad x[n] = e^{j\Omega n}`,
  'sns-m1-f5': String.raw`\delta(t) = \frac{du(t)}{dt},\quad \int_{-\infty}^{\infty}\delta(t)\,dt = 1,\quad \delta[n] = u[n] - u[n - 1]`,

  // Module 2: System Classification & Properties
  'sns-m2-f1': String.raw`|x(t)| \le M_x < \infty \;\Rightarrow\; |y(t)| \le M_y < \infty`,
  'sns-m2-f2': String.raw`H\{a_1 x_1 + a_2 x_2\} = a_1 H\{x_1\} + a_2 H\{x_2\}`,
  'sns-m2-f3': String.raw`S^{t_0} H\{x(t)\} = H\!\bigl\{S^{t_0} x(t)\bigr\}`,
  'sns-m2-f4': String.raw`y(t_0)\;\text{depends only on } x(t)\text{ for } t \le t_0 \quad (\text{memoryless: } t = t_0)`,
  'sns-m2-f5': String.raw`H^{\mathrm{inv}}\!\bigl\{H\{x\}\bigr\} = x`,

  // Module 3: Discrete-Time Systems & Delay Operator R
  'sns-m3-f1': String.raw`Y = \mathcal{R}X \;\Leftrightarrow\; y[n] = x[n - 1] \;\Leftrightarrow\; y[n + 1] = x[n]`,
  'sns-m3-f2': String.raw`Y = (1 - \mathcal{R})X,\quad Y_2 = (1 - \mathcal{R})^2 X = (1 - 2\mathcal{R} + \mathcal{R}^2)X`,
  'sns-m3-f3': String.raw`Y = \frac{1}{1 - \mathcal{R}}X = \bigl(1 + \mathcal{R} + \mathcal{R}^2 + \cdots\bigr)X`,
  'sns-m3-f4': String.raw`Y = X + p_0 \mathcal{R}Y \;\Rightarrow\; \frac{Y}{X} = \frac{1}{1 - p_0\mathcal{R}} \;\Rightarrow\; h[n] = p_0^n u[n]`,
  'sns-m3-f5': String.raw`|p_0| < 1\;\text{(converges)},\quad |p_0| = 1\;\text{(persists)},\quad |p_0| > 1\;\text{(diverges)}`,

  // Module 4: Feedback, Poles & Modes
  'sns-m4-f1': String.raw`H(z) = H(\mathcal{R})\big|_{\mathcal{R}=1/z},\quad \text{poles} = \text{roots of denominator of } H(z)`,
  'sns-m4-f2': String.raw`\frac{1}{(1 - p_0\mathcal{R})(1 - p_1\mathcal{R})} = \frac{A}{1 - p_0\mathcal{R}} + \frac{B}{1 - p_1\mathcal{R}}`,
  'sns-m4-f3': String.raw`p_0 > 1\;\text{(grow)},\; 0 < p_0 < 1\;\text{(decay)},\; -1 < p_0 < 0\;\text{(alt. decay)},\; p_0 < -1\;\text{(alt. grow)}`,
  'sns-m4-f4': String.raw`H(z) = \frac{z^2}{z^2 - z - 1},\quad z_0 = \varphi = \frac{1 + \sqrt{5}}{2} \approx 1.618,\quad z_1 = -\frac{1}{\varphi}`,
  'sns-m4-f5': String.raw`z = r e^{\pm j\Omega} \;\Rightarrow\; h[n] \propto r^n \sin(\Omega n + \theta)`,

  // Module 5: Z-Transform & ROC
  'sns-m5-f1': String.raw`X(z) = \sum_{n=-\infty}^{\infty} x[n]\,z^{-n}`,
  'sns-m5-f2': String.raw`\alpha^n u[n] \leftrightarrow \frac{z}{z - \alpha}\;(|z| > |\alpha|),\quad -\alpha^n u[-1 - n] \leftrightarrow \frac{z}{z - \alpha}\;(|z| < |\alpha|)`,
  'sns-m5-f3': String.raw`x[n - 1] \leftrightarrow z^{-1} X(z),\quad (x_1 * x_2)[n] \leftrightarrow X_1(z)\,X_2(z)`,
  'sns-m5-f4': String.raw`n\,x[n] \leftrightarrow -z\,\frac{dX(z)}{dz},\quad (n + 1)u[n] \leftrightarrow \left(\frac{z}{z - 1}\right)^{\!2}\;(|z| > 1)`,
  'sns-m5-f5': String.raw`\text{BIBO Stable} \;\Leftrightarrow\; \text{ROC includes } |z| = 1 \quad (\text{causal: all } |p_k| < 1)`,

  // Module 6: Analog-to-Digital Converter (ADC)
  'sns-m6-f1': String.raw`x[n] = x(nT_s),\quad x_\delta(t) = x(t)\sum_{n=-\infty}^{\infty}\delta(t - nT_s)`,
  'sns-m6-f2': String.raw`F_s \ge 2 f_{\max}\;\left(T_s \le \frac{1}{2 f_{\max}}\right),\quad f_{s,\mathrm{eng}} \ge 2.2 f_{\max}`,
  'sns-m6-f3': String.raw`\frac{2 f_H}{n} \le F_s \le \frac{2 f_L}{n - 1},\quad n = \left\lfloor \frac{f_H}{B} \right\rfloor,\quad B = f_H - f_L`,
  'sns-m6-f4': String.raw`L = 2^B,\quad V_{\mathrm{fs}} = V_{\max} - V_{\min},\quad q = \frac{V_{\mathrm{fs}}}{2^B - 1} \approx \frac{V_{\mathrm{fs}}}{2^B}`,
  'sns-m6-f5': String.raw`e_{\max} = \frac{q}{2}\quad (\text{half of } 1\text{ LSB})`,

  // Module 7: Laplace Transform
  'sns-m7-f1': String.raw`X(s) = \int_{-\infty}^{\infty} x(t)\,e^{-st}\,dt,\quad s = \sigma + j\omega`,
  'sns-m7-f2': String.raw`e^{-at}u(t) \leftrightarrow \frac{1}{s + a}\;(\operatorname{Re}(s) > -a),\quad e^{-|t|} \leftrightarrow \frac{2}{1 - s^2}\;(-1 < \operatorname{Re}(s) < 1)`,
  'sns-m7-f3': String.raw`\frac{dx}{dt} \leftrightarrow sX(s),\quad \int_{-\infty}^{t} x(\tau)\,d\tau \leftrightarrow \frac{X(s)}{s},\quad x(t - T) \leftrightarrow e^{-sT}X(s)`,
  'sns-m7-f4': String.raw`x(0^+) = \lim_{s\to\infty} sX(s),\quad x(\infty) = \lim_{s\to 0} sX(s)`,
  'sns-m7-f5': String.raw`X(j\omega) = X(s)\big|_{s=j\omega} \;\Leftrightarrow\; \text{ROC contains } \operatorname{Re}(s) = 0`,
  'sns-m7-f6': String.raw`H(s) = \frac{\omega_n^2}{s^2 + 2\zeta\omega_n s + \omega_n^2},\quad p = -\zeta\omega_n \pm j\omega_n\sqrt{1 - \zeta^2}`,

  // Module 8: Convolution (DT & CT)
  'sns-m8-f1': String.raw`y[n] = (x * h)[n] = \sum_{k=-\infty}^{\infty} x[k]\,h[n - k]`,
  'sns-m8-f2': String.raw`y(t) = (x * h)(t) = \int_{-\infty}^{\infty} x(\tau)\,h(t - \tau)\,d\tau`,
  'sns-m8-f3': String.raw`\bigl(\alpha^n u[n]\bigr) * \bigl(\alpha^n u[n]\bigr) = (n + 1)\,\alpha^n u[n]`,
  'sns-m8-f4': String.raw`\bigl(e^{-at}u(t)\bigr) * \bigl(e^{-at}u(t)\bigr) = t\,e^{-at}u(t)`,
  'sns-m8-f5': String.raw`\operatorname{supp}(x) = [a, b],\; \operatorname{supp}(h) = [c, d] \;\Rightarrow\; \operatorname{supp}(x * h) = [a + c,\; b + d]`,

  // Module 9: Fourier Series & RC Filtering
  'sns-m9-f1': String.raw`a_k = \frac{1}{T}\int_{T} x(t)\,e^{-jk\omega_0 t}\,dt,\quad x(t) = \sum_{k=-\infty}^{\infty} a_k\,e^{jk\omega_0 t}`,
  'sns-m9-f2': String.raw`a_k = \frac{1}{j\pi k}\;(k\text{ odd}),\quad a_k = 0\;(k\text{ even})`,
  'sns-m9-f3': String.raw`\frac{dx}{dt} \leftrightarrow jk\omega_0 a_k,\quad b_k = -\frac{1}{2k^2\pi^2}\;(k\text{ odd, triangle }\pm\tfrac{1}{8})`,
  'sns-m9-f4': String.raw`e^{j\omega t} \xrightarrow{\text{LTI}} H(j\omega)\,e^{j\omega t},\quad y(t) = \sum_{k=-\infty}^{\infty} a_k H(jk\omega_0)\,e^{jk\omega_0 t}`,
  'sns-m9-f5': String.raw`|H(j\omega)| = \frac{1}{\sqrt{1 + (\omega RC)^2}},\quad \angle H(j\omega) = -\arctan(\omega RC),\quad \omega_c = \frac{1}{RC}`,
  'sns-m9-f6': String.raw`|H(j\omega)|_{\mathrm{dB}} = 20\log_{10}|H(j\omega)|,\quad \frac{1}{T}\int_T |x(t)|^2\,dt = \sum_{k=-\infty}^{\infty} |a_k|^2`,

  // Module 10: Continuous-Time Fourier Transform
  'sns-m10-f1': String.raw`X(j\omega) = \int_{-\infty}^{\infty} x(t)\,e^{-j\omega t}\,dt,\quad x(t) = \frac{1}{2\pi}\int_{-\infty}^{\infty} X(j\omega)\,e^{j\omega t}\,d\omega`,
  'sns-m10-f2': String.raw`\operatorname{rect}\!\left(\frac{t}{T}\right) \leftrightarrow T\operatorname{sinc}\!\left(\frac{\omega T}{2}\right),\quad H_{\mathrm{LPF}}(j\omega) = \mathbf{1}_{|\omega|<\omega_c} \leftrightarrow \frac{\sin(\omega_c t)}{\pi t}`,
  'sns-m10-f3': String.raw`x(at) \leftrightarrow \frac{1}{|a|}X\!\left(\frac{\omega}{a}\right),\quad X(0) = \int_{-\infty}^{\infty} x(t)\,dt,\quad x(0) = \frac{1}{2\pi}\int_{-\infty}^{\infty} X(j\omega)\,d\omega`,
  'sns-m10-f4': String.raw`x(t - t_0) \leftrightarrow e^{-j\omega t_0}X(j\omega),\quad x(t)e^{j\omega_0 t} \leftrightarrow X\bigl(j(\omega - \omega_0)\bigr),\quad X(t) \leftrightarrow 2\pi x(-\omega)`,
  'sns-m10-f5': String.raw`(x * h)(t) \leftrightarrow X(j\omega)\,H(j\omega),\quad x(t)\,y(t) \leftrightarrow \frac{1}{2\pi}(X * Y)(j\omega)`,

  // Module 11: DTFT, DFT & FFT
  'sns-m11-f1': String.raw`X(e^{j\omega}) = \sum_{n=-\infty}^{\infty} x[n]\,e^{-j\omega n},\quad x[n] = \frac{1}{2\pi}\int_{-\pi}^{\pi} X(e^{j\omega})\,e^{j\omega n}\,d\omega`,
  'sns-m11-f2': String.raw`a^n u[n] \leftrightarrow \frac{1}{1 - a e^{-j\omega}}\;(|a|<1),\quad H_{\mathrm{LPF}}(|\omega|<W) \leftrightarrow \frac{\sin(Wn)}{\pi n}`,
  'sns-m11-f3': String.raw`X[k] = \sum_{n=0}^{N-1} x[n]\,W_N^{nk},\quad W_N = e^{-j2\pi/N},\quad x[n] = \frac{1}{N}\sum_{k=0}^{N-1} X[k]\,W_N^{-nk}`,
  'sns-m11-f4': String.raw`W_4^0 = 1,\quad W_4^1 = -j,\quad W_4^2 = -1,\quad W_4^3 = +j`,
  'sns-m11-f5': String.raw`M_{\mathrm{DFT}} = 4N^2,\quad M_{\mathrm{FFT}} = 2N\log_2(N),\quad \text{Speedup} = \frac{2N}{\log_2(N)}`,
  'sns-m11-f6': String.raw`\mathrm{DFT}\{x \circledast_N h\} = X[k]\,H[k],\quad \text{Linear match requires } N \ge L_x + L_h - 1`,
};

export const SIGNALS_PROBLEM_PRIMARY_FORMULA_MAP: Record<string, string> = {
  'sns-m1-p1': 'sns-m1-f1',
  'sns-m1-p2': 'sns-m1-f3',
  'sns-m1-p3': 'sns-m1-f4',
  'sns-m2-p1': 'sns-m2-f1',
  'sns-m2-p2': 'sns-m2-f3',
  'sns-m2-p3': 'sns-m2-f2',
  'sns-m3-p1': 'sns-m3-f2',
  'sns-m3-p2': 'sns-m3-f2',
  'sns-m3-p3': 'sns-m3-f4',
  'sns-m3-p4': 'sns-m3-f3',
  'sns-m4-p1': 'sns-m4-f2',
  'sns-m4-p2': 'sns-m4-f4',
  'sns-m4-p3': 'sns-m4-f5',
  'sns-m4-p4': 'sns-m4-f3',
  'sns-m5-p1': 'sns-m5-f2',
  'sns-m5-p2': 'sns-m5-f3',
  'sns-m5-p3': 'sns-m5-f4',
  'sns-m6-p1': 'sns-m6-f2',
  'sns-m6-p2': 'sns-m6-f4',
  'sns-m6-p3': 'sns-m6-f5',
  'sns-m6-p4': 'sns-m6-f2',
  'sns-m6-p5': 'sns-m6-f1',
  'sns-m7-p1': 'sns-m7-f5',
  'sns-m7-p2': 'sns-m7-f4',
  'sns-m7-p3': 'sns-m7-f2',
  'sns-m7-p4': 'sns-m7-f6',
  'sns-m8-p1': 'sns-m8-f1',
  'sns-m8-p2': 'sns-m8-f3',
  'sns-m8-p3': 'sns-m8-f2',
  'sns-m9-p1': 'sns-m9-f2',
  'sns-m9-p2': 'sns-m9-f3',
  'sns-m9-p3': 'sns-m9-f5',
  'sns-m9-p4': 'sns-m9-f6',
  'sns-m9-p5': 'sns-m9-f6',
  'sns-m10-p1': 'sns-m10-f2',
  'sns-m10-p2': 'sns-m10-f3',
  'sns-m10-p3': 'sns-m10-f4',
  'sns-m10-p4': 'sns-m10-f4',
  'sns-m11-p1': 'sns-m11-f2',
  'sns-m11-p2': 'sns-m11-f4',
  'sns-m11-p3': 'sns-m11-f5',
  'sns-m11-p4': 'sns-m11-f4',
  'sns-m11-p5': 'sns-m11-f6',
};
