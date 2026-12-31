# Requirements matrix

How a BA finds a requirement, inspects it in the sticky side panel with snapshot enrichment, and returns via breadcrumbs (REQ-REQUIREMENTS-001, REQ-REQUIREMENTS-013 to REQ-REQUIREMENTS-015, REQ-REQUIREMENTS-020, REQ-REQUIREMENTS-021).

Use case: trace-a-requirement

```mermaid
flowchart TD
  subgraph ba[BA]
    start((Start))
    open[Open Matrix or jump to ?req=]
    filter[Filter by KPI, milestone, assignee, or text]
    pick[Select a requirement]
    back[Use top breadcrumb]
  end
  subgraph console[Console]
    trace{Trace answers?}
    error[Show the error and its fix]
    any{Any requirement?}
    empty[Say why the list is empty]
    snap{Beads snapshot readable?}
    enrich[Attach milestones and assignees]
    degrade[Set snapshot_unavailable true]
    table[Show KPI strip and collapsible capability cards]
    match{Any match?}
    none[Say No requirements match]
    details{Scenarios load?}
    full[Show sticky panel with breadcrumb, badges, scenarios, beads, cases]
    part[Show scenarios error with breadcrumb and rest]
    done(((End)))
  end
  start --> open
  open --> trace
  trace -->|2e failed| error
  trace -->|2 answered| any
  any -->|2a none| empty
  any -->|2 some| snap
  snap -->|yes| enrich
  snap -->|2b no| degrade
  enrich --> table
  degrade --> table
  table --> filter
  filter --> match
  match -->|4a none| none
  none --> filter
  match -->|4 some| pick
  pick --> details
  details -->|6e failed| part
  details -->|6 loaded| full
  full --> back
  part --> back
  back --> done
  error --> done
  empty --> done
```
