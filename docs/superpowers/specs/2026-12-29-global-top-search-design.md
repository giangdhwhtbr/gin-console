# Global Top Search Bar & Multi-Entity Spotlight Design

**Date:** 2026-12-29
**Status:** Approved design — ready for spec review
**Affects:** `frontend/src/app/Layout.tsx`, `frontend/src/features/jump/*`, `docs/specs/ui/spec.md` (`REQ-UI-154`)

## 1. Goal

Make navigating to any object in `gin-console` effortless from anywhere in the app by:
1. Adding a visible, always-accessible **top search bar** on desktop (`md+`) and a one-tap **search icon button** in the mobile top header (`< md`), unified with the existing `Ctrl+K` / `Cmd+K` shortcut.
2. Expanding [`JumpPalette`](file:///home/gin/gin-fam/gin-console/frontend/src/features/jump/JumpPalette.tsx) from a beads-only dialog into a fast, progressive **multi-entity spotlight** covering **Beads** (including **Bugs**, epics, tasks, features, chores, questions), **Milestones**, **Requirements (`REQ-*`)**, **Test cases**, **Changes**, and **Mockups**.
3. Defaulting search scope to the **current project** with a one-click toggle to **All projects**, loading data progressively from existing read-only APIs with zero new backend endpoints.

## 2. Non-Goals

- No backend `/api/search` endpoint or cross-context backend wiring (honors ADR 0001 bounded contexts).
- No full-text search inside bead descriptions or comments (searches summary metadata returned by existing list endpoints).
- No mutation actions inside the spotlight (console stays read-only).
- No generic navigation commands ("Go to Reports", "Toggle Theme") — strictly object search and navigation.

## 3. UI & Interaction Design

### 3.1 Top Search Bar ([`Layout.tsx`](file:///home/gin/gin-fam/gin-console/frontend/src/app/Layout.tsx))

- **Desktop (`md+`):**
  - Wrap `<main id="main">` inside a `flex min-w-0 flex-1 flex-col` column alongside the existing left sidebar.
  - Render a slim sticky top bar (`hidden md:flex sticky top-0 z-20 h-12 shrink-0 items-center border-b bg-card/95 px-6 backdrop-blur-sm`) directly above `<main>`.
  - Use `<div role="search">` (not a second `<header>`) so the mobile `<header>` stays the single `role="banner"` landmark (`REQ-UI-056`).
  - Inside the bar, render a clickable `<button type="button">` styled as a clean search input (`flex h-8 w-full max-w-xl cursor-pointer items-center gap-2 rounded-md border border-input bg-background px-3 text-sm text-muted-foreground hover:border-ring/60 hover:text-foreground`):
    - Leading `Search` icon (`size-4`).
    - Placeholder label: `"Search beads, bugs, REQs, milestones…"` (truncated on narrow desktop widths).
    - Trailing `<kbd>` shortcut hint: `⌘K` on Apple platforms (`navigator.platform` / `userAgentData` contains Mac/iPhone/iPad) or `Ctrl K` otherwise.
  - Clicking the button calls `openJumpPalette()`.
  - `z-20` keeps the top bar cleanly below expanded Graph/Lanes full-viewport canvas (`z-40`) and modal dialogs (`z-50`).
- **Mobile (`< md`):**
  - Add a compact search icon button (`aria-label="Search"`, `title="Search"`, `className={ICON_BUTTON}`) inside the existing `h-12` mobile `<header>` immediately before `RefreshButton`.
  - Clicking it calls `openJumpPalette()`.

### 3.2 Trigger & Lifecycle Wiring (`features/jump/trigger.ts`)

- Export a minimal subscriber store:
  - `openJumpPalette(): void` — notifies registered listeners to open the spotlight.
  - `subscribeJumpOpen(listener: () => void): () => void` — used by `JumpPalette` in a `useEffect`.
- `JumpPalette` remains mounted inside [`App.tsx`](file:///home/gin/gin-fam/gin-console/frontend/src/app/App.tsx)'s `<Fragment key={epoch}>`, so clicking **Refresh data** automatically remounts `JumpPalette` and clears its in-memory per-project cache.
- Opening via `Ctrl+K` / `Cmd+K` (ignoring `Alt` or `Shift`, working even when another input has focus, preventing browser default) triggers the exact same open flow as clicking the top search bar.

### 3.3 Spotlight Dialog (`JumpPalette.tsx`)

- **Container:** Base UI `Dialog.Root`, `Dialog.Backdrop` (`fixed inset-0 z-50 bg-black/50`), `Dialog.Popup` (`fixed left-1/2 top-16 z-50 flex max-h-[calc(100vh-5rem)] w-[min(42rem,calc(100vw-2rem))] -translate-x-1/2 flex-col overflow-hidden rounded-xl border bg-background shadow-2xl outline-none`).
- **Accessible title:** `<Dialog.Title className="sr-only">Search</Dialog.Title>` (giving the dialog the accessible name `"Search"`).
- **Row 1 — Search input:**
  - Leading `Search` icon, autofocused `<input ref={inputRef} type="text" aria-label="Search objects" placeholder="Search ID, title, assignee, capability…" />`.
  - Subtle inline loading indicator (`Loader2` with `animate-spin` + screen-reader status) while any source for the active scope is still loading.
  - Clear (`X`) button when `text !== ""` (clears text and returns focus to input).
- **Row 2 — Filter chips & Project scope bar:**
  - **Left side (Type filter chips, `<div role="group" aria-label="Filter by type">` of `<button type="button" aria-pressed={...}>`):**
    - Ordered chips: `All`, `Beads`, `Bugs`, `Milestones`, `REQs`, `Tests`, `Changes`, `Mockups`.
    - Single-select, defaults to `All` each time the spotlight opens.
    - When a query is active, chips show their live match count (e.g., `Bugs 3`, `REQs 5`). All 8 chips stay in a stable wrapping compact row; zero-count chips are visually muted when a query is entered while remaining clickable.
  - **Right side (Scope toggle):**
    - Rendered when `projects.length > 1` (hidden if only 1 project is configured).
    - Segmented toggle with two buttons (`aria-pressed`):
      - Current project button (labelled with the current project resolved via `resolveProject(urlProject, names)`, matching [`Layout.tsx`](file:///home/gin/gin-fam/gin-console/frontend/src/app/Layout.tsx)) — active by default whenever a current project is resolved.
      - `All projects` button — active by default only if no current project is resolved.
    - Switching to `All projects` triggers lazy loading of the remaining configured projects.
- **Row 3 — Status & Results list (`min-h-0 flex-1 overflow-y-auto`):**
  - Inline error alerts (`role="alert"`) for core load failures (e.g., `Could not load projects`, `Could not load <project>`).
  - **Empty query + `All` chip:** Compact helper text `"Type an ID, title, assignee, or capability — or pick a category above to browse"`.
  - **Empty query + specific chip (e.g., `Bugs`, `Milestones`, `REQs`, …):** Lists up to 25 items of that category (open/active first, then closed/removed/archived; current project first in `All projects` mode, then natural ID), or `"No <category> found"` if none exist once loaded.
  - **Non-empty query + 0 matches:** `"No matches found"` (plus a quick `"Search all projects"` action link if currently scoped to a single project and multiple projects exist).
  - **Results (`ul[role="listbox"]`):** Each `li[role="option"]` with `aria-selected={i === current}` shows:
    - Kind badge (compact colored pill with crisp icon + label: `Bug`, `Epic`, `Task`, `Feature`, `Chore`, `Milestone`, `REQ`, `Test`, `Change`, `Mockup`).
    - Mono ID (`font-mono text-xs`, truncated with `title`).
    - Primary title (`min-w-0 flex-1 truncate text-sm`).
    - Optional compact context cue (e.g., capability for REQs/Tests or `@assignee` for beads when space permits).
    - Status / state indicator (`StateMark` for beads/bugs; compact status label for milestones, REQs, tests, changes).
    - Project badge (`text-xs text-muted-foreground`) shown when `All projects` scope is active.
- **Row 4 — Footer legend:**
  - Compact muted footer: `↑↓ Navigate`, `↵ Open`, `Esc Close` (no middle dots `·`, per `style-guard.test.ts`).
- **Keyboard navigation:**
  - `ArrowDown` / `ArrowUp`: cycle `selected` with wrap-around and call `scrollIntoView({ block: "nearest" })` on the active option element.
  - `Enter`: open the currently selected option.
  - `Escape`: close dialog.

## 4. Entity Catalog, Matching & Navigation

### 4.1 Normalized `SearchItem` (`features/jump/types.ts`)

```ts
export type SearchKind = "bead" | "bug" | "milestone" | "req" | "test" | "change" | "mockup";
export type FilterChip = "all" | "beads" | "bugs" | "milestones" | "reqs" | "tests" | "changes" | "mockups";

export type SearchItem = {
  key: string;             // globally unique React key: `${project}:${kind}:${id}`
  kind: SearchKind;
  project: string;
  id: string;              // display ID (e.g. "b-7", "REQ-UI-154", "tc-1", "2026-12-29-foo", "auth/2026-12-01")
  title: string;           // primary display title
  subtitle: string | null; // optional secondary label (capability, assignee, type, epic)
  kindLabel: string;       // badge text ("Bug", "Epic", "Task", "Milestone", "REQ", "Test", "Change", "Mockup")
  statusLabel: string | null; // non-bead status ("covered", "failed", "active", "archived", etc.)
  bead?: BeadSummary;      // kept for bead/bug items so StateMark renders identically
  closed: boolean;         // true for closed beads/milestones, removed REQs, archived changes
  href: string;            // exact target SPA path
  idLower: string;         // precomputed lowercase id
  titleLower: string;      // precomputed lowercase title
  extraLower: string;      // precomputed lowercase secondary searchable fields
};
```

### 4.2 Mapping Rules

| Source item | `kind` | Included in chips | `extraLower` fields | `href` |
|---|---|---|---|---|
| `BeadSummary` (`issue_type === "bug"`, not merge gate) | `"bug"` | `all`, `beads`, `bugs` | `assignee`, `labels`, `capabilities`, `issue_type` | `/beads/<project>/<id>` |
| `BeadSummary` (`issue_type === "milestone"`) | `"milestone"` | `all`, `milestones` | `"milestone"` | `/milestones/<project>/<id>` |
| `BeadSummary` (other non-merge-gate types) | `"bead"` | `all`, `beads` | `assignee`, `labels`, `capabilities`, `issue_type` | `/beads/<project>/<id>` |
| `Requirement` (`layout !== "legacy"`) | `"req"` | `all`, `reqs` | `capability`, `status`, `state`, `"req requirement"` | `/requirements/matrix?project=<p>&req=<id>` |
| `CaseRow` | `"test"` | `all`, `tests` | `capability`, `type`, `effective_result`, `reqs`, `bug`, `"test case"` | `/tests/<project>/<id>` |
| `ChangeRow` | `"change"` | `all`, `changes` | `folder`, `epic`, `"change"` | `/requirements/changes/<folder>?project=<p>` |
| `Mockup` | `"mockup"` | `all`, `mockups` | `capability`, `date`, `description`, `requirements`, `"mockup"` | `/requirements/mockups?project=<p>&mockup=<cap>/<date>` |

*(Merge gates detected via `isMergeGate(bead)` are always excluded.)*

### 4.3 Matching & Ranking (`features/jump/search.ts`)

- **Query tokenization:** `const tokens = text.trim().toLowerCase().split(/\s+/).filter(Boolean)`.
- **Item matches** when every token is a substring of `idLower`, `titleLower`, or `extraLower`.
- **Ranking tuple (ascending, lower wins):**
  1. **Exact ID match:** `0` if `tokens.length === 1 && item.idLower === tokens[0]`, else `1`.
  2. **ID prefix match:** `0` if `tokens.length === 1 && item.idLower.startsWith(tokens[0])`, else `1`.
  3. **Open vs closed:** `0` if `!item.closed`, else `1`.
  4. **Primary field match:** `0` if every token matches `idLower` or `titleLower`, else `1` (secondary field match).
  5. **Current project priority:** `0` if `item.project === currentProject`, else `1`.
  6. **Natural ID order:** `a.id.localeCompare(b.id, undefined, { numeric: true })`, then `a.project.localeCompare(b.project)`.
- **Browse mode (empty query + `chip !== "all"`):** Filters to items matching `chip`, sorts by open-before-closed → current-project-first → natural ID order, capped at `LIMIT = 25`.
- **Chip counts:** Computed over all scope-eligible matches before applying the active `chip` filter and `LIMIT`, so switching chips never changes the reported counts for the same query.

### 4.4 Navigation Side-Effect

When selecting a result:
1. Close the dialog (`setOpen(false)`).
2. If `item.project !== currentProject`, call `rememberProject(item.project)` so the sidebar `ProjectSwitcher` reflects the destination project immediately.
3. Call `navigate(item.href)`.

## 5. Progressive Data Loading & Error Handling (`features/jump/load.ts`)

### 5.1 Project Index Cache

Each project has an independent `ProjectLoadState`:
- `items: SearchItem[]` (progressively accumulated per source slot: `beads`, `mockups`, `requirements`, `changes`, `cases` — replacing only that slot so no duplicates occur on retry).
- `pending: number` (count of in-flight source requests for this project).
- `beadsFailed: boolean` (true only if `fetchBeads` failed; cleared on retry).
- `started: boolean` (true once a load has been initiated; if `beadsFailed`, reopening retries `fetchBeads`).

### 5.2 Loading Strategy

1. **Opening in `Current project` scope:**
   - Immediately calls `loadProject(currentProject, onUpdate)` if not already loaded (or retries if `beadsFailed`).
   - Fires all 5 read endpoints concurrently for `currentProject`:
     - `fetchBeads(project, true)` → populates `bead`, `bug`, `milestone` items (~10–30ms).
     - `fetchMockups(project)` → populates `mockup` items (~10–30ms).
     - `fetchRequirements(project)` → populates `req` items (backend 60s cache, coalesced with `changes`).
     - `fetchChanges(project)` → populates `change` items.
     - `fetchCases(project)` → populates `test` items.
   - As each promise settles, `onUpdate` delivers the updated project snapshot so fast items appear immediately while slower CLI sources stream in.
2. **Switching to `All projects` scope (or opening when no current project is resolved):**
   - Resolves existing configured projects (reusing `useConfiguredProjects()` names if already loaded, or fetching `/api/projects/beads` filtered by `p.exists`).
   - Loads any not-yet-loaded projects with **bounded concurrency of 3 projects at a time**, running `fetchBeads` across the batch first so beads/bugs/milestones populate quickly across all projects, followed by the remaining 4 sources per project.
3. **Graceful degradation:**
   - Failures in `fetchRequirements`, `fetchChanges`, `fetchMockups`, or `fetchCases` (e.g., `layout === "legacy"`, `gin-qa` missing / 502, or no mockups) resolve quietly to `[]` for that slot without alerting the user.
   - Failures in `fetchBeads` set `beadsFailed = true` and render `"Could not load <project>"` (`role="alert"`) while keeping all other projects/sources searchable.
   - Failures loading the project list itself render `"Could not load projects"` (`role="alert"`) and allow retry on next open.
4. **Cancellation safety:** Track a `mounted` ref / `AbortFlag` so unmounting on **Refresh data** (`epoch` change) cleanly ignores stale in-flight completions.

## 6. Constraints & Compliance

- **Style guard ([`style-guard.test.ts`](file:///home/gin/gin-fam/gin-console/frontend/src/app/style-guard.test.ts)):**
  - Only allowed font sizes (`text-xs`, `text-13`, `text-sm`, `text-base`).
  - Zero occurrences of `uppercase`, middle dot `·`, or `underline`.
- **Spec alignment:** Update `REQ-UI-154` in [`docs/specs/ui/spec.md`](file:///home/gin/gin-fam/gin-console/docs/specs/ui/spec.md) to document the visible top search bar, multi-entity search, type filter chips, and Current / All projects scope toggle.
- **No regressions:** Mobile `<header>` remains the sole `role="banner"` (`h-12 md:hidden`), `Skip to content` remains first tab stop focusing `#main`.

## 7. Testing Plan

1. **Unit tests — [`frontend/src/features/jump/search.test.ts`](file:///home/gin/gin-fam/gin-console/frontend/src/features/jump/search.test.ts):**
   - Multi-token matching across ID, title, assignee, capability, and linked REQs.
   - Exact ID > ID prefix > open-before-closed > primary-before-secondary > current-project > natural ID ordering.
   - Chip filtering (`all`, `beads` includes bugs and excludes milestones, `bugs` only bugs, `milestones`, `reqs`, `tests`, `changes`, `mockups`) and chip count calculation.
   - Browse mode (empty query + specific chip) and 25-item result cap.
2. **Unit tests — [`frontend/src/features/jump/load.test.ts`](file:///home/gin/gin-fam/gin-console/frontend/src/features/jump/load.test.ts):**
   - Progressive emission (fast beads/mockups emitted before slow requirements/cases resolve).
   - Mapping of all 7 item kinds (including excluding merge gates and mapping milestones to `/milestones/<p>/<id>`).
   - Silent degradation when `requirements`, `changes`, `mockups`, or `cases` fail; `beadsFailed` flagged when `beads` fails.
   - Per-project caching (second load is a no-op; failed `beads` retries) and bounded concurrency across projects.
3. **Component tests — [`frontend/src/features/jump/JumpPalette.test.tsx`](file:///home/gin/gin-fam/gin-console/frontend/src/features/jump/JumpPalette.test.tsx):**
   - Opens via `Ctrl+K`, `Cmd+K` (including inside another focused input), and `openJumpPalette()`.
   - Defaults to current project scope; toggling `All projects` lazily fetches remaining projects and shows project badges.
   - Type filter chips filter results and support empty-query browsing.
   - Keyboard navigation (`ArrowDown`/`ArrowUp`/`Enter`/`Escape`) and click navigation land on the exact expected URL for Bead, Bug, Milestone, REQ, Test case, Change, and Mockup.
   - Error alerts for failed projects/beads while keeping healthy results navigable.
4. **Layout & style-guard tests — [`frontend/src/app/Layout.test.tsx`](file:///home/gin/gin-fam/gin-console/frontend/src/app/Layout.test.tsx) & [`frontend/src/app/style-guard.test.ts`](file:///home/gin/gin-fam/gin-console/frontend/src/app/style-guard.test.ts):**
   - Desktop top search bar and mobile header search button both invoke `openJumpPalette()`.
   - Existing `role="banner"` and `Skip to content` assertions stay green.
   - Zero new `style-guard.test.ts` violations across all added/edited files.
