/**
 * Curated publication-grade KaTeX LaTeX overrides for all 50 Linear Algebra (VMLS)
 * formulas (Modules 1–10) and primary-formula links for all 32 worked problems.
 */

export const LINALG_FORMULA_LATEX_OVERRIDES: Record<string, string> = {
  // Module 1: Vectors, Linear Combinations, Inner Products & Flops
  'la-m1-f1': String.raw`\mathbf{x} = (\mathbf{a}, \mathbf{b}, \mathbf{c}) \in \mathbb{R}^{k+m+p},\quad \mathbf{x} = \sum_{i=1}^{n} x_i \mathbf{e}_i`,
  'la-m1-f2': String.raw`\mathbf{y} = \beta_1 \mathbf{a}_1 + \beta_2 \mathbf{a}_2 + \cdots + \beta_m \mathbf{a}_m`,
  'la-m1-f3': String.raw`\mathbf{a}^{\!\top}\mathbf{b} = \sum_{i=1}^{n} a_i b_i,\quad \mathrm{NPV} = \mathbf{d}^{\!\top}\mathbf{c},\quad d_t = (1 + r)^{-(t-1)}`,
  'la-m1-f4': String.raw`\mathbf{x}+\mathbf{y}: n\text{ flops},\quad \alpha\mathbf{x}: n\text{ flops},\quad \mathbf{a}^{\!\top}\mathbf{b}: 2n - 1 \approx 2n\text{ flops}`,
  'la-m1-f5': String.raw`\operatorname{nnz}(\mathbf{x}) = \bigl|\{i : x_i \ne 0\}\bigr| \le n`,

  // Module 2: Linear & Affine Functions, Taylor & Regression
  'la-m2-f1': String.raw`f(\alpha\mathbf{x} + \beta\mathbf{y}) = \alpha f(\mathbf{x}) + \beta f(\mathbf{y})\quad \forall\,\mathbf{x},\mathbf{y}\in\mathbb{R}^n,\;\alpha,\beta\in\mathbb{R}`,
  'la-m2-f2': String.raw`f(\mathbf{x}) = \mathbf{a}^{\!\top}\mathbf{x}\quad \text{where } a_i = f(\mathbf{e}_i)`,
  'la-m2-f3': String.raw`f(\mathbf{x}) = \mathbf{a}^{\!\top}\mathbf{x} + b \;\Longleftrightarrow\; f(\alpha\mathbf{x}+\beta\mathbf{y}) = \alpha f(\mathbf{x}) + \beta f(\mathbf{y})\;\;(\alpha + \beta = 1)`,
  'la-m2-f4': String.raw`\hat{f}(\mathbf{x}) = f(\mathbf{z}) + \nabla f(\mathbf{z})^{\!\top}(\mathbf{x} - \mathbf{z})`,
  'la-m2-f5': String.raw`\hat{y} = \mathbf{x}^{\!\top}\boldsymbol{\beta} + v`,

  // Module 3: Norms, RMS, Distance, Angle & Correlation
  'la-m3-f1': String.raw`\|\mathbf{x}\| = \sqrt{\mathbf{x}^{\!\top}\mathbf{x}},\quad \operatorname{rms}(\mathbf{x}) = \frac{\|\mathbf{x}\|}{\sqrt{n}}`,
  'la-m3-f2': String.raw`k \le \frac{\|\mathbf{x}\|^2}{a^2},\quad \frac{k}{n} \le \left(\frac{\operatorname{rms}(\mathbf{x})}{a}\right)^{\!2}`,
  'la-m3-f3': String.raw`\tilde{\mathbf{x}} = \mathbf{x} - \operatorname{avg}(\mathbf{x})\mathbf{1},\quad \operatorname{std}(\mathbf{x}) = \operatorname{rms}(\tilde{\mathbf{x}}),\quad \operatorname{rms}(\mathbf{x})^2 = \operatorname{avg}(\mathbf{x})^2 + \operatorname{std}(\mathbf{x})^2`,
  'la-m3-f4': String.raw`\bigl|\mathbf{a}^{\!\top}\mathbf{b}\bigr| \le \|\mathbf{a}\|\,\|\mathbf{b}\|,\quad \angle(\mathbf{a},\mathbf{b}) = \arccos\!\left(\frac{\mathbf{a}^{\!\top}\mathbf{b}}{\|\mathbf{a}\|\,\|\mathbf{b}\|}\right)`,
  'la-m3-f5': String.raw`\rho = \frac{\tilde{\mathbf{a}}^{\!\top}\tilde{\mathbf{b}}}{\|\tilde{\mathbf{a}}\|\,\|\tilde{\mathbf{b}}\|} = \cos\angle(\tilde{\mathbf{a}},\tilde{\mathbf{b}}) \in [-1, 1]`,

  // Module 4: Matrices, Incidence, Dirichlet Energy & Toeplitz
  'la-m4-f1': String.raw`\mathbf{y} = A\mathbf{x} = \sum_{j=1}^{n} x_j \mathbf{a}_j,\quad \text{dense: } 2mn\text{ flops},\quad \text{sparse: } 2\operatorname{nnz}(A)\text{ flops}`,
  'la-m4-f2': String.raw`\|A\|_F = \sqrt{\sum_{i=1}^{m}\sum_{j=1}^{n} A_{ij}^2}`,
  'la-m4-f3': String.raw`R(\theta) = \begin{bmatrix}\cos\theta & -\sin\theta \\ \sin\theta & \cos\theta\end{bmatrix}`,
  'la-m4-f4': String.raw`(A\mathbf{x})_i = \text{net outflow},\quad \mathbf{u} = A^{\!\top}\mathbf{v},\quad \mathcal{D}(\mathbf{v}) = \|A^{\!\top}\mathbf{v}\|^2`,
  'la-m4-f5': String.raw`\mathbf{c} = \mathbf{a} * \mathbf{b} = T(\mathbf{b})\mathbf{a} \in \mathbb{R}^{n+m-1},\quad c_k = \sum_{i+j=k+1} a_i b_j`,

  // Module 5: Linear Equations, Jacobian & Chemical Balancing
  'la-m5-f1': String.raw`f(\mathbf{x}) = A\mathbf{x},\quad A = \begin{bmatrix} f(\mathbf{e}_1) & f(\mathbf{e}_2) & \cdots & f(\mathbf{e}_n) \end{bmatrix} \in \mathbb{R}^{m\times n}`,
  'la-m5-f2': String.raw`\boldsymbol{\delta}^{\mathrm{dem}} = E\,\boldsymbol{\delta}^{\mathrm{price}}`,
  'la-m5-f3': String.raw`\hat{f}(\mathbf{x}) = f(\mathbf{z}) + Df(\mathbf{z})(\mathbf{x} - \mathbf{z}),\quad \bigl[Df(\mathbf{z})\bigr]_{ij} = \frac{\partial f_i(\mathbf{z})}{\partial x_j}`,
  'la-m5-f4': String.raw`\hat{\mathbf{y}}^d = X^{\!\top}\boldsymbol{\beta} + v\mathbf{1}_N\quad (X \in \mathbb{R}^{n\times N})`,
  'la-m5-f5': String.raw`\begin{bmatrix} R & -P \end{bmatrix}\begin{bmatrix}\mathbf{a} \\ \mathbf{b}\end{bmatrix} = \mathbf{0},\quad a_1 = 1`,

  // Module 6: Linear Dynamical Systems (Leslie & SIRD)
  'la-m6-f1': String.raw`\mathbf{x}_{t+1} = A\mathbf{x}_t \;\Longrightarrow\; \mathbf{x}_t = A^t \mathbf{x}_0`,
  'la-m6-f2': String.raw`\mathbf{x}_{t+1} = A_t \mathbf{x}_t + B_t \mathbf{u}_t + \mathbf{c}_t`,
  'la-m6-f3': String.raw`\mathbf{z}_t = (\mathbf{x}_t, \mathbf{x}_{t-1}, \dots, \mathbf{x}_{t-K+1}) \;\Longrightarrow\; \mathbf{z}_{t+1} = \tilde{A}\mathbf{z}_t`,
  'la-m6-f4': String.raw`(\mathbf{x}_{t+1})_1 = \mathbf{b}^{\!\top}\mathbf{x}_t,\quad (\mathbf{x}_{t+1})_{i+1} = (1 - d_i)(\mathbf{x}_t)_i`,
  'la-m6-f5': String.raw`\mathbf{x}_t = (S_t, I_t, R_t, D_t)^{\!\top},\quad \mathbf{1}^{\!\top} A = \mathbf{1}^{\!\top}`,

  // Module 7: Least Squares, Normal Equations & QR
  'la-m7-f1': String.raw`\min_{\mathbf{x}}\; \|A\mathbf{x} - \mathbf{b}\|^2 = \|\mathbf{r}\|^2,\quad \mathbf{r} = A\mathbf{x} - \mathbf{b}`,
  'la-m7-f2': String.raw`A^{\!\top}(A\hat{\mathbf{x}} - \mathbf{b}) = \mathbf{0} \;\Longleftrightarrow\; \hat{\mathbf{r}} \perp \operatorname{range}(A)`,
  'la-m7-f3': String.raw`(A^{\!\top} A)\hat{\mathbf{x}} = A^{\!\top}\mathbf{b} \;\Longrightarrow\; \hat{\mathbf{x}} = (A^{\!\top} A)^{-1} A^{\!\top}\mathbf{b} = A^{\dagger}\mathbf{b}`,
  'la-m7-f4': String.raw`A = QR \;\Longrightarrow\; R\hat{\mathbf{x}} = Q^{\!\top}\mathbf{b}\quad (2mn^2\text{ flops})`,
  'la-m7-f5': String.raw`A^{\!\top} A = \sum_{i=1}^{m} \mathbf{a}_i \mathbf{a}_i^{\!\top},\quad A^{\!\top}\mathbf{b} = \sum_{i=1}^{m} b_i \mathbf{a}_i`,

  // Module 8: Data Fitting, Cross-Validation & Classification
  'la-m8-f1': String.raw`\hat{f}(\mathbf{x}) = \sum_{j=1}^{p} \theta_j f_j(\mathbf{x}),\quad \min_{\boldsymbol{\theta}} \|A\boldsymbol{\theta} - \mathbf{y}^d\|^2,\quad A_{ij} = f_j(\mathbf{x}^{(i)})`,
  'la-m8-f2': String.raw`\hat{f}(x) = \operatorname{avg}(y) + \rho\,\frac{\operatorname{std}(y)}{\operatorname{std}(x)}\bigl(x - \operatorname{avg}(x)\bigr),\quad \operatorname{rms}(\mathbf{r}) = \operatorname{std}(y)\sqrt{1 - \rho^2}`,
  'la-m8-f3': String.raw`\hat{f}(x) = \theta_1 + \theta_2 x + \cdots + \theta_p x^{p-1},\quad A_{ij} = \bigl(x^{(i)}\bigr)^{j-1}`,
  'la-m8-f4': String.raw`\hat{f}(\mathbf{x}) = \operatorname{sign}\!\bigl(\tilde{f}(\mathbf{x}) - \alpha\bigr) \in \{-1, +1\}`,
  'la-m8-f5': String.raw`\mathrm{Err} = \frac{N_{\mathrm{fp}} + N_{\mathrm{fn}}}{N},\quad \mathrm{TPR} = \frac{N_{\mathrm{tp}}}{N_{\mathrm{tp}} + N_{\mathrm{fn}}},\quad \mathrm{FPR} = \frac{N_{\mathrm{fp}}}{N_{\mathrm{fp}} + N_{\mathrm{tn}}}`,

  // Module 9: Multi-Objective LS & Regularization
  'la-m9-f1': String.raw`\min_{\mathbf{x}}\; J(\mathbf{x}) = \sum_{i=1}^{k} \lambda_i \|A_i \mathbf{x} - \mathbf{b}_i\|^2\quad (\lambda_i > 0)`,
  'la-m9-f2': String.raw`\tilde{A} = \begin{bmatrix}\sqrt{\lambda_1}A_1 \\ \vdots \\ \sqrt{\lambda_k}A_k\end{bmatrix},\quad \tilde{\mathbf{b}} = \begin{bmatrix}\sqrt{\lambda_1}\mathbf{b}_1 \\ \vdots \\ \sqrt{\lambda_k}\mathbf{b}_k\end{bmatrix}`,
  'la-m9-f3': String.raw`\hat{\mathbf{x}} = \left(\sum_{i=1}^{k} \lambda_i A_i^{\!\top} A_i\right)^{\!-1}\!\left(\sum_{i=1}^{k} \lambda_i A_i^{\!\top}\mathbf{b}_i\right)`,
  'la-m9-f4': String.raw`\min_{\mathbf{x}}\; \|A\mathbf{x} - \mathbf{b}\|^2 + \lambda\|\mathbf{x}\|^2 \;\Longrightarrow\; \hat{\mathbf{x}} = (A^{\!\top} A + \lambda I)^{-1} A^{\!\top}\mathbf{b}`,
  'la-m9-f5': String.raw`\min_{\mathbf{x}}\; \|A\mathbf{x} - \mathbf{y}\|^2 + \lambda\bigl(\|D_v \mathbf{x}\|^2 + \|D_h \mathbf{x}\|^2\bigr)`,

  // Module 10: Constrained Least Squares, KKT & Least Norm
  'la-m10-f1': String.raw`\min_{\mathbf{x}}\; \|A\mathbf{x} - \mathbf{b}\|^2\quad \text{subject to}\quad C\mathbf{x} = \mathbf{d}`,
  'la-m10-f2': String.raw`\min_{\mathbf{x}}\; \|\mathbf{x}\|^2\;\text{s.t.}\; C\mathbf{x} = \mathbf{d} \;\Longrightarrow\; \hat{\mathbf{x}} = C^{\!\top}(C C^{\!\top})^{-1}\mathbf{d} = C^{\dagger}\mathbf{d}`,
  'la-m10-f3': String.raw`\begin{bmatrix} 2 A^{\!\top} A & C^{\!\top} \\ C & 0 \end{bmatrix}\begin{bmatrix}\hat{\mathbf{x}} \\ \mathbf{z}\end{bmatrix} = \begin{bmatrix} 2 A^{\!\top}\mathbf{b} \\ \mathbf{d} \end{bmatrix}`,
  'la-m10-f4': String.raw`C\text{ has ind. rows }(p \le n) \;\land\; \begin{bmatrix} A \\ C \end{bmatrix}\text{ has ind. cols }(m + p \ge n)`,
  'la-m10-f5': String.raw`\text{Flops} \approx 2mn^2 + 2(n+p)^3,\quad p(a_k) = q(a_k),\; p'(a_k) = q'(a_k)`,
};

