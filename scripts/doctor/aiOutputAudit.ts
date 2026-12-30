/**
 * Structured Markdown & AI Output Presentation Law Audit (`scripts/doctor/aiOutputAudit.ts`).
 * Enforces `docs/DESIGN_STANDARD.md` §4.8 inside Doctor Check [18].
 */
import type { RepoSnapshot } from './repoSnapshot.ts';

const STRUCTURED_MARKDOWN_PATH = 'src/components/ui/StructuredMarkdown.tsx';
const CHESS_COACH_CLIENT_PATH = 'src/utils/chess/chessCoachClient.ts';
const CHESS_COACH_CARD_PATH = 'src/components/chess/ChessCoachCard.tsx';
const CHESS_ANALYTICS_PANEL_PATH = 'src/components/chess/ChessAnalyticsPanel.tsx';
const CHESS_DOSSIER_MODAL_FOOTER_PATH = 'src/components/chess/ChessDossierModalFooter.tsx';
const CHESS_GOAL_CONFIGURATOR_PATH = 'src/components/chess/ChessGoalConfigurator.tsx';
const STORAGE_REGISTRY_PATH = 'src/utils/storageRegistry.ts';
const CHESS_TRAINING_GOAL_KEY = 'rbw_chess_training_goal_v1';
const RAW_TEXT_DUMP_RE = /whitespace-pre-wrap[^>]*>[\s\S]{0,80}\{\s*text\s*\}/;
const RAW_MODAL_OVERLAY_RE = /\bfixed\s+inset-0\b/;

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

