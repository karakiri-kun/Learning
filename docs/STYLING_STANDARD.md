# Mastery Workbench — Styling Standard

Rooted in `docs/APP_CONSTITUTION.md` (Article I) and enforced by Doctor Check `[17]` (`scripts/doctor/stylingAudit.ts`). Every visual token, type size, corner radius, and UI primitive must follow this contract.

---

## 1. Strict Semantic Token Law

All surfaces, text, borders, status tones, and accents originate from the `@theme` token bridge in `src/index.css`:

- **Surfaces**: `bg-surface-canvas`, `bg-surface-panel`, `bg-surface-elevated`, `bg-surface-overlay`, `bg-surface-interactive` (`bg-surface-*`).
- **Ink (Text)**: `text-ink-primary`, `text-ink-secondary`, `text-ink-muted` (`text-ink-*`).
- **Borders**: `border-subtle`, `border-strong`.
- **Semantic Status Tones**: `text-tone-ok`, `text-tone-warn`, `text-tone-error`, `text-tone-info` (`text-tone-*`).
- **App-Shell Brand Accent**: `--brand-accent` (`text-brand-accent`, `border-brand-accent`, `bg-brand-accent` via `@theme` `--color-brand-accent: var(--brand-accent)`) as the immutable global brand and app-layer utility accent.
- **Course Accent**: `var(--course-accent)` and `var(--course-accent-fg)` explicitly scoped to active course interiors only.

### 4-Role Color Palette & Chromatic Budget (90–8–2 Dark-Mode Law)
- **Role 1 — Neutral Structure & Ink (~90%):** `surface-*`, `ink-*`, `border-subtle`/`border-strong` for canvas, cards, prose, and **all resting navigation/utility buttons & icons**.
- **Role 2 — Brand Accent (~2%):** Immutable `--brand-accent` reserved strictly for the brand mark, focus rings, and at most 1 focal primary CTA per viewport.
- **Role 3 — Semantic Status Tones (`tone-ok`, `tone-warn`, `tone-error`, `tone-info`):** Strictly for live state and value-driven telemetry outcomes — NEVER painted onto resting navigation or utility buttons.
- **Role 4 — Domain Accent (`--course-accent`):** Scoped strictly to active course interiors and course identity badges, calibrated for dark-mode chroma restraint ($C \le 0.15$ in OKLCH) to prevent halation/glare.
- **Monochrome Resting Chrome Law (`data-chrome-scope="resting-utility"` / `data-testid="app-top-shell"`):** Resting utility bars and global shell navigation links MUST use neutral ink tokens (`text-ink-muted` / `text-ink-secondary` → `hover:text-ink-primary`), never status tones (`text-tone-*`) or decorative Tailwind hues (`text-sky-*`, `text-emerald-*`, `text-amber-*`, etc.).

### Prohibited Styling Drift
1. **Zero Legacy `[var(--...)]` Syntax**: Use `@theme` utilities instead of arbitrary Tailwind `[var(--...)]` brackets.
2. **No New Raw Neutral Palettes**: Ban new raw Tailwind `slate`, `zinc`, or `gray` neutral palette classes (`bg-slate-*`, `text-zinc-*`, `border-gray-*`, etc.) in UI components; use semantic `surface-*`, `ink-*`, and `border-*` tokens instead.
3. **No New Hardcoded Hex Colors in UI**: Ban new hardcoded `#RRGGBB` hex colors in UI components outside data visualizations, charts, and SVG diagrams.
4. **Canvas Token Sync**: `--surface-canvas` in `src/index.css` must stay synced with `index.html` theme color and document background.
5. **Chrome-Scope Color Sovereignty**: Global App-Shell chrome (`data-testid="app-top-shell"`) MUST use immutable semantic/brand tokens (`brand-accent`, `surface-*`, `ink-*`, `border-*`, `tone-*`), NEVER mutable domain/course-scoped `--course-accent`.
6. **Zero Undefined Semantic Tokens**: Every semantic color utility (`surface-*`, `ink-*`, `tone-*`, `brand-*`, `accent-*`) used in `src/` MUST resolve to a declared `--color-*` token inside `@theme` in `src/index.css` (enforced by Doctor Check `[17]`).

### Information-Display & Character Hygiene
1. **Value-Driven Metric Polarity**: Status tones (`text-tone-ok`, `text-tone-warn`, `text-tone-error`, `text-ink-primary`) on KPIs and telemetry metrics MUST be derived from the metric's value and polarity (higher-is-better vs. lower-is-better), never statically hardcoded (e.g., `0%` Timeout Loss is `text-tone-ok`, never `text-amber-400`).
2. **External Character Hygiene**: External API slugs and text headers (e.g., percent-encoded URL slugs like `%27`, HTML entities `&#39;` / `&apos;` / `&amp;`) MUST pass through a deterministic decoder/normalizer before persistence and display.
3. **Structured Data & Comparison Tables**: Single-entity tables use absolute benchmark polarity (`resolveMetricToneClass`); head-to-head comparison tables (`data-table-kind="comparative"`) use relative row-leader highlighting (`resolveComparativeTone`: strictly better value by polarity -> `text-tone-ok`, trailing/tied/non-directional rows -> `text-ink-primary`) — never mixing single-entity absolute thresholds into comparative tables. Numeric table cells use `tabular-nums`, multi-column tables wrap in `overflow-x-auto`, and zero-row tables omit their headers (Zero-Ghost-Section).
4. **Zero-Denominator Honesty**: Rates with `N = 0` render `—` (`text-ink-muted`), never `0%`, and comparative tables stay neutral when either side lacks observations (`N = 0`).

---

## 2. Canonical Typography Scale

Use the discrete Tailwind type scale so visual rhythm stays predictable across every course and surface:

