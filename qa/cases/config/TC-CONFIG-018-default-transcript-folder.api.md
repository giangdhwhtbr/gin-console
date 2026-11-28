# TC-CONFIG-018: Default transcript folder

- **REQ:** REQ-CONFIG-011@b0e1841f
- **Priority:** medium

**Preconditions:**
- A config without a `claude` section

**Steps:**
1. Load the config
2. Request the cost of an epic

**Expected:**
- `claude.projects_dir` is `~/.claude/projects` of the console user
- Transcripts are looked up under it
