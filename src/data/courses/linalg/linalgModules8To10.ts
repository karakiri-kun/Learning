import type { MathModuleSpec } from '../../../types/course.ts';
import { LA_M9_RIDGE_PARETO_DESIGN } from '../flagshipDesignProblems.ts';
import { LA_M10_KKT_BLOCKS_DIAGRAM } from '../flagshipDiagramProblems.ts';

export const LINALG_MODULES_8_TO_10: readonly MathModuleSpec[] = [
  {
    id: 'la-m8',
    number: 8,
    weekLabel: 'Ch. 13–14 · Fitting & Classification',
    title: 'Least Squares Data Fitting, Cross-Validation & Classification',
    shortTitle: 'Data Fitting & Classification',
    summary:
      'Fit linear-in-parameters models (constant, straight-line, Vandermonde polynomials, AR forecasting), prevent overfitting via K-fold cross-validation, and evaluate Boolean ±1 classifiers via confusion matrices and ROC thresholds.',
    textbookRef: 'Boyd & Vandenberghe VMLS Ch. 13–14 (Slides W3: vmls 255–328)',
    bilingualTerms: [
      { en: 'Least squares data fitting', id: 'Pencocokan data kuadrat terkecil' },
      { en: 'Cross-validation & overfitting', id: 'Validasi silang & overfitting' },
      { en: 'Confusion matrix', id: 'Matriks kebingungan (confusion matrix)' },
      { en: 'True positive rate (recall)', id: 'Laju positif benar (recall)' },
    ],
    visualizerKind: 'la-ls-regularization',
    formulas: [
      {
        id: 'la-m8-f1',
        label: 'Linear-in-Parameters Model',
        expression: 'f̂(x) = Σ_{j=1}^p θ_j f_j(x)   ⇒   minimize ‖Aθ − y^d‖²,  A_{ij} = f_j(x^{(i)})',
        note: 'Basis functions f_j(x) can be nonlinear (polynomials, hinges, log); linearity is in θ.',
      },
      {
        id: 'la-m8-f2',
        label: 'Constant & Straight-Line LS Fit',
        expression: 'Constant: θ̂₁ = avg(y^d), MMSE = std(y^d)²;   Line: f̂(x) = avg(y) + ρ (std(y)/std(x))(x − avg(x))',
        note: 'RMS error of the straight-line fit is std(y^d)·√(1 − ρ²).',
      },
      {
        id: 'la-m8-f3',
        label: 'Polynomial Vandermonde & Overfitting',
        expression: 'f̂(x) = θ₁ + θ₂ x + ··· + θ_p x^{p−1},   A_{ij} = (x^{(i)})^{j−1}',
        note: 'High degree p drives training RMS toward 0 while test/validation RMS explodes.',
      },
      {
        id: 'la-m8-f4',
        label: 'Boolean ±1 Least Squares Classifier',
        expression: 'f̂(x) = sign( f̃(x) − α ) ∈ {−1, +1}',
        note: 'Threshold α = 0 is default; varying α traces the ROC curve (TPR vs. FPR).',
      },
      {
        id: 'la-m8-f5',
        label: 'Confusion Matrix Error Rate, Recall & FPR',
        expression: 'Error = (N_{fp} + N_{fn}) / N,   Recall (TPR) = N_{tp} / (N_{tp} + N_{fn}),   FPR = N_{fp} / (N_{fp} + N_{tn})',
        note: 'Multi-class extension chooses argmax_ℓ f̃_ℓ(x) across K one-vs-rest predictors.',
      },
    ],
    problems: [
      {
        id: 'la-m8-p1',
        moduleId: 'la-m8',
        stepNumber: 1,
        title: 'Straight-Line Fit Slope & Prediction',
        category: 'guided',
        prompt:
          'A dataset has avg(x) = 10, std(x) = 2, avg(y) = 50, std(y) = 6, and correlation ρ = 0.8. Using the VMLS straight-line least squares formula, predict f̂(15).',
        givenBullets: ['Slope θ̂₂ = ρ · std(y) / std(x) = 0.8 × (6/2) = 2.4', 'x − avg(x) = 15 − 10 = 5'],
        formulaHint: 'f̂(x) = avg(y) + ρ (std(y)/std(x)) (x − avg(x)).',
        inputLabel: 'Predicted value f̂(15)',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 62,
          tolerance: 0.05,
          canonicalDisplay: '62',
          commonMistakes: [
            {
              value: 65,
              tolerance: 0.1,
              diagnosis: 'You forgot to multiply the slope std(y)/std(x) = 3 by correlation ρ = 0.8!',
            },
          ],
        },
        derivationSteps: [
          'Slope = ρ · std(y) / std(x) = 0.8 × (6 / 2) = 2.4.',
          'f̂(15) = 50 + 2.4 × (15 − 10) = 50 + 12 = 62.',
        ],
        checkpoints: [
          {
            id: 'la-m8-p1-s1',
            label: 'Least-squares slope θ̂₂ = ρ · std(y) / std(x)',
            placeholder: 'e.g. 0.8 * 6 / 2',
            expected: 2.4,
            tolerance: 0.01,
            hint: 'Multiply correlation ρ = 0.8 by std(y)/std(x) = 6/2 = 3 to get 2.4.',
          },
          {
            id: 'la-m8-p1-s2',
            label: 'Predicted value f̂(15) = avg(y) + θ̂₂(15 − avg(x))',
            placeholder: 'e.g. 50 + 2.4*5',
            expected: 62,
            tolerance: 0.05,
            hint: 'Evaluate 50 + 2.4 × (15 − 10) = 50 + 12 = 62.',
          },
        ],
        takeaway: 'In 1D linear regression, correlation ρ shrinks the naive slope std(y)/std(x) toward the mean (regression to the mean).',
      },
      {
        id: 'la-m8-p2',
        moduleId: 'la-m8',
        stepNumber: 2,
        title: 'Straight-Line Fit RMS Error Reduction',
        category: 'guided',
        prompt:
          'For the same dataset (std(y) = 6, ρ = 0.8), compute the RMS prediction error of the straight-line least squares fit: rms(r) = std(y)·√(1 − ρ²).',
        givenBullets: ['std(y) = 6', 'ρ = 0.8 ⇒ √(1 − 0.64) = 0.6'],
        formulaHint: 'rms(r) = std(y) · √(1 − ρ²).',
        inputLabel: 'RMS residual error',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 3.6,
          tolerance: 0.02,
          canonicalDisplay: '3.6',
          commonMistakes: [
            {
              value: 1.2,
              tolerance: 0.02,
              diagnosis: 'You used (1 − ρ) = 0.2 instead of √(1 − ρ²) = √0.36 = 0.6!',
            },
          ],
        },
        derivationSteps: [
          'Constant model RMS error is std(y) = 6.',
          'Straight-line fit reduces RMS error by factor √(1 − ρ²) = √(1 − 0.64) = 0.6.',
          'rms(r) = 6 × 0.6 = 3.6.',
        ],
        takeaway: 'R² = ρ² is the fraction of variance explained; √(1 − ρ²) is the remaining RMS error fraction.',
      },
      {
        id: 'la-m8-p3',
        moduleId: 'la-m8',
        stepNumber: 3,
        title: 'Confusion Matrix Recall & Error Rate',
        category: 'case-study',
        caseStudyTitle: 'VMLS Ch. 14 Classifier Evaluation',
        prompt:
          'A Boolean least-squares classifier tested on N = 200 examples produces N_{tp} = 72, N_{fn} = 8, N_{fp} = 12, and N_{tn} = 108. Compute the classifier’s Recall (True Positive Rate) as a percentage (%).',
        givenBullets: ['N_{tp} = 72, N_{fn} = 8 ⇒ N_p = 80 actual positives', 'N_{fp} = 12, N_{tn} = 108 ⇒ N_n = 120 actual negatives'],
        formulaHint: 'Recall = N_{tp} / (N_{tp} + N_{fn}) × 100%.',
        inputLabel: 'Recall (%)',
        inputPlaceholder: 'Enter your answer',
        unitHint: '%',
        answerSpec: {
          kind: 'numeric',
          expected: 90,
          tolerance: 0.2,
          canonicalDisplay: '90% (72 / 80)',
          scale: 'percent',
          commonMistakes: [
            {
              value: 85.71,
              tolerance: 0.3,
              diagnosis: '72 / (72 + 12) = 85.71% is Precision, not Recall = 72 / (72 + 8) = 90%!',
            },
            {
              value: 10,
              tolerance: 0.2,
              diagnosis: '(12 + 8) / 200 = 10% is the overall Error Rate, not Recall.',
            },
          ],
        },
        derivationSteps: [
          'Actual positives N_p = N_{tp} + N_{fn} = 72 + 8 = 80.',
          'Recall (TPR) = N_{tp} / N_p = 72 / 80 = 0.90 = 90%.',
          '(For reference: Error rate = (12 + 8)/200 = 10%, FPR = 12/120 = 10%.)',
        ],
        takeaway: 'Recall divides by actual positives (N_{tp} + N_{fn}); FPR divides by actual negatives (N_{fp} + N_{tn}).',
      },
    ],
    traps: [
      {
        id: 'la-m8-t1',
        moduleId: 'la-m8',
        title: 'Training Error vs. Overfitting',
        statement:
          'When fitting a polynomial of degree d to N = 15 noisy points, degree d = 14 gives training RMS = 0.0001 while degree d = 3 gives training RMS = 0.12. Which model should you choose?',
        choices: [
          { id: 'a', label: 'Always degree 14 because training RMS is lowest' },
          { id: 'b', label: 'Evaluate both on a held-out validation/test set (or K-fold CV); d = 14 is severely overfitting' },
          { id: 'c', label: 'Degree 0 (constant) is always optimal' },
          { id: 'd', label: 'Neither, because polynomials are nonlinear in θ' },
        ],
        correctChoiceId: 'b',
        explanation:
          'A degree-14 polynomial has 15 parameters and interpolates the 15 noisy training points exactly (zero training error) while oscillating wildly on unseen test points.',
        examRule: 'Never select model complexity using training error alone—always check validation/test RMS.',
      },
      {
        id: 'la-m8-t2',
        moduleId: 'la-m8',
        title: 'ROC Threshold Shift Direction',
        statement:
          'In the skewed classifier f̂(x) = sign(f̃(x) − α), what happens when you INCREASE the threshold α (making α more positive)?',
        choices: [
          { id: 'a', label: 'More items are predicted +1, so both TPR and FPR increase' },
          { id: 'b', label: 'Fewer items are predicted +1, so both FPR and TPR decrease' },
          { id: 'c', label: 'FPR decreases while TPR strictly increases' },
          { id: 'd', label: 'The confusion matrix does not change' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Raising α requires a higher score f̃(x) > α to predict +1, so fewer positives are called—lowering false positives (FPR) at the cost of lower recall (TPR).',
        examRule: 'Higher α = stricter +1 gate ⇒ lower FPR AND lower TPR (moving left along the ROC curve).',
      },
    ],
  },
  {
    id: 'la-m9',
    number: 9,
    weekLabel: 'Ch. 15 · Multi-Objective & Regularization',
    title: 'Multi-Objective Least Squares, Pareto Curve & Regularization',
    shortTitle: 'Multi-Objective & Regularization',
    summary:
      'Combine competing quadratic objectives J = Σ λ_i ‖A_i x − b_i‖² by stacking √λ_i blocks, trace the Pareto optimal trade-off curve, and stabilize ill-conditioned inversion with Tikhonov (λ‖x‖²) and smoothness (λ‖Dx‖²) regularization.',
    textbookRef: 'Boyd & Vandenberghe VMLS Ch. 15 (Slides: Multiobj-LS Visualization)',
    bilingualTerms: [
      { en: 'Multi-objective least squares', id: 'Kuadrat terkecil multi-objektif' },
      { en: 'Pareto optimal trade-off', id: 'Kurva trade-off optimal Pareto' },
      { en: 'Tikhonov regularization', id: 'Regularisasi Tikhonov (ridge)' },
      { en: 'Smoothness regularization', id: 'Regularisasi kehalusan (smoothness)' },
    ],
    visualizerKind: 'la-ls-regularization',
    formulas: [
      {
        id: 'la-m9-f1',
        label: 'Weighted Multi-Objective LS',
        expression: 'minimize  J = λ₁‖A₁ x − b₁‖² + ··· + λ_k‖A_k x − b_k‖²   (λ_i > 0)',
        note: 'Minimizers for λ_i > 0 trace the Pareto optimal trade-off boundary.',
      },
      {
        id: 'la-m9-f2',
        label: 'Stacked Equivalent LS Matrix',
        expression: 'Ã = [ √λ₁ A₁ ;  √λ₂ A₂ ;  ··· ;  √λ_k A_k ],   b̃ = [ √λ₁ b₁ ;  ··· ;  √λ_k b_k ]',
        note: 'Critical factor: stack √λ_i (NOT λ_i) because the norm squares the weights!',
      },
      {
        id: 'la-m9-f3',
        label: 'Multi-Objective Normal Equations',
        expression: 'x̂ = ( Σ_{i=1}^k λ_i A_i^T A_i )^{-1} ( Σ_{i=1}^k λ_i A_i^T b_i )',
        note: 'Unique solution exists iff the stacked matrix Ã has linearly independent columns.',
      },
      {
        id: 'la-m9-f4',
        label: 'Tikhonov (Ridge) Regularization',
        expression: 'minimize  ‖Ax − b‖² + λ‖x‖²   ⇒   x̂ = (A^T A + λI)^{-1} A^T b',
        note: 'For any λ > 0, A^T A + λI is ALWAYS invertible—even when A is wide or rank-deficient!',
      },
      {
        id: 'la-m9-f5',
        label: 'Smoothness / Image De-blurring Regularization',
        expression: 'minimize  ‖Ax − y‖² + λ( ‖D_v x‖² + ‖D_h x‖² )',
        note: 'Penalizes sharp pixel jumps via vertical/horizontal difference matrices D_v, D_h.',
      },
    ],
    problems: [
      {
        id: 'la-m9-p1',
        moduleId: 'la-m9',
        stepNumber: 1,
        title: 'Scalar Tikhonov Regularization Shrinkage',
        category: 'guided',
        prompt:
          'Consider the 1D regularized least squares problem minimize (2x − 6)² + λ x² with λ = 4. Compute the optimal regularized estimate x̂.',
        givenBullets: ['a = 2, b = 6 ⇒ unregularized x̂₀ = 3', 'λ = 4', 'Normal equation: (a² + λ)x̂ = ab'],
        formulaHint: 'x̂ = (a b) / (a² + λ) = (2 × 6) / (4 + 4).',
        inputLabel: 'Regularized x̂',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 1.5,
          tolerance: 0.01,
          canonicalDisplay: '1.5',
          commonMistakes: [
            {
              value: 3,
              tolerance: 0.05,
              diagnosis: '3 is the unregularized solution (λ = 0); with λ = 4, (2² + 4)x̂ = 12 ⇒ x̂ = 1.5.',
            },
            {
              value: 2,
              tolerance: 0.05,
              diagnosis: 'Check the denominator: a² + λ = 4 + 4 = 8 (not a + λ = 6).',
            },
          ],
        },
        derivationSteps: [
          'Expand J(x) = (2x − 6)² + 4x² = 8x² − 24x + 36.',
          'Set J′(x) = 16x − 24 = 0, or directly x̂ = (a b)/(a² + λ) = 12 / (4 + 4) = 1.5.',
        ],
        checkpoints: [
          {
            id: 'la-m9-p1-s1',
            label: 'Normal-equation RHS: a · b',
            placeholder: 'e.g. 2 * 6',
            expected: 12,
            tolerance: 0.01,
            hint: 'With a = 2 and b = 6, compute a · b = 12.',
          },
          {
            id: 'la-m9-p1-s2',
            label: 'Regularized denominator: a² + λ',
            placeholder: 'e.g. 2^2 + 4',
            expected: 8,
            tolerance: 0.01,
            hint: 'Square a = 2 and add λ = 4: 4 + 4 = 8.',
          },
          {
            id: 'la-m9-p1-s3',
            label: 'Regularized estimate x̂ = (a · b) / (a² + λ)',
            placeholder: 'e.g. 12/8',
            expected: 1.5,
            tolerance: 0.01,
            hint: 'Divide 12 by 8 to obtain x̂ = 1.5.',
          },
        ],
        takeaway: 'Tikhonov regularization shrinks x̂ smoothly toward 0 as λ grows, trading tiny bias for huge variance reduction.',
      },
      {
        id: 'la-m9-p2',
        moduleId: 'la-m9',
        stepNumber: 2,
        title: 'Stacked Matrix Scaling Factor √λ',
        category: 'guided',
        prompt:
          'We want to solve minimize ‖A₁ x − b₁‖² + 9‖A₂ x − b₂‖² as a single standard least squares problem minimize ‖Ã x − b̃‖² with Ã = [A₁ ; c A₂]. What positive scalar c must multiply A₂?',
        givenBullets: ['Objective weight λ₂ = 9', '‖c A₂ x − c b₂‖² = c² ‖A₂ x − b₂‖²'],
        formulaHint: 'Set c² = λ₂ = 9.',
        inputLabel: 'Stacking multiplier c',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 3,
          tolerance: 0.01,
          canonicalDisplay: '3  (√9)',
          commonMistakes: [
            {
              value: 9,
              tolerance: 0.05,
              diagnosis: 'Classic VMLS exam trap! Putting c = 9 gives ‖9(A₂x − b₂)‖² = 81‖A₂x − b₂‖². You need c = √9 = 3!',
            },
          ],
        },
        derivationSteps: [
          '‖Ã x − b̃‖² = ‖A₁ x − b₁‖² + ‖c A₂ x − c b₂‖² = ‖A₁ x − b₁‖² + c² ‖A₂ x − b₂‖².',
          'Matching c² = 9 gives c = √9 = 3.',
        ],
        takeaway: 'Always scale stacked blocks by √λ_i, never by λ_i.',
      },
      {
        id: 'la-m9-p3',
        moduleId: 'la-m9',
        stepNumber: 3,
        title: 'Bi-Objective Trade-Off Objective Values',
        category: 'case-study',
        caseStudyTitle: 'VMLS Ch. 15 Pareto Trade-Off Curve',
        prompt:
          'For J₁(x) = (x − 4)² and J₂(x) = x² with weight λ = 1 (minimize J₁ + λ J₂), the Pareto minimizer is x̂ = 2. Compute the combined weighted cost J₁(x̂) + λ J₂(x̂).',
        givenBullets: ['x̂ = 2', 'J₁(2) = (2 − 4)² = 4', 'J₂(2) = 2² = 4'],
        formulaHint: 'Evaluate J₁(2) + 1 · J₂(2).',
        inputLabel: 'Total weighted cost J(2)',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 8,
          tolerance: 0.01,
          canonicalDisplay: '8  (J₁ = 4, J₂ = 4)',
          commonMistakes: [
            {
              value: 4,
              tolerance: 0.05,
              diagnosis: '4 is each individual objective (J₁ = 4 and J₂ = 4); the sum J₁ + J₂ = 8.',
            },
          ],
        },
        derivationSteps: [
          'J₁(2) = (2 − 4)² = 4.',
          'J₂(2) = 2² = 4.',
          'J(2) = 4 + 1(4) = 8. Any other x has either higher J₁ or higher J₂ (Pareto optimality).',
        ],
        takeaway: 'Every point on the Pareto curve cannot improve one objective without worsening the other.',
      },
      LA_M9_RIDGE_PARETO_DESIGN,
    ],
    traps: [
      {
        id: 'la-m9-t1',
        moduleId: 'la-m9',
        title: 'Invertibility of Tikhonov A^T A + λI',
        statement:
          'Suppose A ∈ R^{5×20} is a WIDE matrix (fewer rows than columns), so A^T A is NOT invertible. What happens if we add Tikhonov regularization λ‖x‖² with λ = 0.01 > 0?',
        choices: [
          { id: 'a', label: 'Still not invertible because A is wide' },
          { id: 'b', label: 'A^T A + λI becomes ALWAYS invertible because [A ; √λ I] has linearly independent columns' },
          { id: 'c', label: 'Only invertible if λ ≥ 1' },
          { id: 'd', label: 'Only invertible if b = 0' },
        ],
        correctChoiceId: 'b',
        explanation:
          'The stacked matrix Ã = [A ; √λ I] has √λ I in its bottom block, so Ãx = 0 ⇒ √λ x = 0 ⇒ x = 0 for ANY λ > 0!',
        examRule: 'Adding λ‖x‖² (λ > 0) ALWAYS makes the normal matrix A^T A + λI invertible—even for wide/rank-deficient A.',
      },
      {
        id: 'la-m9-t2',
        moduleId: 'la-m9',
        title: 'Choosing λ via U-Shaped Validation Curve',
        statement:
          'In regularized data fitting, as λ sweeps from 0 to ∞, what shape does the OUT-OF-SAMPLE (validation) error typically follow?',
        choices: [
          { id: 'a', label: 'Strictly increasing (λ = 0 is always best)' },
          { id: 'b', label: 'Strictly decreasing (λ → ∞ is always best)' },
          { id: 'c', label: 'U-shaped: high at tiny λ (overfitting/noise), minimum at a sweet-spot λ*, high at huge λ (underfitting)' },
          { id: 'd', label: 'Completely flat independent of λ' },
        ],
        correctChoiceId: 'c',
        explanation:
          'Tiny λ overfits noise; huge λ shrinks θ → 0 (underfitting). Cross-validation picks the bottom of the U-curve.',
        examRule: 'Training error rises monotonically with λ, while validation error is U-shaped—pick λ at the validation minimum.',
      },
    ],
  },
  {
    id: 'la-m10',
    number: 10,
    weekLabel: 'Ch. 16 · Constrained LS & KKT',
    title: 'Constrained Least Squares, Least Norm & KKT Systems',
    shortTitle: 'Constrained LS & KKT',
    summary:
      'Solve linearly constrained least squares min ‖Ax − b‖² s.t. Cx = d via the (n + p) × (n + p) KKT system, compute minimum-norm solutions x̂ = C^T(CC^T)^{-1}d, verify KKT invertibility, and enforce cubic spline continuity.',
    textbookRef: 'Boyd & Vandenberghe VMLS Ch. 16 (Slides: Alinlan-CLS-interaktif)',
    bilingualTerms: [
      { en: 'Constrained least squares (CLS)', id: 'Kuadrat terkecil berkendala (CLS)' },
      { en: 'Least norm solution', id: 'Solusi norma terkecil (least norm)' },
      { en: 'Lagrange multiplier / KKT equations', id: 'Pengali Lagrange / persamaan KKT' },
      { en: 'Piecewise cubic spline', id: 'Spline kubik sepotong-sepotong' },
    ],
    visualizerKind: 'la-cls-kkt',
    formulas: [
      {
        id: 'la-m10-f1',
        label: 'Constrained Least Squares (CLS) Problem',
        expression: 'minimize  ‖Ax − b‖²   subject to   Cx = d   (A ∈ R^{m×n}, C ∈ R^{p×n})',
        note: 'Limit of bi-objective LS ‖Ax − b‖² + λ‖Cx − d‖² as λ → ∞.',
      },
      {
        id: 'la-m10-f2',
        label: 'Least Norm Problem & Right Pseudo-Inverse',
        expression: 'minimize ‖x‖² s.t. Cx = d  ⇒  x̂ = C^T (C C^T)^{-1} d = C^† d',
        note: 'Special case A = I, b = 0 for wide C (p ≤ n) with independent rows; satisfies C C^† = I_p.',
      },
      {
        id: 'la-m10-f3',
        label: 'KKT Optimality System',
        expression: '[ 2 A^T A   C^T ;  C   0 ] [ x̂ ; z ] = [ 2 A^T b ;  d ]',
        note: 'Square (n + p) × (n + p) linear system in primal x̂ ∈ R^n and dual multipliers z ∈ R^p.',
      },
      {
        id: 'la-m10-f4',
        label: 'KKT Invertibility Conditions',
        expression: '(1) C has linearly independent rows (p ≤ n)   AND   (2) [ A ; C ] has linearly independent columns (m + p ≥ n)',
        note: 'A alone does NOT need independent columns—only the stacked matrix [A ; C] does!',
      },
      {
        id: 'la-m10-f5',
        label: 'CLS Flop Complexity & Spline Continuity',
        expression: 'Flops ≈ 2mn² + 2(n + p)³;   Cubic spline knot a: p(a) = q(a),  p′(a) = q′(a)',
        note: 'Matching value and slope at each interior knot adds 2 linear equality constraints per knot.',
      },
    ],
    problems: [
      {
        id: 'la-m10-p1',
        moduleId: 'la-m10',
        stepNumber: 1,
        title: 'Minimum-Norm Solution to a Single Linear Constraint',
        category: 'guided',
        prompt:
          'Find the minimum-norm vector x̂ ∈ R² solving minimize ‖x‖² subject to 3x₁ + 4x₂ = 25. Compute x̂₁.',
        givenBullets: ['C = [3, 4], d = 25', 'C C^T = 3² + 4² = 25', 'x̂ = C^T (C C^T)^{-1} d'],
        formulaHint: 'x̂ = (d / ‖c‖²) c.',
        inputLabel: 'First entry x̂₁',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 3,
          tolerance: 0.01,
          canonicalDisplay: '3  (x̂ = (3, 4), ‖x̂‖² = 25)',
          commonMistakes: [
            {
              value: 8.333,
              tolerance: 0.05,
              diagnosis: 'Setting x₂ = 0 gives (25/3, 0) with ‖x‖² = 69.4; least norm is orthogonal to the line: (3, 4) with ‖x‖² = 25!',
            },
          ],
        },
        derivationSteps: [
          'C C^T = 3² + 4² = 25.',
          'x̂ = C^T (C C^T)^{-1} d = (25 / 25) · (3, 4) = (3, 4).',
          'Check constraint: 3(3) + 4(4) = 25, and x̂ is parallel to the constraint normal c.',
        ],
        takeaway: 'Geometrically, the least-norm point on Cx = d is the foot of the perpendicular dropped from the origin.',
      },
      {
        id: 'la-m10-p2',
        moduleId: 'la-m10',
        stepNumber: 2,
        title: 'KKT Matrix Dimension Check',
        category: 'guided',
        prompt:
          'A Constrained Least Squares problem has A ∈ R^{50×12} (m = 50, n = 12) and C ∈ R^{4×12} (p = 4 constraints). What is the size (number of rows/columns) of the square KKT matrix?',
        givenBullets: ['n = 12 variables in x', 'p = 4 Lagrange multipliers in z', 'KKT matrix is (n + p) × (n + p)'],
        formulaHint: 'KKT size = n + p (independent of m!).',
        inputLabel: 'KKT matrix dimension (n + p)',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 16,
          tolerance: 0.01,
          canonicalDisplay: '16  (16 × 16 KKT matrix)',
          commonMistakes: [
            {
              value: 62,
              tolerance: 0.1,
              diagnosis: 'KKT size is n + p = 12 + 4 = 16, NOT m + n! A^T A compresses m rows into n × n.',
            },
            {
              value: 54,
              tolerance: 0.1,
              diagnosis: 'm + p = 54 is the height of stacked [A ; C], not the KKT system dimension n + p = 16.',
            },
          ],
        },
        derivationSteps: [
          'Primal vector x̂ has length n = 12; dual multiplier vector z has length p = 4.',
          'The KKT block matrix [[2A^T A, C^T], [C, 0]] has size (12 + 4) × (12 + 4) = 16 × 16.',
        ],
        takeaway: 'The KKT system size is (n + p) × (n + p)—independent of how many data rows m are in A.',
      },
      {
        id: 'la-m10-p3',
        moduleId: 'la-m10',
        stepNumber: 3,
        title: '2D Constrained Least Squares via KKT',
        category: 'case-study',
        caseStudyTitle: 'VMLS Ch. 16 Exact KKT Solve',
        prompt:
          'Solve minimize ‖x − (4, 0)‖² (so A = I₂, b = (4, 0)) subject to x₁ + x₂ = 2 (C = [1, 1], d = 2). Using KKT or geometry, compute x̂₁.',
        givenBullets: ['2 A^T A = 2 I₂,  2 A^T b = (8, 0)', 'KKT: 2x₁ + z = 8,  2x₂ + z = 0,  x₁ + x₂ = 2'],
        formulaHint: 'Add the first two KKT rows: 2(x₁ + x₂) + 2z = 8 ⇒ 4 + 2z = 8 ⇒ z = 2.',
        inputLabel: 'Optimal x̂₁',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 3,
          tolerance: 0.01,
          canonicalDisplay: '3  (x̂ = (3, −1), z = 2)',
          commonMistakes: [
            {
              value: 2,
              tolerance: 0.05,
              diagnosis: 'x = (2, 0) satisfies x₁ + x₂ = 2 with distance² = 4, whereas x̂ = (3, −1) achieves distance² = 2!',
            },
          ],
        },
        derivationSteps: [
          'KKT equations: 2x₁ + z = 8, 2x₂ + z = 0, and x₁ + x₂ = 2.',
          'Summing the first two: 2(x₁ + x₂) + 2z = 8 ⇒ 2(2) + 2z = 8 ⇒ z = 2.',
          'Back-substitute: 2x₁ = 8 − 2 = 6 ⇒ x̂₁ = 3, and 2x₂ = −2 ⇒ x̂₂ = −1.',
        ],
        takeaway: 'The optimal CLS point is where the level-set ellipse of ‖Ax − b‖² is tangent to the constraint hyperplane Cx = d.',
      },
      {
        id: 'la-m10-p4',
        moduleId: 'la-m10',
        stepNumber: 4,
        title: 'Piecewise Cubic Spline Constraints Count',
        category: 'guided',
        prompt:
          'You fit a smooth piecewise cubic polynomial over 4 segments (joined at 3 interior knots a₁, a₂, a₃), requiring continuity of both value p(a_k) = q(a_k) and first derivative p′(a_k) = q′(a_k) at each knot. How many total linear equality constraints p are in Cx = d?',
        givenBullets: ['3 interior knots', '2 constraints per knot: value continuity + slope continuity'],
        formulaHint: 'p = (number of interior knots) × 2.',
        inputLabel: 'Number of equality constraints p',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 6,
          tolerance: 0.01,
          canonicalDisplay: '6 constraints (out of 4 × 4 = 16 cubic parameters)',
          commonMistakes: [
            {
              value: 3,
              tolerance: 0.05,
              diagnosis: '3 counts only value continuity; each knot enforces BOTH value AND derivative continuity (2 × 3 = 6).',
            },
          ],
        },
        derivationSteps: [
          '4 cubic segments have 4 × 4 = 16 total coefficients.',
          'There are 3 interior knots between the 4 segments.',
          'Each knot adds 2 linear equality rows (p(a_k) − q(a_k) = 0 and p′(a_k) − q′(a_k) = 0), giving p = 6.',
        ],
        takeaway: 'Spline fitting is a classic CLS application: minimize data residual ‖Aθ − y‖² subject to knot-continuity Cθ = 0.',
      },
      LA_M10_KKT_BLOCKS_DIAGRAM,
    ],
    traps: [
      {
        id: 'la-m10-t1',
        moduleId: 'la-m10',
        title: 'Left vs. Right Pseudo-Inverse Swap',
        statement:
          'You have a WIDE matrix C ∈ R^{3×10} with linearly independent rows and want the Least Norm solution to Cx = d. Which formula is correct?',
        choices: [
          { id: 'a', label: 'x̂ = (C^T C)^{-1} C^T d' },
          { id: 'b', label: 'x̂ = C^T (C C^T)^{-1} d' },
          { id: 'c', label: 'x̂ = C^{-1} d' },
          { id: 'd', label: 'x̂ = (C C^T)^{-1} d' },
        ],
        correctChoiceId: 'b',
        explanation:
          'For wide C (3 × 10), C^T C is 10 × 10 and SINGULAR, whereas C C^T is 3 × 3 and INVERTIBLE. Thus x̂ = C^T (C C^T)^{-1} d.',
        examRule: 'Tall A (Least Squares) ⇒ (A^T A)^{-1} A^T b. Wide C (Least Norm) ⇒ C^T (C C^T)^{-1} d.',
      },
      {
        id: 'la-m10-t2',
        moduleId: 'la-m10',
        title: 'Does CLS Require A Alone to Have Independent Columns?',
        statement:
          'In Constrained Least Squares (min ‖Ax − b‖² s.t. Cx = d), suppose A is rank-deficient on its own (e.g., m < n), but C has independent rows and [A ; C] has independent columns. Is the KKT matrix invertible?',
        choices: [
          { id: 'a', label: 'No — A^T A must be invertible on its own' },
          { id: 'b', label: 'Yes — KKT invertibility only requires C to have independent rows AND stacked [A ; C] to have independent columns' },
          { id: 'c', label: 'Only if m ≥ n' },
          { id: 'd', label: 'Only if d = 0' },
        ],
        correctChoiceId: 'b',
        explanation:
          'The constraints Cx = d restrict x to a smaller affine subspace, so only the combined stacked matrix [A ; C] needs linearly independent columns (m + p ≥ n).',
        examRule: 'KKT invertible ⟺ (1) C has independent rows AND (2) [A ; C] has independent columns.',
      },
    ],
  },
];
