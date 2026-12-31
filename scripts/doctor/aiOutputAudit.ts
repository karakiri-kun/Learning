/**
 * Repo-Wide AI Output, Modal Shell & Numeric Input Presentation Law Audit (`scripts/doctor/aiOutputAudit.ts`).
 * Enforces `docs/DESIGN_STANDARD.md` §4.4, §4.6, and §4.8 inside Doctor Check [18]
 * using domain-agnostic, repo-wide invariant scanners with explicit legacy ratchets.
 */
import type { RepoSnapshot } from './repoSnapshot.ts';

const STRUCTURED_MARKDOWN_PATH = 'src/components/ui/StructuredMarkdown.tsx';
const AI_STREAM_CALL_RE = /\b(?:streamLocalLlmChat|stream\w*CoachResponse)\b/;
const AI_STRUCTURED_RENDERER_RE = /\b(?:StructuredMarkdown|InlineFormattedText)\b/;
const RAW_PRE_WRAP_DUMP_RE = /whitespace-pre-wrap[^>]*>[\s\S]{0,80}\{\s*(?:text|aiFeedback|streamingText|response|output)\s*\}/;
const RAW_MODAL_OVERLAY_RE = /\bfixed\s+inset-0\b/;
const RAW_NUMBER_INPUT_RE = /type\s*=\s*["']number["']/;

const CANONICAL_MODAL_PRIMITIVES = new Set([
  'src/components/ui/ModalDialog.tsx',
  'src/components/ui/OverlayShell.tsx',
]);

// Ratchet: existing legacy raw `fixed inset-0` overlay components. Do NOT add new entries;
// new modals/dialogs MUST compose `ModalDialog` or `OverlayShell`.
const LEGACY_RAW_MODAL_OVERLAY_FILES = new Set([
  'src/components/audio/FocusAudioDock.tsx',
  'src/components/courses/ManageCoursesModal.tsx',
  'src/components/CurriculumRulesModal.tsx',
  'src/components/diagnostics/MasteryObservatoryModal.tsx',
  'src/components/german/GermanCustomReaderModal.tsx',
  'src/components/governance/GovernanceConsoleModal.tsx',
  'src/components/math/AdaptivePlacementModal.tsx',
  'src/components/math/FormulaSheetModal.tsx',
  'src/components/math/UniversalTimedExamModal.tsx',
  'src/components/navigation/CommandPaletteModal.tsx',
  'src/components/navigation/KeyboardShortcutsModal.tsx',
  'src/components/navigation/KnowledgeGraphModal.tsx',
  'src/components/planner/AppPlannerDrawer.tsx',
  'src/components/planner/GoogleCalendarSyncCard.tsx',
  'src/components/planner/StrictLockInModal.tsx',
  'src/components/retention/AudioFsrsReviewModal.tsx',
  'src/components/retention/DailyWarmupModal.tsx',
  'src/components/retention/ReviewQueueDrawer.tsx',
  'src/components/retention/SurgicalDrillModal.tsx',
  'src/components/social/StudyGroupsModal.tsx',
]);

// Ratchet: existing legacy `type="number"` input components. Do NOT add new entries;
// new numeric inputs MUST use `inputMode="numeric"` with draft-commit semantics (§4.6).
const LEGACY_NUMBER_INPUT_FILES = new Set([
  'src/components/math/scratch/ScratchTablesLab.tsx',
  'src/components/math/scratch/SignalsTablesLab.tsx',
  'src/components/math/DesignWorkbenchForm.tsx',
  'src/components/math/DiagramWorkbenchForm.tsx',
  'src/components/math/FlowchartBuilderForm.tsx',
  'src/components/math/SignalsDftVisualizer.tsx',
  'src/components/planner/NotificationPrefsSection.tsx',
  'src/components/planner/PlanCuratorForm.tsx',
  'src/components/visualizers/engMath/EmRrefMatrixLab.tsx',
]);

const COLLECTION_STORE_OPS_RE = /\b(?:list\w*|slice\(\s*0\s*,|\.filter\()/;
const STORE_DELETE_EXPORT_RE = /export\s+function\s+(?:delete|remove|clear)\w*/;
const IDB_USAGE_RE = /\b(?:indexedDB|IDBDatabase|objectStore)\b/;
const DB_DELETE_EXPORT_RE = /export\s+(?:async\s+)?function\s+(?:delete|remove)\w*/;
const DB_CLEAR_EXPORT_RE = /export\s+(?:async\s+)?function\s+clear\w*/;
const LEGACY_PROFILE_PROMPT_RE = /\bbuildProfileCoachingMessages\b/;
const DOSSIER_VALIDATOR_EXPORT_RE = /export\s+function\s+validate\w*/;
const CHESS_BOARD_SVG_TAG_RE = /<ChessBoardSvg\b[\s\S]*?\/>/;
const INTERACTIVE_BOARD_HANDLER_RE = /\b(?:onSquareClick|onPieceDrop)\b/;
const CHESS_SFX_IMPORT_RE = /chessSoundEffects/;
const CHESS_SFX_CALL_RE = /\bplayChessMoveSound\b/;
const LAB_ID_ENTRY_RE = /id:\s*['"]([a-z0-9-]+)['"]/g;
const INTERACTIVE_LAB_RUNNER_RE = /\brunInteractiveLabE2eFlows\b/;

export function auditAiOutputPresentationLaw(snapshot: RepoSnapshot): string[] {
  const issues: string[] = [];

  // 1. Canonical StructuredMarkdown Primitive Integrity (§4.8)
  const mdFile = snapshot.getFile(STRUCTURED_MARKDOWN_PATH);
  if (!mdFile) {
    issues.push(
      `AI Output Presentation Law violation (§4.8): missing canonical renderer \`${STRUCTURED_MARKDOWN_PATH}\`.`
    );
  } else {
    if (!mdFile.content.includes('InlineFormattedText')) {
      issues.push(
        `AI Output Presentation Law violation (§4.8): \`${STRUCTURED_MARKDOWN_PATH}\` must reuse \`InlineFormattedText\` for inline formatting.`
      );
    }
    if (mdFile.content.includes('dangerouslySetInnerHTML')) {
      issues.push(
        `AI Output Presentation Law violation (§4.8): \`${STRUCTURED_MARKDOWN_PATH}\` must never use \`dangerouslySetInnerHTML\`.`
      );
    }
  }

  const componentFiles = snapshot.getFiles({
    dir: 'src/components',
    exts: ['.tsx'],
    includeTests: false,
  });

  for (const file of componentFiles) {
    // 2. Repo-Wide AI-Stream Renderer Guard (§4.8)
    if (AI_STREAM_CALL_RE.test(file.content)) {
      if (!AI_STRUCTURED_RENDERER_RE.test(file.content)) {
        issues.push(
          `AI Output Presentation Law violation (§4.8): \`${file.relPath}\` streams AI output without importing \`StructuredMarkdown\` or \`InlineFormattedText\`.`
        );
      }
      if (RAW_PRE_WRAP_DUMP_RE.test(file.content)) {
        issues.push(
          `AI Output Presentation Law violation (§4.8): \`${file.relPath}\` must not dump raw streamed output inside a \`whitespace-pre-wrap\` container.`
        );
      }
    }

    // 3. Repo-Wide Canonical Modal Shell Ratchet (§4.4)
    if (
      !CANONICAL_MODAL_PRIMITIVES.has(file.relPath) &&
      !LEGACY_RAW_MODAL_OVERLAY_FILES.has(file.relPath) &&
      RAW_MODAL_OVERLAY_RE.test(file.content)
    ) {
      issues.push(
        `Canonical Modal Shell violation (§4.4): \`${file.relPath}\` must compose \`ModalDialog\` or \`OverlayShell\` instead of hand-rolling \`fixed inset-0\`.`
      );
    }

    // 4. Repo-Wide `type="number"` Ratchet (§4.6)
    if (
      !LEGACY_NUMBER_INPUT_FILES.has(file.relPath) &&
      RAW_NUMBER_INPUT_RE.test(file.content)
    ) {
      issues.push(
        `Universal Draft-Commit Semantics violation (§4.6): \`${file.relPath}\` must use \`inputMode="numeric"\` and never introduce new \`type="number"\` inputs.`
      );
    }

    // 5. Oracle-Ownership Guard (§6.6): forbid UI components from importing legacy free-form profile-dossier prompt builders
    if (LEGACY_PROFILE_PROMPT_RE.test(file.content)) {
      issues.push(
        `Oracle-Ownership Law violation (§6.6): \`${file.relPath}\` must not import or call legacy free-form \`buildProfileCoachingMessages\`; route dossier UI surfaces through deterministic oracle-backed compilers.`
      );
    }

    // 6. Repo-Wide Tactile Board SFX Check (§7.5) & Universal Board Sequence Nav Parity (§4.7) — zero legacy ratchet
    const boardMatch = file.content.match(CHESS_BOARD_SVG_TAG_RE);
    if (boardMatch && INTERACTIVE_BOARD_HANDLER_RE.test(boardMatch[0])) {
      if (!CHESS_SFX_IMPORT_RE.test(file.content) || !CHESS_SFX_CALL_RE.test(file.content)) {
        issues.push(
          `Tactile Audio Feedback violation (§7.5): interactive board component \`${file.relPath}\` renders \`<ChessBoardSvg\` with move handlers without importing and calling \`playChessMoveSound\` from \`chessSoundEffects\`.`
        );
      }
    }
    if (boardMatch && (!/\bonStepBack\b/.test(boardMatch[0]) || !/\bonStepForward\b/.test(boardMatch[0]))) {
      issues.push(
        `Universal Board Sequence Nav Parity violation (§4.7 / CODE_ARCHITECTURE §4.4): \`${file.relPath}\` renders \`<ChessBoardSvg\` without wiring both \`onStepBack\` and \`onStepForward\`.`
      );
    }

    // 7. Canonical Sequence Keyboard Nav Primitive (§4.7 / CODE_ARCHITECTURE §4.4) — zero legacy ratchet
    if (
      /(?:window|document)\.addEventListener\(\s*['"]keydown['"]/.test(file.content) &&
      /['"]Arrow(?:Left|Right)['"]/.test(file.content)
    ) {
      issues.push(
        `Canonical Sequence Keyboard Nav violation (§4.7 / CODE_ARCHITECTURE §4.4): \`${file.relPath}\` attaches an ad-hoc \`window\`/\`document\` keydown listener for ArrowLeft/ArrowRight instead of composing \`useSequenceKeyboardNav\` from \`src/hooks/useSequenceKeyboardNav.ts\`.`
      );
    }
  }

  // Monotonic Ratchet Discipline: detect clean or missing legacy ratchet entries
  const isFullComponentScan = componentFiles.length >= 30;
  for (const legacyPath of LEGACY_RAW_MODAL_OVERLAY_FILES) {
    const snapFile = snapshot.getFile(legacyPath);
    if (snapFile && !RAW_MODAL_OVERLAY_RE.test(snapFile.content)) {
      issues.push(
        `Ratchet win ready: \`${legacyPath}\` no longer has raw \`fixed inset-0\`; remove it from LEGACY_RAW_MODAL_OVERLAY_FILES.`
      );
    } else if (!snapFile && isFullComponentScan) {
      issues.push(
        `Ratchet win ready: \`${legacyPath}\` no longer has raw \`fixed inset-0\`; remove it from LEGACY_RAW_MODAL_OVERLAY_FILES.`
      );
    }
  }
  for (const legacyPath of LEGACY_NUMBER_INPUT_FILES) {
    const snapFile = snapshot.getFile(legacyPath);
    if (snapFile && !RAW_NUMBER_INPUT_RE.test(snapFile.content)) {
      issues.push(
        `Ratchet win ready: \`${legacyPath}\` no longer has \`type="number"\`; remove it from LEGACY_NUMBER_INPUT_FILES.`
      );
    } else if (!snapFile && isFullComponentScan) {
      issues.push(
        `Ratchet win ready: \`${legacyPath}\` no longer has \`type="number"\`; remove it from LEGACY_NUMBER_INPUT_FILES.`
      );
    }
  }

  const utilFiles = snapshot.getFiles({
    dir: 'src/utils',
    exts: ['.ts'],
    includeTests: false,
  });

  for (const file of utilFiles) {
    // 6. Persisted Artifact Lifecycle (CRUD) Repo-Wide (§4.8) — zero exceptions
    if (
      file.relPath.endsWith('Store.ts') &&
      file.content.includes('localStorage') &&
      COLLECTION_STORE_OPS_RE.test(file.content) &&
      !STORE_DELETE_EXPORT_RE.test(file.content)
    ) {
      issues.push(
        `Persisted Artifact Lifecycle violation (§4.8): \`${file.relPath}\` persists a collection in \`localStorage\` without exporting a delete/remove/clear function.`
      );
    }

    if (
      file.relPath.endsWith('Db.ts') &&
      IDB_USAGE_RE.test(file.content) &&
      (!DB_DELETE_EXPORT_RE.test(file.content) || !DB_CLEAR_EXPORT_RE.test(file.content))
    ) {
      issues.push(
        `Persisted Artifact Lifecycle violation (§4.8): \`${file.relPath}\` uses IndexedDB without exporting both a delete/remove and a clear function.`
      );
    }

    // 7. Hard Post-Generation Validator on Dossier Compilers (§6.6)
    if (
      file.relPath.includes('DossierCompiler') &&
      !DOSSIER_VALIDATOR_EXPORT_RE.test(file.content)
    ) {
      issues.push(
        `Oracle-Ownership Law violation (§6.6): \`${file.relPath}\` must export a deterministic post-generation validator (\`validate...\`).`
      );
    }
  }

  // 8. Universal E2E Lab Surface Parity (`docs/DEVELOPMENT_STANDARD.md` §5)
  const labRegistryFile = snapshot.getFile('src/utils/labRegistry.ts');
  if (labRegistryFile) {
    const labIds = Array.from(
      labRegistryFile.content.matchAll(LAB_ID_ENTRY_RE),
      (m) => m[1]
    );
    const workbenchFile = snapshot.getFile('scripts/e2e-workbench.mjs');
    const e2eFiles = snapshot.getFiles({ dir: 'scripts/e2e', exts: ['.mjs'] });
    const combinedE2e = [workbenchFile?.content ?? '', ...e2eFiles.map((f) => f.content)].join('\n');

    if (workbenchFile && !INTERACTIVE_LAB_RUNNER_RE.test(workbenchFile.content)) {
      issues.push(
        `Universal E2E Surface Parity violation (DEVELOPMENT_STANDARD §5): \`scripts/e2e-workbench.mjs\` must invoke \`runInteractiveLabE2eFlows\`.`
      );
    }
    for (const labId of labIds) {
      if (!combinedE2e.includes(labId)) {
        issues.push(
          `Universal E2E Surface Parity violation (DEVELOPMENT_STANDARD §5): registered lab \`${labId}\` in \`src/utils/labRegistry.ts\` is missing from the E2E suite (\`scripts/e2e-workbench.mjs\` / \`scripts/e2e/\`).`
        );
      }
    }
  }

  return issues;
}
