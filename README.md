# Copilot Interaction Tools

A VS Code extension that bundles an MCP server for presenting interactive choices to users during AI agent sessions. Options render as an inline picker directly in Copilot Chat.

**Status: Experimental / Proof of concept. Use at your own risk.**

## What it does

When installed, this extension registers an MCP server that exposes a single tool: `askUserToPickOption`. Any agent running in VS Code's Copilot agent mode can call this tool to present a multiple-choice question to the user — rendered as interactive buttons inline in chat via MCP Apps.

## Prerequisites

- **VS Code 1.109+** (January 2026 release or newer)
- **GitHub Copilot** extension installed and signed in
- **MCP Apps enabled** in VS Code settings (see below)

## Install

### Option A: Local MCP server (recommended)

No extension needed. Add the server to any project via `.vscode/mcp.json`:

1. Build the server:
   ```bash
   git clone https://github.com/AnttiKowormo/copilot-interaction-tools.git
   cd copilot-interaction-tools
   npm install
   npm run compile
   ```

2. Add `.vscode/mcp.json` to your project (or copy from this repo):
   ```json
   {
     "servers": {
       "option-picker": {
         "type": "stdio",
         "command": "node",
         "args": ["/absolute/path/to/copilot-interaction-tools/out/mcp-server.js"]
       }
     }
   }
   ```

3. Enable MCP Apps in your VS Code settings (`settings.json`):
   ```json
   {
     "chat.mcp.apps.enabled": true
   }
   ```

4. **Fully restart VS Code** (quit and reopen).

### Option B: VS Code extension (VSIX)

Installs globally — works in every workspace without per-project config:

```bash
git clone https://github.com/AnttiKowormo/copilot-interaction-tools.git
cd copilot-interaction-tools
npm install
npm run compile
npx @vscode/vsce package
code --install-extension copilot-option-picker-*.vsix --force
```

Then **fully restart VS Code**. You still need `chat.mcp.apps.enabled: true` in settings.

## Configuration

### Workspace instructions (recommended)

To encourage Copilot agents to use the tool naturally (instead of listing options as plain text), add a `.github/copilot-instructions.md` to your workspace:

```markdown
When you need the user to choose between specific alternatives, use the
askUserToPickOption tool instead of listing options as plain text.
```

## Usage

1. Open Copilot Chat and switch to **Agent mode**
2. The `askUserToPickOption` tool should appear in the tools list under "Option Picker (MCP Server)"
3. Ask something that involves a choice — the agent will call the tool and an inline picker appears in chat
4. Select an option and click **Confirm**

### Example prompts

Prompts that explicitly request the tool:
```
Ask me to pick a programming language using the askUserToPickOption tool
with options: TypeScript, Python, Rust, Go
```

Prompts where the agent should naturally reach for the tool:
```
Help me set up a new backend API project in this folder.
```
```
I want to refactor my authentication system. What approach should we take?
```

## Tool schema

```
askUserToPickOption({
  question: string,       // "What language?"
  options: string[],      // ["JavaScript", "Python", "Rust"]  (2-8 items)
  key: string,            // "language"
  allowCustom?: boolean   // default true
})
```

## How it works

The extension uses **MCP Apps** to render an interactive HTML picker inline in Copilot Chat. The tool **blocks** until the user confirms their selection:

1. Model calls `askUserToPickOption` — the handler creates a Promise and **waits** (the tool call stays in flight)
2. VS Code fetches the HTML resource (`ui://`) and renders it in a sandboxed iframe
3. The HTML app connects via the MCP Apps SDK and receives tool arguments via `ontoolinput`
4. User selects an option and clicks **Confirm**
5. The app calls `callServerTool("_submitSelection", ...)` back to the server
6. `_submitSelection` resolves the pending Promise, and `askUserToPickOption` returns the user's choice
7. The model receives the selection and continues

## Project structure

```
src/
  extension.ts     # VS Code extension entry — registers MCP server provider
  mcp-server.ts    # MCP server with blocking App tool + inline HTML UI
.vscode/
  mcp.json         # Local MCP server definition (Option A)
  settings.json    # Enables MCP Apps rendering
.github/
  copilot-instructions.md  # Nudges agents to use the picker
esbuild.mjs        # Build script — bundles both entry points, inlines SDK
package.json       # Extension manifest with mcpServerDefinitionProviders
```

## License

MIT. See [LICENSE](LICENSE).
