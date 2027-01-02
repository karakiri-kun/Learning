# Mastery Workbench — Layout Standard

Rooted in `docs/APP_CONSTITUTION.md` (Articles III, IV) and enforced by Doctor Check `[18]` (`scripts/doctor/productDesignAudit.ts`) plus live Playwright geometry checks (`scripts/e2e/e2eDesignAudit.mjs`).

---

## 1. Canonical 4-Tier Container Width Ladder

Every page and primary content container must select one of four canonical width tiers:

| Tier | Class | Usage |
|---|---|---|
| **Narrow** | `max-w-2xl` | Focused single-column reading, onboarding prompts, and compact forms |
| **Standard** | `max-w-4xl` | Lesson stages, review drills, and structured study flows |
| **Wide** | `max-w-6xl` | Home (`/`), Course Lobby, Knowledge Graph, and multi-column grids |
| **Full** | `w-full` | Split code/editor workbenches and full-bleed interactive canvases |

- **No arbitrary page widths**: Ban arbitrary page-level `max-w-[...px]` classes; snap to the 4-tier ladder above.

---

## 2. Tier 1 & Tier 2 — Grid Geometry & Anti-Stretch Card Proportion Law

Course and topic tiles across **ALL Tier 1 (`data-ui-tier="1"`, Home views) and Tier 2 (`data-ui-tier="2"`, Course Lobby views)** must preserve uniform, comfortable aspect ratios regardless of enrollment or topic count:

1. **Canonical Unified Grid (`src/components/ui/SymmetricalCardGrid.tsx`)**: All Tier 1 (`data-ui-tier="1"`) Home views and Tier 2 (`data-ui-tier="2"`) Course Lobby views must compose `SymmetricalCardGrid` (`flex flex-wrap justify-center gap-4 items-stretch`) with uniform card widths (`SYMMETRICAL_CARD_ITEM_CLASS`): 4 columns when `count >= 4 && count % 4 === 0` (`4, 8, 12`) and 3 columns otherwise (`1, 2, 3, 5, 6, 9, 10, 11, 14+`). Centering partial final rows guarantees 100% bilateral symmetry and identical card widths for every `N` with zero left-aligned orphan rows.
2. **Anti-Hero-Hijack Law**: Never hijack item 1 (or the active course/topic) out of its natural grid into a separate Focus/Continue Hero banner above the grid (`showContinueHero: false`, `excludeActiveCourseFromGrid: false`, `excludeActiveTopicFromGrid: false`). Keep every course and every topic (`01..N`) in its natural grid order and highlight the active card cleanly in-place with uniform neutral borders, uniform footer, and non-overlapping `• Active` indicator.
3. **Anti-Stretch Ceiling**: A single course or topic tile must never stretch wider than `520px` on a `1280px` desktop viewport (enforce via multi-column track sizing rather than letting 1 item span the full row).
4. **No Asymmetric Tile Stretching**: Permanently ban `md:col-span-6` and `resolveBentoColumnSpans` (and similar wide span hacks) across all Tier 1 (`data-ui-tier="1"`) Home views and Tier 2 (`data-ui-tier="2"`) Course Lobby views so card proportions and grid rhythm never distort.
5. **Right-Pinned Action Bars**: Give variable-length titles/descriptions `flex-1 min-w-0` and forward CTAs `shrink-0 self-end sm:self-center` (or `ml-auto`) so buttons never wrap awkwardly or clip.

---

## 3. Header Action Budgets

Top-of-view headers obey strict button ceilings to preserve calm orientation:

- **Tier 1 — Home (`/`)**:
  - **Onboarding (0 enrolled / 0% started)**: `0` header utility buttons (`mode !== 'onboarding'` gate in Tier 1 (`data-ui-tier="1"`) Home views).
  - **Returning (`>= 1` enrolled)**: `<= 3` header utility buttons (`MAX_HOME_HEADER_UTILITY_BUTTONS` in `scripts/doctor/productDesignAudit.ts`).
- **Tier 2 — Course Lobby**:
  - **Top-level controls**: `<= 2` top-level controls — 1 lifecycle-aware primary tool + 1 compact `Course Tools` menu (statically capped in Tier 2 (`data-ui-tier="2"`) Course Lobby views by `MAX_COURSE_LOBBY_HEADER_BUTTONS`).
- **Tier 3 — Active Study Stage**:
  - Distraction-free execution with secondary tools tucked behind deliberate triggers.

---

## 4. Collapsed-by-Default Catalog & Active-First Home Ordering

Keep Tier-1 Home calm and focused on active work for returning learners:

