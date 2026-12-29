# Jump palette

How the top search bar or Ctrl+K / Cmd+K finds objects in the current project or across all projects (REQ-UI-154).

Use case: jump-to-a-bead

```mermaid
flowchart TD
  subgraph user[Developer]
    start((Start))
    key["Click Search bar or press Ctrl+K / Cmd+K"]
    type["Type query, pick category chip, or toggle All projects"]
    pick["Press Enter on a result or click it"]
    escape["Press Escape"]
  end
  subgraph console[Console]
    cached{"Active scope projects already cached?"}
    load["Progressively load project objects (lazy batch for All projects)"]
    part["Show Could not load project alert; optional sources degrade silently"]
    open["Show Search dialog with Search objects input focused"]
    text{"Query typed or category chip picked?"}
    hint["Show empty-query hint"]
    find{"Any object matches?"}
    none["Show No matches found (with Search all projects in single-project scope)"]
    list["List up to 25 objects ranked per REQ-UI-154"]
    go["Update active project if needed and open canonical page"]
    done(((End)))
  end
  start --> key
  key --> cached
  cached -->|1a yes| open
  cached -->|1 no| load
  load -->|2 loaded| open
  load -->|2e beads failed| part
  part --> open
  open --> text
  text -->|3a empty + All| hint
  hint --> type
  text -->|3 query or chip| type
  type --> find
  find -->|4a none| none
  none --> type
  find -->|4 some| list
  list --> pick
  list --> escape
  escape --> done
  pick --> go
  go --> done
```
