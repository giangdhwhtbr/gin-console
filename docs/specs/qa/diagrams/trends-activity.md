# Test trends

Use case: review-test-trends

How the console reads the run history of a project, scopes it by window, capability, and milestone, and shows headline KPIs, daily pass rate and run volume, flaky cases, and time to fix (REQ-QA-014 to REQ-QA-022).

```mermaid
flowchart TD
  subgraph qa[QA]
    start((Start))
    open[Open the Trends tab]
    pick[Pick a window, capability, or milestone]
    caseLink[Open a flaky or failing case]
  end
  subgraph server[Server]
    valid{days and tz valid?}
    bad[Answer 422]
    export{gin-qa runs export read?}
    trace{Trace and Beads readable?}
    scope[Scope runs by window, capability, and optional milestone]
    degrade[Mark trace_unavailable true; empty scope if milestone set]
    compute[Compute summary KPIs, daily volume, pass rate, flaky, time to fix, still failing]
  end
  subgraph page[Console page]
    why[Show why: missing, too old, or error with Try again]
    any{Any passed or failed run?}
    empty[Show No test runs in the last n days]
    show[Show KPI strip, pass-rate and volume charts, flaky and time-to-fix cards]
    note[Note unreadable lines or unavailable traceability when present]
    casePage[Show case page with breadcrumb back to Trends]
    finish(((End)))
  end
  start --> open
  open --> valid
  valid -->|no| bad
  valid -->|yes| export
  export -->|2a no| why
  export -->|2 yes| trace
  trace -->|yes| scope
  trace -->|2c no| degrade
  scope --> compute
  degrade --> compute
  compute --> any
  any -->|2b no| empty
  any -->|yes| show
  show --> note
  note --> pick
  pick --> valid
  note --> caseLink
  caseLink --> casePage
  casePage --> finish
  bad --> finish
  why --> finish
  empty --> finish
```
