/**
 * Curated KaTeX LaTeX overrides for all 48 Engineering Mathematics IA (MA2072)
 * formulas (Modules 1–12) and primary-formula links for all 38 worked problems.
 */

export const ENG_MATH_FORMULA_LATEX_OVERRIDES: Record<string, string> = {
  // Module 1: Linear Systems, OBE & Consistency
  'em-m1-f1': String.raw`R_i \leftrightarrow R_j,\quad kR_i\;(k\neq 0),\quad R_i + kR_j \to R_i`,
  'em-m1-f2': String.raw`A\mathbf{x}=\mathbf{b}\text{ consistent} \;\Longleftrightarrow\; \operatorname{rank}(A) = \operatorname{rank}\!\bigl([A \mid \mathbf{b}]\bigr)`,
  'em-m1-f3': String.raw`\operatorname{rank}(A)=\operatorname{rank}\!\bigl([A \mid \mathbf{b}]\bigr)=r:\;\text{unique }(r=n),\;\infty\text{ with }(n-r)\text{ params }(r<n)`,
  'em-m1-f4': String.raw`A\mathbf{x}=\mathbf{0}\text{ is always consistent};\quad \text{nontrivial solutions} \;\Longleftrightarrow\; \operatorname{rank}(A) < n`,

  // Module 2: Determinants, Adjugate Inverses & Cramer's Rule
  'em-m2-f1': String.raw`\text{swap}:\times(-1),\quad kR_i:\times k,\quad R_i+cR_j:\times 1,\quad \det(kA)=k^n\det(A)`,
  'em-m2-f2': String.raw`\det(A)=\sum_j a_{ij}C_{ij},\quad C_{ij}=(-1)^{i+j}M_{ij},\quad A^{-1}=\frac{C^{\!\top}}{\det(A)}`,
  'em-m2-f3': String.raw`\det(AB)=\det(A)\det(B),\quad \det(A^{\!\top})=\det(A),\quad \det(A^{-1})=\frac{1}{\det(A)}`,
  'em-m2-f4': String.raw`x_j = \frac{\det(A_j)}{\det(A)}\quad (\det(A)\neq 0)`,

  // Module 3: Vector Spaces, Subspaces & Rank
  'em-m3-f1': String.raw`\text{(1) }\mathbf{0}\in W,\quad \text{(2) }\mathbf{u}+\mathbf{v}\in W,\quad \text{(3) }k\mathbf{u}\in W\;\;\forall\,k\in\mathbb{R}`,
  'em-m3-f2': String.raw`\mathbf{c}\in\operatorname{span}\{\mathbf{v}_1,\dots,\mathbf{v}_k\} \;\Longleftrightarrow\; [\mathbf{v}_1\;\cdots\;\mathbf{v}_k \mid \mathbf{c}]\text{ is consistent}`,
  'em-m3-f3': String.raw`c_1\mathbf{v}_1+\cdots+c_k\mathbf{v}_k=\mathbf{0}\Rightarrow c_i=0 \;\Longleftrightarrow\; \operatorname{rank}([\mathbf{v}_1\;\cdots\;\mathbf{v}_k])=k`,
  'em-m3-f4': String.raw`\operatorname{rank}(A) = \text{nonzero rows in }\operatorname{REF}(A) = \text{pivot count}`,

  // Module 4: Basis, Dimension & Rank-Nullity
  'em-m4-f1': String.raw`S=\{\mathbf{v}_1,\dots,\mathbf{v}_k\}\text{ basis of }V \;\Longleftrightarrow\; \operatorname{span}(S)=V \;\land\; S\text{ linearly independent}`,
  'em-m4-f2': String.raw`\operatorname{rank}(A) + \operatorname{nullity}(A) = n\quad (A\in\mathbb{R}^{m\times n})`,
  'em-m4-f3': String.raw`\operatorname{Row}(A):\text{ nonzero rows of }\operatorname{RREF}(A);\quad \operatorname{Col}(A):\text{ pivot cols of original }A`,
  'em-m4-f4': String.raw`\dim\bigl(\{\mathbf{x}:A\mathbf{x}=\mathbf{0}\}\bigr) = \operatorname{nullity}(A) = n - \operatorname{rank}(A)`,

  // Module 5: Weighted Inner Product Spaces (RHKD) & Linear Maps
  'em-m5-f1': String.raw`\langle\mathbf{u},\mathbf{v}\rangle=\langle\mathbf{v},\mathbf{u}\rangle,\;\langle\mathbf{u}+\mathbf{v},\mathbf{w}\rangle=\langle\mathbf{u},\mathbf{w}\rangle+\langle\mathbf{v},\mathbf{w}\rangle,\;\langle k\mathbf{u},\mathbf{v}\rangle=k\langle\mathbf{u},\mathbf{v}\rangle,\;\langle\mathbf{u},\mathbf{u}\rangle\ge 0`,
  'em-m5-f2': String.raw`\|\mathbf{u}\|=\sqrt{\langle\mathbf{u},\mathbf{u}\rangle},\quad \cos\theta=\frac{\langle\mathbf{u},\mathbf{v}\rangle}{\|\mathbf{u}\|\,\|\mathbf{v}\|},\quad \mathbf{u}\perp\mathbf{v}\Longleftrightarrow\langle\mathbf{u},\mathbf{v}\rangle=0`,
  'em-m5-f3': String.raw`T(\mathbf{x}) = A\mathbf{x},\quad A = \bigl[\,T(\mathbf{e}_1)\;\;T(\mathbf{e}_2)\;\;\cdots\;\;T(\mathbf{e}_n)\,\bigr]`,
  'em-m5-f4': String.raw`T(\mathbf{v}_i)=\mathbf{w}_i \;\Longrightarrow\; A[\mathbf{v}_1\;\cdots\;\mathbf{v}_n]=[\mathbf{w}_1\;\cdots\;\mathbf{w}_n] \;\Longrightarrow\; A = WV^{-1}`,

  // Module 6: Eigenvalues, Shifts & Diagonalization
  'em-m6-f1': String.raw`A\mathbf{x}=\lambda\mathbf{x}\;(\mathbf{x}\neq\mathbf{0}) \;\Longleftrightarrow\; (\lambda I - A)\mathbf{x}=\mathbf{0} \;\Longrightarrow\; \det(\lambda I - A) = 0`,
  'em-m6-f2': String.raw`A\mathbf{x}=\lambda\mathbf{x} \;\Longrightarrow\; (A+sI)\mathbf{x}=(\lambda+s)\mathbf{x},\quad A^k\mathbf{x}=\lambda^k\mathbf{x},\quad A^{-1}\mathbf{x}=\frac{1}{\lambda}\mathbf{x}`,
  'em-m6-f3': String.raw`P^{-1}AP=D \;\Longleftrightarrow\; A=PDP^{-1} \;\Longrightarrow\; A^k = PD^kP^{-1}`,
  'em-m6-f4': String.raw`A\in\mathbb{R}^{n\times n}\text{ diagonalizable} \;\Longleftrightarrow\; \sum_{\lambda}\operatorname{nullity}(\lambda I - A) = n`,

  // Module 7: Parametric Curves, Arc Length, Gradient & Planes
  'em-m7-f1': String.raw`\mathbf{v}(t)=\mathbf{r}'(t),\quad ds = \|\mathbf{r}'(t)\|\,dt,\quad L = \int_a^b \|\mathbf{r}'(t)\|\,dt`,
  'em-m7-f2': String.raw`\nabla f = (f_x, f_y, f_z),\quad D_{\mathbf{u}}f = \nabla f \cdot \mathbf{u}\quad \left(\mathbf{u}=\frac{\mathbf{v}}{\|\mathbf{v}\|}\right)`,
  'em-m7-f3': String.raw`\frac{d}{dt}\,f\bigl(\mathbf{r}(t)\bigr) = \nabla f\bigl(\mathbf{r}(t)\bigr)\cdot \mathbf{r}'(t)`,
  'em-m7-f4': String.raw`F(x,y,z)=c:\;\mathbf{N}=\nabla F;\quad z=f(x,y):\;\mathbf{N}=\langle -f_x, -f_y, 1\rangle`,

  // Module 8: Vector Fields, Divergence, Curl & Conservative Potentials
  'em-m8-f1': String.raw`\operatorname{div}(\mathbf{F}) = \nabla\cdot\mathbf{F} = \frac{\partial F_1}{\partial x} + \frac{\partial F_2}{\partial y} + \frac{\partial F_3}{\partial z}`,
  'em-m8-f2': String.raw`\operatorname{curl}(\mathbf{F}) = \nabla\times\mathbf{F} = \left\langle \frac{\partial F_3}{\partial y}-\frac{\partial F_2}{\partial z},\;\frac{\partial F_1}{\partial z}-\frac{\partial F_3}{\partial x},\;\frac{\partial F_2}{\partial x}-\frac{\partial F_1}{\partial y}\right\rangle`,
  'em-m8-f3': String.raw`\text{2D: }\frac{\partial N}{\partial x}=\frac{\partial M}{\partial y};\quad \text{3D (simply connected): }\operatorname{curl}(\mathbf{F})=\mathbf{0}`,
  'em-m8-f4': String.raw`f(x,y,z)=\int M\,dx + g(y,z)\;\Longrightarrow\;\text{match }\frac{\partial f}{\partial y}=N,\;\frac{\partial f}{\partial z}=P`,

  // Module 9: Multiple Integrals, Polar/Spherical & Jacobians
  'em-m9-f1': String.raw`\iint_D f(x,y)\,dA = \iint_{D^*} f\bigl(x(u,v), y(u,v)\bigr)\left|\frac{\partial(x,y)}{\partial(u,v)}\right|du\,dv`,
  'em-m9-f2': String.raw`dA = r\,dr\,d\theta,\quad dV = r\,dz\,dr\,d\theta\quad (x=r\cos\theta,\;y=r\sin\theta)`,
  'em-m9-f3': String.raw`dV = \rho^2\sin\varphi\,d\rho\,d\varphi\,d\theta\quad (x^2+y^2+z^2=\rho^2)`,
  'em-m9-f4': String.raw`\frac{\partial(x,y)}{\partial(u,v)} = \left[\frac{\partial(u,v)}{\partial(x,y)}\right]^{-1}`,

  // Module 10: Line Integrals, FTLI & Green's Theorem
  'em-m10-f1': String.raw`\int_C f\,ds = \int_a^b f\bigl(\mathbf{r}(t)\bigr)\|\mathbf{r}'(t)\|\,dt,\quad \int_C \mathbf{F}\cdot d\mathbf{r} = \int_a^b \mathbf{F}\bigl(\mathbf{r}(t)\bigr)\cdot\mathbf{r}'(t)\,dt`,
  'em-m10-f2': String.raw`\mathbf{F}=\nabla f \;\Longrightarrow\; \int_C \mathbf{F}\cdot d\mathbf{r} = f\bigl(\mathbf{r}(b)\bigr)-f\bigl(\mathbf{r}(a)\bigr)`,
  'em-m10-f3': String.raw`\oint_C M\,dx + N\,dy = \iint_D \left(\frac{\partial N}{\partial x} - \frac{\partial M}{\partial y}\right)dA`,
  'em-m10-f4': String.raw`\oint_C \mathbf{F}\cdot\mathbf{n}\,ds = \oint_C M\,dy - N\,dx = \iint_D \operatorname{div}(\mathbf{F})\,dA`,

  // Module 11: Surface Integrals & 3D Flux
  'em-m11-f1': String.raw`\iint_S g(x,y,z)\,dS = \iint_R g\bigl(x,y,f(x,y)\bigr)\sqrt{f_x^2 + f_y^2 + 1}\,dA`,
  'em-m11-f2': String.raw`\mathbf{n} = \frac{\langle -f_x, -f_y, 1\rangle}{\sqrt{f_x^2 + f_y^2 + 1}}`,
  'em-m11-f3': String.raw`\iint_S \mathbf{F}\cdot\mathbf{n}\,dS = \iint_R \mathbf{F}\bigl(x,y,f(x,y)\bigr)\cdot\langle -f_x, -f_y, 1\rangle\,dA`,
  'em-m11-f4': String.raw`\mathbf{N}=\mathbf{r}_u\times\mathbf{r}_v,\quad dS=\|\mathbf{N}\|\,du\,dv,\quad \mathbf{F}\cdot\mathbf{n}\,dS=\mathbf{F}\cdot(\mathbf{r}_u\times\mathbf{r}_v)\,du\,dv`,

  // Module 12: Gauss Divergence & Stokes' Theorems
  'em-m12-f1': String.raw`\iint_{\partial W}\mathbf{F}\cdot\mathbf{n}\,dS = \iiint_W \operatorname{div}(\mathbf{F})\,dV`,
  'em-m12-f2': String.raw`\iint_S (\nabla\times\mathbf{F})\cdot\mathbf{n}\,dS = \oint_{\partial S}\mathbf{F}\cdot d\mathbf{r}`,
  'em-m12-f3': String.raw`\partial S_1 = \partial S_2 \;\Longrightarrow\; \iint_{S_1}(\nabla\times\mathbf{F})\cdot\mathbf{n}\,dS = \iint_{S_2}(\nabla\times\mathbf{F})\cdot\mathbf{n}\,dS`,
  'em-m12-f4': String.raw`\text{FTLI: }f(B)-f(A)\;\;\big|\;\;\text{Green: }\tfrac{\partial N}{\partial x}-\tfrac{\partial M}{\partial y}\;\;\big|\;\;\text{Stokes: }\operatorname{curl}(\mathbf{F})\cdot\mathbf{n}\;\;\big|\;\;\text{Gauss: }\operatorname{div}(\mathbf{F})\,dV`,
};

