# Mastery Workbench — App Constitution

This Constitution is the binding product, pedagogical, and interaction design charter for **Mastery Workbench**. Every feature, screen, and control must satisfy these seven Articles. Violations are treated as build-breaking defects under Doctor Check `[18]` (`scripts/doctor/productDesignAudit.ts`) and Doctor Check `[9]` (`scripts/doctor/docsStandardAudit.ts`).

---

## Article I — Identity & Restraint

Mastery Workbench is a **calm, offline-first, single-focus mastery instrument** — not a cluttered portal, dashboard wall, or gamified feed.

1. **Purposeful Pixels**: Every visible element must serve exactly one of three jobs: **Active Understanding**, **Verified Recall**, or **Deliberate Navigation**.
2. **Earned Chrome**: Remove decorative status boxes, redundant badges, and speculative controls. Calm negative space is a feature, not wasted space.
3. **Affordance Honesty**: Only genuinely interactive controls may look or behave as interactive; copy must describe live state without brittle directional references.
4. **Information & Information Hierarchy**: Every surface organizes content into 3 strict visual tiers — **Tier-1 Focal Information** (top-anchored headline readout or verdict with highest typographic weight), **Tier-2 Composing Detail** (structured rows with neutral monochrome taxonomy metadata), and **Tier-3 Subordinate Chrome & Secondary Actions** (quiet inline creation controls and metadata captions, never louder in color or scale than Tier-1 focal information).

---

## Article II — Learner Sovereignty & Explicit Course Enrollment

The learner owns their curriculum scope. The workbench never assumes a learner is studying all 8 catalog courses simultaneously.

1. **`My Courses` vs. `Course Catalog`**: Separate active enrolled courses (`My Courses`) from the broader discoverable catalog (`Course Catalog`). Learners opt into courses explicitly and can enroll or unenroll without losing history.
2. **Enrollment-Scoped Surfaces**: Home, Knowledge Graph, Mastery Observatory, Study Planner, and Daily Warm-Up scope to the learner's enrolled courses by default.
3. **Zero Unsolicited Noise**: Unenrolled courses never inject due counts, drills, planner blocks, or analytics noise into the learner's active workspace.

---

## Article III — The Three-Tier Spatial & Cognitive System

The Constitution governs every Binding Standard; each Standard defines enforceable Laws for **Tier 1 (`data-ui-tier="1"`)**, **Tier 2 (`data-ui-tier="2"`)**, and **Tier 3 (`data-ui-tier="3"`)**. No Tier may remain lawless, and every primary view must declare its runtime `data-ui-tier`:

1. **Tier 1 — Home (`data-ui-tier="1"`, `/`)**: Orientation and re-entry. A unified `My Courses` grid (with the active course ordered first, never hijacked out of the grid), an optional slim Today/Timer strip only when planner or timer state is active, and a compact header utility bar strictly capped by hard button budgets (`<= 3` header utility buttons when returning, `0` during onboarding).
2. **Tier 2 — Course Lobby (`data-ui-tier="2"`)**: Course-level structure, topic map, syllabus progress, and lifecycle-aware exam/review entry points (`<= 2` top-level controls: 1 lifecycle primary tool + 1 compact `Course Tools` menu).
3. **Tier 3 — Active Study Stage (`data-ui-tier="3"`)**: Distraction-free execution of one lesson, proof, derivation, or coding task. Signal-First reading order places the active Objective (`LessonDiscoveryBar`) prominently above the interactive instrument, with at most 1–2 primary CTAs (`tactile-primary`) per component and secondary tools tucked behind deliberate triggers.
4. **Mobile Equivalence**: Every routed Tier 1, Tier 2, and Tier 3 surface — including every registered `Interactive Lab` — MUST deliver full functional parity on mobile viewports (`390×844`) with zero horizontal page overflow (`scrollWidth <= clientWidth`), uncrushed navigation, and thumb-friendly controls, never treating mobile as a degraded afterthought.

