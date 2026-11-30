# Plan: Beads views: empty state, board column height, list alignment

Epic: gin-console-44v
Spec: `docs/changes/gin-console-44v-beads-views-polish/` (`01-proposal.md`, `02-spec-delta.md`, `03-design.md`, `05-tests.md`)

## Objective

The living spec, the code and the QA cases agree on four refined requirements of the Beads views: an empty List or Board says why and how to get out (REQ-UI-024), Board and Focus columns stay within the window and empty columns are narrow (REQ-UI-031), List rows keep their columns aligned and give the title room (REQ-UI-044), and a row or card is one tab stop that also takes clicks beside its title link (REQ-UI-147). The frontend code and its unit tests already exist in the working tree; this plan verifies, commits and covers them with gin-qa cases.

Goal: the critique fixes of the Beads page ship with the requirements that keep them.
Architecture: frontend only, inside `features/beads/` (new `NoMatch.tsx`, changes to `BeadsView`, `ListView`, `ListRow`, `BoardColumn`, `BeadCard`, `TypeBadge`, `useChoose`, `ViewTabs`), plus `app/Link.tsx`, `components/Legend.tsx`, `components/ui/button.tsx` and `index.css`; QA cases and e2e specs under `qa/`.
Tech Stack: React 19, Tailwind 4, vitest; gin-qa for cases and Playwright e2e specs.

Global Constraints (from the spec and AGENTS.md):
- Record only: no behaviour beyond what the code in the working tree already does.
- REQ-UI-031, REQ-UI-142, REQ-UI-143 and REQ-UI-084 keep Backlog, the raw Status values and the phone bar without chips.
- Read-only console: the empty state changes only the URL (`milestone`, `q`, the filters, `closed`), never a project or Beads.
- Every new or changed test names its REQ-ID.
- Linux, macOS and native Windows keep working.

## Route Rubric
- Choose the weakest model that can do the work.
- Raise the model for broad context or design judgement.
- Raise the effort for intrinsic difficulty: intricate logic, many edge cases, or long chains of steps.

| Kind of work | Model | Effort |
|---|---|---|
| Mechanical edits, documentation, boilerplate | weakest | `low` |
| Bounded implementation with a clear spec | middle | `medium` |
| Cross-module change, security, migration, concurrency | strongest | `high` |

Unclear requirements never raise the model or effort.

## Requirement Analysis
- Problem statement: a design critique of the Beads page (2026-11-29) found misaligned List columns, a Board that pushed Blocked 7,000px down, a bare "No beads match." when the current milestone hid every open bead, and two extra tab stops per row. The fixes are written and unit-tested but uncommitted, the living spec does not hold them, and `gin-qa cases plan --change gin-console-44v` reports REQ-UI-024 without a case and 26 cases of REQ-UI-031, REQ-UI-044 and REQ-UI-147 stale.
- Success criteria: `pnpm -C frontend test --run`, `typecheck`, `lint` and `build` pass; `gin specs lint --change gin-console-44v --against master` exits 0 and `gin specs trace --change gin-console-44v` has no missing REQ; `gin-qa cases check --change gin-console-44v` prints `ok`; the e2e specs of the new and re-checked cases pass.
- Constraints: the Global Constraints above.
- Non-goals: renaming Backlog, Status by derived state, a milestone chip on the phone bar, recording `touch-hit`; any backend change.

## Approach Options
### Option 1: Verify and commit the working tree, then QA
- Summary: Track 1 checks the existing diff against the four MODIFIED requirements, runs the frontend checks and commits it; Track 2 writes the missing cases, re-checks the stale ones and builds e2e specs.
- Pros: no code is written twice; the diff was already measured in the running app (`05-tests.md`).
- Cons: the code predates the plan, so review must read it against the delta rather than follow a plan step by step.

### Option 2: Discard the working tree and re-implement track by track
- Summary: reset the files and rebuild each fix from the delta.
- Pros: the textbook order, spec then code.
- Cons: redoes tested work for the same result; the user already reviewed the running preview.

### Recommended Approach
- Selected option: Option 1.
- Rationale: the delta was written from the code and its measurements, and both are already reviewed; QA is the only missing work.

## Scope
- In scope: the frontend files of the working tree and their unit tests; gin-qa cases for every scenario of REQ-UI-024, the new scenarios of REQ-UI-031, REQ-UI-044 and REQ-UI-147, and the re-check of their stale cases; e2e specs for the new e2e cases.
- Out of scope: everything under Non-goals; other capabilities' cases.

