# Mastery Workbench — Product Design Standard

Rooted in `docs/APP_CONSTITUTION.md` (Articles I, II, III, IV, V) and enforced by Doctor Check `[18]` (`scripts/doctor/productDesignAudit.ts`). Every screen, surface, and interaction across **Tier 1**, **Tier 2**, and **Tier 3** must satisfy these seven laws.

---

## 1. Tier 1 & Tier 2 — State-Cardinality Completeness Law

Never design a surface assuming `N >= 3` or `N == 8` items. Every collection, grid, filter, and summary view must be explicitly designed and verified across all four cardinality states:

- **0 items (Empty / Onboarding)**: Calm, actionable entry surface with zero empty analytics, zero fake streaks, and zero review nags.
- **1 item (Single)**: Balanced proportion without stretched hero cards, orphan headings, or dead lower-viewport voids.
- **2 items (Pair)**: Harmonious side-by-side rhythm without awkward lone-column stretching.
- **N >= 3 items (Multi)**: Scannable, bounded density where secondary collections collapse cleanly out of the primary focus path.

---

## 2. Tier 1 & Tier 2 — Zero-Ghost-Section Law

Collection headings must reflect live, visible content:

1. **Never render a section heading with 0 visible cards**: If a section has zero visible items (e.g., all courses already enrolled, or zero active items), omit the section entirely instead of rendering a ghost header or placeholder box.
2. **Never hijack the sole enrolled course into a separate banner**: All enrolled courses remain unified inside `My Courses`, with the active/most-recent course ordered first. Do not extract a single enrolled course into an unremovable Continue Hero banner above an empty or duplicate grid.

---

## 3. Focal Weight & 5-Step Elevation Hierarchy

Surface elevation and visual contrast communicate hierarchy without decorative borders or noisy chrome. Use the canonical 5-step elevation ladder defined in `src/index.css`:

| Step | Token | Role |
|---|---|---|
| 1 | `canvas` | Base viewport backdrop (`bg-surface-canvas`) |
| 2 | `panel` | Recessed secondary containers & catalog cards (`bg-surface-panel`) |
| 3 | `elevated` | Primary interactive cards & active study panels (`bg-surface-elevated`) |
| 4 | `overlay` | Popovers, menus, sheets, and modals (`bg-surface-overlay`) |
| 5 | `interactive` | Hovered/selected controls and active pills (`bg-surface-interactive`) |

- **Primary vs. Secondary Focal Weight**: Enrolled course cards in `My Courses` carry primary focal weight (higher elevation, course accent cue, direct resume action). Discoverable cards in `Browse More Courses` / `Course Catalog` use calmer, recessed styling (`panel`) so they never compete with active study.

---

## 4. Discoverable Control Honesty

Controls must communicate their true state and affordance without hiding essential actions or faking interactivity:

