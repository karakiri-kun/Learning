import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  computeContinuousPoleMetrics,
  computeDiscretePoleMetrics,
  PoleZeroStepLab,
  sampleContinuousStepResponse,
  sampleDiscreteStepResponse,
} from './PoleZeroStepLab.tsx';
import { analyzeMatrix2x2, EigenSvdCanvasLab } from './EigenSvdCanvasLab.tsx';
import {
  CpuPipelineCacheLab,
  simulateCacheTrace,
  simulateRiscPipeline,
} from './CpuPipelineCacheLab.tsx';
import {
  findAmbiguitySlots,
  GermanDeclensionMatrixLab,
} from './GermanDeclensionMatrixLab.tsx';

test('PoleZeroStepLab kernel computes s-plane stability, damping, and z-plane unit-circle stability', () => {
  const stable = computeContinuousPoleMetrics(-0.6, 0.8);
  assert.equal(stable.stability, 'stable');
  assert.ok(Math.abs(stable.omegaN - 1.0) < 1e-6);
  assert.ok(Math.abs(stable.zeta - 0.6) < 1e-6);
  assert.ok(stable.overshootPct > 0 && stable.overshootPct < 20);
  assert.ok(stable.settlingTime !== null && Math.abs(stable.settlingTime - 4 / 0.6) < 1e-6);

  const marginal = computeContinuousPoleMetrics(0, 2.5);
  assert.equal(marginal.stability, 'marginal');
  assert.equal(marginal.regime, 'undamped');

  const unstable = computeContinuousPoleMetrics(0.4, 2.0);
  assert.equal(unstable.stability, 'unstable');
  assert.equal(unstable.regime, 'divergent');

  assert.equal(computeDiscretePoleMetrics(0.85, 45).stability, 'stable');
  assert.equal(computeDiscretePoleMetrics(1.0, 45).stability, 'marginal');
  assert.equal(computeDiscretePoleMetrics(1.12, 45).stability, 'unstable');

  const sPts = sampleContinuousStepResponse(-0.7, 2.6, 8, 40);
  assert.equal(sPts.length, 41);
  assert.ok(sPts.every((p) => Number.isFinite(p.y)));

  const zPts = sampleDiscreteStepResponse(0.85, 45, 20);
  assert.equal(zPts.length, 21);
  assert.ok(zPts.every((p) => Number.isFinite(p.y)));
});

test('EigenSvdCanvasLab kernel computes determinant, trace, eigenvalues, and singular values', () => {
  const diag = analyzeMatrix2x2(3, 0, 0, 1.5);
  assert.ok(Math.abs(diag.det - 4.5) < 1e-6);
  assert.ok(Math.abs(diag.trace - 4.5) < 1e-6);
  assert.equal(diag.rank, 2);
  assert.equal(diag.hasRealEigen, true);
  assert.ok(diag.eigenvalues && Math.abs(diag.eigenvalues[0] - 3) < 1e-6);
  assert.ok(Math.abs(diag.sigma1 - 3) < 1e-6 && Math.abs(diag.sigma2 - 1.5) < 1e-6);

  const rot90 = analyzeMatrix2x2(0, -1, 1, 0);
  assert.equal(rot90.hasRealEigen, false);
  assert.equal(rot90.eigenvalues, null);
  assert.ok(Math.abs(rot90.det - 1) < 1e-6);
  assert.ok(Math.abs(rot90.sigma1 - 1) < 1e-6 && Math.abs(rot90.sigma2 - 1) < 1e-6);

  const singular = analyzeMatrix2x2(2, 1, 4, 2);
  assert.equal(singular.rank, 1);
  assert.ok(Math.abs(singular.det) < 1e-6);
  assert.ok(singular.sigma2 < 1e-4);
  assert.equal(singular.conditionNumber, null);
});

test('CpuPipelineCacheLab kernel models RAW hazard stalls with/without forwarding and 2-way cache hit improvement', () => {
  const fwdOn = simulateRiscPipeline(true);
  const fwdOff = simulateRiscPipeline(false);

  assert.equal(fwdOn.stallCount, 1);
  assert.ok(fwdOff.stallCount > fwdOn.stallCount);
  assert.ok(fwdOff.cpi > fwdOn.cpi);
  assert.ok(fwdOff.totalCycles > fwdOn.totalCycles);

  const direct = simulateCacheTrace('direct');
  const twoWay = simulateCacheTrace('2-way');
  assert.equal(direct.steps.length, 8);
  assert.equal(twoWay.steps.length, 8);
  assert.ok(twoWay.hits > direct.hits);
  assert.ok(twoWay.hitRatePct > direct.hitRatePct);
});

test('GermanDeclensionMatrixLab kernel finds exact ambiguity slots for der, die, den, and strong adjectives', () => {
  const derSlots = findAmbiguitySlots('der-word', 'der').map((s) => `${s.caseId}:${s.genderId}`);
  assert.deepEqual(derSlots, ['nom:masc', 'dat:fem', 'gen:fem', 'gen:pl']);

  const dieSlots = findAmbiguitySlots('der-word', 'die').map((s) => `${s.caseId}:${s.genderId}`);
  assert.deepEqual(dieSlots, ['nom:fem', 'nom:pl', 'acc:fem', 'acc:pl']);

  const denSlots = findAmbiguitySlots('der-word', 'den').map((s) => `${s.caseId}:${s.genderId}`);
  assert.deepEqual(denSlots, ['acc:masc', 'dat:pl']);

  const strongEr = findAmbiguitySlots('strong-adj', '-er');
  assert.equal(strongEr.length, 4);
});

test('SSR smoke render succeeds for all 4 Wave 4B interactive visual labs', () => {
  const pzHtml = renderToStaticMarkup(
    createElement(PoleZeroStepLab, {
      spec: { kind: 'pole-zero-step', defaultDomain: 's', defaultSigma: -0.7, defaultOmegaD: 2.6 },
    })
  );
  assert.match(pzHtml, /data-testid="pole-zero-step-lab"/);
  assert.match(pzHtml, /Stable/);

  const eigenHtml = renderToStaticMarkup(
    createElement(EigenSvdCanvasLab, {
      spec: { kind: 'eigen-svd-canvas', defaultMatrix: [1.6, 0.7, 0.2, 1.1] },
    })
  );
  assert.match(eigenHtml, /data-testid="eigen-svd-canvas-lab"/);
  assert.match(eigenHtml, /Rank 2/);

  const cpuHtml = renderToStaticMarkup(
    createElement(CpuPipelineCacheLab, {
      spec: { kind: 'cpu-pipeline-cache', defaultTab: 'pipeline', defaultForwarding: true },
    })
  );
  assert.match(cpuHtml, /data-testid="cpu-pipeline-cache-lab"/);
  assert.match(cpuHtml, /Forwarding: ON/);

  const gerHtml = renderToStaticMarkup(
    createElement(GermanDeclensionMatrixLab, {
      spec: { kind: 'german-declension-matrix', defaultDeterminer: 'der-word', defaultHighlightForm: 'der' },
    })
  );
  assert.match(gerHtml, /data-testid="german-declension-matrix-lab"/);
  assert.match(gerHtml, /4 slots/);
});