export const LINALG_PROBLEM_PRIMARY_FORMULA_MAP: Record<string, string> = {
  'la-m1-p1': 'la-m1-f2',
  'la-m1-p2': 'la-m1-f3',
  'la-m1-p3': 'la-m1-f4',
  'la-m2-p1': 'la-m2-f3',
  'la-m2-p2': 'la-m2-f5',
  'la-m2-p3': 'la-m2-f4',
  'la-m3-p1': 'la-m3-f3',
  'la-m3-p2': 'la-m3-f2',
  'la-m3-p3': 'la-m3-f5',
  'la-m4-p1': 'la-m4-f4',
  'la-m4-p2': 'la-m4-f1',
  'la-m4-p3': 'la-m4-f5',
  'la-m5-p1': 'la-m5-f2',
  'la-m5-p2': 'la-m5-f3',
  'la-m5-p3': 'la-m5-f5',
  'la-m6-p1': 'la-m6-f1',
  'la-m6-p2': 'la-m6-f4',
  'la-m6-p3': 'la-m6-f5',
  'la-m7-p1': 'la-m7-f3',
  'la-m7-p2': 'la-m7-f2',
  'la-m7-p3': 'la-m7-f4',
  'la-m7-p4': 'la-m7-f3',
  'la-m8-p1': 'la-m8-f2',
  'la-m8-p2': 'la-m8-f2',
  'la-m8-p3': 'la-m8-f5',
  'la-m9-p1': 'la-m9-f4',
  'la-m9-p2': 'la-m9-f2',
  'la-m9-p3': 'la-m9-f1',
  'la-m9-p4': 'la-m9-f2',
  'la-m10-p1': 'la-m10-f2',
  'la-m10-p2': 'la-m10-f3',
  'la-m10-p3': 'la-m10-f3',
  'la-m10-p4': 'la-m10-f5',
  'la-m10-p5': 'la-m10-f2',
};