- **Collapsed-by-Default Catalog Law**: For all returning learners (`>= 1` enrolled), `Browse More Courses` starts **collapsed** by default.
- **Active-First Tier-1 Ordering Law**: Active workspaces (**`My Courses`** + pinned **`Interactive Labs`**) group together at the top with calm vertical spacing (zero mid-page horizontal divider lines slicing between active workspaces); discovery disclosures (`Browse More Courses`, unpinned `Interactive Labs`, `Manage Courses`) render cleanly **below** all active workspaces.
- **All Courses Enrolled (0 remaining)**: Omit `Browse More Courses` completely (Zero-Ghost-Section Law in `docs/DESIGN_STANDARD.md`).

---

## 5. Runtime Tier Contract & Tier 3 Above-the-Fold Complete Loop

1. **Runtime `data-ui-tier` Tagging**: Every primary view root declares its exact spatial tier (`data-ui-tier="1"` on Tier 1 (`data-ui-tier="1"`) Home views; `data-ui-tier="2"` on Tier 2 (`data-ui-tier="2"`) Course Lobby views; `data-ui-tier="3"` on Tier 3 (`data-ui-tier="3"`) Study Stages & Interactive Labs).
2. **Tier 3 Above-the-Fold Complete Loop (`1280x800`)**: On desktop `1280x800`, interactive Tier 3 lesson stages must keep the complete cognitive loop visible above the fold: `TopicModeHeader` + unclipped `LessonChapterRail` (`top >= 40` when returning) + visible Objective (`[data-testid="lesson-mission-prompt"]`, `bottom <= 800`) positioned above the interactive lab (`prompt.top < lab.top`).
3. **Action-Above-Reference Card Placement**: Inside Tier-2/Tier-3 analytics and workbench panels, interactive insight/action cards (e.g., `Gemma Training Focus`, `Gemma Scouting Report`) sit **above** long scrollable reference tables (such as Top Openings or Side-by-Side Comparison tables), never buried at the bottom of the viewport.
4. **Space-Capacity & Co-Located Band Budget (§5.4)**: Tightly coupled workbench controls (such as a Training Goal and its AI Training Dossier trigger) must share **one unified band** rather than stacking separate full-width cards, keeping `<= 4` distinct vertical bands above the primary reference table so data rows remain visible above the fold on `1280×800` (enforced by Doctor Check `[18]`).

---

## 6. Live Browser Geometry Matrix

Layout invariants are verified against real rendered DOM geometry in `scripts/e2e/e2eDesignAudit.mjs` across two viewports and three enrollment states:

| Viewport | Dimensions | Verified States |
|---|---|---|
| **Desktop** | `1280x800` | `0` enrolled (onboarding), `1` enrolled (single-card anti-stretch + collapsed catalog), `3+` enrolled (full grid + collapsed catalog) |
| **Mobile** | `390x844` | `0` enrolled, `1` enrolled, `3+` enrolled across all routed Tier 1/2/3 surfaces and every registered `Interactive Lab` (zero horizontal overflow, uncrushed navigation, readable tap targets, clean vertical stacking) |

---

## 7. Viewport-Fit, Scroll Reachability & Unclipped Readability

Because the application shell locks `#root` to `height: 100%; overflow: hidden`, every routed `Interactive Lab` (`data-object-kind="interactive-lab"`, `data-ui-tier="3"`) MUST:

1. **Shell-Safe Root Height**: Bind its root container to `h-full min-h-0 overflow-hidden flex flex-col` (NEVER `min-h-screen`, which overflows the fixed shell and clips bottom content dead with zero scrollbar).
2. **Delegated Vertical Scroll Container**: Delegate vertical scrolling to its primary content container (`flex-1 min-h-0 overflow-y-auto`) with generous bottom clearance (`pb-10` or `pb-12`) so bottom borders, inputs, and action buttons are always reachable and never clipped.
3. **Compact Single-Row Header & One Action, One Control**: Use a compact single-row top header (`lg:h-12` / single band on desktop) and obey One Action, One Control (no duplicate visible triggers in the same viewport) so primary controls fit cleanly above the fold on `1280x800` and mobile viewports.
4. **Mobile Equivalence & Responsive Reflow**: Multi-tab `Interactive Lab` headers MUST split their `SegmentedControl` tab rail onto a dedicated full-width horizontally scrollable row on `< lg` mobile viewports (collapsing to a compact single-row `lg:h-12` bar on desktop), so tabs are never crushed between the title and utility actions. Wide multi-column data tables and horizontal action/input toolbars MUST reflow cleanly on `< md` mobile viewports (stacked responsive cards or clean mobile grid tracks) with zero page-level horizontal overflow.