---

## Article IV — Lifecycle-Gated Progressive Disclosure

Surface complexity unlocks only as the learner's real state earns it:

1. **0% Started (Onboarding)**: Present a clean, calm course selection surface with zero empty analytics, zero fake streaks, and zero review nags.
2. **>= 1 Enrolled Course (Returning)**: Order the active course first inside the unified `My Courses` grid (never hijacked into a separate banner), show an optional slim Today/Timer strip only when planner or timer state is active, and reveal longitudinal tools (Knowledge Graph, Observatory, Study Planner) scoped to active progress.
3. **>= 1 Due FSRS Card (Retention Active)**: Elevate a single slim review nudge strip only when cards are actually due; collapse to a quiet caught-up link when the queue is clear.

---

## Article V — One Job, One Surface

Duplicate pedagogy surfaces fragment mental models and dilute mastery tracking.

1. **Canonical Surfaces**: Each learning workflow has one canonical home (e.g., FSRS Review Queue & Surgical Drill for spaced retrieval; Course Study Stage for concept instruction and practice; Release Notes for version updates).
2. **No Disconnected Trivia Modals**: Standalone MCQ trivia modals disconnected from course progression, enrollment, and verified mastery state are forbidden.
3. **Single Root Utility Host**: Global utility overlays mount lazily through one shared bus and host rather than duplicating modal state across views.
4. **Canonical Domain Objects**: Every object in the workbench declares one recognized **Object Kind (Identity)** — **Course** (linear syllabus curricula with explicit enrollment), **Interactive Lab** (standalone oracle-backed practice instruments), **Interactive Instrument** (direct-manipulation simulation surfaces), **Oracle Surface** (deterministic verification or coaching-grounded interfaces), **User Data** (`progress`, `preference`, `cache`, `governance` across any browser or cloud backend), **Persistent Storage** (durable `User Data` across `progress`, `preference`, and `governance`, distinct from ephemeral `cache`), **Request** (bounded, abortable, offline-aware network operations across client and server), **Error** (fail-loud, human-readable, dismissible failure outcomes that never silently swallow durable failures or masquerade as empty state), **Workspace Utility** (cross-cutting tools scoped to enrolled courses), and **User Management Surface** (state configuration/toggling only — never mixed with unrelated feature launchers). *Law governs Object Kinds (Identities), never specific features; every object declares its Kind so all governing invariants and automated checks bind automatically.*
5. **Universalism & Canonical Primitive Sovereignty**: Every shared interactive capability, persistence CRUD lifecycle, input contract, modal shell, and feedback notice MUST live in one canonical primitive consumed repo-wide rather than forked per surface; legacy exceptions are strictly temporary and must shrink monotonically to zero.
6. **Supersession & Cardinality-Transition Coherence**: When a change introduces a new instance of any `Object Kind` (`1 → N` cardinality transition), promotes a canonical UI or logic primitive, or replaces a standalone scalar input with a collection-backed `User Data` model, pre-existing code that was previously benign can instantaneously become a law violation (hardcoded single-instance branches, competing input surfaces, or hand-rolled duplicates). The introducing change MUST audit, retire, and losslessly migrate or generalize every pre-existing code path rendered non-compliant **in the same change** — never deferring legacy leftovers.

---

## Article VI — Ground-Truth Verification & Local-First Sovereignty

Mastery claims must be backed by deterministic verification and remain usable offline.