1. **Visible Management Controls**: Destructive or lifecycle controls such as `Remove` / unenroll remain visibly discoverable at rest (`>= opacity-60`, transitioning to `opacity-100` on hover/focus) — never hidden at `opacity-0`.
2. **Primary-CTA Restraint**: Show `<= 1` visible `.tactile-primary` CTA above the fold per view, and stay within `<= 2` `tactile-primary` usages per component file (`MAX_TACTILE_PRIMARY_PER_COMPONENT` in `scripts/doctor/productDesignAudit.ts`).
3. **Zero Fake Affordances**: Never place `cursor-pointer` on a non-interactive `<div>` or `<span>` lacking `onClick` or an interactive `role=`.
4. **Reliable Overlay Dismissal & Canonical Modal Shells**: Every popover, dropdown menu, and modal must dismiss cleanly on both `Escape` and click-outside. All new modals and dialogs in `src/components/` MUST compose `ModalDialog` (`src/components/ui/ModalDialog.tsx`) or `OverlayShell` (`src/components/ui/OverlayShell.tsx`) rather than hand-rolling `fixed inset-0` backdrop overlays (enforced by Doctor Check `[18]` via a zero-new-raw-modal ratchet). **Action-Polarity Spatial Separation**: Destructive/dismissive controls (modal `×` Close, row-level Delete/Close buttons) MUST be spatially separated from constructive/editable controls (export action toolbars such as `Copy`, `Download .md`, `Print`, `Calendar (.ics)`, and editable numeric fields such as `MorphingNumericField`, `NumericDraftInput`) — in modals by pinning `×` alone in the top-right title row so responsive wrapping never places `×` adjacent to constructive actions, and in interactive collection rows destructive row actions (`Delete`/`Close`) MUST NEVER share a sibling flex cluster with an inline editable `MorphingNumericField` at rest — isolate them behind an explicit `Manage` mode (where inline editing pauses into display mode while destructive actions are exposed) or place them at the opposite pole with zero shared cluster (enforced by Doctor Check `[18]`).
5. **Copy-to-State Coherence**: Copy must describe live state without dangling meta-references or brittle directional layout words. **Persisted-State Idempotency**: Actions backed by persisted state (such as `Add to App Calendar` or `Pin`) MUST derive their active/completed state directly from the persisted store, never from a temporary `setTimeout` boolean that reverts to an actionable button while already saved.
6. **Input Lifecycle Semantics**: Distinguish **Action Inputs** (import, join, paste, prompt — ephemeral command inputs that MUST submit on `Enter`, clear cleanly on successful action, and expose an inline clear control when non-empty) from **Preference Inputs** (Settings / configuration — persistent fields that retain their saved value and show explicit saved feedback). **Auto-Derived Telemetry Defaults**: Whenever a configuration or planning parameter can be deterministically derived from existing **User Data** or live oracle statistics (such as available pace, recommended buffer size, or projected completion horizon), the UI MUST auto-derive it by default and expose manual input strictly as an optional override — never forcing users to guess or re-enter values the oracle already knows. **Universal Draft-Commit Semantics**: Every controlled text or numeric preference input backed by a sanitizer (`.trim()`, numeric clamping, case-normalization) or persistence MUST hold local string draft state while typing (`type="text" inputMode="numeric"` for bounded numbers, never `type="number"`), allowing free typing of spaces, digits, and deletions without mid-keystroke mutation, and normalize/commit cleanly only on `blur`, `Enter`, or explicit Done/Save (and `NumericDraftInput` commits `0` on empty clear for zero-floored `min={0}` fields while tolerating grouped thousand separators such as `10.000.000`, `10,000,000`, and spaces without silently reverting). **Zero-Placeholder Ergonomics**: Zero-floored (`min={0}`) `NumericDraftInput` fields MUST render an empty draft (`""`) with a muted `placeholder` (defaulting to `'0'`, or a contextual hint such as `'Auto'` on optional auto-derived overrides) when `value === 0`, so unset fields are visually recessed and immediately typeable without deleting a literal `"0"` (with an opt-in `showZero` prop when a literal `"0"` is explicitly required). **Visible Field Labeling for Numeric Inputs**: Because numeric inputs initialized to `0` or displaying muted placeholders cannot rely on placeholder text for identification, every `NumericDraftInput` MUST render a visible `<label>` identifying its role and unit — never relying on `placeholder` or `aria-label` alone. Field labels MUST sit **outside and above** their input container (`flex flex-col gap-1`), NEVER stuffed inside a bordered `inline-flex` wrapper sharing the literal same interior space as typed input characters (enforced by Doctor Check `[18]`). **Morphing Input-Display (`src/components/ui/MorphingNumericField.tsx`)**: numeric fields that support `'display'`, `'input'`, or `'morph'` (formatted readout at rest that morphs in-place into `NumericDraftInput` on activation and commits back on `Enter`/`blur` or cancels on `Escape`). Collection rows displaying formatted numeric values SHOULD compose `MorphingNumericField` (`mode="morph"`) rather than leaving permanently open raw input boxes on reading surfaces. **Single-Line vs. Multiline Control Geometry**: Use single-line `<input>` strictly for short atomic tokens (usernames, ratings, invite codes, URLs, search queries), and multiline `<textarea>` (`rows={2}`–`4`, `resize-y`, committing on `blur`, `Ctrl/Cmd+Enter`, or `Done`) for freeform notes, coaching instructions, and prose.
7. **Feedback Lifecycle (Waiting → Success → Error)**:
   - **In-Flight / Waiting (`> 300ms`)**: Async actions (WebGPU model load/inference, network sync, analysis) MUST immediately display visible progress (spinner + live stage label, progress bar when `%` is known, and a Stop/Cancel control) — never an empty silent card.
   - **Transient Success / Info**: Auto-dismiss (`3–6s`) + inline `×` via `StatusNotice` (*Imported, Saved, Cleared, Copied*).
   - **Actionable Error**: Human-readable (no raw `Failed to fetch`), persists until resolved or manually dismissed via an inline `×` button — never vanishes unread, never permanently stuck.
   - **Zero-Dead-End Step Progression**: Completing a multi-rep practice step MUST immediately surface a salient primary next-step CTA (e.g., `Start Rep N+1`, `Continue Sparring`, or `Done`) rather than leaving the user on a passive text status.
   - **Active-Item Pinning & Post-Action State Fidelity**: Mutating or rescheduling the active item in a sorted or spaced-repetition queue MUST pin the active item ID until explicit user advancement (never yank the user to another item mid-turn), and any valid interactive action MUST visibly render its resulting post-action state.
   - **Post-Resolution Exploration Continuity**: Resolving an interactive challenge or puzzle MUST NOT freeze the underlying simulation instrument into a read-only dead state; once solved (or revealed), learners MUST be able to explore continuations, step through verified solution lines, and test alternative moves directly on the live instrument (with Undo and Reset to challenge state) without mutating their graded mastery score.
   - **Causal Error Feedback & Alternate-Solution Acceptance**: When a learner submits an incorrect action on an oracle-backed practice surface, feedback MUST explain **why** it fails using the domain oracle's concrete refutation/counterexample (never a generic failure message alone), and MUST accept genuinely equivalent correct/winning solutions verified by the oracle. On visual/spatial practice instruments, causal refutations MUST be rendered **visually directly on the instrument** (showing the attempted state + a highlighted counter-move/refutation vector), resetting cleanly to the retry state on the learner's next interaction.
   - **Keyboard Sequence Navigation**: Every interactive timeline, move tape, or stepped sequence explorer MUST compose the single canonical `useSequenceKeyboardNav` hook (`ArrowLeft` / `ArrowRight` / `Home` / `End`, ignoring keystrokes when focus is inside `<input>`, `<textarea>`, `<select>`, or `[contenteditable]`) inside the canonical interactive instrument primitive so every sequence-capable view behaves identically.
   - **Zero Silent Option Collapse**: Whenever a single user gesture has multiple distinct legal outcomes, an **Interactive Instrument** MUST present an inline disambiguation picker rather than silently hardcoding one default outcome.
   - **Critical-State & Terminal Visual Signifiers**: Every visual **Interactive Instrument** MUST render an unmistakable inline visual signifier directly on the affected element whenever a critical hazard or terminal state occurs (e.g., danger halo for an active threat, terminal badge on completion/failure), rather than relying on side-panel text alone.
