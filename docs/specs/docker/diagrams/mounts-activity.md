# Container mounts

How the compose file mounts host folders into the container (REQ-DOCKER-003, REQ-DOCKER-004).

```mermaid
flowchart TD
  subgraph operator[Operator]
    start((Start))
    up[Run docker compose up]
  end
  subgraph compose[Compose]
    config[Mount the config file read-only at its host path]
    projects[Mount each project directory read-write at its host path]
    transcripts[Mount ~/.claude/projects read-only at its host path]
    nothing[Mount no other part of ~/.claude and no ~/.codex]
  end
  subgraph console[Console in the container]
    beads{bd list works in a project?}
    serve[Serve the projects and the cost view]
    fail[Report the failing project]
    done(((Running)))
  end
  start --> up
  up --> config
  config --> projects
  projects --> transcripts
  transcripts --> nothing
  nothing --> beads
  beads -->|yes| serve
  beads -->|no| fail
  serve --> done
  fail --> done
```
