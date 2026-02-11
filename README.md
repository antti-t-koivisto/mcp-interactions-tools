# Copilot Interaction Tools

An MCP server that gives AI agents rich interactive UI widgets -- option pickers, confirmation dialogs, forms, ratings, notifications, drag-and-drop ranking, and data tables -- rendered inline in VS Code Copilot Chat via MCP Apps.

Author: antti.koivisto@siili.com, Siili Solutions.

**Status: Experimental / Proof of concept. Use at your own risk.**

## Screenshots

| Option picker (single select) | Option picker (multi select) |
|---|---|
| ![Single select option picker showing logging level choices](screenshots/single-select.png) | ![Multi select table with npm packages to choose for update](screenshots/multi-select.png) |

| Form input | Drag-and-drop ranking |
|---|---|
| ![Structured form collecting API endpoint configuration](screenshots/submit-details.png) | ![Draggable priority list of improvement items](screenshots/priority-list.png) |

| Table review with sorting |
|---|
| ![Sortable data table showing project dependencies](screenshots/sortable-list.png) |

## Prerequisites

- **VS Code 1.109+** (January 2026 release or newer)
- **GitHub Copilot** extension installed and signed in
- **MCP Apps enabled** in VS Code settings (see setup below)

## Quick Start

### Option A: Git clone (recommended for colleagues)

Clone and build once on your machine, then point any project at the built server.

```bash
git clone https://github.com/AnttiKowormo/copilot-interaction-tools.git
cd copilot-interaction-tools
npm install      # also runs the build via `prepare` script
```

Then in **any project** you want the tools available, create `.vscode/mcp.json`:

```json
{
  "servers": {
    "interaction-tools": {
      "type": "stdio",
      "command": "node",
      "args": ["/absolute/path/to/copilot-interaction-tools/out/mcp-server.js"]
    }
  }
}
```

Replace `/absolute/path/to/` with the actual path where you cloned the repo.

### Option B: npx (zero-install, if published to npm)

If the package is published to npm, colleagues can skip the clone entirely:

```json
{
  "servers": {
    "interaction-tools": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "copilot-interaction-tools"]
    }
  }
}
```

### Option C: Global install (available everywhere)

To make the tools available in every project without per-project config, add the server to your **user-level** VS Code settings.

1. Open the command palette (`Ctrl+Shift+P`) and select **Preferences: Open User Settings (JSON)**
2. Add:
   ```json
   {
     "mcp": {
       "servers": {
         "interaction-tools": {
           "type": "stdio",
           "command": "node",
           "args": ["/absolute/path/to/copilot-interaction-tools/out/mcp-server.js"]
         }
       }
     }
   }
   ```

### Enable MCP Apps

Regardless of which option you chose, enable MCP Apps rendering in your VS Code settings (`settings.json`):

```json
{
  "chat.mcp.apps.enabled": true
}
```

Then **fully restart VS Code** (quit and reopen).

## Getting the Agent to Use the Tools

The tools are designed to be picked up automatically by the Copilot agent, but you can significantly improve how often they get triggered.

### Add workspace instructions (strongly recommended)

Copy `.github/copilot-instructions.md` from this repo into your project. This file tells the agent **when** and **how** to use each tool, and dramatically increases tool usage.

```bash
mkdir -p .github
cp /path/to/copilot-interaction-tools/.github/copilot-instructions.md .github/
```

### Prompting tips

The agent is more likely to use the tools when your prompts are **ambiguous or open-ended** -- giving it a reason to ask for your input rather than just proceeding.

**Good prompts** (trigger tool usage):

| Prompt | Expected tool |
|--------|--------------|
| "Refactor this function" | `askUserToPickOption` -- picks the refactoring approach |
| "Set up an API endpoint" | `askUserForInput` -- collects endpoint name, method, path |
| "Review these dependencies for updates" | `askUserToReviewTable` -- shows deps as a sortable table |
| "Help me prioritize these tasks" | `askUserToRank` -- drag-and-drop ordering |
| "Delete the old migration files" | `askUserToConfirm` -- severity=danger confirmation |
| "How did I do on this code review?" | `askUserForRating` -- star rating with comment |

**Less effective prompts** (agent may just proceed without tools):

| Prompt | Why it doesn't trigger tools |
|--------|-----|
| "Rename `foo` to `bar`" | Too specific -- no decision needed |
| "Use Express for the API" | Already decided -- nothing to ask about |
| "Fix the typo on line 42" | Single clear action -- no ambiguity |

**Power user tip:** You can explicitly ask for tool usage: *"Ask me which approach to use"* or *"Show me the options before proceeding"*.

## Tools

### askUserToPickOption

Present a multiple-choice question. Supports single select (radio buttons) and multi select (checkboxes).

```
askUserToPickOption({
  question: string,       // "What language?"
  options: string[],      // ["JavaScript", "Python", "Rust"]  (2-8 items)
  key: string,            // "language"
  allowCustom?: boolean,  // default true -- show "Other..." for custom input
  multiSelect?: boolean   // default false -- allow picking multiple options
})
```

