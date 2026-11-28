# Transcript folder

How the console reads `claude.projects_dir` at startup (REQ-CONFIG-011).

```mermaid
flowchart TD
  subgraph operator[Operator]
    start((Start))
    run[Start the console]
  end
  subgraph system[Console]
    given{claude.projects_dir given?}
    default[Use ~/.claude/projects of the console user]
    absolute{An absolute path?}
    use[Use the given folder for the cost view]
    refuse[Exit non-zero naming claude.projects_dir]
    done(((Started)))
    stopped(((Stopped)))
  end
  start --> run
  run --> given
  given -->|no| default
  given -->|yes| absolute
  absolute -->|no| refuse
  absolute -->|yes| use
  default --> done
  use --> done
  refuse --> stopped
```
