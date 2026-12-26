import type { MathModuleSpec } from '../../../types/course.ts';

export const ENG_MATH_MODULES_9_TO_12: readonly MathModuleSpec[] = [
  {
    id: 'em-m9',
    number: 9,
    weekLabel: 'Week 10 · Kreyszig 10.3',
    title: 'Multiple Integrals, Polar/Spherical Bounds & Jacobian Transforms',
    shortTitle: 'Multiple Integrals & |J|',
    summary:
      'Evaluate double and triple iterated integrals, reverse integration order to unlock elementary antiderivatives, switch to polar/cylindrical/spherical coordinates, and apply curvilinear Jacobian determinants |∂(x,y)/∂(u,v)|.',
    textbookRef: 'Kreyszig 10th Ed. Ch. 10.3 · MA2072 Week 10',
    bilingualTerms: [
      { en: 'Iterated double / triple integral', id: 'Integral lipat dua / tiga berulang' },
      { en: 'Order of integration', id: 'Urutan pengintegralan' },
      { en: 'Jacobian determinant', id: 'Determinan Jacobi' },
      { en: 'Cylindrical & spherical coordinates', id: 'Koordinat tabung & bola' },
    ],
    visualizerKind: 'em-jacobian-line',
    formulas: [
      {
        id: 'em-m9-f1',
        label: 'Jacobian Change of Variables in 2D',
        expression: '∬_D f(x, y) dA = ∬_{D*} f(x(u,v), y(u,v)) |∂(x, y)/∂(u, v)| du dv',
        note: 'Always take the absolute value of ∂(x,y)/∂(u,v) = 1 / (∂(u,v)/∂(x,y)).',
      },
      {
        id: 'em-m9-f2',
        label: 'Polar & Cylindrical Area/Volume Elements',
        expression: 'dA = r dr dθ,   dV = r dz dr dθ   (x = r cos θ, y = r sin θ)',
        note: 'Here |J| = r ≥ 0.',
      },
      {
        id: 'em-m9-f3',
        label: 'Spherical Coordinate Volume Element',
        expression: 'dV = ρ² sin φ dρ dφ dθ   (x² + y² + z² = ρ²)',
        note: 'Polar angle 0 ≤ φ ≤ π (from +z axis); azimuth 0 ≤ θ ≤ 2π.',
      },
      {
        id: 'em-m9-f4',
        label: 'Inverse Jacobian Shortcut',
        expression: '∂(x, y)/∂(u, v) = [ ∂(u, v)/∂(x, y) ]⁻¹',
        note: 'When given u(x,y) and v(x,y), differentiate directly and take the reciprocal.',
      },
    ],
    problems: [
      {
        id: 'em-m9-p1',
        moduleId: 'em-m9',
        stepNumber: 1,
        title: 'Reversing Integration Order to Unlock Antiderivative',
        category: 'guided',
        prompt:
          'Evaluate the iterated integral ∫₀¹ ∫_x¹ 3y e^(y³) dy dx by reversing the order of integration.',
        givenBullets: [
          'Region D: 0 ≤ x ≤ 1, x ≤ y ≤ 1',
          'Equivalently: 0 ≤ y ≤ 1, 0 ≤ x ≤ y',
        ],
        formulaHint: 'Swap to ∫₀¹ ∫₀ʸ 3y e^(y³) dx dy, integrate dx first to get 3y² e^(y³), then substitute u = y³.',
        inputLabel: 'Integral value',
        inputPlaceholder: 'Enter expression (e.g. a*e - b)',
        answerSpec: {
          kind: 'numeric',
          expected: Math.E - 1,
          tolerance: 0.01,
          canonicalDisplay: 'e − 1 ≈ 1.7183',
          commonMistakes: [
            {
              value: Math.E,
              tolerance: 0.02,
              diagnosis: 'Forgot the lower limit at y = 0: e¹ − e⁰ = e − 1.',
            },
          ],
        },
        derivationSteps: [
          'The triangle 0 ≤ x ≤ y ≤ 1 reverses to 0 ≤ y ≤ 1 and 0 ≤ x ≤ y.',
          'Inner integral over x gives ∫₀ʸ 3y e^(y³) dx = 3y² e^(y³).',
          'Outer integral: ∫₀¹ 3y² e^(y³) dy = [e^(y³)]₀¹ = e − 1.',
        ],
        takeaway: 'Sketching the 2D region lets you flip limits cleanly when the inner integrand has no elementary antiderivative.',
      },
      {
        id: 'em-m9-p2',
        moduleId: 'em-m9',
        stepNumber: 2,
        title: 'Affine uv-Transformation Jacobian (MA2072 UAS / Kuis 2)',
        category: 'guided',
        prompt:
          'To transform a diamond region D in the xy-plane into a rectangle D* = [0, 12] × [0, 12] in the uv-plane, we define u = y − x and v = y + x. Compute the Jacobian magnitude |∂(x, y) / ∂(u, v)| used in dx dy = |J| du dv.',
        givenBullets: [
          'u = y − x,   v = y + x',
          'Target: |∂(x, y) / ∂(u, v)|',
        ],
        formulaHint: 'Compute det [[u_x, u_y], [v_x, v_y]] = det [[−1, 1], [1, 1]] = −2, then take |1 / (−2)|.',
        inputLabel: 'Jacobian magnitude |∂(x,y)/∂(u,v)|',
        inputPlaceholder: 'Enter decimal or fraction a/b',
        answerSpec: {
          kind: 'numeric',
          expected: 0.5,
          tolerance: 0.005,
          canonicalDisplay: '1/2 = 0.5',
          commonMistakes: [
            {
              value: 2,
              tolerance: 0.05,
              diagnosis: '2 is |∂(u, v)/∂(x, y)|! You must take its reciprocal 1/2 for dx dy = |∂(x, y)/∂(u, v)| du dv.',
            },
            {
              value: -0.5,
              tolerance: 0.05,
              diagnosis: 'The change-of-variables formula uses the ABSOLUTE VALUE |∂(x, y)/∂(u, v)| > 0.',
            },
          ],
        },
        derivationSteps: [
          '∂(u, v)/∂(x, y) = det [[−1, 1], [1, 1]] = −1 − 1 = −2.',
          'Invert: ∂(x, y)/∂(u, v) = 1 / (−2) = −1/2.',
          'Take absolute value for area scaling: |J| = 1/2.',
        ],
        checkpoints: [
          {
            id: 'em-m9-p2-s1',
            label: 'Forward Jacobian determinant ∂(u, v)/∂(x, y)',
            placeholder: 'e.g. (-1)*(1) - (1)*(1)',
            expected: -2,
            tolerance: 0.01,
            hint: 'Evaluate det [[−1, 1], [1, 1]] = (−1)(1) − (1)(1) = −2.',
          },
          {
            id: 'em-m9-p2-s2',
            label: 'Inverse Jacobian magnitude |∂(x, y)/∂(u, v)| = |1 / J|',
            placeholder: 'e.g. 1/2',
            expected: 0.5,
            tolerance: 0.005,
            hint: 'Take the absolute value of the reciprocal: |1 / (−2)| = 1/2 = 0.5.',
          },
        ],
        takeaway: 'Check whether your formula asks for ∂(u,v)/∂(x,y) or its reciprocal |∂(x,y)/∂(u,v)| for dA.',
      },
      {
        id: 'em-m9-p3',
        moduleId: 'em-m9',
        stepNumber: 3,
        title: 'Spherical Shell Triple Integral',
        category: 'case-study',
        caseStudyTitle: 'Spherical Symmetry & ρ² sin φ Scaling',
        prompt:
          'Evaluate ∭_B √(x² + y² + z²) dV over the spherical shell B = { (x, y, z) : 1 ≤ x² + y² + z² ≤ 4 }.',
        givenBullets: [
          'Radii: 1 ≤ ρ ≤ 2',
          'Full sphere angles: 0 ≤ φ ≤ π, 0 ≤ θ ≤ 2π',
          'Spherical volume element: dV = ρ² sin φ dρ dφ dθ',
        ],
        formulaHint: '√(x² + y² + z²) = ρ, so integrand × dV = ρ³ sin φ dρ dφ dθ.',
        inputLabel: 'Triple integral value',
        inputPlaceholder: 'Enter expression (e.g. k*pi) or decimal',
        answerSpec: {
          kind: 'numeric',
          expected: 15 * Math.PI,
          tolerance: 0.05,
          canonicalDisplay: '15π ≈ 47.124',
          commonMistakes: [
            {
              value: 6 * Math.PI,
              tolerance: 0.2,
              diagnosis: 'Forgot the ρ² factor in spherical dV = ρ² sin φ dρ dφ dθ!',
            },
          ],
        },
        derivationSteps: [
          'Integrand √(x² + y² + z²) = ρ multiplies dV = ρ² sin φ dρ dφ dθ to give ρ³ sin φ.',
          'Integrate angles: ∫₀²π dθ ∫₀^π sin φ dφ = (2π)(2) = 4π.',
          'Integrate radius: 4π ∫₁² ρ³ dρ = 4π [(16 − 1)/4] = 15π.',
        ],
        takeaway: 'Never omit the r (polar/cylindrical) or ρ² sin φ (spherical) Jacobian factor.',
      },
    ],
    traps: [
      {
        id: 'em-m9-t1',
        moduleId: 'em-m9',
        title: 'Reciprocal Jacobian Trap',
        statement:
          'Given u = 2x + y and v = x − 2y, you compute ∂(u, v)/∂(x, y) = −5. What factor multiplies du dv in ∬ f(x, y) dx dy?',
        choices: [
          { id: 'a', label: '5 du dv' },
          { id: 'b', label: '−5 du dv' },
          { id: 'c', label: '(1/5) du dv' },
          { id: 'd', label: '(−1/5) du dv' },
        ],
        correctChoiceId: 'c',
        explanation:
          'dx dy = |∂(x, y)/∂(u, v)| du dv = |1 / (−5)| du dv = (1/5) du dv.',
        examRule: 'Invert ∂(u, v)/∂(x, y) AND take absolute value before replacing dx dy.',
      },
      {
        id: 'em-m9-t2',
        moduleId: 'em-m9',
        title: 'Missing ρ² sin φ in Spherical Coordinates',
        statement:
          'Which triple integral correctly computes the volume of the ball x² + y² + z² ≤ R²?',
        choices: [
          { id: 'a', label: '∫₀²π ∫₀^π ∫₀^R dρ dφ dθ' },
          { id: 'b', label: '∫₀²π ∫₀^π ∫₀^R ρ sin φ dρ dφ dθ' },
          { id: 'c', label: '∫₀²π ∫₀^π ∫₀^R ρ² sin φ dρ dφ dθ' },
          { id: 'd', label: '∫₀²π ∫₀^{π/2} ∫₀^R ρ² dρ dφ dθ' },
        ],
        correctChoiceId: 'c',
        explanation:
          'Only ρ² sin φ dρ dφ dθ integrates to 4π · (R³/3) = (4/3)π R³.',
        examRule: 'Spherical dV = ρ² sin φ dρ dφ dθ with 0 ≤ φ ≤ π and 0 ≤ θ ≤ 2π.',
      },
    ],
  },
  {
    id: 'em-m10',
    number: 10,
    weekLabel: 'Weeks 11–12 · Kreyszig 10.1–10.2, 10.4',
    title: 'Line Integrals, Path Independence (FTLI) & Green’s Theorem',
    shortTitle: 'Line Integrals & Green',
    summary:
      'Evaluate scalar line integrals ∫ f ds and vector work integrals ∫ F·dr, exploit path independence (FTLI) for conservative fields, and convert closed planar loops to 2D double integrals using Green’s Theorem (both circulation and outward flux forms).',
    textbookRef: 'Kreyszig 10th Ed. Ch. 10.1–10.2, 10.4 · MA2072 Weeks 11–12',
    bilingualTerms: [
      { en: 'Scalar / Vector line integral', id: 'Integral garis medan skalar / vektor' },
      { en: 'Path independence', id: 'Bebas lintasan' },
      { en: 'Green’s Theorem', id: 'Teorema Green' },
      { en: 'Circulation & Planar flux', id: 'Sirkulasi & Fluks bidang' },
    ],
    visualizerKind: 'em-jacobian-line',
    formulas: [
      {
        id: 'em-m10-f1',
        label: 'Scalar vs. Vector Work Line Integrals',
        expression: '∫_C f ds = ∫_a^b f(r(t)) ‖r′(t)‖ dt,   ∫_C F · dr = ∫_a^b F(r(t)) · r′(t) dt',
        note: 'Scalar ds uses speed ‖r′(t)‖; vector F·dr drops ‖r′(t)‖ via unit tangent T ds = r′(t) dt.',
      },
      {
        id: 'em-m10-f2',
        label: 'Fundamental Theorem of Line Integrals (FTLI)',
        expression: 'F = ∇f  ⇒  ∫_C F · dr = f(r(b)) − f(r(a))   (and ∮_C F · dr = 0)',
        note: 'Independent of the path connecting endpoints A = r(a) and B = r(b).',
      },
      {
        id: 'em-m10-f3',
        label: 'Green’s Theorem (Circulation Form)',
        expression: '∮_C M dx + N dy = ∬_D (∂N/∂x − ∂M/∂y) dA   (C counterclockwise)',
        note: 'Clockwise orientation reverses the sign (−1).',
      },
      {
        id: 'em-m10-f4',
        label: 'Green’s Theorem (Outward Flux Form)',
        expression: '∮_C F · n ds = ∮_C M dy − N dx = ∬_D (∂M/∂x + ∂N/∂y) dA = ∬_D div(F) dA',
        note: 'Outward unit normal is n ds = (dy, −dx) for counterclockwise C.',
      },
    ],
    problems: [
      {
        id: 'em-m10-p1',
        moduleId: 'em-m10',
        stepNumber: 1,
        title: 'Scalar Line Integral Over Semi-Circle (MA2072 UAS)',
        category: 'guided',
        prompt:
          'Given curve C: r(t) = (3 cos t, −3 sin t) for 0 ≤ t ≤ π, evaluate the scalar line integral ∫_C (2y − 4x) ds.',
        givenBullets: [
          'x(t) = 3 cos t,   y(t) = −3 sin t,   0 ≤ t ≤ π',
          'Integrand: 2y − 4x',
        ],
        formulaHint: 'Compute ds = ‖r′(t)‖ dt = 3 dt, then integrate (−6 sin t − 12 cos t)·3 dt from 0 to π.',
        inputLabel: 'Line integral value',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: -36,
          tolerance: 0.05,
          canonicalDisplay: '−36',
          commonMistakes: [
            {
              value: -12,
              tolerance: 0.1,
              diagnosis: 'Forgot speed factor ‖r′(t)‖ = 3 in ds = 3 dt!',
            },
            {
              value: 36,
              tolerance: 0.1,
              diagnosis: 'Sign error: ∫₀^π sin(t) dt = +2, and the integrand has −18 sin(t).',
            },
          ],
        },
        derivationSteps: [
          'r′(t) = (−3 sin t, −3 cos t) ⇒ ds = √(9 sin²t + 9 cos²t) dt = 3 dt.',
          '2y − 4x = −6 sin t − 12 cos t.',
          '∫₀^π (−6 sin t − 12 cos t)·3 dt = −18[−cos t]₀^π − 36[sin t]₀^π = −18(2) − 0 = −36.',
        ],
        takeaway: 'Never forget ‖r′(t)‖ in scalar line integrals ∫ f ds.',
      },
      {
        id: 'em-m10-p2',
        moduleId: 'em-m10',
        stepNumber: 2,
        title: 'Path Independence via FTLI (MA2072 UAS)',
        category: 'guided',
        prompt:
          'Vector field F(x, y, z) is conservative with scalar potential f(x, y, z) = 2x² + y² + z². Evaluate ∫_C F · dr along the curve r(t) = (cos³ t, sin t, 1) from t = 0 to t = π/2.',
        givenBullets: [
          'Potential f(x, y, z) = 2x² + y² + z²',
          'r(t) = (cos³ t, sin t, 1),   0 ≤ t ≤ π/2',
        ],
        formulaHint: 'Evaluate start A = r(0) and end B = r(π/2), then compute f(B) − f(A).',
        inputLabel: 'Work integral ∫_C F · dr',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: -1,
          tolerance: 0.01,
          canonicalDisplay: '−1',
          commonMistakes: [
            {
              value: 1,
              tolerance: 0.05,
              diagnosis: 'Reversed endpoints! FTLI is f(end) − f(start) = f(0,1,1) − f(1,0,1) = 2 − 3 = −1.',
            },
          ],
        },
        derivationSteps: [
          'Start endpoint: A = r(0) = (1, 0, 1) ⇒ f(1, 0, 1) = 2(1) + 0 + 1 = 3.',
          'End endpoint: B = r(π/2) = (0, 1, 1) ⇒ f(0, 1, 1) = 0 + 1 + 1 = 2.',
          'By FTLI: ∫_C ∇f · dr = f(B) − f(A) = 2 − 3 = −1.',
        ],
        checkpoints: [
          {
            id: 'em-m10-p2-s1',
            label: 'Potential at start endpoint f(r(0)) = f(1, 0, 1)',
            placeholder: 'e.g. 2*1^2 + 0^2 + 1^2',
            expected: 3,
            tolerance: 0.01,
            hint: 'At t = 0, r(0) = (1, 0, 1), so f(1, 0, 1) = 2(1) + 0 + 1 = 3.',
          },
          {
            id: 'em-m10-p2-s2',
            label: 'Potential at end endpoint f(r(π/2)) = f(0, 1, 1)',
            placeholder: 'e.g. 2*0^2 + 1^2 + 1^2',
            expected: 2,
            tolerance: 0.01,
            hint: 'At t = π/2, r(π/2) = (0, 1, 1), so f(0, 1, 1) = 0 + 1 + 1 = 2.',
          },
          {
            id: 'em-m10-p2-s3',
            label: 'Work integral f(B) − f(A) by FTLI',
            placeholder: 'e.g. 2 - 3',
            expected: -1,
            tolerance: 0.01,
            hint: 'Subtract start potential from end potential: 2 − 3 = −1.',
          },
        ],
        takeaway: 'When F = ∇f, ignore the messy curve r(t) and evaluate f(B) − f(A) directly.',
      },
      {
        id: 'em-m10-p3',
        moduleId: 'em-m10',
        stepNumber: 3,
        title: 'Circulation via Green’s Theorem (Kuis 2)',
        category: 'case-study',
        caseStudyTitle: 'Turning Closed-Loop Work into Area',
        prompt:
          'Use Green’s Theorem to evaluate ∮_C (4x − 6y) dx + (8x + 5y) dy where C is the positively oriented (counterclockwise) circle x² + y² = 4 of radius R = 2.',
        givenBullets: [
          'M(x, y) = 4x − 6y,   N(x, y) = 8x + 5y',
          'Disk D: x² + y² ≤ 4 (radius R = 2)',
        ],
        formulaHint: 'Compute ∂N/∂x − ∂M/∂y = 8 − (−6) = 14, then multiply by the area of disk D.',
        inputLabel: 'Circulation ∮_C M dx + N dy',
        inputPlaceholder: 'Enter expression (e.g. k*pi) or decimal',
        answerSpec: {
          kind: 'numeric',
          expected: 56 * Math.PI,
          tolerance: 0.1,
          canonicalDisplay: '56π ≈ 175.93',
          commonMistakes: [
            {
              value: 8 * Math.PI,
              tolerance: 0.2,
              diagnosis: 'Subtracted 8 − 6 = 2 instead of 8 − (−6) = 14!',
            },
            {
              value: 36 * Math.PI,
              tolerance: 0.2,
              diagnosis: 'Used divergence ∂M/∂x + ∂N/∂y = 9 instead of circulation ∂N/∂x − ∂M/∂y = 14.',
            },
          ],
        },
        derivationSteps: [
          '∂N/∂x = 8 and ∂M/∂y = −6 ⇒ ∂N/∂x − ∂M/∂y = 8 − (−6) = 14.',
          '∬_D 14 dA = 14 × Area(disk of radius 2) = 14 × 4π = 56π.',
        ],
        takeaway: 'When ∂N/∂x − ∂M/∂y is constant, Green’s Theorem reduces circulation to (constant) × Area(D).',
      },
    ],
    traps: [
      {
        id: 'em-m10-t1',
        moduleId: 'em-m10',
        title: 'Scalar ds vs. Vector dr',
        statement:
          'Which statement correctly compares ∫_C f ds and ∫_C F · dr?',
        choices: [
          { id: 'a', label: 'Reversing the orientation of C flips the sign of BOTH integrals' },
          { id: 'b', label: 'Reversing orientation flips ∫_C F · dr, while ∫_C f ds is independent of orientation' },
          { id: 'c', label: 'Both require multiplying by ‖r′(t)‖ in the final dt integral' },
          { id: 'd', label: 'Neither depends on the curve path if endpoints match' },
        ],
        correctChoiceId: 'b',
        explanation:
          'ds = ‖r′(t)‖ dt > 0 is always positive (orientation-independent), whereas dr = r′(t) dt changes sign if C is traversed backward.',
        examRule: '∫_C f ds ignores curve direction; ∫_C F·dr negates when direction flips.',
      },
      {
        id: 'em-m10-t2',
        moduleId: 'em-m10',
        title: 'Green’s Theorem Requires a Closed Curve',
        statement:
          'Can Green’s Theorem ∬_D (∂N/∂x − ∂M/∂y) dA be applied directly to evaluate ∫_C M dx + N dy along an open parabolic arc from (0, 0) to (2, 4)?',
        choices: [
          { id: 'a', label: 'Yes, by using the parabola and x-axis as D' },
          { id: 'b', label: 'No, Green’s Theorem applies only to simple CLOSED curves (unless you close C with a return segment and subtract it)' },
          { id: 'c', label: 'Yes, whenever ∂N/∂x − ∂M/∂y is constant' },
          { id: 'd', label: 'Only if F is conservative' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Green’s Theorem connects a closed boundary ∂D to its interior D. On an open curve, closing it adds a return path that must be subtracted.',
        examRule: 'Green’s Theorem applies ONLY to closed loops C = ∂D.',
      },
    ],
  },
  {
    id: 'em-m11',
    number: 11,
    weekLabel: 'Week 13 · Kreyszig 10.5–10.6',
    title: 'Tangent Planes, Surface Integrals & 3D Vector Flux',
    shortTitle: 'Surface Area & Flux',
    summary:
      'Compute scalar surface integrals and surface area over explicit graphs z = f(x, y), construct upward and downward unit normal vectors n, and evaluate 3D vector flux ∬_S F · n dS.',
    textbookRef: 'Kreyszig 10th Ed. Ch. 10.5–10.6 · MA2072 Week 13',
    bilingualTerms: [
      { en: 'Surface area element dS', id: 'Elemen luas permukaan dS' },
      { en: 'Unit normal vector', id: 'Vektor normal satuan' },
      { en: 'Vector flux integral', id: 'Integral fluks medan vektor' },
      { en: 'First octant projection', id: 'Proyeksi pada oktan pertama' },
    ],
    visualizerKind: 'em-surface-flux',
    formulas: [
      {
        id: 'em-m11-f1',
        label: 'Scalar Surface Integral on z = f(x, y)',
        expression: '∬_S g(x, y, z) dS = ∬_R g(x, y, f(x,y)) √(f_x² + f_y² + 1) dA',
        note: 'Set g = 1 to get the exact surface area of S above shadow region R.',
      },
      {
        id: 'em-m11-f2',
        label: 'Upward Unit Normal on z = f(x, y)',
        expression: 'n = ⟨−f_x, −f_y, 1⟩ / √(f_x² + f_y² + 1)',
        note: 'Because the k-component is +1 > 0, this normal points UPWARD (+z).',
      },
      {
        id: 'em-m11-f3',
        label: 'Flux Integral Simplification (Root Cancellation)',
        expression: '∬_S F · n dS = ∬_R F(x, y, f(x,y)) · ⟨−f_x, −f_y, 1⟩ dA',
        note: 'The √(f_x² + f_y² + 1) factor in n and dS ALWAYS cancels cleanly!',
      },
      {
        id: 'em-m11-f4',
        label: 'Parametric Surface Element r(u, v)',
        expression: 'N = r_u × r_v,   dS = ‖r_u × r_v‖ du dv,   F · n dS = F · (r_u × r_v) du dv',
        note: 'Check the sign of N to match the requested inward/outward orientation.',
      },
    ],
    problems: [
      {
        id: 'em-m11-p1',
        moduleId: 'em-m11',
        stepNumber: 1,
        title: 'Surface Area of a Plane in the First Octant (MA2072 UAS)',
        category: 'guided',
        prompt:
          'Compute the surface area of the portion of the plane 2x + 2y + z = 6 lying in the first octant (x ≥ 0, y ≥ 0, z ≥ 0).',
        givenBullets: [
          'Plane G: z = 6 − 2x − 2y',
          'xy-shadow R: triangle with vertices (0, 0), (3, 0), (0, 3)',
        ],
        formulaHint: 'f_x = −2, f_y = −2 ⇒ √(f_x² + f_y² + 1) = 3, multiplied by Area(R) = 9/2.',
        inputLabel: 'Surface area ∬_G dS',
        inputPlaceholder: 'Enter fraction a/b or decimal',
        answerSpec: {
          kind: 'numeric',
          expected: 13.5,
          tolerance: 0.02,
          canonicalDisplay: '27/2 = 13.5',
          commonMistakes: [
            {
              value: 4.5,
              tolerance: 0.05,
              diagnosis: '4.5 is just the flat xy-shadow area; multiply by the tilt factor √(f_x² + f_y² + 1) = 3.',
            },
          ],
        },
        derivationSteps: [
          'Write z = f(x, y) = 6 − 2x − 2y ⇒ f_x = −2, f_y = −2.',
          'dS = √((−2)² + (−2)² + 1) dA = 3 dA.',
          'Shadow R is the triangle 0 ≤ x ≤ 3, 0 ≤ y ≤ 3 − x with Area(R) = (1/2)(3)(3) = 9/2.',
          'Surface area = 3 × (9/2) = 27/2 = 13.5.',
        ],
        takeaway: 'For planes z = ax + by + c, dS = √(a² + b² + 1) dA is constant, so area equals tilt × Area(R).',
      },
      {
        id: 'em-m11-p2',
        moduleId: 'em-m11',
        stepNumber: 2,
        title: 'Vector Flux Through an Open Triangular Plane (MA2072 UAS)',
        category: 'guided',
        prompt:
          'A surface G in the first octant is given by z = 4 − x − 2y with upward unit normal n. Compute the flux ∬_G F · n dS of F(x, y, z) = ⟨3, 0, 5⟩ through G.',
        givenBullets: [
          'z = 4 − x − 2y in the first octant',
          'F(x, y, z) = ⟨3, 0, 5⟩, upward orientation (+k)',
        ],
        formulaHint: 'Unnormalized upward normal is ⟨−f_x, −f_y, 1⟩ = ⟨1, 2, 1⟩, and the √6 cancels with dS.',
        inputLabel: 'Flux ∬_G F · n dS',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 32,
          tolerance: 0.05,
          canonicalDisplay: '32',
          commonMistakes: [
            {
              value: 32 / Math.sqrt(6),
              tolerance: 0.1,
              diagnosis: 'Forgot that dS = √6 dA cancels the 1/√6 in unit normal n!',
            },
          ],
        },
        derivationSteps: [
          'From z = 4 − x − 2y, upward normal vector is N = ⟨−f_x, −f_y, 1⟩ = ⟨1, 2, 1⟩.',
          'F · n dS = (⟨3, 0, 5⟩ · ⟨1, 2, 1⟩) dA = (3 + 0 + 5) dA = 8 dA.',
          'Shadow R is the triangle with x-intercept 4 and y-intercept 2 ⇒ Area(R) = (1/2)(4)(2) = 4.',
          'Flux = 8 × 4 = 32.',
        ],
        takeaway: 'In vector flux ∬ F · n dS, never compute the square root separately—it cancels with dS.',
      },
      {
        id: 'em-m11-p3',
        moduleId: 'em-m11',
        stepNumber: 3,
        title: 'Upward Flux Across a Paraboloid Cap',
        category: 'case-study',
        caseStudyTitle: 'Curved Surface Flux in Polar Coordinates',
        prompt:
          'Compute the upward flux ∬_S F · n dS of F(x, y, z) = ⟨x, y, z⟩ through the open paraboloid S: z = x² + y² inside x² + y² ≤ 1.',
        givenBullets: [
          'S: z = x² + y² for x² + y² ≤ 1',
          'F(x, y, z) = ⟨x, y, z⟩, upward normal (+k)',
        ],
        formulaHint: 'Substitute z = x² + y² into F · ⟨−2x, −2y, 1⟩ = −2(x² + y²) + z = −(x² + y²), then use polar coords.',
        inputLabel: 'Flux value',
        inputPlaceholder: 'Enter expression (e.g. k*pi) or decimal',
        answerSpec: {
          kind: 'numeric',
          expected: -Math.PI / 2,
          tolerance: 0.01,
          canonicalDisplay: '−π/2 ≈ −1.5708',
          commonMistakes: [
            {
              value: Math.PI / 2,
              tolerance: 0.02,
              diagnosis: 'Sign error: for upward normal ⟨−2x, −2y, 1⟩, F · N = −2r² + r² = −r² < 0.',
            },
          ],
        },
        derivationSteps: [
          'N = ⟨−f_x, −f_y, 1⟩ = ⟨−2x, −2y, 1⟩.',
          'On S where z = x² + y²: F · N = −2x² − 2y² + (x² + y²) = −(x² + y²) = −r².',
          'Integrate over unit disk D: ∫₀²π ∫₀¹ (−r²) · r dr dθ = 2π (−1/4) = −π/2.',
        ],
        takeaway: 'Always substitute the surface equation z = f(x, y) into F BEFORE integrating over the xy-shadow.',
      },
    ],
    traps: [
      {
        id: 'em-m11-t1',
        moduleId: 'em-m11',
        title: 'Double-Counting √(f_x² + f_y² + 1) in Flux',
        statement:
          'For an explicit surface z = f(x, y) with upward normal, what is F · n dS?',
        choices: [
          { id: 'a', label: 'F · ⟨−f_x, −f_y, 1⟩ / √(f_x² + f_y² + 1) dA' },
          { id: 'b', label: 'F · ⟨−f_x, −f_y, 1⟩ dA' },
          { id: 'c', label: 'F · ⟨−f_x, −f_y, 1⟩ √(f_x² + f_y² + 1) dA' },
          { id: 'd', label: 'F · ⟨f_x, f_y, 1⟩ dA' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Unit normal n divides by √(f_x² + f_y² + 1) while dS multiplies by √(f_x² + f_y² + 1), canceling the denominator completely.',
        examRule: 'Scalar surface integrals keep √(f_x² + f_y² + 1); vector flux cancels it!',
      },
      {
        id: 'em-m11-t2',
        moduleId: 'em-m11',
        title: 'Normal Orientation Sign Flip',
        statement:
          'If a problem requests downward normal orientation on surface z = f(x, y), which unnormalized normal vector must you use?',
        choices: [
          { id: 'a', label: '⟨−f_x, −f_y, 1⟩' },
          { id: 'b', label: '⟨f_x, f_y, −1⟩' },
          { id: 'c', label: '⟨f_x, f_y, 1⟩' },
          { id: 'd', label: '⟨−f_x, −f_y, 0⟩' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Downward means negative k-component (−1), obtained by negating ⟨−f_x, −f_y, 1⟩ to ⟨f_x, f_y, −1⟩.',
        examRule: 'Always check the sign of the k-component (or radial component) against the requested orientation.',
      },
    ],
  },
  {
    id: 'em-m12',
    number: 12,
    weekLabel: 'Week 14 · Kreyszig 10.7, 10.9',
    title: 'Gauss Divergence Theorem, Stokes’ Theorem & Theorem Selection',
    shortTitle: 'Gauss & Stokes',
    summary:
      'Convert closed-surface 3D flux into triple volume integrals via Gauss’s Divergence Theorem, connect surface curl flux to closed boundary circulation (or swap to an easier flat cap) via Stokes’ Theorem, and route any vector integral problem to the right theorem.',
    textbookRef: 'Kreyszig 10th Ed. Ch. 10.7, 10.9 · MA2072 Week 14',
    bilingualTerms: [
      { en: 'Gauss’s Divergence Theorem', id: 'Teorema Divergensi Gauss' },
      { en: 'Stokes’ Theorem', id: 'Teorema Stokes' },
      { en: 'Closed surface boundary ∂W', id: 'Permukaan tertutup ∂W' },
      { en: 'Right-hand rule orientation', id: 'Orientasi aturan tangan kanan' },
    ],
    visualizerKind: 'em-surface-flux',
    formulas: [
      {
        id: 'em-m12-f1',
        label: 'Gauss’s Divergence Theorem (Closed 3D Surface)',
        expression: '∬_{∂W} F · n dS = ∭_W div(F) dV   (n outward)',
        note: 'Surface ∂W MUST be closed (or closed with an extra cap whose flux you subtract).',
      },
      {
        id: 'em-m12-f2',
        label: 'Stokes’ Theorem (Surface Curl ↔ Boundary Loop)',
        expression: '∬_S (∇ × F) · n dS = ∮_{∂S} F · dr',
        note: 'Curling fingers of right hand along ∂S points thumb along normal n.',
      },
      {
        id: 'em-m12-f3',
        label: 'Stokes Surface-Replacement Trick',
        expression: '∂S₁ = ∂S₂ (same orientation)  ⇒  ∬_{S₁} (∇ × F)·n dS = ∬_{S₂} (∇ × F)·n dS',
        note: 'Swap a curved paraboloid/hemisphere for a flat planar disk cap S₂ with identical rim ∂S!',
      },
      {
        id: 'em-m12-f4',
        label: 'Master Theorem Hierarchy (1D / 2D / 3D)',
        expression: 'FTLI: f(B)−f(A)  |  Green: ∂N/∂x−∂M/∂y  |  Stokes: curl(F)·n  |  Gauss: div(F) dV',
        note: 'Every fundamental theorem integrates a derivative inside a region via values on its boundary.',
      },
    ],
    problems: [
      {
        id: 'em-m12-p1',
        moduleId: 'em-m12',
        stepNumber: 1,
        title: 'Closed-Sphere Flux via Gauss Divergence (MA2072 UAS)',
        category: 'guided',
        prompt:
          'Use Gauss’s Divergence Theorem to evaluate the outward flux ∬_S F · n dS for F(x, y, z) = ⟨2x, −5y, 0⟩ over the closed sphere S: x² + y² + z² = 4.',
        givenBullets: [
          'F(x, y, z) = ⟨2x, −5y, 0⟩',
          'Closed sphere S of radius R = 2',
        ],
        formulaHint: 'div(F) = 2 − 5 = −3 is constant, so flux = −3 × Volume(sphere of radius 2).',
        inputLabel: 'Outward flux ∬_S F · n dS',
        inputPlaceholder: 'Enter expression (e.g. k*pi) or decimal',
        answerSpec: {
          kind: 'numeric',
          expected: -32 * Math.PI,
          tolerance: 0.1,
          canonicalDisplay: '−32π ≈ −100.53',
          commonMistakes: [
            {
              value: 32 * Math.PI,
              tolerance: 0.2,
              diagnosis: 'Sign error: div(F) = 2 − 5 = −3 < 0.',
            },
            {
              value: -12 * Math.PI,
              tolerance: 0.2,
              diagnosis: 'Volume of sphere radius 2 is (4/3)π(2³) = 32π/3, not 4π.',
            },
          ],
        },
        derivationSteps: [
          'div(F) = ∂(2x)/∂x + ∂(−5y)/∂y + ∂(0)/∂z = 2 − 5 + 0 = −3.',
          'Solid ball B has radius R = 2, so Vol(B) = (4/3)π(2³) = 32π/3.',
          'By Gauss’s Theorem: ∬_S F · n dS = −3 × (32π/3) = −32π.',
        ],
        takeaway: 'Constant div(F) reduces any closed-surface flux to div(F) × Volume(W).',
      },
      {
        id: 'em-m12-p2',
        moduleId: 'em-m12',
        stepNumber: 2,
        title: 'Closed-Hemisphere Flux via Gauss Divergence (Kuis 2)',
        category: 'guided',
        prompt:
          'Let F(x, y, z) = cos(z²) i + 18y j + sin(x²) k and let W be the solid upper hemisphere 0 ≤ z ≤ √(1 − x² − y²). Compute the total outward flux ∬_{∂W} F · n dS across the closed boundary ∂W (dome plus bottom disk).',
        givenBullets: [
          'F = ⟨cos(z²), 18y, sin(x²)⟩',
          'W: upper hemisphere of radius R = 1 (closed boundary ∂W)',
        ],
        formulaHint: 'Notice ∂(cos z²)/∂x = 0 and ∂(sin x²)/∂z = 0, so div(F) = 18! Multiply by hemisphere volume (2/3)πR³.',
        inputLabel: 'Total outward flux',
        inputPlaceholder: 'Enter expression (e.g. k*pi) or decimal',
        answerSpec: {
          kind: 'numeric',
          expected: 12 * Math.PI,
          tolerance: 0.05,
          canonicalDisplay: '12π ≈ 37.70',
          commonMistakes: [
            {
              value: 24 * Math.PI,
              tolerance: 0.2,
              diagnosis: 'Used full sphere volume (4/3)π instead of half-sphere volume (2/3)π!',
            },
          ],
        },
        derivationSteps: [
          'div(F) = ∂(cos z²)/∂x + ∂(18y)/∂y + ∂(sin x²)/∂z = 0 + 18 + 0 = 18.',
          'Volume of hemisphere (R = 1) is (1/2)(4/3)π(1³) = 2π/3.',
          'Outward flux = 18 × (2π/3) = 12π.',
        ],
        takeaway: 'Scary-looking terms like cos(z²) i vanish immediately when taking div(F) because cos(z²) has no x!',
      },
      {
        id: 'em-m12-p3',
        moduleId: 'em-m12',
        stepNumber: 3,
        title: 'Stokes Surface-Cap Replacement (MA2072 Latihan #45)',
        category: 'case-study',
        caseStudyTitle: 'Swapping a Paraboloid for a Flat Disk Cap via Stokes',
        prompt:
          'Evaluate ∬_S curl(F) · dS where F = (z² − 1) i + (z + xy³) j + 6 k and S is the paraboloid x = 6 − 4y² − 4z² in front of plane x = −2 (oriented in the +i direction).',
        givenBullets: [
          'S: x = 6 − 4y² − 4z² for x ≥ −2, normal pointing toward +x (+i)',
          'Boundary rim on x = −2: y² + z² = 2 (radius √2)',
        ],
        formulaHint: 'Replace S with the flat disk cap D on x = −2 (normal n = +i), where only (curl F)_x = ∂(6)/∂y − ∂(z + xy³)/∂z = −1 contributes!',
        inputLabel: 'Curl flux ∬_S curl(F) · dS',
        inputPlaceholder: 'Enter expression (e.g. k*pi) or decimal',
        answerSpec: {
          kind: 'numeric',
          expected: -2 * Math.PI,
          tolerance: 0.05,
          canonicalDisplay: '−2π ≈ −6.283',
          commonMistakes: [
            {
              value: 2 * Math.PI,
              tolerance: 0.05,
              diagnosis: 'Sign error on (curl F)_x = ∂F₃/∂y − ∂F₂/∂z = 0 − 1 = −1.',
            },
            {
              value: -4 * Math.PI,
              tolerance: 0.05,
              diagnosis: 'Check the disk radius! 4(y² + z²) = 8 ⇒ y² + z² = 2, so Area = πr² = 2π (not 4π).',
            },
          ],
        },
        derivationSteps: [
          'Setting x = −2 in x = 6 − 4y² − 4z² gives 4y² + 4z² = 8 ⇒ y² + z² = 2 (disk D of area 2π).',
          'By Stokes’ Theorem, ∬_S curl(F)·dS = ∬_D curl(F)·(+i) dA because S and D share the exact same boundary loop ∂S.',
          '(curl F)_x = ∂(6)/∂y − ∂(z + xy³)/∂z = 0 − 1 = −1.',
          'Therefore ∬_D (−1) dA = −1 × Area(D) = −2π.',
        ],
        takeaway: 'Any two oriented surfaces sharing the same boundary loop ∂S have identical curl flux!',
      },
      {
        id: 'em-m12-p4',
        moduleId: 'em-m12',
        stepNumber: 4,
        title: 'Flowchart Lab: Vector Integral Theorem Selector',
        category: 'case-study',
        caseStudyTitle: 'MA2072 Master Theorem Decision Tree',
        prompt:
          'Wire the Vector Integral Theorem decision flowchart so any exam prompt routes cleanly to FTLI, Green’s Theorem, Stokes’ Theorem, Gauss’s Divergence Theorem, or Direct Parametrization.',
        givenBullets: [
          'Closed domain? Yes + 2D loop C → Green’s Theorem; Yes + 3D closed surface ∂W → Gauss Divergence',
          'Open domain: curl(F) = 0 (conservative) → FTLI f(B) − f(A)',
          'Open non-conservative surface flux of curl(F) → Stokes’ Theorem; otherwise → Direct Parametrization',
        ],
        formulaHint: 'Route closed domains to Green/Gauss, conservative open curves to FTLI, and curl-flux surfaces to Stokes.',
        inputLabel: 'Wire the Vector Integral Theorem flowchart',
        inputPlaceholder: 'Use the Decision Flowchart Builder',
        answerSpec: {
          kind: 'flowchart',
          mode: 'decision',
          initialNodeId: 'is_closed',
          nodes: [
            { id: 'is_closed', label: 'Closed domain?', shape: 'decision', x: 110, y: 65, predicateKey: 'closed' },
            { id: 'is_2d', label: '2D curve C?', shape: 'decision', x: 110, y: 165, predicateKey: 'dim2d' },
            { id: 'is_cons', label: 'curl(F) = 0?', shape: 'decision', x: 280, y: 65, predicateKey: 'conservative' },
            { id: 'is_curl_surf', label: '∬ curl(F)·n dS?', shape: 'decision', x: 420, y: 135, predicateKey: 'curlSurf' },
            { id: 'green', label: 'Green', shape: 'terminal', x: 55, y: 242, output: 'Green' },
            { id: 'gauss', label: 'Gauss Div', shape: 'terminal', x: 165, y: 242, output: 'Gauss' },
            { id: 'ftli', label: 'FTLI', shape: 'terminal', x: 280, y: 242, output: 'FTLI' },
            { id: 'stokes', label: 'Stokes', shape: 'terminal', x: 380, y: 242, output: 'Stokes' },
            { id: 'direct', label: 'Direct Param', shape: 'terminal', x: 485, y: 242, output: 'Direct' },
          ],
          slots: [
            { id: 'cl-y', from: 'is_closed', conditionLabel: 'Yes', matchInput: 'yes', defaultTarget: 'is_2d', locked: true },
            { id: 'cl-n', from: 'is_closed', conditionLabel: 'No', matchInput: 'no', defaultTarget: 'is_cons', locked: true },
            { id: 'd2-y', from: 'is_2d', conditionLabel: 'Yes', matchInput: 'yes', defaultTarget: 'gauss', allowedTargets: ['green', 'gauss', 'stokes'] },
            { id: 'd2-n', from: 'is_2d', conditionLabel: 'No', matchInput: 'no', defaultTarget: 'green', allowedTargets: ['green', 'gauss', 'stokes'] },
            { id: 'cn-y', from: 'is_cons', conditionLabel: 'Yes', matchInput: 'yes', defaultTarget: 'direct', allowedTargets: ['ftli', 'stokes', 'direct'] },
            { id: 'cn-n', from: 'is_cons', conditionLabel: 'No', matchInput: 'no', defaultTarget: 'is_curl_surf', locked: true },
            { id: 'cs-y', from: 'is_curl_surf', conditionLabel: 'Yes', matchInput: 'yes', defaultTarget: 'direct', allowedTargets: ['stokes', 'direct', 'gauss'] },
            { id: 'cs-n', from: 'is_curl_surf', conditionLabel: 'No', matchInput: 'no', defaultTarget: 'stokes', allowedTargets: ['stokes', 'direct', 'ftli'] },
          ],
          testCases: [
            {
              id: 'tc-green',
              label: 'Closed counterclockwise 2D loop ∮ (3y − 9x) dx + (5x − y³) dy',
              predicates: { closed: 'yes', dim2d: 'yes', conservative: 'no', curlSurf: 'no' },
              expectedTerminal: 'Green',
              hint: 'Closed 2D loop maps directly to Green’s Theorem.',
            },
            {
              id: 'tc-gauss',
              label: 'Outward flux ∬ F · n dS across closed sphere x² + y² + z² = 4',
              predicates: { closed: 'yes', dim2d: 'no', conservative: 'no', curlSurf: 'no' },
              expectedTerminal: 'Gauss',
              hint: 'Closed 3D surface flux maps to Gauss’s Divergence Theorem.',
            },
            {
              id: 'tc-ftli',
              label: 'Work ∫_C F · dr from (1,0,1) to (0,1,1) with F = ∇f',
              predicates: { closed: 'no', dim2d: 'no', conservative: 'yes', curlSurf: 'no' },
              expectedTerminal: 'FTLI',
              hint: 'Conservative field on an open path uses FTLI f(B) − f(A).',
            },
            {
              id: 'tc-stokes',
              label: 'Curl flux ∬_S (∇×F) · n dS over open paraboloid with circular rim',
              predicates: { closed: 'no', dim2d: 'no', conservative: 'no', curlSurf: 'yes' },
              expectedTerminal: 'Stokes',
              hint: 'Surface flux of curl(F) across an open surface uses Stokes’ Theorem.',
            },
            {
              id: 'tc-direct',
              label: 'Non-conservative line integral ∫_C F · dr along open parabola y = x²',
              predicates: { closed: 'no', dim2d: 'no', conservative: 'no', curlSurf: 'no' },
              expectedTerminal: 'Direct',
              hint: 'Open, non-conservative integrals without curl form require direct parametrization r(t).',
            },
          ],
          canonicalSolution: {
            edges: {
              'cl-y': 'is_2d',
              'cl-n': 'is_cons',
              'd2-y': 'green',
              'd2-n': 'gauss',
              'cn-y': 'ftli',
              'cn-n': 'is_curl_surf',
              'cs-y': 'stokes',
              'cs-n': 'direct',
            },
          },
          canonicalFlawedAttempt: {
            edges: {
              'cl-y': 'is_2d',
              'cl-n': 'is_cons',
              'd2-y': 'gauss',
              'd2-n': 'green',
              'cn-y': 'direct',
              'cn-n': 'is_curl_surf',
              'cs-y': 'direct',
              'cs-n': 'stokes',
            },
          },
          canonicalDisplay: 'Closed: (2D? Green : Gauss);  Open: (curl=0? FTLI : (∬ curl·n? Stokes : Direct))',
        },
        derivationSteps: [
          'First split closed vs. open domains: closed 2D curves use Green, closed 3D surfaces use Gauss Divergence.',
          'On open domains, check conservative curl(F) = 0 for FTLI f(B) − f(A).',
          'For open non-conservative integrals, surface curl flux uses Stokes; everything else parametrizes directly.',
        ],
        takeaway: 'Checking closure, dimension, and curl(F) = 0 before computing prevents 90% of wrong-theorem mistakes.',
      },
    ],
    traps: [
      {
        id: 'em-m12-t1',
        moduleId: 'em-m12',
        title: 'Applying Gauss’s Theorem to an Open Surface',
        statement:
          'To compute the outward flux of F through the open upper hemisphere z = √(4 − x² − y²) (with NO bottom disk at z = 0) using Gauss’s Divergence Theorem, what must you do?',
        choices: [
          { id: 'a', label: 'Compute ∭_W div(F) dV directly; the missing disk contributes zero' },
          { id: 'b', label: 'Close the surface with the bottom disk D (normal −k), compute ∭_W div(F) dV, and SUBTRACT the disk flux' },
          { id: 'c', label: 'Divide ∭_W div(F) dV by 2' },
          { id: 'd', label: 'Apply Stokes’ Theorem to div(F) instead' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Gauss’s Theorem gives the flux through S ∪ D_bottom; you must subtract the outward flux through the added closing cap D_bottom.',
        examRule: 'Never apply Gauss’s Divergence Theorem to an open surface without accounting for the closing cap!',
      },
      {
        id: 'em-m12-t2',
        moduleId: 'em-m12',
        title: 'Right-Hand Rule Orientation in Stokes’ Theorem',
        statement:
          'In Stokes’ Theorem ∬_S (∇ × F) · n dS = ∮_{∂S} F · dr, if S is the upper hemisphere with UPWARD normal n (+k), how must the boundary circle ∂S on the xy-plane be traversed?',
        choices: [
          { id: 'a', label: 'Counterclockwise when viewed from above (+z)' },
          { id: 'b', label: 'Clockwise when viewed from above (+z)' },
          { id: 'c', label: 'Either direction gives the same sign' },
          { id: 'd', label: 'Along a vertical meridian' },
        ],
        correctChoiceId: 'a',
        explanation:
          'By the right-hand rule, curling your fingers counterclockwise in the xy-plane makes your thumb point upward (+k).',
        examRule: 'Thumb = surface normal n; curled fingers = positive boundary direction ∂S.',
      },
    ],
  },
];
