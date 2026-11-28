# Console reads the transcripts of bound sessions

Date: 2026-11-28
Status: accepted

## Context

Sessions and Quota were retired on 2026-11-21 (epic gin-console-rm-retire-sessions-quota): since then the console reads nothing under `~/.claude`, and the Docker image mounts no login directory. The gin-workflow roadmap now gates its phases on tokens per epic and stage, and gin-workflow ties each Claude Code session to the workflow it worked on (`session.bound`, epic gin-workflow-cost-binding); the cost of a session is only in its transcript. gin-workflow decided that reading transcripts and showing cost belong to the console (2026-11-26).

## Decision

- The console reads Claude Code transcripts again, only those of the sessions `gin state --format json --workflow-id <epic>` lists for the epic being viewed, under `claude.projects_dir` (default `~/.claude/projects`). It opens a session's main transcript and its `subagents/` files, nothing else, and never writes there.
- A session id is used in a path only when it matches `[A-Za-z0-9_.-]{1,128}`.
- The console shows tokens, never prices, and no Sessions page or quota comes back.
- Docker mounts `~/.claude/projects` read-only and no other part of `~/.claude` (no credentials, no settings).
- The console reads `.agent-workflow/runtime/` only through `gin state`.

## Consequences

- Transcripts hold the prompts and answers of every bound session; anyone who can open the console can read their token counts, never their text, which the console does not return.
- Bindings and transcripts are local to a machine, so a team's cost is per member; the page says so.
- The transcript format belongs to Claude Code and changes without notice; the reader keeps only the few keys it uses and names unreadable lines in `problems`.
- Supersedes the part of the retirement of Sessions and Quota that kept `~/.claude` out of the console and its image.
