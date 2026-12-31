# Burndown section

Use case: track-project-burndown

How the Burndown section turns all dated milestones and epics of one project's `bd export` snapshot into a working-day project burndown, burn-rate forecast, and milestone forecast table (REQ-REPORTS-045 to REQ-REPORTS-050).

```mermaid
flowchart TD
  subgraph pm[PM]
    start((Start))
    open[Open Reports and select Burndown]
    pick[Pick a milestone in the scope picker]
    retry[Press Retry]
    inspect[Inspect a day tooltip or open a milestone row]
  end
  subgraph server[Server]
    valid{Project valid and visible?}
    reject[Answer 404]
    fresh{Answered in the last 60 seconds?}
    kept[Use the kept answer]
    read{Export readable?}
    failed[Answer 502]
    build[Compute daily scope, track-level burn, burn rate, forecast finish, and milestone rows]
  end
  subgraph page[Console page]
    request[Request the burndown report for the project]
    current{Project still selected?}
    drop[Drop the answer]
    ok{Answer ok?}
    error[Show the error with Retry]
    any{Project has dated milestones?}
    none[Show no-milestones state with gin milestone create]
    hasRate{Burned points and started?}
    noForecast[Show figures and table without forecast line or chart placeholder]
    show[Show figures, notes, burndown chart with forecast, and milestone table]
    highlight[Highlight selected milestone on chart and table]
    next{Next?}
    finish(((End)))
  end
  start --> open
  open --> request
  request --> valid
  valid -->|no| reject
  valid -->|yes| fresh
  fresh -->|yes| kept
  fresh -->|no| read
  read -->|2e no| failed
  read -->|2 yes| build
  kept --> current
  build --> current
  failed --> current
  reject --> current
  current -->|no| drop
  current -->|yes| ok
  drop --> finish
  ok -->|2e no| error
  ok -->|yes| any
  error --> retry
  retry --> request
  any -->|3a no| none
  any -->|3 yes| hasRate
  hasRate -->|2a no| noForecast
  hasRate -->|3 yes| show
  noForecast --> next
  show --> next
  next -->|1a pick milestone| pick
  pick --> highlight
  highlight --> next
  next -->|4 inspect or open| inspect
  inspect --> finish
  none --> finish
```
