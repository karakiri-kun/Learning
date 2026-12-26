import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { buildCommandPaletteItems, filterCommandPaletteItems } from '../commandPaletteIndex.ts';
import { KnowledgeGraphModal } from '../../components/navigation/KnowledgeGraphModal.tsx';
import { buildKnowledgeGraphLayout } from './knowledgeGraphLayout.ts';

test('buildKnowledgeGraphLayout builds all 8 courses with valid topological layers and Bezier paths', () => {
  const layout = buildKnowledgeGraphLayout();
  assert.equal(layout.lanes.length, 8);
  assert.ok(layout.nodes.length >= 80, `expected >= 80 nodes, got ${layout.nodes.length}`);
  assert.ok(layout.bounds.width > 1000);
  assert.ok(layout.bounds.height > 700);

  const nodeById = new Map(layout.nodes.map((n) => [n.id, n]));
  const prereqEdges = layout.edges.filter((e) => e.kind === 'prerequisite');
  assert.ok(prereqEdges.length >= 70);

  for (const edge of prereqEdges) {
    const src = nodeById.get(edge.sourceId);
    const dst = nodeById.get(edge.targetId);
    assert.ok(src && dst, `missing endpoints for ${edge.id}`);
    assert.ok(src.layer < dst.layer, `expected ${src.id} (layer ${src.layer}) < ${dst.id} (layer ${dst.layer})`);
    assert.ok(src.x < dst.x, `expected ${src.id}.x < ${dst.id}.x`);
    assert.match(edge.path, /^M [\d.-]+ [\d.-]+ C /);
  }

  // Deterministic across repeated calls
  const layout2 = buildKnowledgeGraphLayout();
  assert.deepEqual(
    layout.nodes.map((n) => [n.id, n.layer, n.x, n.y]),
    layout2.nodes.map((n) => [n.id, n.layer, n.x, n.y])
  );
});

test('buildKnowledgeGraphLayout generates cross-course bridges from callbacks and curated specs', () => {
  const withBridges = buildKnowledgeGraphLayout({ includeBridges: true });
  const bridges = withBridges.edges.filter((e) => e.kind === 'bridge');
  assert.ok(bridges.length >= 15, `expected >= 15 cross-course bridges, got ${bridges.length}`);

  const pairKeys = new Set(
    bridges.map((b) => (b.sourceId < b.targetId ? `${b.sourceId}<->${b.targetId}` : `${b.targetId}<->${b.sourceId}`))
  );
  // From CROSS_COURSE_CALLBACKS
  assert.ok(pairKeys.has('em-m5<->la-m3'), 'expected Linear Algebra <-> Eng Math bridge');
  assert.ok(pairKeys.has('mp-m4<->sns-m6'), 'expected Signals <-> Microprocessor ADC bridge');
  assert.ok(pairKeys.has('ieee-m6<->mp-m7'), 'expected IEEE 754 <-> Microprocessor DSP bridge');
  // From CURATED_BRIDGES
  assert.ok(pairKeys.has('ieee-m2<->rust-l10'), 'expected Rust .to_bits() <-> IEEE 754 binary32 bridge');
  assert.ok(pairKeys.has('mp-m2<->rust-l10'), 'expected Rust bitmasks <-> Microprocessor GPIO bridge');
  assert.ok(pairKeys.has('la-m3<->prob-m6'), 'expected Linear Algebra <-> Probability correlation bridge');

  for (const bridge of bridges) {
    assert.match(bridge.path, /^M [\d.-]+ [\d.-]+ C /);
  }

  const withoutBridges = buildKnowledgeGraphLayout({ includeBridges: false });
  assert.equal(withoutBridges.edges.filter((e) => e.kind === 'bridge').length, 0);
});