### askUserToConfirm

Approve/reject confirmation dialog with severity levels.

```
askUserToConfirm({
  key: string,                          // "confirm-delete"
  title: string,                        // "Delete 3 files?"
  message: string,                      // "This will permanently remove..."
  details?: string,                     // Additional context (collapsible)
  severity?: "info"|"warning"|"danger", // default "info"
  confirmLabel?: string,                // default "Approve"
  cancelLabel?: string                  // default "Reject"
})
// Returns: { approved: boolean }
```

### askUserForInput

Collect structured input via a form with multiple field types and validation.

```
askUserForInput({
  key: string,            // "project-config"
  title: string,          // "Project Configuration"
  fields: [{
    name: string,         // "projectName"
    label: string,        // "Project Name"
    type?: "text"|"textarea"|"number"|"email"|"select"|"checkbox",
    placeholder?: string,
    defaultValue?: string|number|boolean,
    required?: boolean,
    options?: string[],   // for select type
    pattern?: string,     // regex validation
    min?: number,         // for number type
    max?: number
  }]                      // 1-12 fields
})
// Returns: { values: { fieldName: value, ... } }
```

### askUserForRating

Star ratings (1-5) or numeric ratings (1-10) with optional categories and comments.

```
askUserForRating({
  key: string,                      // "code-review-rating"
  title: string,                    // "How was this refactoring?"
  ratingType?: "stars"|"numeric",   // default "stars"
  categories?: string[],            // ["Quality", "Speed", "UX"]
  showComment?: boolean,            // default true
  commentPlaceholder?: string
})
// Returns: { rating: number|{category: number}, comment?: string }
```

### showNotification

Display a status message, progress update, or alert. Non-blocking by default; blocks until clicked when `actionLabel` is provided.

```
showNotification({
  key: string,                                        // "build-status"
  title: string,                                      // "Build Succeeded"
  message?: string,                                   // "All 42 tests passed"
  type?: "success"|"error"|"warning"|"info"|"progress", // default "info"
  progress?: number,                                  // 0-100 for progress type
  actionLabel?: string                                // if set, blocks until clicked
})
// Returns: { status: "displayed"|"action_clicked" }
```

### askUserToRank

Drag-and-drop priority ordering of items.

```
askUserToRank({
  key: string,          // "feature-priority"
  title: string,        // "Rank these features by priority"
  items: string[]       // 2-20 items to arrange
})
// Returns: { ranking: string[] }  (items in user's chosen order)
```

### askUserToReviewTable

Sortable, selectable, editable data table.

```
askUserToReviewTable({
  key: string,            // "dependency-review"
  title: string,          // "Review Dependencies"
  columns: [{
    key: string,          // "name"
    label: string,        // "Package"
    editable?: boolean,   // allow inline editing
    sortable?: boolean    // allow column sorting (default true)
  }],                     // 1-10 columns
  rows: [{ name: "express", version: "4.18" }],  // 1-100 rows
  selectable?: "none"|"single"|"multi"            // default "none"
})
// Returns: { selectedRows: number[], data: object[] }
```

## How It Works

The server uses **MCP Apps** to render interactive HTML UIs inline in Copilot Chat. Each tool **blocks** until the user responds:

1. The model calls a tool (e.g. `askUserToConfirm`) -- the handler creates a Promise and **waits**
2. VS Code fetches the HTML resource (`ui://`) and renders it in a sandboxed iframe
3. The HTML app connects via the MCP Apps SDK and receives tool arguments via `ontoolinput`
4. The user interacts with the UI and clicks Confirm/Submit
5. The app calls `callServerTool("_submit*", ...)` back to the server
6. The `_submit*` tool resolves the pending Promise, and the original tool returns the user's response
7. The model receives the result and continues

## Project Structure

```
src/
  mcp-server.ts              # Slim orchestrator -- imports and registers all tools
  shared/
    types.ts                  # AppToolDefinition interface
    pending-store.ts          # Generic Promise store for blocking tools
    html-builder.ts           # Shared HTML template (CSS, SDK init, theme, submit)
    register-tool.ts          # Helper to register resource + submit + main tool
  apps/
    option-picker/            # askUserToPickOption
    confirmation/             # askUserToConfirm
    form-input/               # askUserForInput
    rating/                   # askUserForRating
    notification/             # showNotification
    ranking/                  # askUserToRank
    table-review/             # askUserToReviewTable
screenshots/                  # UI screenshots for documentation
.vscode/
  mcp.json                    # Local MCP server definition
  settings.json               # Enables MCP Apps rendering
.github/
  copilot-instructions.md     # Nudges agents to use the tools
esbuild.mjs                   # Build script -- bundles server, inlines SDK
test-tools.mjs                # Automated test suite (11 tests)
package.json
```

## Testing

```bash
npm run compile && npm test
```

Runs 11 automated tests that spawn the server, call each tool with realistic arguments, and verify the blocking/submit/result cycle.

## License

MIT. See [LICENSE](LICENSE).
