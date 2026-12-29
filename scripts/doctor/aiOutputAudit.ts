/**
 * Structured Markdown & AI Output Presentation Law Audit (`scripts/doctor/aiOutputAudit.ts`).
 * Enforces `docs/DESIGN_STANDARD.md` §4.8 inside Doctor Check [18].
 */
import type { RepoSnapshot } from './repoSnapshot.ts';

const STRUCTURED_MARKDOWN_PATH = 'src/components/ui/StructuredMarkdown.tsx';
const CHESS_COACH_CARD_PATH = 'src/components/chess/ChessCoachCard.tsx';
const CHESS_ANALYTICS_PANEL_PATH = 'src/components/chess/ChessAnalyticsPanel.tsx';
const RAW_TEXT_DUMP_RE = /whitespace-pre-wrap[^>]*>[\s\S]{0,80}\{\s*text\s*\}/;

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
  }

  const analyticsPanel = snapshot.getFile(CHESS_ANALYTICS_PANEL_PATH);
  if (analyticsPanel && !analyticsPanel.content.includes('presentation="modal"')) {
    issues.push(
      `AI Output Presentation Law violation (§4.8): \`${CHESS_ANALYTICS_PANEL_PATH}\` must pass \`presentation="modal"\` to \`ChessCoachCard\`.`
    );
  }

  return issues;
}