## Execution Strategy

```yaml
execution_strategy:
  mode: direct
  workers:
    mode: sequential
  rationale: Track 2 checks the committed behaviour of Track 1, and both touch the Beads views only, so one track at a time.
```

## Tasks

### Track 1: Commit the Beads views fixes
- **Dependencies**: none
- **Requirements**: REQ-UI-024, REQ-UI-031, REQ-UI-044, REQ-UI-147
- **Files**:
  - Create `frontend/src/features/beads/NoMatch.tsx` (`NoMatch`, `MilestoneScope`: the empty message and its ways out)
  - Modify `frontend/src/features/beads/BeadsView.tsx:86-99` (builds `noMatch`), `:151` (shows it above the Board), `:163` (passes it to `ListView` as `empty`)
  - Modify `frontend/src/features/beads/ListView.tsx:21-30` (`empty` prop), `:91-99` (`touch-hit`, `empty` in place of "No beads match.")
  - Modify `frontend/src/features/beads/ListRow.tsx:47-140` (Type cell kept, title floor `@2xl:min-w-[max(8rem,50%)]`, meta line `@2xl:basis-full @2xl:pl-8`, `stopLinkClick`, `tabIndex={-1}` on the link and the open/close control, `sr-only` "Updated")
  - Modify `frontend/src/features/beads/BoardColumn.tsx:35-58` (capped height, scrolling `relative` list, narrow when empty)
  - Modify `frontend/src/features/beads/BeadCard.tsx:55-75` (`stopLinkClick`, link `tabIndex={-1}`, `hover:bg-muted`)
  - Modify `frontend/src/features/beads/TypeBadge.tsx` (no `className` prop)
  - Modify `frontend/src/features/beads/useChoose.ts:22-25` (`stopLinkClick`)
  - Modify `frontend/src/features/beads/ViewTabs.tsx:13` (`touch-hit`)
  - Modify `frontend/src/app/Link.tsx` (optional `tabIndex?: -1`)
  - Modify `frontend/src/components/Legend.tsx:44` (`touch-hit`)
  - Modify `frontend/src/components/ui/button.tsx:12` (outline border `border-input`, REQ-UI-059)
  - Modify `frontend/src/index.css` (`::placeholder` colour, REQ-UI-059; `@utility touch-hit`)
  - Test `frontend/src/features/beads/BeadsPage.test.tsx` (REQ-UI-024)
  - Test `frontend/src/features/beads/ListView.test.tsx` (REQ-UI-044, REQ-UI-147)
  - Test `frontend/src/features/beads/BeadCard.test.tsx` (REQ-UI-147)
- **Interfaces**:
  - Consumes: `filterBeads`, `BeadFilters` (`filters.ts`), `FILTER_DEFS`, `clearFilters`, `FilterContext` (`filterDefs.ts`), `milestoneValue`, `MilestoneInEffect` (`milestoneChoice.ts`), `Button` (`components/ui/button.tsx`).
  - Produces:
    ```ts
    export type MilestoneScope = "none" | { title: string };
    export function NoMatch(props: { filters: BeadFilters; milestone: MilestoneScope | null; outside: number; filtered: boolean; closedHidden: boolean; onChange: (next: BeadFilters) => void }): JSX.Element;
    export function stopLinkClick(event: { target: EventTarget; currentTarget: EventTarget; stopPropagation: () => void }): void;
    // ListView gains `empty: ReactNode`; Link gains `tabIndex?: -1`
    ```
- **Provider role**: `frontend`
- **Model:** `haiku`
- **Why:** the code and tests exist and were measured in the running app; the track reads the diff against the four MODIFIED blocks, runs the checks and commits, which is mechanical.
- **Steps**:
  1. `gin rules --files <the files above>` and read `02-spec-delta.md`; check each SHALL sentence added to REQ-UI-024, REQ-UI-031, REQ-UI-044 and REQ-UI-147 against the diff (`git diff -- frontend/`, `frontend/src/features/beads/NoMatch.tsx`). Report a mismatch instead of changing behaviour.
  2. Run `pnpm -C frontend typecheck && pnpm -C frontend lint && pnpm -C frontend test --run && pnpm -C frontend build`; expect `Test Files 185 passed` and a clean build.
  3. Run `gin specs trace --change gin-console-44v`; expect each of the four REQs `covered`.
  4. Commit the files above with `gin commit`, message `feat(beads): empty state with ways out, bounded board columns, aligned list rows (gin-console-44v)`.