export function auditAiOutputPresentationLaw(snapshot: RepoSnapshot): string[] {
  const issues: string[] = [];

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

  const coachCard = snapshot.getFile(CHESS_COACH_CARD_PATH);
  if (coachCard) {
    if (!coachCard.content.includes('StructuredMarkdown')) {
      issues.push(
        `AI Output Presentation Law violation (§4.8): \`${CHESS_COACH_CARD_PATH}\` must render AI output via \`StructuredMarkdown\`.`
      );
    }
    if (RAW_TEXT_DUMP_RE.test(coachCard.content)) {
      issues.push(
        `AI Output Presentation Law violation (§4.8): \`${CHESS_COACH_CARD_PATH}\` must not dump raw \`{text}\` inside a \`whitespace-pre-wrap\` container.`
      );
    }
    if (!coachCard.content.includes('ModalDialog')) {
      issues.push(
        `AI Output Presentation Law violation (§4.8): \`${CHESS_COACH_CARD_PATH}\` must import \`ModalDialog\` to support modal document presentation.`
      );
    }
    if (
      !coachCard.content.includes('emphasis') ||
      !/variant=\{[^}]*primary[^}]*\}/.test(coachCard.content)
    ) {
      issues.push(
        `Salient Cue Discipline violation (§4.9): \`${CHESS_COACH_CARD_PATH}\` must support \`emphasis="focal"\` with a \`primary\` CTA variant.`
      );
    }
    if (!coachCard.content.includes('embeddedControls')) {
      issues.push(
        `Space-Capacity Law violation (§5.4): \`${CHESS_COACH_CARD_PATH}\` must support \`embeddedControls\` for co-located band composition.`
      );
    }
  }

  const analyticsPanel = snapshot.getFile(CHESS_ANALYTICS_PANEL_PATH);
  if (analyticsPanel) {
    if (!analyticsPanel.content.includes('presentation="modal"')) {
      issues.push(
        `AI Output Presentation Law violation (§4.8): \`${CHESS_ANALYTICS_PANEL_PATH}\` must pass \`presentation="modal"\` to \`ChessCoachCard\`.`
      );
    }
    if (!analyticsPanel.content.includes('emphasis="focal"')) {
      issues.push(
        `Salient Cue Discipline violation (§4.9): \`${CHESS_ANALYTICS_PANEL_PATH}\` must pass \`emphasis="focal"\` to \`ChessCoachCard\`.`
      );
    }
    if (
      analyticsPanel.content.includes('Weekly Drill Tracker') &&
      !analyticsPanel.content.includes('InlineFormattedText')
    ) {
      issues.push(
        `AI Output Presentation Law violation (§4.8): \`${CHESS_ANALYTICS_PANEL_PATH}\` must render Weekly Drill Tracker rows through \`InlineFormattedText\` so raw markdown never leaks.`
      );
    }
    if (
      analyticsPanel.content.includes('<ChessGoalConfigurator') &&
      !analyticsPanel.content.includes('embeddedControls={<ChessGoalConfigurator embedded')
    ) {
      issues.push(
        `Space-Capacity Law violation (§5.4): \`${CHESS_ANALYTICS_PANEL_PATH}\` must co-locate \`<ChessGoalConfigurator embedded ... />\` inside \`ChessCoachCard\` via \`embeddedControls\` rather than stacking a standalone card.`
      );
    }
    if (
      /setAddedTo(?:App)?Calendar/.test(analyticsPanel.content) &&
      analyticsPanel.content.includes('setTimeout')
    ) {
      issues.push(
        `Persisted-State Idempotency violation (§4.5): \`${CHESS_ANALYTICS_PANEL_PATH}\` must derive calendar state from the persisted store, never a temporary \`setTimeout\` boolean.`
      );
    }
  }

  const dossierFooter = snapshot.getFile(CHESS_DOSSIER_MODAL_FOOTER_PATH);
  if (dossierFooter && dossierFooter.content.includes('buildGoogleCalendarEventUrl')) {
    issues.push(
      `One Action, One Control violation (§5.4): \`${CHESS_DOSSIER_MODAL_FOOTER_PATH}\` must not render repetitive \`buildGoogleCalendarEventUrl\` external links on every drill row.`
    );
  }
  if (dossierFooter && dossierFooter.content.includes('Practice Dossier-Flagged Openings')) {
    issues.push(
      `Co-Located Action violation (§5.4): \`${CHESS_DOSSIER_MODAL_FOOTER_PATH}\` must not render a disconnected \`Practice Dossier-Flagged Openings\` section; co-locate drill CTAs on Weekly Drill Tracker rows via \`resolveDrillPracticeAction\`.`
    );
  }

  // Zero-new-raw-modal ratchet (§4.4 Canonical Modal Shells)
  const componentFiles = snapshot.getFiles({
    dir: 'src/components',
    exts: ['.tsx'],
    includeTests: false,
  });
  for (const file of componentFiles) {
    if (
      CANONICAL_MODAL_PRIMITIVES.has(file.relPath) ||
      LEGACY_RAW_MODAL_OVERLAY_FILES.has(file.relPath)
    ) {
      continue;
    }
    if (RAW_MODAL_OVERLAY_RE.test(file.content)) {
      issues.push(
        `Canonical Modal Shell violation (§4.4): \`${file.relPath}\` must compose \`ModalDialog\` or \`OverlayShell\` instead of hand-rolling \`fixed inset-0\`.`
      );
    }
  }

  // Universal Draft-Commit Semantics guard (§4.6)
  const goalConfig = snapshot.getFile(CHESS_GOAL_CONFIGURATOR_PATH);
  if (goalConfig) {
    if (!goalConfig.content.includes('inputMode="numeric"') || goalConfig.content.includes('type="number"')) {
      issues.push(
        `Universal Draft-Commit Semantics violation (§4.6): \`${CHESS_GOAL_CONFIGURATOR_PATH}\` must use \`inputMode="numeric"\` and never \`type="number"\`.`
      );
    }
    if (/value\s*=\s*\{\s*goal\.customNote\s*\}/.test(goalConfig.content)) {
      issues.push(
        `Universal Draft-Commit Semantics violation (§4.6): \`${CHESS_GOAL_CONFIGURATOR_PATH}\` must bind Custom Focus Note to local draft state, never directly to \`value={goal.customNote}\`.`
      );
    }
    if (
      /<input[^>]*id="chess-goal-custom-note"/.test(goalConfig.content) ||
      !/<textarea[\s\S]*?id="chess-goal-custom-note"/.test(goalConfig.content)
    ) {
      issues.push(
        `Multiline Control Geometry violation (§4.6): \`${CHESS_GOAL_CONFIGURATOR_PATH}\` must use a multiline \`<textarea>\` for \`chess-goal-custom-note\`, not a single-line \`<input>\`.`
      );
    }
  }

  // User Goal persistence check (§4.8)
  const storageRegistry = snapshot.getFile(STORAGE_REGISTRY_PATH);
  if (storageRegistry && !storageRegistry.content.includes(CHESS_TRAINING_GOAL_KEY)) {
    issues.push(
      `User Goal Persistence violation (§4.8): \`${STORAGE_REGISTRY_PATH}\` must register \`${CHESS_TRAINING_GOAL_KEY}\`.`
    );
  }

  // LLM Grounding & Perspective-Accuracy Contracts (§4.8)
  const coachClient = snapshot.getFile(CHESS_COACH_CLIENT_PATH);
  if (coachClient) {
    if (
      !coachClient.content.includes('PLAYING AS WHITE') ||
      !coachClient.content.includes('PLAYING AS BLACK')
    ) {
      issues.push(
        `LLM Grounding & Perspective-Accuracy violation (§4.8): \`${CHESS_COACH_CLIENT_PATH}\` must explicitly partition telemetry into \`PLAYING AS WHITE\` and \`PLAYING AS BLACK\`.`
      );
    }
    if (!coachClient.content.includes('PERSPECTIVE LOCK')) {
      issues.push(
        `LLM Grounding & Perspective-Accuracy violation (§4.8): \`${CHESS_COACH_CLIENT_PATH}\` must declare an explicit \`PERSPECTIVE LOCK\` invariant in the system prompt.`
      );
    }
    if (!coachClient.content.includes('extractOpeningLineFacts')) {
      issues.push(
        `Oracle-Verified Move & Board Grounding violation (§4.8): \`${CHESS_COACH_CLIENT_PATH}\` must call \`extractOpeningLineFacts\` to ground opening advice in verified move lines and pawn facts.`
      );
    }
    if (!coachClient.content.includes('ORACLE GROUNDING')) {
      issues.push(
        `Oracle-Verified Move & Board Grounding violation (§4.8): \`${CHESS_COACH_CLIENT_PATH}\` must declare an explicit \`ORACLE GROUNDING\` invariant in the system prompt.`
      );
    }
    if (!coachClient.content.includes('small sample')) {
      issues.push(
        `Sample-Size Honesty violation (§6.3): \`${CHESS_COACH_CLIENT_PATH}\` must tag small-sample openings with \`small sample\`.`
      );
    }
    if (!coachClient.content.includes('PROPORTIONAL BUDGET')) {
      issues.push(
        `Sample-Size Honesty violation (§6.3): \`${CHESS_COACH_CLIENT_PATH}\` must declare an explicit \`PROPORTIONAL BUDGET\` invariant in the system prompt.`
      );
    }
  }

  return issues;
}
