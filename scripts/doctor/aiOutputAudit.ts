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

const COLLECTION_STORE_OPS_RE = /\b(?:list\w*|slice\(\s*0\s*,|\.filter\()/;
const STORE_DELETE_EXPORT_RE = /export\s+function\s+(?:delete|remove|clear)\w*/;
const IDB_USAGE_RE = /\b(?:indexedDB|IDBDatabase|objectStore)\b/;
const DB_DELETE_EXPORT_RE = /export\s+(?:async\s+)?function\s+(?:delete|remove)\w*/;
const DB_CLEAR_EXPORT_RE = /export\s+(?:async\s+)?function\s+clear\w*/;
const LEGACY_PROFILE_PROMPT_RE = /\bbuildProfileCoachingMessages\b/;
const DOSSIER_VALIDATOR_EXPORT_RE = /export\s+function\s+validate\w*/;
const DOSSIER_PROMPT_BUILD_RE = /export\s+function\s+build\w*Prompt\b[\s\S]*?(?=\nexport\s+(?:function|const)\s|\nconst\s+FORBIDDEN_|$)/;
const DOSSIER_REFLECTION_QUESTION_RE = /\bReflection\s+Question\b/i;
const DOSSIER_LETTERED_SCAFFOLDING_RE = /\(a\)[^.\n]{3,60}\(b\)[^.\n]{3,60}\(c\)/i;
const DIRECT_MANIPULATION_ATTR = 'data-interaction-surface="direct-manipulation"';
const EXPORTED_COMPONENT_NAME_RE = /export\s+(?:const|function)\s+([A-Z]\w*)\b/g;
const INTERACTIVE_BOARD_HANDLER_RE = /\b(?:onSquareClick|onPieceDrop)\b/;
const TACTILE_SFX_CALL_RE = /\b(?:play\w*Sound|audioChime)\b/;
const LAB_ID_ENTRY_RE = /id:\s*['"]([a-z0-9-]+)['"]/g;
const INTERACTIVE_LAB_RUNNER_RE = /\brunInteractiveLabE2eFlows\b/;
const CLEAR_STORE_IMPORT_RE = /import\s*\{([^}]*)\}\s*from\s*['"][^'"]*(?:Db|Store)['"]/g;
const CLEAR_IDENT_RE = /\b(clear[A-Z]\w*)\b/g;
const CONFIRM_GUARD_RE = /\bconfirm(?:ing|Clear|Delete|Reset)?\b/i;
const IDB_OPEN_RE = /\bindexedDB\.open\s*\(/;
const DB_PROMISE_CACHE_RE = /\bdbPromise\b/;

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

  // Dynamically discover all direct-manipulation instrument primitives and their step-nav capability.
  const directManipulationPrimitives: Array<{
    name: string;
    supportsStepNav: boolean;
    tagRe: RegExp;
  }> = [];
  for (const file of componentFiles) {
    if (!file.content.includes(DIRECT_MANIPULATION_ATTR)) continue;
    const supportsStepNav =
      file.content.includes('onStepBack') || file.content.includes('onStepForward');
    for (const m of file.content.matchAll(EXPORTED_COMPONENT_NAME_RE)) {
      const name = m[1];
      directManipulationPrimitives.push({
        name,
        supportsStepNav,
        tagRe: new RegExp(`<${name}\\b[\\s\\S]*?\\/>`),
      });
    }
  }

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

    // 3. Repo-Wide Canonical Modal Shell Ban (§4.4) — zero exceptions outside canonical primitives
    if (
      !CANONICAL_MODAL_PRIMITIVES.has(file.relPath) &&
      RAW_MODAL_OVERLAY_RE.test(file.content)
    ) {
      issues.push(
        `Canonical Modal Shell violation (§4.4): \`${file.relPath}\` must compose \`ModalDialog\` or \`OverlayShell\` instead of hand-rolling \`fixed inset-0\`.`
      );
    }

    // 4. Repo-Wide `type="number"` Ban (§4.6) — zero exceptions
    if (RAW_NUMBER_INPUT_RE.test(file.content)) {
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

    // 6. Repo-Wide Tactile Instrument SFX Check (§7.5) & Universal Sequence Nav Parity (§4.7) — dynamically discovered
    for (const primitive of directManipulationPrimitives) {
      const instMatch = file.content.match(primitive.tagRe);
      if (!instMatch) continue;
      if (INTERACTIVE_BOARD_HANDLER_RE.test(instMatch[0]) && !TACTILE_SFX_CALL_RE.test(file.content)) {
        issues.push(
          `Tactile Audio Feedback violation (§7.5): interactive instrument consumer \`${file.relPath}\` renders \`<${primitive.name}\` with interactive handlers without calling tactile audio feedback (\`play*Sound\` or \`audioChime\`).`
        );
      }
      if (
        primitive.supportsStepNav &&
        (!/\bonStepBack\b/.test(instMatch[0]) || !/\bonStepForward\b/.test(instMatch[0]))
      ) {
        issues.push(
          `Universal Board Sequence Nav Parity violation (§4.7 / CODE_ARCHITECTURE §4.4): \`${file.relPath}\` renders \`<${primitive.name}\` without wiring both \`onStepBack\` and \`onStepForward\`.`
        );
      }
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

    // 8. Bulk Destructive Persistence Confirmation Guard (§4.8) — zero ratchet
    for (const importMatch of file.content.matchAll(CLEAR_STORE_IMPORT_RE)) {
      const clearNames = Array.from(importMatch[1].matchAll(CLEAR_IDENT_RE), (m) => m[1]);
      for (const fnName of clearNames) {
        if (new RegExp(`\\b${fnName}\\s*\\(`).test(file.content)) {
          const hasLocalGuard =
            CONFIRM_GUARD_RE.test(file.content) || /\bwindow\.confirm\b/.test(file.content);
          const hasDelegatedGuard =
            /\bonClear\w*\s*=/.test(file.content) &&
            componentFiles.some(
              (other) =>
                other.relPath !== file.relPath &&
                file.content.includes(`<${other.relPath.split('/').pop()!.replace(/\.tsx$/, '')}`) &&
                CONFIRM_GUARD_RE.test(other.content)
            );
          if (!hasLocalGuard && !hasDelegatedGuard) {
            issues.push(
              `Bulk Destructive Confirmation violation (§4.8): \`${file.relPath}\` invokes \`${fnName}()\` without an explicit confirmation guard (\`confirming...\` or \`window.confirm\`).`
            );
          }
        }
      }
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

    // 9. IndexedDB Connection Pooling Guard (§4.8) — zero ratchet
    if (
      file.relPath.endsWith('Db.ts') &&
      IDB_OPEN_RE.test(file.content) &&
      !DB_PROMISE_CACHE_RE.test(file.content)
    ) {
      issues.push(
        `IndexedDB Connection Pooling violation (§4.8): \`${file.relPath}\` calls \`indexedDB.open(\` without caching the connection promise (\`dbPromise\`).`
      );
    }

    // 7. Hard Post-Generation Validator & Dossier Output Contract on Dossier Compilers (§4.8 / §6.6)
    if (file.relPath.includes('DossierCompiler')) {
      if (!DOSSIER_VALIDATOR_EXPORT_RE.test(file.content)) {
        issues.push(
          `Oracle-Ownership Law violation (§6.6): \`${file.relPath}\` must export a deterministic post-generation validator (\`validate...\`).`
        );
      }
      const promptMatch = file.content.match(DOSSIER_PROMPT_BUILD_RE);
      if (promptMatch) {
        const promptSource = promptMatch[0];
        if (DOSSIER_REFLECTION_QUESTION_RE.test(promptSource)) {
          issues.push(
            `Dossier Output Contract violation (§4.8): \`${file.relPath}\` prompt builder must not ask for "Reflection Question" homework.`
          );
        }
        if (DOSSIER_LETTERED_SCAFFOLDING_RE.test(promptSource)) {
          issues.push(
            `Dossier Output Contract violation (§4.8): \`${file.relPath}\` prompt builder must use clean fixed \`###\` headings instead of lettered \`(a)/(b)/(c)\` scaffolding.`
          );
        }
      }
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
