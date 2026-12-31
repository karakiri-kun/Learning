import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  MAX_COURSE_LOBBY_HEADER_BUTTONS,
  MAX_HOME_HEADER_UTILITY_BUTTONS,
  REQUIRED_CONSTITUTION_STANDARD_DOCS,
  runProductDesignAudit,
} from './productDesignAudit.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function withTempRepo(setup: (dir: string) => void): void {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mw-product-design-audit-'));
  try {
    setup(tmpDir);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function writeFile(root: string, relPath: string, content: string): void {
  const fullPath = path.join(root, relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content, 'utf8');
}

function seedValidStandards(dir: string, extraAgents = ''): void {
  writeFile(
    dir,
    'scripts/curriculum-doctor.mjs',
    [
      'console.log(`  [14] Pedagogical Readiness    : PASS`);',
      'console.log(`  [15] Ground-Truth Rustc Oracle: PASS`);',
      'console.log(`  [16] Test Suite & Dep Hygiene : PASS`);',
      'console.log(`  [17] Styling System Hygiene   : PASS`);',
      'console.log(`  [18] Product Design & Standards: PASS`);',
      'console.log(`  [19] Platform & Full-Code Coverage: PASS`);',
    ].join('\n')
  );
  writeFile(
    dir,
    'AGENTS.md',
    [
      '# AGENTS.md',
      '## 0. Constitutional Mandate (Read First)',
      'Every agent MUST abide by `docs/APP_CONSTITUTION.md`.',
      '### Pedagogy Standard',
      'Enforced by: Doctor Check [14]',
      '### Ground-Truth Oracle Standard',
      'Enforced by: Doctor Check [15]',
      '### Testing Standard',
      'Enforced by: Doctor Check [16]',
      '### Styling Standard',
      'Enforced by: Doctor Check [17]',
      '### Product Design Standard',
      'Enforced by: Doctor Check [18]',
      '### Platform & Runtime Standard',
      'Enforced by: Doctor Check [19]',
      extraAgents,
    ].join('\n')
  );
  writeFile(
    dir,
    'docs/APP_CONSTITUTION.md',
    [
      '# App Constitution',
      '## Article I — Identity & Restraint',
      '## Article II — Learner Sovereignty & Explicit Course Enrollment',
      '## Article III — Three-Tier Spatial Hierarchy & Hard Action Budgets',
      '## Article IV — Lifecycle-Gated Progressive Disclosure',
      '## Article V — One Job, One Surface',
      'Canonical Domain Objects: Interactive Lab, User Management, User Data, Persistent Storage, Request, and Error. Universalism & Canonical Primitive Sovereignty.',
      '## Article VI — Ground-Truth Verification & Local-First Sovereignty (Data Safety)',
      '## Article VII — Machine-Enforced Governance',
      '## Binding Standards',
      ...REQUIRED_CONSTITUTION_STANDARD_DOCS.map((doc) => `- \`${doc}\``),
    ].join('\n')
  );
  for (const doc of REQUIRED_CONSTITUTION_STANDARD_DOCS) {
    writeFile(
      dir,
      doc,
      `# ${doc}\n\nRooted in \`docs/APP_CONSTITUTION.md\` (Article I) and enforced by Doctor Check \`[18]\`.\n\nTier 1, Tier 2, Tier 3.\n${doc === 'docs/DESIGN_STANDARD.md' ? 'data-interaction-surface="direct-manipulation"\n## 8. Domain Object & User Management Surface Law\n' : ''}`
    );
  }
  writeFile(
    dir,
    'src/components/ui/StructuredMarkdown.tsx',
    "import { InlineFormattedText } from '../InlineFormattedText';\nexport const StructuredMarkdown = ({ content }: { content: string }) => <div><InlineFormattedText text={content} /></div>;\n"
  );
  writeFile(
    dir,
    'src/components/chess/ChessCoachCard.tsx',
    "import { ModalDialog } from '../ui/ModalDialog';\nimport { StructuredMarkdown } from '../ui/StructuredMarkdown';\nexport const ChessCoachCard = ({ text, emphasis, embeddedControls }: { text: string; emphasis?: string; embeddedControls?: unknown }) => <ModalDialog isOpen ariaLabel=\"D\" onClose={() => {}}><button variant={emphasis === 'focal' ? 'primary' : 'secondary'} />{embeddedControls}<StructuredMarkdown content={text} /></ModalDialog>;\n"
  );
  writeFile(dir, 'src/components/chess/ChessAnalyticsPanel.tsx', 'export const ChessAnalyticsPanel = () => <ChessCoachCard presentation="modal" emphasis="focal" embeddedControls={<ChessGoalConfigurator embedded />} />;\n');
}

test('runProductDesignAudit passes on the live repository with zero violations', () => {
  const result = runProductDesignAudit(REPO_ROOT);
  assert.deepEqual(result.issues, [], result.issues.join('\n'));
  assert.equal(result.copyLeakCount, 0);
  assert.equal(result.fakeAffordanceCount, 0);
  assert.equal(result.overloadedCtaFileCount, 0);
  assert.ok(result.boundStandardCount >= 4);
  assert.equal(result.brokenBindingCount, 0);
  assert.equal(MAX_HOME_HEADER_UTILITY_BUTTONS, 3);
  assert.equal(MAX_COURSE_LOBBY_HEADER_BUTTONS, 2);
  assert.ok(
    result.homeHeaderUtilityButtonCount <= MAX_HOME_HEADER_UTILITY_BUTTONS,
    `Expected <= ${MAX_HOME_HEADER_UTILITY_BUTTONS} Home header utility buttons, got ${result.homeHeaderUtilityButtonCount}`
  );
  assert.ok(
    result.courseLobbyHeaderButtonCount <= MAX_COURSE_LOBBY_HEADER_BUTTONS,
    `Expected <= ${MAX_COURSE_LOBBY_HEADER_BUTTONS} Course Lobby header buttons, got ${result.courseLobbyHeaderButtonCount}`
  );
});

test('runProductDesignAudit flags dangling meta-references and brittle directional copy', () => {
  withTempRepo((dir) => {
    seedValidStandards(dir);
    writeFile(
      dir,
      'src/utils/sampleCopy.ts',
      [
        'export const a = "Build our target value.";',
        'export const b = "Later we will explain this.";',
        'export const c = "Check the status in the banner.";',
        'export const d = "Drag the sliders below.";',
      ].join('\n')
    );
    writeFile(dir, 'src/utils/sampleCopy.test.ts', 'export const ignored = "our target switches below";');

    const result = runProductDesignAudit(dir);
    assert.equal(result.copyLeakCount, 4);
    assert.equal(result.issues.length, 4);
    assert.ok(result.issues.every((msg) => msg.includes('Copy-to-state leak')));
  });
});

test('runProductDesignAudit flags non-interactive cursor-pointer elements while allowing interactive ones', () => {
  withTempRepo((dir) => {
    seedValidStandards(dir);
    writeFile(
      dir,
      'src/components/Cards.tsx',
      [
        'export const BadDiv = () => <div className="cursor-pointer">nope</div>;',
        'export const BadSpan = () => <span className="cursor-pointer px-2">nope</span>;',
        'export const GoodDiv = () => <div onClick={() => {}} className="cursor-pointer">ok</div>;',
        'export const GoodSpan = () => <span role="button" className="cursor-pointer">ok</span>;',
      ].join('\n')
    );
    writeFile(dir, 'src/components/Cards.test.tsx', 'export const ignored = <div className="cursor-pointer" />;');

    const result = runProductDesignAudit(dir);
    assert.equal(result.fakeAffordanceCount, 2);
    assert.equal(result.issues.length, 2);
    assert.ok(result.issues.every((msg) => msg.includes('Affordance honesty violation')));
  });
});

test('runProductDesignAudit flags component files with >= 3 tactile-primary CTAs', () => {
  withTempRepo((dir) => {
    seedValidStandards(dir);
    writeFile(
      dir,
      'src/components/Overloaded.tsx',
      [
        'export const O = () => (',
        '  <><button className="tactile-primary" /><button className="tactile-primary" /><button className="tactile-primary" /></>',
        ');',
      ].join('\n')
    );
    writeFile(
      dir,
      'src/components/Balanced.tsx',
      'export const B = () => <><button className="tactile-primary" /><button className="tactile-primary" /></>;'
    );

    const result = runProductDesignAudit(dir);
    assert.equal(result.overloadedCtaFileCount, 1);
    assert.equal(result.issues.length, 1);
    assert.match(result.issues[0], /Overloaded\.tsx: found 3 tactile-primary/);
  });
});

test('runProductDesignAudit flags unbound and broken Constitution Binding Standards Doctor Check references', () => {
  withTempRepo((dir) => {
    seedValidStandards(dir);
    writeFile(dir, 'docs/DESIGN_STANDARD.md', '# Design Standard\n\nRooted in `docs/APP_CONSTITUTION.md` (Article I).\n\nTier 1, Tier 2, Tier 3.\ndata-interaction-surface="direct-manipulation"\n## 8. Domain Object & User Management Surface Law\n');
    const unboundResult = runProductDesignAudit(dir);
    assert.ok(unboundResult.issues.some((m) => m.includes('docs/DESIGN_STANDARD.md') && m.includes('declares no `Doctor Check [N]`')), unboundResult.issues.join('\n'));
  });
  withTempRepo((dir) => {
    seedValidStandards(dir);
    writeFile(dir, 'docs/DESIGN_STANDARD.md', '# Design Standard\n\nRooted in `docs/APP_CONSTITUTION.md` (Article I). Enforced by Doctor Check `[99]`.\n\nTier 1, Tier 2, Tier 3.\ndata-interaction-surface="direct-manipulation"\n## 8. Domain Object & User Management Surface Law\n');
    const brokenResult = runProductDesignAudit(dir);
    assert.equal(brokenResult.brokenBindingCount, 1);
    assert.ok(brokenResult.issues.some((m) => m.includes('Doctor Check [99]') && m.includes('does not exist')), brokenResult.issues.join('\n'));
  });
});

test('runProductDesignAudit enforces App Constitution presence, 7 Articles, and Home header button budget', () => {
  withTempRepo((dir) => {
    seedValidStandards(dir);
    fs.rmSync(path.join(dir, 'docs/APP_CONSTITUTION.md'));
    const missingResult = runProductDesignAudit(dir);
    assert.equal(missingResult.issues.length, 1);
    assert.match(missingResult.issues[0], /APP_CONSTITUTION\.md not found/);
  });

  withTempRepo((dir) => {
    seedValidStandards(dir);
    writeFile(
      dir,
      'docs/APP_CONSTITUTION.md',
      [
        '# App Constitution',
        '## Article I — Identity',
        '## Article II — Enrollment',
        '## Article III — Hierarchy',
        '## Article IV — Disclosure',
        '## Article V — One Surface',
        'Canonical Domain Objects: Interactive Lab, User Management, User Data, Persistent Storage, Request, and Error. Universalism & Canonical Primitive Sovereignty.',
        '## Article VI — Oracles & Data Safety',
        ...REQUIRED_CONSTITUTION_STANDARD_DOCS.map((doc) => `- \`${doc}\``),
      ].join('\n')
    );
    const missingArticleResult = runProductDesignAudit(dir);
    assert.equal(missingArticleResult.issues.length, 1);
    assert.match(missingArticleResult.issues[0], /missing required heading for "Article VII"/);
  });

  withTempRepo((dir) => {
    seedValidStandards(dir);
    fs.rmSync(path.join(dir, 'docs/LAYOUT_STANDARD.md'));
    const missingDocResult = runProductDesignAudit(dir);
    assert.equal(missingDocResult.issues.length, 1);
    assert.match(
      missingDocResult.issues[0],
      /Binding constitutional standard "docs\/LAYOUT_STANDARD\.md" does not exist on disk/
    );
  });

  withTempRepo((dir) => {
    seedValidStandards(dir);
    writeFile(
      dir,
      'docs/APP_CONSTITUTION.md',
      [
        '# App Constitution',
        '## Article I — Identity',
        '## Article II — Enrollment',
        '## Article III — Hierarchy',
        '## Article IV — Disclosure',
        '## Article V — One Surface',
        'Canonical Domain Objects: Interactive Lab, User Management, User Data, Persistent Storage, Request, and Error. Universalism & Canonical Primitive Sovereignty.',
        '## Article VI — Oracles & Data Safety',
        '## Article VII — Governance',
        '- `docs/DESIGN_STANDARD.md`',
        '- `docs/STYLING_STANDARD.md`',
        '- `docs/PLATFORM_RUNTIME_STANDARD.md`',
        '- `docs/CODE_ARCHITECTURE_STANDARD.md`',
      ].join('\n')
    );
    const missingRefResult = runProductDesignAudit(dir);
    assert.equal(missingRefResult.issues.length, 1);
    assert.match(
      missingRefResult.issues[0],
      /APP_CONSTITUTION\.md must reference binding standard "docs\/LAYOUT_STANDARD\.md"/
    );
  });

  withTempRepo((dir) => {
    seedValidStandards(dir);
    writeFile(
      dir,
      'src/components/home/HomeCourseBentoGrid.tsx',
      [
        'export const HomeCourseBentoGrid = ({ mode }: { mode: string }) => (',
        '  <section>',
        "    {mode !== 'onboarding' && (",
        '      <div className="flex items-center gap-4">',
        '        <button type="button">A</button>',
        '        <button type="button">B</button>',
        '        <button type="button">C</button>',
        '        <button type="button">D</button>',
        '      </div>',
        '    )}',
        '    <div data-testid="home-course-bento-grid"><button type="button">Card</button></div>',
        '  </section>',
        ');',
      ].join('\n')
    );
    const overBudgetResult = runProductDesignAudit(dir);
    assert.equal(overBudgetResult.homeHeaderUtilityButtonCount, 4);
    assert.equal(overBudgetResult.issues.length, 1);
    assert.match(overBudgetResult.issues[0], /header utility action bar has 4 buttons \(max 3\)/);
  });

  withTempRepo((dir) => {
    seedValidStandards(dir);
    writeFile(
      dir,
      'src/components/home/HomeCourseBentoGrid.tsx',
      [
        'export const HomeCourseBentoGrid = () => (',
        '  <section>',
        '    <div className="flex items-center gap-4">',
        '      <button type="button">Knowledge Graph</button>',
        '      <button type="button">Observatory</button>',
        '    </div>',
        '    <div data-testid="home-course-bento-grid"><button type="button">Card</button></div>',
        '  </section>',
        ');',
      ].join('\n')
    );
    const missingOnboardingGuard = runProductDesignAudit(dir);
    assert.equal(missingOnboardingGuard.homeHeaderUtilityButtonCount, 2);
    assert.equal(missingOnboardingGuard.issues.length, 1);
    assert.match(missingOnboardingGuard.issues[0], /Article IV violation.*mode !== 'onboarding'/);
  });

  withTempRepo((dir) => {
    seedValidStandards(dir);
    writeFile(
      dir,
      'src/components/math/CourseTopicsBentoGrid.tsx',
      [
        'export const CourseTopicsBentoGrid = () => (',
        '  <section>',
        '    <div className="flex items-center gap-2">',
        '      <button type="button">Timed Exam</button>',
        '      <button type="button">Course Tools</button>',
        '      <button type="button">Extra Top-Level Button</button>',
        '      <button type="button" role="menuitem">Menu Item Ignored</button>',
        '    </div>',
        '    <div data-testid="course-topics-bento-grid"><button type="button">Topic</button></div>',
        '  </section>',
        ');',
      ].join('\n')
    );
    const courseLobbyOverBudget = runProductDesignAudit(dir);
    assert.equal(courseLobbyOverBudget.courseLobbyHeaderButtonCount, 3);
    assert.equal(courseLobbyOverBudget.issues.length, 1);
    assert.match(
      courseLobbyOverBudget.issues[0],
      /Course Lobby header action bar has 3 buttons \(max 2\)/
    );
  });
});

test('runProductDesignAudit enforces bidirectional Constitution <-> Standards binding', () => {
  withTempRepo((dir) => {
    seedValidStandards(dir);
    writeFile(
      dir,
      'docs/ORPHAN_STANDARD.md',
      '# Orphan Standard\n\nCites Article IX and Doctor Check [99].\n'
    );

    const result = runProductDesignAudit(dir);
    assert.ok(
      result.issues.some((m) => m.includes('must reference discovered standard "docs/ORPHAN_STANDARD.md"')),
      result.issues.join('\n')
    );
    assert.ok(
      result.issues.some((m) => m.includes('docs/ORPHAN_STANDARD.md: must cite `docs/APP_CONSTITUTION.md`')),
      result.issues.join('\n')
    );
    assert.ok(
      result.issues.some((m) => m.includes('cites "Article IX", which does not exist')),
      result.issues.join('\n')
    );
    assert.ok(
      result.issues.some((m) => m.includes('cites Doctor Check [99], which does not exist')),
      result.issues.join('\n')
    );
  });
});

test('runProductDesignAudit enforces Constitutional Mandate preamble at top of AGENTS.md', () => {
  const liveResult = runProductDesignAudit(REPO_ROOT);
  assert.deepEqual(liveResult.issues, [], liveResult.issues.join('\n'));

  withTempRepo((dir) => {
    seedValidStandards(dir);
    writeFile(
      dir,
      'AGENTS.md',
      [
        '# AGENTS.md',
        ...Array.from({ length: 26 }, (_, i) => `Filler line ${i + 1}`),
        'Buried reference to `docs/APP_CONSTITUTION.md`.',
        '### Pedagogy Standard',
        'Enforced by: Doctor Check [14]',
        '### Ground-Truth Oracle Standard',
        'Enforced by: Doctor Check [15]',
        '### Testing Standard',
        'Enforced by: Doctor Check [16]',
        '### Styling Standard',
        'Enforced by: Doctor Check [17]',
        '### Product Design Standard',
        'Enforced by: Doctor Check [18]',
        '### Platform & Runtime Standard',
        'Enforced by: Doctor Check [19]',
      ].join('\n')
    );

    const buriedResult = runProductDesignAudit(dir);
    assert.equal(buriedResult.issues.length, 1);
    assert.match(buriedResult.issues[0], /AGENTS\.md must cite `docs\/APP_CONSTITUTION\.md` within its opening 25 lines/);
  });

  withTempRepo((dir) => {
    seedValidStandards(dir);
    writeFile(
      dir,
      'AGENTS.md',
      [
        '# AGENTS.md',
        '### Pedagogy Standard',
        'Enforced by: Doctor Check [14]',
        '### Ground-Truth Oracle Standard',
        'Enforced by: Doctor Check [15]',
        '### Testing Standard',
        'Enforced by: Doctor Check [16]',
        '### Styling Standard',
        'Enforced by: Doctor Check [17]',
        '### Product Design Standard',
        'Enforced by: Doctor Check [18]',
        '### Platform & Runtime Standard',
        'Enforced by: Doctor Check [19]',
      ].join('\n')
    );

    const removedResult = runProductDesignAudit(dir);
    assert.equal(removedResult.issues.length, 1);
    assert.match(removedResult.issues[0], /AGENTS\.md must cite `docs\/APP_CONSTITUTION\.md` within its opening 25 lines/);
  });
});

test('runProductDesignAudit bans md:col-span-6, resolveBentoColumnSpans, and CourseTopicHeroCard across Tier-1 and Tier-2 grids', () => {
  withTempRepo((dir) => {
    seedValidStandards(dir);
    writeFile(
      dir,
      'src/components/math/CourseTopicsBentoGrid.tsx',
      'export const CourseTopicsBentoGrid = () => <div data-ui-tier="2" className="md:col-span-6">{resolveBentoColumnSpans(4)}</div>;'
    );
    writeFile(
      dir,
      'src/components/code/RustCourseLobbyView.tsx',
      'export const RustCourseLobbyView = () => <div data-ui-tier="2" className="md:col-span-6" />;'
    );
    writeFile(
      dir,
      'src/components/math/MathCoursePane.tsx',
      'export const MathCoursePane = () => <CourseTopicHeroCard />;'
    );

    const result = runProductDesignAudit(dir);
    assert.ok(
      result.issues.some((m) => m.includes('CourseTopicsBentoGrid.tsx: banned "md:col-span-6"')),
      result.issues.join('\n')
    );
    assert.ok(
      result.issues.some((m) => m.includes('CourseTopicsBentoGrid.tsx: banned "resolveBentoColumnSpans"')),
      result.issues.join('\n')
    );
    assert.ok(
      result.issues.some((m) => m.includes('RustCourseLobbyView.tsx: banned "md:col-span-6"')),
      result.issues.join('\n')
    );
    assert.ok(
      result.issues.some((m) => m.includes('MathCoursePane.tsx: CourseTopicHeroCard is banned')),
      result.issues.join('\n')
    );
  });
});

test('runProductDesignAudit enforces Three-Tier Law Contract and Tier-3 Signal-First reading order', () => {
  withTempRepo((dir) => {
    seedValidStandards(dir);
    writeFile(
      dir,
      'docs/DESIGN_STANDARD.md',
      '# Design Standard\n\nRooted in `docs/APP_CONSTITUTION.md` (Article I) and enforced by Doctor Check `[18]`.\n\nTier 1 and Tier 2 only.\n'
    );
    const missingTierDoc = runProductDesignAudit(dir);
    assert.ok(
      missingTierDoc.issues.some((m) => m.includes('docs/DESIGN_STANDARD.md: must explicitly declare Tier 3 laws')),
      missingTierDoc.issues.join('\n')
    );
  });

  withTempRepo((dir) => {
    seedValidStandards(dir);
    writeFile(dir, 'src/components/home/HomeDashboardView.tsx', 'export const HomeDashboardView = () => <main />;');
    writeFile(dir, 'src/components/code/CodeLabWorkspace.tsx', 'export const CodeLabWorkspace = () => <main />;');
    const missingAttr = runProductDesignAudit(dir);
    assert.ok(
      missingAttr.issues.some((m) => m.includes('HomeDashboardView.tsx: missing required data-ui-tier="1"')),
      missingAttr.issues.join('\n')
    );
    assert.ok(
      missingAttr.issues.some((m) => m.includes('CodeLabWorkspace.tsx: missing required data-ui-tier="3"')),
      missingAttr.issues.join('\n')
    );
  });

  withTempRepo((dir) => {
    seedValidStandards(dir);
    writeFile(
      dir,
      'src/components/math/MathFoundationsStage.tsx',
      'export const MathFoundationsStage = () => <div><LabComponent /><LessonDiscoveryBar /></div>;'
    );
    writeFile(
      dir,
      'src/components/math/MathTopicLessonStage.tsx',
      'export const MathTopicLessonStage = () => <section data-ui-tier="3"><HeroIeee754Stage /><MathVisualizerWidget /><LessonDiscoveryBar /></section>;'
    );
    const inverted = runProductDesignAudit(dir);
    assert.ok(
      inverted.issues.some((m) => m.includes('MathFoundationsStage.tsx: <LessonDiscoveryBar> must render before <LabComponent>')),
      inverted.issues.join('\n')
    );
    assert.ok(inverted.issues.some((m) => m.includes('MathTopicLessonStage.tsx: <LessonDiscoveryBar> must render before <HeroIeee754Stage>')), inverted.issues.join('\n'));
    assert.ok(inverted.issues.some((m) => m.includes('MathTopicLessonStage.tsx: <LessonDiscoveryBar> must render before <MathVisualizerWidget>')), inverted.issues.join('\n'));
  });
});

test('runProductDesignAudit enforces Management Surface Purity in ManageCoursesModal.tsx', () => {
  withTempRepo((dir) => {
    seedValidStandards(dir);
    writeFile(
      dir,
      'src/components/courses/ManageCoursesModal.tsx',
      `export const ManageCoursesModal = () => <div data-object-kind="user-management"><button onClick={() => openUtilityOverlay('chess-workbench')}>Chess</button></div>;`
    );
    const result = runProductDesignAudit(dir);
    assert.ok(
      result.issues.some((m) => m.includes('Management Surface Purity violation')),
      result.issues.join('\n')
    );
  });
});

test('runProductDesignAudit enforces direct-manipulation spatial instrument invariants', () => {
  withTempRepo((dir) => {
    seedValidStandards(dir);
    writeFile(
      dir,
      'src/components/chess/ChessBoardSvg.tsx',
      'export const ChessBoardSvg = () => <svg data-interaction-surface="direct-manipulation" className="touch-none" />;'
    );
    const result = runProductDesignAudit(dir);
    assert.ok(
      result.issues.some(
        (m) =>
          m.includes('Direct-manipulation law regression') &&
          m.includes('ChessBoardSvg.tsx') &&
          m.includes('onPointerDown')
      ),
      result.issues.join('\n')
    );
  });

  withTempRepo((dir) => {
    seedValidStandards(dir);
    writeFile(
      dir,
      'src/components/chess/CustomCanvas.tsx',
      'export const CustomCanvas = () => <div data-interaction-surface="direct-manipulation" />;'
    );
    const result = runProductDesignAudit(dir);
    assert.ok(
      result.issues.some((m) => m.includes('CustomCanvas.tsx') && m.includes('touch-none')),
      result.issues.join('\n')
    );
    assert.ok(
      result.issues.some((m) => m.includes('CustomCanvas.tsx') && m.includes('onPointerDown')),
      result.issues.join('\n')
    );
    assert.ok(
      result.issues.some((m) => m.includes('CustomCanvas.tsx') && m.includes('Escape')),
      result.issues.join('\n')
    );
  });
});
