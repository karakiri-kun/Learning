import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { auditAiOutputPresentationLaw } from './aiOutputAudit.ts';
import { createRepoSnapshot } from './repoSnapshot.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function withTempRepo(setup: (dir: string) => void): void {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mw-ai-output-audit-'));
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

function seedValidAiOutputFiles(dir: string): void {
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
  writeFile(
    dir,
    'src/components/chess/ChessAnalyticsPanel.tsx',
    'export const ChessAnalyticsPanel = () => <ChessCoachCard presentation="modal" emphasis="focal" embeddedControls={<ChessGoalConfigurator embedded />} />;\n'
  );
}

test('auditAiOutputPresentationLaw passes on the live repository', () => {
  const issues = auditAiOutputPresentationLaw(createRepoSnapshot(REPO_ROOT));
  assert.deepEqual(issues, [], issues.join('\n'));
});

test('auditAiOutputPresentationLaw catches missing StructuredMarkdown.tsx', () => {
  withTempRepo((dir) => {
    const issues = auditAiOutputPresentationLaw(createRepoSnapshot(dir));
    assert.ok(
      issues.some((m) => m.includes('missing canonical renderer') && m.includes('StructuredMarkdown.tsx')),
      issues.join('\n')
    );
  });
});

test('auditAiOutputPresentationLaw catches dangerouslySetInnerHTML in StructuredMarkdown.tsx', () => {
  withTempRepo((dir) => {
    seedValidAiOutputFiles(dir);
    writeFile(
      dir,
      'src/components/ui/StructuredMarkdown.tsx',
      "import { InlineFormattedText } from '../InlineFormattedText';\nexport const StructuredMarkdown = ({ content }: { content: string }) => <div dangerouslySetInnerHTML={{ __html: content }} />;\n"
    );
    const issues = auditAiOutputPresentationLaw(createRepoSnapshot(dir));
    assert.ok(
      issues.some((m) => m.includes('dangerouslySetInnerHTML')),
      issues.join('\n')
    );
  });
});

test('auditAiOutputPresentationLaw catches raw whitespace-pre-wrap text dump in ChessCoachCard.tsx', () => {
  withTempRepo((dir) => {
    seedValidAiOutputFiles(dir);
    writeFile(
      dir,
      'src/components/chess/ChessCoachCard.tsx',
      'export const ChessCoachCard = ({ text }: { text: string }) => <div className="text-sm whitespace-pre-wrap">{text}</div>;\n'
    );
    const issues = auditAiOutputPresentationLaw(createRepoSnapshot(dir));
    assert.ok(
      issues.some((m) => m.includes('must render AI output via `StructuredMarkdown`')),
      issues.join('\n')
    );
    assert.ok(
      issues.some((m) => m.includes('whitespace-pre-wrap')),
      issues.join('\n')
    );
  });
});

test('auditAiOutputPresentationLaw catches missing ModalDialog in ChessCoachCard.tsx and missing presentation="modal" in ChessAnalyticsPanel.tsx', () => {
  withTempRepo((dir) => {
    seedValidAiOutputFiles(dir);
    writeFile(
      dir,
      'src/components/chess/ChessCoachCard.tsx',
      "import { StructuredMarkdown } from '../ui/StructuredMarkdown';\nexport const ChessCoachCard = ({ text }: { text: string }) => <StructuredMarkdown content={text} />;\n"
    );
    writeFile(
      dir,
      'src/components/chess/ChessAnalyticsPanel.tsx',
      'export const ChessAnalyticsPanel = () => <ChessCoachCard />;\n'
    );
    const issues = auditAiOutputPresentationLaw(createRepoSnapshot(dir));
    assert.ok(
      issues.some((m) => m.includes('ModalDialog')),
      issues.join('\n')
    );
    assert.ok(
      issues.some((m) => m.includes('presentation="modal"')),
      issues.join('\n')
    );
  });
});

test('auditAiOutputPresentationLaw rejects ChessAnalyticsPanel.tsx rendering Weekly Drill Tracker without InlineFormattedText', () => {
  withTempRepo((dir) => {
    seedValidAiOutputFiles(dir);
    writeFile(
      dir,
      'src/components/chess/ChessAnalyticsPanel.tsx',
      'export const ChessAnalyticsPanel = () => <ChessCoachCard presentation="modal" emphasis="focal" embeddedControls={<ChessGoalConfigurator embedded />} modalFooterSlot={<div>Weekly Drill Tracker</div>} />;\n'
    );
    const issues = auditAiOutputPresentationLaw(createRepoSnapshot(dir));
    assert.ok(
      issues.some((m) => m.includes('InlineFormattedText') && m.includes('Weekly Drill Tracker')),
      issues.join('\n')
    );
  });
});