8. **Structured Markdown, Presentation Taxonomy, Documents & User Goals (`§4.8`)**:
   - **Structured Markdown**: Every AI **Oracle Surface** that streams Markdown MUST render output through the canonical XSS-safe React renderer (`src/components/ui/StructuredMarkdown.tsx`, zero `dangerouslySetInnerHTML`) — never raw `whitespace-pre-wrap` plain text that leaks `* **...**` or `###` syntax. Coaching/scouting prompts must request explicit structured sections (`###` headings + grounded bullets) rather than unstructured prose blobs.
   - **Dossier Output Contract**: Synthesized **Dossiers** are executive diagnostic & action briefs — they MUST use clean, fixed `###` section headings (never echoing lettered prompt scaffolding like `(A)`/`(B)`/`(C)`), deliver direct, plain-English imperative recommendations grounded in oracle facts, and NEVER quiz the user with rhetorical/Socratic homework or "Reflection Questions" asking them to compute figures the oracle already knows (enforced across `*DossierCompiler.ts` by Doctor Check `[18]`).
   - **Entity-Ownership Attribution in Deterministic Briefs**: Whenever a deterministic brief summarizes both source backing entities and derived targets funded by them, it MUST emit the explicit funding/ownership link inline so downstream narrative synthesis cannot recommend circular reallocations of already-linked balances.
   - **3-Mode Presentation Taxonomy**:
     - *Inline* — short single-paragraph contextual feedback beside an active **Interactive Instrument**.
     - *Document Modal* — long-form multi-section generated artifacts (dossiers, reports, comparative summaries) MUST render inside `src/components/ui/ModalDialog.tsx` (`presentation="modal"`) with a structured metadata header and document actions (`Copy`, `Download .md`, `Print`), keeping the inline dashboard card compact.
     - *Full-Viewport Routed Page* — standalone **Interactive Labs** (`/labs/<slug>`).
   - **User Goals as First-Class User Data Objects**: Every persisted learner goal must be explicitly typed, bounds-validated, registered as `preference` in `src/utils/storageRegistry.ts`, and consumed by its corresponding **Oracle Surface** coaching or planning prompts.
   - **Oracle Grounding & Perspective-Accuracy Contracts**: Multi-side/multi-role **Oracle Surface** prompts MUST pre-partition verified telemetry explicitly by participant side/role (tagging every event with its actor perspective) rather than mixing sides in one flat list. System prompts MUST declare an explicit `PERSPECTIVE LOCK` invariant forbidding side/role inversion. **Deterministic Sequence Grounding**: Diagnostic prompts must ground advice in oracle-verified event sequences and resulting states extracted from actual recorded sessions, declaring an `ORACLE GROUNDING` invariant and never coaching from bare category labels alone.
   - **Time-Budget Ceiling & Calendar Freshness (Calendar & User-Spent-Time)**: Learner study budgets (`weeklyHours`) are **maximum ceilings (`<= budget`), never quotas to fill** with statistically weak items. Measurable statistical objectives always trump fixed time allocations — parsed time cadences represent a dynamic pace ceiling that retires early once an objective is met, not a mandatory quota to grind after achieving it. Every recommended drill target MUST include an explicit recurring cadence and time/rep volume (`X min/day` or `N/day`) calibrated within the weekly budget ceiling rather than vague unscheduled one-off counts. Recommended drill/plan items carry structured **Time Estimates** (`sessionMinutes`, `sessionsPerWeek`, `weeklyMinutes`) checked against the weekly budget ceiling and honored when scheduling native calendar sessions. Scheduled calendar plans and coaching dossiers must track **actual completed/spent time** and **telemetry freshness**; when all planned items complete early or meaningful new telemetry shifts the evidence base, surface a calm **Refresh / Rebalance Plan** cue and allow pruning or replacing stale future calendar events.
   - **Persisted Artifact Lifecycle (CRUD)**: Whenever the application persists user-created or AI-generated documents/plans in durable storage, the UI MUST expose full user-controlled lifecycle management — viewing saved history, switching the active record, deleting individual records (cascading cleanup to any derived calendar/linked entries), and clearing all history — with destructive controls spatially separated from constructive actions (§4.4). The primary entry surface for any persisted collection MUST display an explicit saved count and management cue (e.g., `Open & Manage` / `Manage Dossiers (N)`) rather than hiding lifecycle controls solely behind a generic singular open button. Never trap users in write-only or latest-only persistence.
   - **Forward Migration & User-Controlled Reset**: Every persisted user collection (`localStorage` and `IndexedDB`) MUST normalize/migrate legacy records safely on read so updates never strand users on stale or pre-fix data, AND expose user-controlled **Reset Progress**, **Delete**, and **Clear** lifecycle operations (enforced repo-wide across `*Store.ts` and `*Db.ts` by Doctor Check `[18]`).
   - **Bulk Destructive Confirmation & Hydration Honesty**: Any UI control that clears or wipes a persisted collection (`*Store` / `*Db`) MUST require an explicit two-step confirmation (`Confirm Clear` / `Cancel`) rather than executing irreversibly on a single click; views hydrated from async storage MUST distinguish loading and storage-error states from an empty dataset (never silently swallowing read errors into `[]`), and every IndexedDB module MUST reuse a cached connection promise (`dbPromise`) with `onblocked`/`onclose` recovery (enforced repo-wide by Doctor Check `[18]`). **Empty-State Honesty (No Silent Fabricated User Data)**: Every **Interactive Lab** backed by **Persistent Storage** MUST initialize to an honest empty state (`0` / empty collection) when no **User Data** exists, never silently pre-populating fictional sample records into live state on mount; sample or demo fixtures MUST be strictly opt-in via an explicit user action and visibly badged when active (enforced repo-wide by Doctor Check `[18]`).
