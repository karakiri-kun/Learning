import {
  buildShuffledChoices,
  createSeededRng,
  type ProceduralConceptFamily,
} from './types.ts';

export const ENG_MATH_GENERATORS_A: readonly ProceduralConceptFamily[] = [
  {
    conceptId: 'em-m1-obe-consistency',
    stageId: 'em-cram-s1',
    courseId: 'engineering-math',
    relatedItemId: 'em-m1-p1',
    title: 'OBE Consistency Parameter c',
    shortTag: 'RREF Consistency',
    lesson: {
      plainEnglish: 'Reduce rows until the left side of a row becomes all zeros [0 0 0 | expr(c)]; consistency forces expr(c) = 0.',
      formula: 'rank(A) = rank([A | b])',
      symbolGlossary: [
        { symbol: '[0 ··· 0 | k]', meaning: 'Inconsistent iff k ≠ 0' },
        { symbol: 'rank([A | b])', meaning: 'Augmented matrix rank must equal rank(A)' },
      ],
      workedExample: 'R₃ − R₁ + R₂ gives [0 0 0 | c − 5] ⇒ consistent iff c = 5.',
      examTrap: 'Flipping the sign when solving c − k = 0.',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const b1 = rng.int(1, 5);
      const b2 = rng.int(1, 5);
      const targetC = 2 * b1 + b2;
      const prompt = `A 3×3 augmented system reduces so Row 3 becomes [0, 0, 0 | c − ${targetC}]. What value of c makes the system consistent?`;
      const steps = ['Row [0 0 0 | rhs] is consistent iff rhs = 0.', `Set c − ${targetC} = 0 ⇒ c = ${targetC}.`];
      if (tier === 3) {
        return {
          seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'numeric',
          tag: 'Cold Proof · OBE Consistency', prompt, expectedNumeric: targetC, tolerance: 0.01,
          numericPlaceholder: 'Enter constant c', canonicalAnswer: `${targetC}`, stepByStepSolution: steps,
          why: `Consistency requires c − ${targetC} = 0.`,
        };
      }
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `c = ${targetC}`, isCorrect: true },
        { label: `c = ${-targetC}`, isCorrect: false, diagnosticBug: 'Sign error solving c − k = 0.' },
        { label: 'c = 0', isCorrect: false, diagnosticBug: 'The RHS expression c − k must be zero, not c itself.' },
        { label: `c ≠ ${targetC}`, isCorrect: false, diagnosticBug: 'c ≠ k makes 0 = nonzero, which is inconsistent.' },
      ]);
      return {
        seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'choice',
        tag: 'OBE Consistency', prompt, choices, correctChoiceId, canonicalAnswer: `${targetC}`,
        stepByStepSolution: steps, why: `c = ${targetC} keeps rank(A) = rank([A | b]).`,
      };
    },
  },
  {
    conceptId: 'em-m1-splh-param',
    stageId: 'em-cram-s1',
    courseId: 'engineering-math',
    relatedItemId: 'em-m1-p3',
    title: 'Homogeneous SPLH Free Variables',
    shortTag: 'SPLH',
    lesson: {
      plainEnglish: 'In Ax = 0, every non-pivot column introduces one free parameter tᵢ; solve leading variables in terms of free parameters.',
      formula: 'x_lead = −Σ (coeff) · t_free',
      symbolGlossary: [
        { symbol: 'Ax = 0', meaning: 'Always consistent (trivial x = 0)' },
        { symbol: 'Free t', meaning: 'Non-pivot variable spanning Null(A)' },
      ],
      workedExample: 'x₁ + 3x₂ = 0 with x₂ = 2 ⇒ x₁ = −6.',
      examTrap: 'Forgetting to negate when moving free variables to the RHS.',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const a = rng.int(2, 5);
      const t = rng.int(1, 4);
      const ans = -a * t;
      const prompt = `In a reduced homogeneous system x₁ + ${a}x₂ = 0, set free variable x₂ = ${t}. Compute x₁.`;
      const steps = [`Move ${a}x₂ to the right: x₁ = −${a}x₂.`, `Substitute x₂ = ${t} ⇒ x₁ = ${ans}.`];
      if (tier === 3) {
        return {
          seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'numeric',
          tag: 'Cold Solve · SPLH', prompt, expectedNumeric: ans, tolerance: 0.01,
          numericPlaceholder: 'Enter integer', canonicalAnswer: `${ans}`, stepByStepSolution: steps,
          why: `x₁ = −${a}(${t}) = ${ans}.`,
        };
      }
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${ans}`, isCorrect: true },
        { label: `${-ans}`, isCorrect: false, diagnosticBug: 'Forgot the minus sign when moving term to RHS.' },
        { label: `${a + t}`, isCorrect: false, diagnosticBug: 'Multiply coeff by free parameter, do not add.' },
        { label: '0', isCorrect: false, diagnosticBug: 'Only trivial solution gives 0; here x₂ is nonzero.' },
      ]);
      return {
        seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'choice',
        tag: 'SPLH Free Parameter', prompt, choices, correctChoiceId, canonicalAnswer: `${ans}`,
        stepByStepSolution: steps, why: `x₁ = ${ans}.`,
      };
    },
  },
  {
    conceptId: 'em-m2-det-scaling',
    stageId: 'em-cram-s1',
    courseId: 'engineering-math',
    relatedItemId: 'em-m2-p1',
    title: 'Determinant Scalar & Row-Op Scaling',
    shortTag: 'det(kA)',
    lesson: {
      plainEnglish: 'Swapping two rows flips det by −1, scaling one row scales det by k, and scaling an entire n×n matrix scales det by kⁿ.',
      formula: 'det(kA) = kⁿ det(A)',
      symbolGlossary: [
        { symbol: 'n', meaning: 'Matrix dimension (number of rows and columns)' },
        { symbol: 'det(kA)', meaning: 'Equals kⁿ det(A) since k factors out of every row' },
      ],
      workedExample: '3×3 matrix with det(A) = 2 ⇒ det(3A) = 3³(2) = 54.',
      examTrap: 'Computing k·det(A) instead of kⁿ·det(A).',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const n = rng.pick([2, 3]);
      const k = rng.pick([2, 3]);
      const detA = rng.pick([-3, -2, 2, 4, 5]);
      const ans = (k ** n) * detA;
      const prompt = `An ${n}×${n} matrix A has det(A) = ${detA}. Compute det(${k}A).`;
      const steps = [`Apply det(kA) = kⁿ det(A) with n = ${n}, k = ${k}.`, `det(${k}A) = ${k ** n} × (${detA}) = ${ans}.`];
      if (tier === 3) {
        return {
          seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'numeric',
          tag: 'Cold Compute · det(kA)', prompt, expectedNumeric: ans, tolerance: 0.01,
          numericPlaceholder: 'Enter integer', canonicalAnswer: `${ans}`, stepByStepSolution: steps,
          why: `All ${n} rows scale by ${k}, multiplying det by ${k}^${n}.`,
        };
      }
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${ans}`, isCorrect: true },
        { label: `${k * detA}`, isCorrect: false, diagnosticBug: `Multiplied by ${k} instead of ${k}^${n}.` },
        { label: `${-ans}`, isCorrect: false, diagnosticBug: 'Check the sign of det(A).' },
        { label: `${detA + k ** n}`, isCorrect: false, diagnosticBug: 'Determinant scaling multiplies, never adds.' },
      ]);
      return {
        seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'choice',
        tag: 'Determinant Scaling', prompt, choices, correctChoiceId, canonicalAnswer: `${ans}`,
        stepByStepSolution: steps, why: `det(${k}A) = ${ans}.`,
      };
    },
  },
  {
    conceptId: 'em-m2-cofactor-cramer',
    stageId: 'em-cram-s1',
    courseId: 'engineering-math',
    relatedItemId: 'em-m2-p3',
    title: 'Cofactor Adjugate Inverse & Cramer',
    shortTag: 'Adjugate Cᵀ',
    lesson: {
      plainEnglish: 'Given cofactor matrix C, the inverse is Cᵀ / det(A). Always transpose C before multiplying by b.',
      formula: 'A⁻¹ = Cᵀ / det(A)',
      symbolGlossary: [
        { symbol: 'Cᵀ', meaning: 'Adjugate matrix (transpose of cofactors)' },
        { symbol: 'det(A)', meaning: 'Expand along any row or column via Σ aᵢⱼCᵢⱼ' },
      ],
      workedExample: 'det(A) = 4 and col 1 of C is [2, −4, 0]ᵀ ⇒ row 1 of A⁻¹ is [1/2, −1, 0].',
      examTrap: 'Using C instead of Cᵀ when solving Ax = b.',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const det = rng.pick([2, 4, -2, -4]);
      const c12 = rng.pick([2, 4, -2, -4]);
      const c22 = rng.pick([2, -2]);
      const b1 = rng.int(1, 3) * 2;
      const b2 = rng.int(1, 3) * 2;
      const yVal = (c12 * b1 + c22 * b2) / det;
      const prompt = `A 2×2 matrix A has det(A) = ${det} and cofactor matrix C with second column [${c12}, ${c22}]ᵀ. Solve Ax = [${b1}, ${b2}]ᵀ for the second component y.`;
      const steps = [`Row 2 of Cᵀ is column 2 of C: [${c12}, ${c22}].`, `y = (${c12}·${b1} + ${c22}·${b2}) / ${det} = ${yVal}.`];
      if (tier === 3) {
        return {
          seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'numeric',
          tag: 'Cold Solve · Adjugate', prompt, expectedNumeric: yVal, tolerance: 0.01,
          numericPlaceholder: 'Enter number', canonicalAnswer: `${yVal}`, stepByStepSolution: steps,
          why: `A⁻¹ = Cᵀ / det(A) gives y = ${yVal}.`,
        };
      }
      const wrongNoTrans = (c12 * b1 - c22 * b2) / det;
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${yVal}`, isCorrect: true },
        { label: `${-yVal}`, isCorrect: false, diagnosticBug: 'Check the sign of det(A).' },
        { label: `${yVal * det}`, isCorrect: false, diagnosticBug: 'Forgot to divide by det(A).' },
        { label: `${wrongNoTrans !== yVal ? wrongNoTrans : yVal + 2}`, isCorrect: false, diagnosticBug: 'Check dot product of row 2 of Cᵀ with b.' },
      ]);
      return {
        seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'choice',
        tag: 'Adjugate Inverse', prompt, choices, correctChoiceId, canonicalAnswer: `${yVal}`,
        stepByStepSolution: steps, why: `y = ${yVal}.`,
      };
    },
  },
  {
    conceptId: 'em-m3-subspace-test',
    stageId: 'em-cram-s1',
    courseId: 'engineering-math',
    relatedItemId: 'em-m3-p1',
    title: 'Subspace Axioms Diagnostic',
    shortTag: 'Subspace Test',
    lesson: {
      plainEnglish: 'A subset W ⊆ Rⁿ is a subspace iff 0 ∈ W and W is closed under linear combinations αu + βv.',
      formula: '0 ∈ W  ∧  (αu + βv ∈ W)',
      symbolGlossary: [
        { symbol: '0 ∈ W', meaning: 'Zero vector membership' },
        { symbol: 'αu + βv', meaning: 'Linear combination closure requirement' },
      ],
      workedExample: '2x − y + 3z = 0 is a subspace; 2x − y + 3z = 4 is NOT (misses origin).',
      examTrap: 'Nonlinear constraints like xyz = 0 contain 0 but fail closure under addition.',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const k = rng.int(2, 6);
      const c = rng.int(1, 5);
      const prompt = `Among subsets in R³ defined with slope k = ${k} and offset c = ${c}, which set forms a valid subspace?`;
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `{ (x, y, z) : ${k}x − y + z = 0 }`, isCorrect: true },
        { label: `{ (x, y, z) : ${k}x − y + z = ${c} }`, isCorrect: false, diagnosticBug: 'Does not contain the zero vector (0, 0, 0).' },
        { label: `{ (x, y, z) : x·y = 0 }`, isCorrect: false, diagnosticBug: 'Contains (1,0,0) and (0,1,0) but not their sum (1,1,0).' },
        { label: `{ (${c}, y, z) : y, z ∈ R }`, isCorrect: false, diagnosticBug: 'First entry is fixed nonzero, missing (0,0,0).' },
      ]);
      return {
        seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'choice',
        tag: 'Subspace Axioms', prompt, choices, correctChoiceId,
        canonicalAnswer: `{ (x, y, z) : ${k}x − y + z = 0 }`,
        stepByStepSolution: ['Check (0,0,0) ∈ W and closure under addition/scaling.', `Only ${k}x − y + z = 0 is homogeneous and linear.`],
        why: 'Homogeneous linear equations through the origin always form subspaces.',
      };
    },
  },
  {
    conceptId: 'em-m3-rank-indep',
    stageId: 'em-cram-s1',
    courseId: 'engineering-math',
    relatedItemId: 'em-m3-p3',
    title: 'Rank & Column Independence',
    shortTag: 'Rank Test',
    lesson: {
      plainEnglish: 'Stack k vectors as columns of A: they are linearly independent iff rank(A) = k (no free variables).',
      formula: 'rank(A) = k  ⟺  linearly independent',
      symbolGlossary: [
        { symbol: 'rank(A)', meaning: 'Number of pivots after row reduction' },
        { symbol: 'k', meaning: 'Total column vectors being tested' },
      ],
      workedExample: '3 vectors in R³ with 1 zero row in REF ⇒ rank = 2 < 3 ⇒ dependent.',
      examTrap: 'Confusing nonzero entries in original A with pivot rows in REF(A).',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const a = rng.int(1, 3);
      const b = rng.int(1, 3);
      // 3rd column = a * col1 + b * col2 => rank = 2
      const prompt = `Matrix A has 3 columns: c₁ = (1, 0, 1)ᵀ, c₂ = (0, 1, 1)ᵀ, and c₃ = (${a}, ${b}, ${a + b})ᵀ. Compute rank(A).`;
      const steps = [`Notice c₃ = ${a}c₁ + ${b}c₂.`, 'c₁ and c₂ are independent, so 2 pivots remain ⇒ rank(A) = 2.'];
      if (tier === 3) {
        return {
          seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'numeric',
          tag: 'Cold Compute · Rank', prompt, expectedNumeric: 2, tolerance: 0.01,
          numericPlaceholder: 'Enter integer', canonicalAnswer: '2', stepByStepSolution: steps,
          why: 'c₃ is a linear combination of c₁ and c₂, leaving rank(A) = 2.',
        };
      }
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: '2', isCorrect: true },
        { label: '3', isCorrect: false, diagnosticBug: `c₃ = ${a}c₁ + ${b}c₂ is dependent on the first two columns.` },
        { label: '1', isCorrect: false, diagnosticBug: 'c₁ and c₂ are linearly independent, so rank ≥ 2.' },
        { label: '0', isCorrect: false, diagnosticBug: 'Only the zero matrix has rank 0.' },
      ]);
      return {
        seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'choice',
        tag: 'Matrix Rank', prompt, choices, correctChoiceId, canonicalAnswer: '2',
        stepByStepSolution: steps, why: 'rank(A) = 2.',
      };
    },
  },
  {
    conceptId: 'em-m4-rank-nullity',
    stageId: 'em-cram-s1',
    courseId: 'engineering-math',
    relatedItemId: 'em-m4-p1',
    title: 'Rank-Nullity Dimension Theorem',
    shortTag: 'Rank + Nullity',
    lesson: {
      plainEnglish: 'For any m×n matrix A, pivot columns (rank) plus free columns (nullity) always equals column count n.',
      formula: 'rank(A) + nullity(A) = n',
      symbolGlossary: [
        { symbol: 'n', meaning: 'Number of columns (variables)' },
        { symbol: 'nullity(A)', meaning: 'Dimension of Null(A), equals free variables' },
      ],
      workedExample: '4×7 matrix with nullity 3 ⇒ rank = 7 − 3 = 4.',
      examTrap: 'Subtracting from row count m instead of column count n!',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const m = rng.int(3, 5);
      const n = rng.int(5, 8);
      const nullity = rng.int(1, n - m);
      const rank = n - nullity;
      const prompt = `A ${m}×${n} matrix A has ${nullity} free parameters in the solution space of Ax = 0. Compute rank(A).`;
      const steps = [`A has n = ${n} columns and nullity(A) = ${nullity}.`, `rank(A) = ${n} − ${nullity} = ${rank}.`];
      if (tier === 3) {
        return {
          seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'numeric',
          tag: 'Cold Solve · Rank-Nullity', prompt, expectedNumeric: rank, tolerance: 0.01,
          numericPlaceholder: 'Enter integer', canonicalAnswer: `${rank}`, stepByStepSolution: steps,
          why: `rank(A) = n − nullity(A) = ${rank}.`,
        };
      }
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${rank}`, isCorrect: true },
        { label: `${Math.max(1, m - nullity)}`, isCorrect: false, diagnosticBug: 'Subtracted from rows m instead of columns n!' },
        { label: `${nullity}`, isCorrect: false, diagnosticBug: `${nullity} is the nullity, not the rank.` },
        { label: `${n}`, isCorrect: false, diagnosticBug: `${n} is total column count, not rank.` },
      ]);
      return {
        seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'choice',
        tag: 'Rank–Nullity Theorem', prompt, choices, correctChoiceId, canonicalAnswer: `${rank}`,
        stepByStepSolution: steps, why: `rank(A) = ${rank}.`,
      };
    },
  },
  {
    conceptId: 'em-m4-colspace-basis',
    stageId: 'em-cram-s1',
    courseId: 'engineering-math',
    relatedItemId: 'em-m4-p3',
    title: 'Basis of Column Space Col(A)',
    shortTag: 'Col(A) Basis',
    lesson: {
      plainEnglish: 'Pivots in RREF(A) locate WHICH columns of ORIGINAL matrix A form a basis for Col(A).',
      formula: 'Col(A) = span{ original pivot columns of A }',
      symbolGlossary: [
        { symbol: 'Row(A)', meaning: 'Nonzero rows of RREF(A)' },
        { symbol: 'Col(A)', meaning: 'Pivot columns of ORIGINAL matrix A (not RREF)' },
      ],
      workedExample: 'RREF pivots in cols 1 and 3 ⇒ take col 1 and col 3 of original A.',
      examTrap: 'Copying RREF columns directly as a basis for Col(A).',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const [p1, p2] = rng.pick([
        [1, 2],
        [1, 3],
        [2, 3],
        [2, 4],
      ]);
      const prompt = `RREF(A) of a 3×4 matrix A has pivots in columns ${p1} and ${p2}. Which vectors form a valid basis for Col(A)?`;
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `Columns ${p1} and ${p2} of original matrix A`, isCorrect: true },
        { label: `Columns ${p1} and ${p2} of RREF(A)`, isCorrect: false, diagnosticBug: 'Row operations alter Col(A); always pull from original A.' },
        { label: `Rows 1 and 2 of original matrix A`, isCorrect: false, diagnosticBug: 'Rows span Row(A), not Col(A).' },
        { label: `All 4 columns of original matrix A`, isCorrect: false, diagnosticBug: 'Only 2 pivot columns are linearly independent.' },
      ]);
      return {
        seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'choice',
        tag: 'Column Space Basis', prompt, choices, correctChoiceId,
        canonicalAnswer: `Columns ${p1} and ${p2} of original matrix A`,
        stepByStepSolution: ['Row ops preserve column linear dependencies, not the column space itself.', `Select pivot indices ${p1} and ${p2} from original A.`],
        why: 'Col(A) basis always comes from the original pivot columns of A.',
      };
    },
  },
];
