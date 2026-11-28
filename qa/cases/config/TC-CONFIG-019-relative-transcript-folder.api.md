# TC-CONFIG-019: Relative transcript folder

- **REQ:** REQ-CONFIG-011@b0e1841f
- **Priority:** medium

**Preconditions:**
- A config with `claude: {projects_dir: transcripts}`

**Steps:**
1. Start the console with that config

**Expected:**
- The console exits with a non-zero status
- The message names `claude.projects_dir`