9. **Information Hierarchy & Salient Cue Discipline (`§4.9`)**: Every workbench view must establish clear visual hierarchy — never stacking multiple identical-weight neutral full-width strips competing equally:
   - **Focal-First Readout Placement**: Every summary or collection card MUST anchor its primary focal readout (headline total, score, or verdict) prominently at the top/header in display weight (`text-lg`–`text-2xl font-semibold tabular-nums text-ink-primary`) — never buried in a small `text-xs` footer at the bottom.
   - **Monochrome Taxonomy Badges**: Non-status categorical/type badges (entity type, category, group tag) MUST use neutral structural tokens (`border-subtle bg-surface-canvas text-ink-secondary`), NEVER status tones (`tone-*`) or `brand-accent` which hijack salience and impersonate live health status (enforced by Doctor Check `[17]`).
   - **Brand-Accent CTA Scarcity**: At most **1** solid `bg-brand-accent` or `variant="primary"` focal CTA per active viewport; inline card-level creation/utility buttons (`+ Add`) use subordinate neutral surface controls (`bg-surface-elevated border border-strong text-ink-primary`).

---

## 5. One Job, One Surface

Duplicate pedagogy surfaces fragment mental models and split mastery telemetry:

1. **Canonical Learning Homes**: Each workflow lives in one canonical surface (Course Study Stage for concept instruction and practice; FSRS Review Queue & Surgical Drill for spaced retrieval; Release Notes for version history).
2. **No Disconnected Trivia Modals**: Standalone MCQ or trivia modals disconnected from course enrollment, progression, and verified mastery state are prohibited.
3. **Single Root Utility Host**: Global utility overlays mount lazily through one shared host rather than duplicating modal state across views.
4. **One Action, One Control (Zero Duplicate Visible Controls)**: Within a single active viewport (outside repeating collection rows/cards), no action (e.g., `Flip`, `Reset`, or mode switches) may be rendered as two simultaneously visible buttons or tabs (enforced live by `scripts/e2e/e2eDesignAudit.mjs`).

