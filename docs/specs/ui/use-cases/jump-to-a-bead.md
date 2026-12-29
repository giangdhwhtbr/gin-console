# Jump to a bead

Actor: Developer
Trigger: The developer wants to open a bead, bug, milestone, requirement, test case, change, or mockup by ID, title, assignee, or capability.
Requirements: REQ-UI-154

## Goal

Open the canonical page of any object in the current project—or across all configured projects—in a few keystrokes.

## Preconditions

- The developer has signed in with an email.

## Main flow
1. The developer clicks the top search bar (or the mobile "Search" button) or presses Ctrl+K or Cmd+K on any page.
2. The system opens the "Search" spotlight dialog with the "Search objects" field focused, scoped to the current project by default, and progressively loads that project's objects on the first opening.
3. The developer types one or more tokens (ID, title, assignee, or capability), optionally picks a type filter chip (`All`, `Beads`, `Bugs`, `Milestones`, `REQs`, `Tests`, `Changes`, `Mockups`), or switches scope to "All projects".
4. The system lists up to 25 matching objects ranked by exact ID, ID prefix, open/active before closed/removed/archived, primary match before metadata match, current project before other projects, and natural ID order (showing a project badge in "All projects" scope).
5. The developer presses Enter on a result, or clicks it.
6. The system closes the dialog, updates the active project when crossing projects, and opens the object's canonical page.

## Alternative flows
### 1a. The project's objects were loaded by an earlier opening
1. The system opens the dialog without reloading until "Refresh data" is clicked.
2. Resume at step 3.

### 3a. The text is empty with `All` selected
1. The system lists no objects and says "Type an ID, title, assignee, or capability — or pick a category above to browse".
2. Resume at step 3.

### 3b. The text is empty and a category chip is selected
1. The system lists up to 25 items of that category (open/active first, then closed/removed/archived).
2. Resume at step 5.

### 3c. The developer switches to "All projects"
1. The system lazily loads any remaining configured projects with bounded concurrency and includes their objects with project badges.
2. Resume at step 4.

### 4a. No object matches
1. The system says "No matches found" (and offers a "Search all projects" button when scoped to a single project and multiple projects exist).
2. Resume at step 3.

## Exception flows
### 2e. The beads of a project (or the project list) cannot be loaded
1. The system says "Could not load <project>" (or "Could not load projects") while keeping healthy projects and sources usable; optional sources (`requirements`, `changes`, `mockups`, `qa/cases`) degrade silently.
2. Resume at step 3.

## Business rules
- Order of the results and canonical routes: REQ-UI-154.

## Postconditions

- The dialog is closed and, unless the developer pressed Escape, the selected object's canonical page is shown.
