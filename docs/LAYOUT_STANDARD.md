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

## 2. Grid Geometry & Anti-Stretch Card Proportion Law

Course and topic tiles must preserve comfortable aspect ratios regardless of enrollment count:

1. **Canonical Course Grid**: Use `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3` for `1–3` or `5–7` tiles and `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4` for `4` or `8` (multiples of 4) tiles in `src/components/home/HomeCourseBentoGrid.tsx` for zero-orphan symmetry.
2. **Anti-Stretch Ceiling**: A single course tile must never stretch wider than `520px` on a `1280px` desktop viewport (enforce via multi-column track sizing rather than letting 1 item span the full row).
3. **No Asymmetric Tile Stretching**: Ban `md:col-span-6` (and similar wide span hacks) on course tiles that distort card proportion or break grid rhythm.
4. **Right-Pinned Action Bars**: Give variable-length titles/descriptions `flex-1 min-w-0` and forward CTAs `shrink-0 self-end sm:self-center` (or `ml-auto`) so buttons never wrap awkwardly or clip.

---

## 3. Header Action Budgets

Top-of-view headers obey strict button ceilings to preserve calm orientation:

- **Tier 1 — Home (`/`)**:
  - **Onboarding (0 enrolled / 0% started)**: `0` header utility buttons (`mode !== 'onboarding'` gate in `src/components/home/HomeCourseBentoGrid.tsx`).
  - **Returning (`>= 1` enrolled)**: `<= 3` header utility buttons (`MAX_HOME_HEADER_UTILITY_BUTTONS` in `scripts/doctor/productDesignAudit.ts`).
- **Tier 2 — Course Lobby**:
  - **Top-level controls**: `<= 2` top-level controls — 1 lifecycle-aware primary tool + 1 compact `Course Tools` menu (statically capped in `src/components/math/CourseTopicsBentoGrid.tsx` by `MAX_COURSE_LOBBY_HEADER_BUTTONS`).
- **Tier 3 — Active Study Stage**:
  - Distraction-free execution with secondary tools tucked behind deliberate triggers.

---

## 4. Viewport Balance & Zero-Void Law

Avoid leaving the lower half of the desktop viewport empty when the learner has only 1–2 enrolled courses:

- **1–2 Enrolled Courses**: `Browse More Courses` starts **expanded** below `My Courses` so the viewport remains balanced and catalog discovery is immediate.
- **3+ Enrolled Courses**: `Browse More Courses` starts **collapsed** so the learner's active `My Courses` grid commands full attention.
- **All Courses Enrolled (0 remaining)**: Omit `Browse More Courses` completely (Zero-Ghost-Section Law in `docs/DESIGN_STANDARD.md`).

---

## 5. Live Browser Geometry Matrix

Layout invariants are verified against real rendered DOM geometry in `scripts/e2e/e2eDesignAudit.mjs` across two viewports and three enrollment states:

| Viewport | Dimensions | Verified States |
|---|---|---|
| **Desktop** | `1280x800` | `0` enrolled (onboarding), `1` enrolled (single-card anti-stretch + expanded catalog), `3+` enrolled (full grid + collapsed catalog) |
| **Mobile** | `390x844` | `0` enrolled, `1` enrolled, `3+` enrolled (zero horizontal overflow, readable tap targets, clean vertical stacking) |