---

## 6. Tier 2 & Tier 3 — Lesson Re-Entry & Content-Revision Sovereignty

Returning learners must never be locked out of foundational instruction or blind to updated lessons:

1. **Direct Re-Entry & Safe Restart**: Started **Course Lobby** cards always expose 1-click **Lesson** re-entry, and lesson rails expose 1-click **Restart from Chapter 1** without ever erasing Practice mastery.
2. **Revision-Aware Update Cues**: Lesson content revisions surface cleanly on both **Course Lobby** cards and the in-Practice header when a learner has not yet viewed the latest revision.

---

## 7. Tier 3 — Cognitive Ergonomics Laws (Active Study Stage)

Every Tier 3 study stage obeys three cognitive-ergonomics invariants:

1. **Signal-First Reading Order**: The active Objective renders **above** the **Interactive Instrument** so the learner reads what to discover before manipulating controls.
2. **Focal Objective Prominence**: The active Objective card uses elevated contrast (`bg-surface-elevated`), a left course accent (`border-l-2` with `var(--course-accent)`), an explicit `Step X/N` micro-pill, and crisp `text-ink-primary` prompt typography — never recessed `inset` footnote styling.
3. **Calm De-Boxing & Zero Redundant Prose**: Inside **Interactive Labs**, avoid nested decorative boxes, duplicate subtitles, and explanatory walls of text that compete with live manipulation.
4. **Subtitle Copy Economy**: Tier-3 foundation chapter subtitles MUST be a single crisp sentence (`<= 105` characters) so they scan cleanly without awkward multi-line stubs.
5. **Direct-Manipulation Instrument Ergonomics (`data-interaction-surface="direct-manipulation"`)**: Every **Direct-Manipulation Instrument** tagged `data-interaction-surface="direct-manipulation"` is discovered and enforced universally by Doctor Check `[18]` (`scripts/doctor/domainObjectAudit.ts`) and MUST satisfy:
   - `touch-none` (prevents page scroll/zoom hijack during drag/pinch),
   - Full pointer gesture lifecycle (`onPointerDown` + `onPointerMove` + `onPointerUp`),
   - Active state dismissal on empty/outside click (`pointerdown`) and `Escape`,
   - Sequence keyboard navigation via `src/hooks/useSequenceKeyboardNav.ts` whenever `onStepBack`/`onStepForward` are declared,
   - All 4 direct-manipulation state transitions:
     1. **Empty-space / outside / `Escape` cancellation** via dedicated `onClearSelection` (`selected(A) → null`, never simulated by re-clicking `A`),
     2. **Same-target toggle cancellation** (`selected(A)` + click `A` → `null`),
     3. **State overtake** (`selected(A)` + click own `B` → `selected(B)`),
     4. **Atomic drag-drop** executing directly without stale async click state.
   - **Live Action/Notation Tape & Optional Tactile Audio**: Sequential **Interactive Instruments** record and display a live copyable action sequence and synthesize lightweight, mute-respecting Web Audio tactile cues.

