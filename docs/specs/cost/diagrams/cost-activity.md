# Epic cost

Use case: review-epic-cost

How the console finds the sessions bound to an epic, reads only their transcripts, and shows the tokens per stage and per subagent (REQ-COST-001 to REQ-COST-008).

```mermaid
flowchart TD
  subgraph maintainer[Maintainer]
    start((Start))
    open[Open the Cost tab of an epic]
    retry[Choose Try again]
  end
  subgraph server[Server]
    epic{Project visible and bead an epic?}
    notFound[Answer 404]
    state{gin state read?}
    fail[Answer 502]
    bound{Any bound session?}
    read[Read the bound transcripts only]
    attribute[Give each request a stage and an epic; subagents follow their spawning request]
    sum[Sum tokens, medians, share and reopened]
  end
  subgraph page[Console page]
    error[Show the error with Try again]
    none[Show No sessions bound to this epic on this machine]
    show[Show the summary, the stage table and the subagent table]
    notes[Note missing sessions, unassigned tokens and problems]
    finish(((End)))
  end
  start --> open
  open --> epic
  epic -->|no| notFound
  epic -->|yes| state
  state -->|2e no| fail
  state -->|yes| bound
  bound -->|2a no| none
  bound -->|2 yes| read
  read --> attribute
  attribute --> sum
  sum --> show
  show --> notes
  notes --> finish
  fail --> error
  error --> retry
  retry --> epic
  notFound --> finish
  none --> finish
```