- **Acceptance criteria**:
  - The four checks pass; the trace covers every REQ of the change.
  - Independent review approves the diff against `02-spec-delta.md`.
- **Estimated complexity**: low

### Track 2: QA cases and e2e specs for the Beads views
- **Dependencies**: Track 1
- **Requirements**: REQ-UI-024, REQ-UI-031, REQ-UI-044, REQ-UI-147
- **Files**:
  - Create `qa/cases/ui/TC-UI-*-*.e2e.md` (numbers from `gin-qa cases next-id ui`), one per scenario: REQ-UI-024 "Hierarchy order", "Count", "Empty", "The milestone hides the matches", "Nothing matches on the Board"; REQ-UI-031 "Long column"; REQ-UI-044 "Columns line up", "Title before labels"; REQ-UI-147 "One tab stop per row", "Click beside the title"
  - Modify the 26 stale cases that `gin-qa cases plan --change gin-console-44v` lists (`qa/cases/ui/TC-UI-055` to `-062`, `-121`, `-256` to `-261`, `-286`, `-358` to `-367`): re-run each and pin it to the new REQ hash
  - Create `qa/e2e/ui/tc-ui-*.spec.ts` (one spec per new e2e case, built with the `gin-qa:e2e` skill)
  - Modify `docs/changes/gin-console-44v-beads-views-polish/05-tests.md` (TC-1 to TC-3 point to the e2e cases that now cover them, or stay as manual rows)
- **Interfaces**:
  - Consumes: the behaviour committed by Track 1; the e2e helpers of `qa/e2e/support/` and the fixture config `qa/e2e/gin-console.yaml`; `gin-qa cases next-id ui`, `cases new`, `cases pin`, `e2e run`, `e2e check`.
  - Produces: cases traced to every scenario of the four REQs that `gin-qa cases check --change gin-console-44v` accepts; passing e2e specs.
- **Provider role**: `general`
- **Model:** `sonnet`
- **Why:** QA work in the project's existing gin-qa conventions (the `qa-track` and `gin-console-qa` skills), bounded by the written scenarios; the layout scenarios need measurements in a real browser.
- **Steps**:
  1. Follow the `qa-track` and `gin-console-qa` skills: write the ten cases with `/gin-qa:cases` from `02-spec-delta.md`; run `gin-qa cases check --change gin-console-44v`.
  2. Build their e2e specs with `/gin-qa:e2e` against the running app (`pnpm -C frontend build`, then the app with `qa/e2e/gin-console.yaml`); the layout cases measure positions with `boundingBox()` as `05-tests.md` describes; run them; expect each to pass.
  3. Re-run the e2e specs of the 26 stale cases (`gin-qa e2e run` for their ids); expect each to pass; pin each with `gin-qa cases pin`.
  4. Run `gin-qa cases check --change gin-console-44v` and `gin-qa e2e check`; expect `ok`.
  5. Commit with `gin commit`, message `test(qa): Beads views cases and e2e (gin-console-44v)`.
- **Acceptance criteria**:
  - `gin-qa cases check --change gin-console-44v` prints `ok`; `gin-qa cases plan --change gin-console-44v` lists nothing missing or stale.
  - The new and re-run e2e specs pass on Chromium.
- **Estimated complexity**: medium

## Integration
- **Branch**: `feat/beads-views-polish`
- **Merge strategy**: sequential (Track 1, then Track 2 on the same branch)

## Validation
- [ ] `pnpm -C frontend test --run`, `typecheck`, `lint`, `build` pass
- [ ] `gin specs lint --change gin-console-44v --against master` exits 0 and `gin specs trace --change gin-console-44v` has no missing REQ
- [ ] `gin-qa cases check --change gin-console-44v` prints `ok`; the new and re-run e2e specs pass
- [ ] Manual: the preview at port 8445 matches TC-1 to TC-3 of `05-tests.md`

## Notes
- The user may override `Model:` and `Effort:` before plan approval.
- Provider roles describe responsibility rather than filename patterns.
- The Parent Bead `gin-console-44v` stays open until the human-confirmed merge; track beads close after tests and review pass.
- `feat/beads-views-polish` starts from `chore/gin-setup-2.11` (one commit ahead of `master`: the gin config migration to schema 2.11, which the installed `gin` needs), so that commit ships with this epic.