1. **Deterministic Oracles**: Execution diagnostics, symbolic and numeric grading, simulation legality, and spaced-repetition scheduling are owned exclusively by deterministic **Oracle Surfaces** — never by free-form language generation or hardcoded assumptions.
2. **AI as Coach Only**: Optional AI coaching (on-device WebGPU, local Ollama, or rate-limited edge Workers AI — Gemma 4 family) is strictly a Socratic coach and hint assistant — never an unverified grading oracle and never a hard dependency for offline study.
3. **Local-First Persistence & Data Safety**: Every `User Data` and `Persistent Storage` object MUST declare its identity in the central storage registry (zero shadow stores), fail loudly with an honest `Error` on storage read/write failures (never silently returning empty or swallowing durable errors), gate bulk wipes behind explicit confirmation, and migrate legacy records safely forward. Every `Request` object MUST be bounded, abortable, and offline-aware across client and server. Progress, FSRS decks, and study plans work offline by default, with cloud sync treated as an optional merge layer.
4. **Logical Consistency & Retroactive Domain Coherence**: State transitions across `User Data` entities and `Oracle Surface` consumers MUST remain logically coherent at all times — preserving conservation invariants and referential integrity (never leaving dangling references or silent state loss on deletion/retirement), shipping complete `N >= 2` entity lifecycles (create, edit, inter-entity movement/reassignment, safe retirement), maintaining single-oracle parity across sibling views, and retroactively auditing every existing consumer whose assumptions are invalidated whenever a change expands the state space (zero/empty values, multi-instance collections, uncertain/unobserved inputs, or formula-derived targets).

---

## Article VII — Machine-Enforced Governance

Design principles that are not checked in CI decay over time.

1. **Executable Constitution**: This document is registered in `ALLOWED_REPO_DOCS` and checked for conciseness (`<= 220` lines) and real path truth by Doctor Check `[9]` (`scripts/doctor/docsStandardAudit.ts`).
2. **Structural Invariants**: All 7 Articles, primary-CTA ceilings, affordance honesty, copy coherence, Home header utility action budgets, and the Three-Tier Law Contract (all 3 Tiers defined in `docs/DESIGN_STANDARD.md` and `docs/LAYOUT_STANDARD.md`, declared via `data-ui-tier` in primary views, and Signal-First Tier-3 reading order) are mechanically enforced by Doctor Check `[18]` (`scripts/doctor/productDesignAudit.ts`).
3. **Binding Reference**: `docs/APP_CONSTITUTION.md` binds every engineering and product standard to a live check in `scripts/curriculum-doctor.mjs`, and `AGENTS.md` directs agents to abide by the Constitution and Standards. All constitutional laws and binding standards must be universal (never particular to a single feature) and mechanically enforced repo-wide with monotonic ratchet discipline. Any constitutional amendment requires updating both this document and its corresponding automated audit.

---

## Binding Standards

The following Constitution-rooted standards operationalize these Articles and are verified on disk and in CI:

- **Product Design Standard**: `docs/DESIGN_STANDARD.md` (Articles I, II, IV, V — enforced by Doctor Check `[18]`).
- **Styling Standard**: `docs/STYLING_STANDARD.md` (Article I — enforced by Doctor Check `[17]`).
- **Layout Standard**: `docs/LAYOUT_STANDARD.md` (Articles III, IV — enforced by Doctor Check `[18]` + `scripts/e2e/e2eDesignAudit.mjs`).
- **Platform & Runtime Standard**: `docs/PLATFORM_RUNTIME_STANDARD.md` (Articles VI, VII — enforced by Doctor Check `[19]`).
- **Code Architecture Standard**: `docs/CODE_ARCHITECTURE_STANDARD.md` (Articles VI, VII — enforced by Doctor Check `[4]`, `[6]`, `[7]`, `[13]`, and `[19]`).
- **Testing Standard**: `docs/TESTING_STANDARD.md` (Articles VI, VII — enforced by Doctor Check `[15]` and `[16]`).
- **Security Standard**: `docs/SECURITY_STANDARD.md` (Articles VI, VII — enforced by Doctor Check `[4]`, `[6]`, and `[19]`).
- **Development Standard**: `docs/DEVELOPMENT_STANDARD.md` (Articles VI, VII — enforced by Doctor Check `[9]`, `[11]`, `[12]`, `[14]`, and `[15]`).
