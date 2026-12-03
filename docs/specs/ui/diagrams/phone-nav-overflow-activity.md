# Phone navigation overflow

Use case: navigate-on-phone

How a phone user (<768px) navigates directly to a primary destination or opens the More overflow popover to reach Requirements, Tests, or Reports.

```mermaid
flowchart TD
  subgraph user[Console user]
    start((Start))
    tap[Tap bottom nav item]
    pick{Choose in More menu?}
    selectFolded[Tap folded destination]
    dismiss[Press Escape or tap outside]
  end
  subgraph system[Console frontend]
    isMore{Tapped More?}
    goPrimary[Navigate and mark primary link active]
    openMenu[Open anchored More popover]
    closeGo[Close menu, navigate, highlight More]
    closeStay[Close menu and stay on page]
    done(((End)))
  end
  start --> tap
  tap --> isMore
  isMore -->|2a primary item| goPrimary
  isMore -->|2 More button| openMenu
  openMenu --> pick
  pick -->|4 select destination| selectFolded
  pick -->|4a dismiss| dismiss
  selectFolded --> closeGo
  dismiss --> closeStay
  goPrimary --> done
  closeGo --> done
  closeStay --> done
```