---

## 8. Domain Object & User Management Surface Law

1. **Management Surface Purity (`data-object-kind="user-management"`)**: Every **User Management Surface** declaring `data-object-kind="user-management"` manages **Course enrollment ONLY** (`Add` / `Remove`); it MUST NEVER embed non-course **Interactive Lab** launchers (from `src/utils/labRegistry.ts`) or unrelated utility overlay triggers.
2. **Interactive Labs Separation**: Standalone oracle-backed **Interactive Labs** (registered in `src/utils/labRegistry.ts`) live in their own opt-in Tier-1 Home section (collapsed by default unless pinned) and `Ctrl+K`, with consistent `Pin` / `Unpin` controls and uniform `border-subtle` / `hover:border-strong` cards. **Interactive Labs** render as **full-viewport routed Tier-3 pages** (`/labs/<slug>`), never cramped inside `src/components/ui/OverlayShell.tsx` modals.
3. **User Management Boundaries**: **User Management Surfaces** partition cleanly into three non-overlapping homes: **Course Enrollment**, **Account & Cloud Sync**, and **Preferences, Local AI & Governance**.
4. **Canonical Input & Numeric Primitives**: Numeric draft-commit inputs across all **Object Kinds** compose `src/components/ui/NumericDraftInput.tsx` and never raw `type="number"`.