export const ENG_MATH_PROBLEM_PRIMARY_FORMULA_MAP: Record<string, string> = {
  'em-m1-p1': 'em-m1-f2',
  'em-m1-p2': 'em-m1-f1',
  'em-m1-p3': 'em-m1-f4',
  'em-m2-p1': 'em-m2-f1',
  'em-m2-p2': 'em-m2-f3',
  'em-m2-p3': 'em-m2-f2',
  'em-m3-p1': 'em-m3-f1',
  'em-m3-p2': 'em-m3-f2',
  'em-m3-p3': 'em-m3-f4',
  'em-m4-p1': 'em-m4-f2',
  'em-m4-p2': 'em-m4-f4',
  'em-m4-p3': 'em-m4-f3',
  'em-m5-p1': 'em-m5-f2',
  'em-m5-p2': 'em-m5-f2',
  'em-m5-p3': 'em-m5-f3',
  'em-m6-p1': 'em-m6-f2',
  'em-m6-p2': 'em-m6-f3',
  'em-m6-p3': 'em-m6-f1',
  'em-m6-p4': 'em-m6-f4',
  'em-m7-p1': 'em-m7-f1',
  'em-m7-p2': 'em-m7-f2',
  'em-m7-p3': 'em-m7-f3',
  'em-m8-p1': 'em-m8-f1',
  'em-m8-p2': 'em-m8-f3',
  'em-m8-p3': 'em-m8-f4',
  'em-m9-p1': 'em-m9-f1',
  'em-m9-p2': 'em-m9-f4',
  'em-m9-p3': 'em-m9-f3',
  'em-m10-p1': 'em-m10-f1',
  'em-m10-p2': 'em-m10-f2',
  'em-m10-p3': 'em-m10-f3',
  'em-m11-p1': 'em-m11-f1',
  'em-m11-p2': 'em-m11-f3',
  'em-m11-p3': 'em-m11-f3',
  'em-m12-p1': 'em-m12-f1',
  'em-m12-p2': 'em-m12-f1',
  'em-m12-p3': 'em-m12-f3',
  'em-m12-p4': 'em-m12-f4',
};
