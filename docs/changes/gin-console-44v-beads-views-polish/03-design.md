# Design: Beads views: empty state, board column height, list alignment

Epic: gin-console-44v

## Architecture

Frontend only, inside the `beads` feature; no endpoint or model changes.

- `NoMatch.tsx` (new) says why nothing matches and offers the ways out. `BeadsView.tsx` builds it once from the milestone in effect, the milestones, the filter context and the loaded beads, and passes it to `ListView` as `empty`, and shows it above `BoardView` when no bead matches.
- `BoardColumn.tsx`, shared by the Board and Focus views, caps its height, scrolls its list of cards, and is narrow when empty. Its list is `position: relative`, so the visually hidden text of its cards stays inside the scroll box.
- `ListRow.tsx` keeps a Type cell for every row, gives the title a floor of half the Title column where the row shows columns, and moves the strand, "Prep x/y" and labels to a second line.
- `useChoose.ts` gains `stopLinkClick`: a click on the title line stops only when it came from the link. `Link` takes `tabIndex={-1}`, used for the title links of rows and cards.

## Data Flow

- Empty view: `docs/specs/ui/diagrams/filter-bar-activity.md` (branch "Any bead matches?"), for the use case `docs/specs/ui/use-cases/narrow-the-beads-list.md` (flow 4a).
- Selection and tab order follow `docs/specs/ui/diagrams/select-and-open-activity.md`, unchanged.

## Error Handling

No new failure: the message only reads beads already loaded. With the milestones not loaded, All is in effect (REQ-UI-104), so the message has no milestone line.

## Testing

- `BeadsPage.test.tsx`: REQ-UI-024 scenarios, List and Board.
- `ListView.test.tsx`: REQ-UI-044 Type cell kept, REQ-UI-147 one tab stop per row and a click beside the title.
- `BeadCard.test.tsx`: REQ-UI-147 click on the title line and the link out of the tab order.
- Layout scenarios that jsdom cannot measure (REQ-UI-031 Long column, REQ-UI-044 Columns line up and Title before labels) are checked in the running app, `05-tests.md`.

## Open Technical Questions
