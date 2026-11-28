# TC-DOCKER-007: Transcripts are mounted read-only

- **REQ:** REQ-DOCKER-004@c89c40d6
- **Priority:** high

**Preconditions:**
- The compose stack was started from the compose file on a host where `~/.claude/projects` exists

**Steps:**
1. Run `scripts/docker-smoke.sh` (its REQ-DOCKER-004 checks run `test -d "$HOME/.claude/projects"` and `touch "$HOME/.claude/projects/.gin-console-smoke"` in the container)

**Expected:**
- `test -d "$HOME/.claude/projects"` exits zero
- `touch "$HOME/.claude/projects/.gin-console-smoke"` exits non-zero, so the script does not report "the transcript folder is writable"
- The script ends with `docker smoke: ok`
