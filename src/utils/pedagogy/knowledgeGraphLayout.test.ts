import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { buildCommandPaletteItems, filterCommandPaletteItems } from '../commandPaletteIndex.ts';
import { KnowledgeGraphModal } from '../../components/navigation/KnowledgeGraphModal.tsx';
import { buildKnowledgeGraphLayout } from './knowledgeGraphLayout.ts';

test('buildKnowledgeGraphLayout constellation mode produces balanced 16:10 canvas with 8 clusters and zero overlapping nodes', () => {
  const layout = buildKnowledgeGraphLayout();
  assert.equal(layout.mode, 'constellation');
  assert.equal(layout.clusters.length, 8);
  assert.equal(layout.lanes.length, 8);
  assert.ok(layout.nodes.length >= 80, `expected >= 80 nodes, got ${layout.nodes.length}`);

  const aspect = layout.bounds.width / layout.bounds.height;
  assert.ok(aspect >= 1.2 && aspect <= 2.2, `expected balanced aspect ratio <= 2.2, got ${aspect.toFixed(2)}`);
  assert.ok(layout.bounds.width <= 1500, `expected compact width <= 1500, got ${layout.bounds.width}`);
  assert.ok(layout.bounds.height >= 700 && layout.bounds.height <= 960, `unexpected height ${layout.bounds.height}`);

  // Zero clipped nodes & zero overlapping nodes across the entire canvas
  for (const n of layout.nodes) {
    assert.ok(n.cx - n.radius >= 0 && n.cx + n.radius <= layout.bounds.width, `clipped x on ${n.id}`);
    assert.ok(n.cy - n.radius >= 0 && n.cy + n.radius <= layout.bounds.height, `clipped y on ${n.id}`);
  }
  for (let i = 0; i < layout.nodes.length; i += 1) {
    for (let j = i + 1; j < layout.nodes.length; j += 1) {
      const a = layout.nodes[i];
      const b = layout.nodes[j];
      const dist = Math.hypot(a.cx - b.cx, a.cy - b.cy);
      const minAllowed = a.radius + b.radius + 4;
      assert.ok(
        dist >= minAllowed,
        `overlapping nodes ${a.id} & ${b.id}: dist=${dist.toFixed(1)} < ${minAllowed}`
      );
    }
  }

  const nodeById = new Map(layout.nodes.map((n) => [n.id, n]));
  const prereqEdges = layout.edges.filter((e) => e.kind === 'prerequisite');
  assert.ok(prereqEdges.length >= 70);
  for (const edge of prereqEdges) {
    const src = nodeById.get(edge.sourceId);
    const dst = nodeById.get(edge.targetId);
    assert.ok(src && dst, `missing endpoints for ${edge.id}`);
    assert.ok(src.layer < dst.layer, `expected ${src.id} (layer ${src.layer}) < ${dst.id} (layer ${dst.layer})`);
    assert.match(edge.path, /^M [\d.-]+ [\d.-]+ C /);
  }

  // Deterministic across repeated calls
  const layout2 = buildKnowledgeGraphLayout();
  assert.deepEqual(
    layout.nodes.map((n) => [n.id, n.layer, n.cx, n.cy]),
    layout2.nodes.map((n) => [n.id, n.layer, n.cx, n.cy])
  );
});

