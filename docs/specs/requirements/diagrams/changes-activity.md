# Changes

How a BA filters changes with snapshot metadata, reads a change's documents, and returns via breadcrumbs (REQ-REQUIREMENTS-007, REQ-REQUIREMENTS-008, REQ-REQUIREMENTS-016, REQ-REQUIREMENTS-017, REQ-REQUIREMENTS-020, REQ-REQUIREMENTS-021).

Use case: read-a-change

```mermaid
flowchart TD
  subgraph ba[BA]
    start((Start))
    open[Open the Changes section]
    pick[Filter or open a change]
    tab[Choose a tab or return via breadcrumb]
  end
  subgraph console[Console]
    any{Any change?}
    empty[Say there are no changes]
    trace{Trace answers?}
    plain[List changes with sign-off Unknown and error]
    snap{Beads snapshot readable?}
    list[List Open and Archived cards with badges, milestone, assignee]
    degrade[List cards with snapshot_unavailable notice]
    found{Change found?}
    missing[Say it was not found]
    page[Show top breadcrumb, metadata card, and document tabs]
    text[Show rendered Markdown or return]
    done(((End)))
  end
  start --> open
  open --> any
  any -->|2a none| empty
  any -->|2 some| trace
  trace -->|2e failed| plain
  trace -->|2 answered| snap
  snap -->|yes| list
  snap -->|2b no| degrade
  plain --> pick
  list --> pick
  degrade --> pick
  pick --> found
  found -->|4e no| missing
  found -->|4 yes| page
  page --> tab
  tab --> text
  empty --> done
  missing --> done
  text --> done
```
