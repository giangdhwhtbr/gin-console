# Cases and latest run

Use case: review-test-results

How the console lists the cases of a project with milestone/bead/assignee traceability, filters them, shows one case with a context-aware breadcrumb and its latest e2e run screenshots (REQ-QA-001 to REQ-QA-006, REQ-QA-010, REQ-QA-011, REQ-QA-013, REQ-QA-020, REQ-QA-021).

```mermaid
flowchart TD
  subgraph qa[QA]
    start((Start))
    tests[Open Tests]
    filter[Filter by KPI, breakdown, milestone, assignee, or text]
    open[Open a case]
    thumb[Open a thumbnail or return via breadcrumb]
  end
  subgraph server[Server]
    export{gin-qa export read?}
    trace{Trace and Beads readable?}
    enrich[Join milestones, epics, beads, assignees and by_milestone counts]
    degrade[Set empty traceability and trace_unavailable true]
    hasCases{Any case?}
    run{Run named, inside the project, result.json readable?}
    steps[Read the steps; mark screenshots that are available images]
    reason[latest_run null with its reason]
    shot{Screenshot still an available image?}
    bytes[Answer the bytes with nosniff and CSP]
    nf[Answer 404]
  end
  subgraph page[Console page]
    why[Show why: missing, too old, or error with Try again]
    empty[Show No test cases yet]
    table[Show KPI strip, collapsible breakdown, and cases table]
    filtered[Filter the table, sync URL, remember Tests origin]
    detail[Show top breadcrumb, header badges, traceability card, and spec]
    runView[Show latest run badges and step thumbnails]
    noRun[Show the reason instead of the run]
    box[Show the screenshot large]
    finish(((End)))
  end
  start --> tests
  tests --> export
  export -->|2a no| why
  export -->|2 yes| trace
  trace -->|yes| enrich
  trace -->|2c no| degrade
  enrich --> hasCases
  degrade --> hasCases
  hasCases -->|2b no| empty
  hasCases -->|yes| table
  table --> filter
  filter --> filtered
  filtered --> open
  open --> detail
  detail --> run
  run -->|6 yes| steps
  run -->|6a no| reason
  steps --> runView
  reason --> noRun
  runView --> thumb
  thumb --> shot
  shot -->|7 yes| bytes
  shot -->|7e no| nf
  bytes --> box
  box --> finish
  nf --> finish
  noRun --> finish
  why --> finish
  empty --> finish
```