test('buildKnowledgeGraphLayout track mode wraps into <= 4 serpentine columns with compact width', () => {
  const rustTrack = buildKnowledgeGraphLayout({ courseFilter: 'rust' });
  assert.equal(rustTrack.mode, 'track');
  assert.equal(rustTrack.lanes.length, 1);
  assert.equal(rustTrack.nodes.length, 14);
  assert.ok(rustTrack.bounds.width <= 1150, `expected width <= 1150, got ${rustTrack.bounds.width}`);
  assert.ok(rustTrack.bounds.height <= 680, `expected compact height <= 680, got ${rustTrack.bounds.height}`);

  for (const n of rustTrack.nodes) {
    assert.ok(n.col >= 0 && n.col < 4, `expected col in 0..3 for ${n.id}, got ${n.col}`);
    assert.ok(n.x >= 0 && n.x + n.width <= rustTrack.bounds.width, `clipped card x on ${n.id}`);
  }

  // Serpentine turn: L4 (idx 3 -> row 0, col 3) connects vertically to L5 (idx 4 -> row 1, col 3)
  const byId = new Map(rustTrack.nodes.map((n) => [n.id, n]));
  assert.equal(byId.get('rust-l1')?.col, 0);
  assert.equal(byId.get('rust-l4')?.col, 3);
  assert.equal(byId.get('rust-l5')?.row, 1);
  assert.equal(byId.get('rust-l5')?.col, 3);
  assert.equal(byId.get('rust-l8')?.col, 0);

  // Explicit track mode for all courses stays narrow (<= 1150px)
  const allTrack = buildKnowledgeGraphLayout({ courseFilter: 'all', layoutMode: 'track' });
  assert.equal(allTrack.mode, 'track');
  assert.equal(allTrack.lanes.length, 8);
  assert.ok(allTrack.bounds.width <= 1150);
});

test('buildKnowledgeGraphLayout generates cross-course bridges from callbacks and curated specs', () => {
  const withBridges = buildKnowledgeGraphLayout({ includeBridges: true });
  const bridges = withBridges.edges.filter((e) => e.kind === 'bridge');
  assert.ok(bridges.length >= 15, `expected >= 15 cross-course bridges, got ${bridges.length}`);

  const pairKeys = new Set(
    bridges.map((b) => (b.sourceId < b.targetId ? `${b.sourceId}<->${b.targetId}` : `${b.targetId}<->${b.sourceId}`))
  );
  assert.ok(pairKeys.has('em-m5<->la-m3'), 'expected Linear Algebra <-> Eng Math bridge');
  assert.ok(pairKeys.has('mp-m4<->sns-m6'), 'expected Signals <-> Microprocessor ADC bridge');
  assert.ok(pairKeys.has('ieee-m6<->mp-m7'), 'expected IEEE 754 <-> Microprocessor DSP bridge');
  assert.ok(pairKeys.has('ieee-m2<->rust-l10'), 'expected Rust .to_bits() <-> IEEE 754 binary32 bridge');
  assert.ok(pairKeys.has('mp-m2<->rust-l10'), 'expected Rust bitmasks <-> Microprocessor GPIO bridge');
  assert.ok(pairKeys.has('la-m3<->prob-m6'), 'expected Linear Algebra <-> Probability correlation bridge');

  for (const bridge of bridges) {
    assert.match(bridge.path, /^M [\d.-]+ [\d.-]+ C /);
  }

  const hubNode = withBridges.nodes.find((n) => n.id === 'rust-l10');
  assert.ok(hubNode && hubNode.isBridgeHub && hubNode.radius > 13);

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

  assert.equal(byId.get('ieee-m1')?.status, 'fading');
  assert.equal(byId.get('ieee-m2')?.status, 'ready');
  assert.equal(byId.get('ieee-m3')?.status, 'locked');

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

test('KnowledgeGraphModal SSR smoke renders interactive constellation SVG when open and empty when closed', () => {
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
  assert.ok(openHtml.includes('data-testid="knowledge-graph-search"'));
  assert.ok(openHtml.includes('data-testid="knowledge-graph-mode-constellation"'));
  assert.ok(openHtml.includes('data-testid="knowledge-graph-mode-track"'));
  assert.ok(openHtml.includes('data-testid="knowledge-graph-filter-all"'));
  assert.ok(openHtml.includes('data-testid="knowledge-graph-node-rust-l1"'));
  assert.ok(openHtml.includes('data-testid="knowledge-graph-node-ieee-m1"'));
  assert.ok(openHtml.includes('kg-nebula-rust'));
  assert.ok(openHtml.includes('Mastered'));
  assert.ok(openHtml.includes('Fading / Due'));
});