test('auditAiOutputPresentationLaw rejects new hand-rolled fixed inset-0 raw modal overlays', () => {
  withTempRepo((dir) => {
    seedValidAiOutputFiles(dir);
    writeFile(
      dir,
      'src/components/chess/RawPopupModal.tsx',
      'export const RawPopupModal = () => <div className="fixed inset-0 z-50 bg-black/70">Popup</div>;\n'
    );
    const issues = auditAiOutputPresentationLaw(createRepoSnapshot(dir));
    assert.ok(
      issues.some(
        (m) =>
          m.includes('Canonical Modal Shell violation') &&
          m.includes('src/components/chess/RawPopupModal.tsx')
      ),
      issues.join('\n')
    );
  });
});

test('auditAiOutputPresentationLaw catches standalone un-embedded ChessGoalConfigurator and missing emphasis="focal"', () => {
  withTempRepo((dir) => {
    seedValidAiOutputFiles(dir);
    writeFile(
      dir,
      'src/components/chess/ChessAnalyticsPanel.tsx',
      'export const ChessAnalyticsPanel = () => <><ChessGoalConfigurator /><ChessCoachCard presentation="modal" /></>;\n'
    );
    const issues = auditAiOutputPresentationLaw(createRepoSnapshot(dir));
    assert.ok(
      issues.some((m) => m.includes('Salient Cue Discipline violation') && m.includes('emphasis="focal"')),
      issues.join('\n')
    );
    assert.ok(
      issues.some((m) => m.includes('Space-Capacity Law violation') && m.includes('embeddedControls')),
      issues.join('\n')
    );
  });
});

test('auditAiOutputPresentationLaw rejects type="number" in ChessGoalConfigurator.tsx', () => {
  withTempRepo((dir) => {
    seedValidAiOutputFiles(dir);
    writeFile(
      dir,
      'src/components/chess/ChessGoalConfigurator.tsx',
      'export const ChessGoalConfigurator = () => <input type="number" />;\n'
    );
    const issues = auditAiOutputPresentationLaw(createRepoSnapshot(dir));
    assert.ok(
      issues.some((m) => m.includes('Draft-Commit Semantics violation') && m.includes('ChessGoalConfigurator.tsx')),
      issues.join('\n')
    );
  });
});

test('auditAiOutputPresentationLaw rejects direct value={goal.customNote} binding in ChessGoalConfigurator.tsx', () => {
  withTempRepo((dir) => {
    seedValidAiOutputFiles(dir);
    writeFile(
      dir,
      'src/components/chess/ChessGoalConfigurator.tsx',
      'export const ChessGoalConfigurator = ({ goal }: { goal: { customNote: string } }) => <><input inputMode="numeric" /><input type="text" value={goal.customNote} /></>;\n'
    );
    const issues = auditAiOutputPresentationLaw(createRepoSnapshot(dir));
    assert.ok(
      issues.some(
        (m) =>
          m.includes('Universal Draft-Commit Semantics violation') &&
          m.includes('goal.customNote')
      ),
      issues.join('\n')
    );
  });
});

test('auditAiOutputPresentationLaw rejects single-line <input> for chess-goal-custom-note', () => {
  withTempRepo((dir) => {
    seedValidAiOutputFiles(dir);
    writeFile(
      dir,
      'src/components/chess/ChessGoalConfigurator.tsx',
      'export const ChessGoalConfigurator = () => <><input inputMode="numeric" /><input id="chess-goal-custom-note" type="text" /></>;\n'
    );
    const issues = auditAiOutputPresentationLaw(createRepoSnapshot(dir));
    assert.ok(
      issues.some(
        (m) =>
          m.includes('Multiline Control Geometry violation') &&
          m.includes('chess-goal-custom-note')
      ),
      issues.join('\n')
    );
  });
});

test('auditAiOutputPresentationLaw rejects chessCoachClient.ts missing side partitioning or PERSPECTIVE LOCK', () => {
  withTempRepo((dir) => {
    seedValidAiOutputFiles(dir);
    writeFile(
      dir,
      'src/utils/chess/chessCoachClient.ts',
      'export const buildProfileCoachingMessages = () => [{ role: "system", content: "Coach" }];\n'
    );
    const issues = auditAiOutputPresentationLaw(createRepoSnapshot(dir));
    assert.ok(
      issues.some((m) => m.includes('Perspective-Accuracy') && m.includes('PLAYING AS WHITE')),
      issues.join('\n')
    );
    assert.ok(
      issues.some((m) => m.includes('Perspective-Accuracy') && m.includes('PERSPECTIVE LOCK')),
      issues.join('\n')
    );
  });
});