| Token | Role |
|---|---|
| `text-[11px]` | Micro metadata, keyboard hints, and mono badges only |
| `text-xs` | Compact labels, captions, and secondary chrome |
| `text-sm` | Default UI controls, dense prose, and list items |
| `text-base` | Primary reading prose and lesson explanations |
| `text-lg` | Card titles and subsection headings |
| `text-xl` | Section headings |
| `text-2xl` | Page and lobby titles |

### Typography Prohibitions
- **No arbitrary intermediate sizes**: Ban new arbitrary `text-[13px]` through `text-[24px]` utilities (use `text-sm`..`text-2xl`).
- **No sub-11px or half-pixel sizes**: Ban `text-[9px]`, `text-[10px]`, and fractional pixel sizes (e.g., `text-[10.5px]`, `text-[11.5px]`).

### Text Ergonomics Laws
Enforced by Doctor Check `[17]` (`scripts/doctor/stylingAudit.ts`):
1. **Antialiased Dark-Canvas Rendering**: `src/index.css` declares `-webkit-font-smoothing: antialiased`, `-moz-osx-font-smoothing: grayscale`, and `text-rendering: optimizeLegibility` on `html`.
2. **Orphan/Widow Prevention**: `src/index.css` declares `p { text-wrap: pretty; }` alongside `h1, h2, h3, h4 { text-wrap: balance; }`.
3. **Optimal Reading Measure**: Explanatory subtitles and prose paragraphs use `max-w-prose` (`65ch`), never wide `max-w-3xl` or unconstrained full-width lines.
4. **Heading & Paragraph Rhythm**: Heading-to-subtitle stacks use `>= space-y-1.5` (ban `space-y-0.5` on `<h1>`–`<h3>` containers) and prose `<p>` elements use `leading-relaxed` (ban `leading-snug` on `<p>` elements).
5. **Font-Role Discipline**: `font-mono` (`JetBrains Mono`) is strictly reserved for code, numeric counters/readouts, bit strings, and keyboard shortcuts; `font-mono` is banned on all `<h1>`–`<h3>` prose headings and `TopicModeHeader` breadcrumbs across `src/components/`.
6. **Canonical UI & Display Typeface**: `--font-display` and `--font-sans` in `src/index.css` MUST use `Inter` (variable `opsz,wght@14..32,400..700`, with `font-feature-settings: "cv02", "cv03", "cv04", "cv11"` and no positive `letter-spacing` on `html`), paired with `JetBrains Mono` for `--font-mono`.
7. **Dark-Mode Subtitle Luminance Hierarchy**: Subtitle `<p>` elements directly beneath `<h1>`/`<h2>` across `src/components/` MUST use `text-ink-muted` (not `text-ink-secondary`) so headings carry unmistakable visual weight.

---

## 3. Canonical Radius & Border Discipline

Corner radii step cleanly by container scale:

- `rounded-md` — Compact chips, inline code, and small icon buttons.
- `rounded-lg` — Standard buttons, inputs, and compact popovers.
- `rounded-xl` — Cards, list rows, and inline callouts.
- `rounded-2xl` — Primary panels, modals, and major surface cards.
- `rounded-full` — Status pills, avatars, and progress tracks.

### Radius Prohibitions
- **No arbitrary pixel hacks**: Ban new arbitrary `rounded-[2px]`, `rounded-[3px]`, `rounded-[4px]`, or `rounded-[5px]` classes.

### Border Discipline Law
- Peer cards in Tier-1 (`HomeCourseBentoGrid.tsx`) and Tier-2 (`CourseTopicsBentoGrid.tsx`, `RustCourseLobbyView.tsx`) grids MUST share uniform neutral structural borders (`border-subtle`, `hover:border-strong`).
- Active/current state is communicated via grid ordering, semantic footer status (`• Active`), and progress fill — NEVER by applying inline `borderColor` overrides to tint a single resting card's outer border.

---

## 4. Primitive-First Composition

Compose UI from the shared primitives before introducing custom wrappers:

- **`src/components/ui/SurfaceCard.tsx`**: Canonical elevated/panel card container with consistent border, radius, and elevation tokens.
- **`src/components/ui/Button.tsx`**: Canonical interactive button primitive enforcing tactile feedback, focus rings, and CTA hierarchy.
- **`src/components/ui/OverlayShell.tsx`**: Canonical modal/sheet/dialog shell enforcing elevation, backdrop contrast, and keyboard/click-outside dismissal.
- **`src/components/ui/SegmentedControl.tsx`**: Canonical tab header / tablist and segmented-toggle primitive (`role="tablist"` / `role="tab"`, `aria-selected`) for all section tab headers and mode toggles across `Interactive Lab` and workbench surfaces.
- **`src/components/ui/MorphingNumericField.tsx`**: Canonical tri-mode (`display` | `input` | `morph`) numeric readout/editor primitive displaying formatted `font-mono tabular-nums` text at rest and morphing in-place into `NumericDraftInput` on activation.

When a shared primitive lacks a legitimate variant, extend the primitive cleanly instead of duplicating utility classes across feature components.

---

## 5. SVG & Visual Asset Law

1. **Asset Provenance**: Complex figurative graphics (domain pieces, icons, illustrations) MUST come from a canonical icon library (`lucide-react`) or a verified, permissively licensed vector set (CC0 / MIT / BSD / CC-BY-4.0 with `LICENSE.txt` attribution) — never hand-typed approximate SVG paths. Custom inline `<svg>` is reserved for geometric data visualizations and schematic diagrams.
2. **Explicit `viewBox` Hygiene (Doctor Check `[17]`)**: Every inline `<svg>` element in `src/components/` MUST declare an explicit `viewBox` attribute so scaling never clips across viewports.