test('buildKnowledgeGraphLayout classifies mastered, ready, locked, and fading statuses accurately', () => {
  const layout = buildKnowledgeGraphLayout({
    completedLessons: [1, 2],
    mathProgressByCourse: {
      ieee754: {
        activeModuleId: 'ieee-m2',
        completedProblemIds: ['ieee-m1-p1', 'ieee-m1-p2', 'ieee-m1-p3'],
        passedTrapIds: ['ieee-m1-t1', 'ieee-m1-t2'],
        attemptsByItemId: {},
      },
    },
    fsrsDueItemIds: ['ieee754:ieee-m1-p1'],
  });

  const byId = new Map(layout.nodes.map((n) => [n.id, n]));
  assert.equal(byId.get('rust-l1')?.status, 'mastered');
  assert.equal(byId.get('rust-l2')?.status, 'mastered');
  assert.equal(byId.get('rust-l3')?.status, 'ready');
  assert.equal(byId.get('rust-l4')?.status, 'locked');

  // ieee-m1 has all items done AND a due FSRS card -> fading, while ieee-m2 unlocks as ready
  assert.equal(byId.get('ieee-m1')?.status, 'fading');
  assert.equal(byId.get('ieee-m2')?.status, 'ready');
  assert.equal(byId.get('ieee-m3')?.status, 'locked');

  // Untouched course starts with module 1 ready and module 2 locked
  assert.equal(byId.get('prob-m1')?.status, 'ready');
  assert.equal(byId.get('prob-m2')?.status, 'locked');

  assert.equal(
    layout.counts.mastered + layout.counts.ready + layout.counts.fading + layout.counts.locked,
    layout.nodes.length
  );
});

test('buildKnowledgeGraphLayout filters by course without dangling edges and keeps cross-course metadata', () => {
  const layout = buildKnowledgeGraphLayout({ courseFilter: 'ieee754', includeBridges: true });
  assert.equal(layout.lanes.length, 1);
  assert.equal(layout.lanes[0].courseId, 'ieee754');
  assert.ok(layout.nodes.every((n) => n.courseId === 'ieee754'));

  const nodeIds = new Set(layout.nodes.map((n) => n.id));
  for (const edge of layout.edges) {
    assert.ok(nodeIds.has(edge.sourceId) && nodeIds.has(edge.targetId), `dangling edge ${edge.id}`);
  }

  const m2 = layout.nodes.find((n) => n.id === 'ieee-m2');
  assert.ok(m2 && m2.crossCourseLinks.some((l) => l.targetNodeId === 'rust-l10'));
  assert.ok(layout.nodes.some((n) => n.conceptLabels.length > 0 && n.isFoundation));
});

test('command palette exposes open-knowledge-graph action', () => {
  const items = buildCommandPaletteItems();
  const matches = filterCommandPaletteItems(items, 'knowledge graph');
  assert.ok(matches.some((item) => item.actionId === 'open-knowledge-graph'));
  const skillTreeMatches = filterCommandPaletteItems(items, 'skill tree');
  assert.ok(skillTreeMatches.some((item) => item.actionId === 'open-knowledge-graph'));
});

test('KnowledgeGraphModal SSR smoke renders interactive SVG skill tree when open and empty when closed', () => {
  const closedHtml = renderToStaticMarkup(
    createElement(KnowledgeGraphModal, {
      isOpen: false,
      onClose: () => {},
      onJumpToTarget: () => {},
    })
  );
  assert.equal(closedHtml, '');

  const openHtml = renderToStaticMarkup(
    createElement(KnowledgeGraphModal, {
      isOpen: true,
      completedLessons: [1],
      fsrsDueItemIds: ['ieee754:ieee-m1-p1'],
      onClose: () => {},
      onJumpToTarget: () => {},
    })
  );
  assert.ok(openHtml.includes('data-testid="knowledge-graph-modal"'));
  assert.ok(openHtml.includes('data-testid="knowledge-graph-canvas"'));
  assert.ok(openHtml.includes('data-testid="knowledge-graph-filter-all"'));
  assert.ok(openHtml.includes('data-testid="knowledge-graph-node-rust-l1"'));
  assert.ok(openHtml.includes('data-testid="knowledge-graph-node-ieee-m1"'));
  assert.ok(openHtml.includes('Mastered'));
  assert.ok(openHtml.includes('Fading / Due'));
});