test('auditAiOutputPresentationLaw rejects chessCoachClient.ts missing extractOpeningLineFacts or ORACLE GROUNDING', () => {
  withTempRepo((dir) => {
    seedValidAiOutputFiles(dir);
    writeFile(
      dir,
      'src/utils/chess/chessCoachClient.ts',
      'export const buildProfileCoachingMessages = () => [{ role: "system", content: "PERSPECTIVE LOCK" }, { role: "user", content: "PLAYING AS WHITE PLAYING AS BLACK" }];\n'
    );
    const issues = auditAiOutputPresentationLaw(createRepoSnapshot(dir));
    assert.ok(
      issues.some((m) => m.includes('Oracle-Verified') && m.includes('extractOpeningLineFacts')),
      issues.join('\n')
    );
    assert.ok(
      issues.some((m) => m.includes('Oracle-Verified') && m.includes('ORACLE GROUNDING')),
      issues.join('\n')
    );
  });
});

test('auditAiOutputPresentationLaw rejects chessCoachClient.ts missing small sample or PROPORTIONAL BUDGET', () => {
  withTempRepo((dir) => {
    seedValidAiOutputFiles(dir);
    writeFile(
      dir,
      'src/utils/chess/chessCoachClient.ts',
      'export const buildProfileCoachingMessages = () => [{ role: "system", content: "PERSPECTIVE LOCK ORACLE GROUNDING" }, { role: "user", content: "PLAYING AS WHITE PLAYING AS BLACK extractOpeningLineFacts" }];\n'
    );
    const issues = auditAiOutputPresentationLaw(createRepoSnapshot(dir));
    assert.ok(
      issues.some((m) => m.includes('Sample-Size Honesty') && m.includes('small sample')),
      issues.join('\n')
    );
    assert.ok(
      issues.some((m) => m.includes('Sample-Size Honesty') && m.includes('PROPORTIONAL BUDGET')),
      issues.join('\n')
    );
  });
});

test('auditAiOutputPresentationLaw rejects buildGoogleCalendarEventUrl in ChessDossierModalFooter.tsx', () => {
  withTempRepo((dir) => {
    seedValidAiOutputFiles(dir);
    writeFile(
      dir,
      'src/components/chess/ChessDossierModalFooter.tsx',
      'export const ChessDossierModalFooter = () => <a href={buildGoogleCalendarEventUrl({})}>Google Cal</a>;\n'
    );
    const issues = auditAiOutputPresentationLaw(createRepoSnapshot(dir));
    assert.ok(
      issues.some(
        (m) =>
          m.includes('One Action, One Control violation') &&
          m.includes('ChessDossierModalFooter.tsx')
      ),
      issues.join('\n')
    );
  });
});

test('auditAiOutputPresentationLaw rejects disconnected Practice Dossier-Flagged Openings section in ChessDossierModalFooter.tsx', () => {
  withTempRepo((dir) => {
    seedValidAiOutputFiles(dir);
    writeFile(
      dir,
      'src/components/chess/ChessDossierModalFooter.tsx',
      'export const ChessDossierModalFooter = () => <div>Practice Dossier-Flagged Openings on Board</div>;\n'
    );
    const issues = auditAiOutputPresentationLaw(createRepoSnapshot(dir));
    assert.ok(
      issues.some(
        (m) =>
          m.includes('Co-Located Action violation') &&
          m.includes('ChessDossierModalFooter.tsx')
      ),
      issues.join('\n')
    );
  });
});

test('auditAiOutputPresentationLaw rejects setTimeout calendar boolean in ChessAnalyticsPanel.tsx', () => {
  withTempRepo((dir) => {
    seedValidAiOutputFiles(dir);
    writeFile(
      dir,
      'src/components/chess/ChessAnalyticsPanel.tsx',
      'export const ChessAnalyticsPanel = () => { const add = () => { setAddedToAppCalendar(true); setTimeout(() => setAddedToAppCalendar(false), 2500); }; return <ChessCoachCard presentation="modal" emphasis="focal" embeddedControls={<ChessGoalConfigurator embedded />} />; };\n'
    );
    const issues = auditAiOutputPresentationLaw(createRepoSnapshot(dir));
    assert.ok(
      issues.some(
        (m) =>
          m.includes('Persisted-State Idempotency violation') &&
          m.includes('ChessAnalyticsPanel.tsx')
      ),
      issues.join('\n')
    );
  });
});
