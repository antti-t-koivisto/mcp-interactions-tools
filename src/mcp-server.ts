#!/usr/bin/env node
/**
 * MCP Server — Option Picker
 *
 * A standalone MCP server (spawned via STDIO by the VS Code extension) that
 * exposes an `askUserToPickOption` tool. The tool blocks until the user
 * confirms their selection in the inline MCP App UI.
 *
 * Architecture:
 *   1. `askUserToPickOption` is called by the model → handler creates a Promise
 *      and waits for it (the tool call stays "in flight").
 *   2. The MCP App iframe renders options inline in chat.
 *   3. User selects an option and clicks Confirm.
 *   4. The App calls `callServerTool("_submitSelection", ...)` back to the server.
 *   5. `_submitSelection` resolves the pending Promise.
 *   6. `askUserToPickOption` finally returns the user's choice to the model.
 *
 * Run directly:  node out/mcp-server.js
 * Or spawned by the extension via registerMcpServerDefinitionProvider.
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

// Injected at build time by esbuild — the pre-transformed MCP Apps browser SDK
declare const APP_SDK_BUNDLE: string;

// ─── Constants ───────────────────────────────────────────────────────────────

const RESOURCE_URI = 'ui://option-picker/view.html';
const RESOURCE_MIME_TYPE = 'text/html;profile=mcp-app';
const RESOURCE_URI_META_KEY = 'ui/resourceUri';

// ─── Pending selections (tool blocks until resolved) ─────────────────────────

const pendingSelections = new Map<
  string,
  { resolve: (result: { key: string; value: string }) => void }
>();

// ─── Tool Input Schema ────────────────────────────────────────────────────────

const PickOptionInputSchema = {
  question: z.string().describe('Human-readable question to display'),
  options: z
    .array(z.string())
    .min(2)
    .max(8)
    .describe('2-8 options for the user to pick from'),
  key: z
    .string()
    .describe('Short lowercase identifier for this choice (e.g. "language", "database")'),
  allowCustom: z
    .boolean()
    .optional()
    .default(true)
    .describe('Whether the user may type a custom value (default true)'),
};

// ─── MCP App HTML Builder ────────────────────────────────────────────────────

/**
 * Build the inline HTML for the option picker MCP App.
 * This HTML is served as a `ui://` resource and rendered in a sandboxed iframe.
 *
 * APP_SDK_BUNDLE is the pre-transformed browser SDK injected at build time by
 * esbuild (see esbuild.mjs). No runtime fs.readFileSync needed.
 */
function buildOptionPickerHtml(): string {
  // NOTE: The HTML is built via string concatenation (not a single template literal)
  // because APP_SDK_BUNDLE contains backticks that would break a template literal.
  const htmlBefore = `<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

    :root {
      --bg: var(--color-background-primary, #ffffff);
      --text: var(--color-text-primary, #1a1a1a);
      --text-secondary: var(--color-text-secondary, #6b7280);
      --border: var(--color-border-primary, #e5e7eb);
      --accent: var(--color-ring-primary, #3b82f6);
      --accent-hover: color-mix(in srgb, var(--accent) 85%, white);
      --font: var(--font-sans, system-ui, -apple-system, sans-serif);
      --radius: var(--border-radius-sm, 6px);
    }

    [data-theme="dark"] {
      --bg: var(--color-background-primary, #1e1e1e);
      --text: var(--color-text-primary, #e5e5e5);
      --text-secondary: var(--color-text-secondary, #9ca3af);
      --border: var(--color-border-primary, #374151);
    }

    body {
      font-family: var(--font);
      background: var(--bg);
      color: var(--text);
      padding: 12px 16px;
      line-height: 1.5;
    }

    .question {
      font-size: 14px;
      font-weight: 600;
      margin-bottom: 10px;
      color: var(--text);
    }

    .options {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .option-btn {
      display: flex;
      align-items: center;
      width: 100%;
      padding: 8px 12px;
      border: 1px solid var(--border);
      border-radius: var(--radius);
      background: var(--bg);
      color: var(--text);
      font-family: var(--font);
      font-size: 13px;
      cursor: pointer;
      transition: border-color 0.15s, background 0.15s;
      text-align: left;
    }

    .option-btn:hover {
      border-color: var(--accent);
      background: color-mix(in srgb, var(--accent) 8%, var(--bg));
    }

    .option-btn:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 1px;
    }

    .option-btn.selected {
      border-color: var(--accent);
      background: color-mix(in srgb, var(--accent) 12%, var(--bg));
      font-weight: 600;
    }

    .option-btn .check {
      width: 18px;
      height: 18px;
      border: 2px solid var(--border);
      border-radius: 50%;
      margin-right: 10px;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: border-color 0.15s, background 0.15s;
    }

    .option-btn.selected .check {
      border-color: var(--accent);
      background: var(--accent);
    }

    .option-btn.selected .check::after {
      content: '';
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: white;
    }

    .custom-input-row {
      display: none;
      gap: 6px;
      margin-top: 6px;
    }

    .custom-input-row.visible {
      display: flex;
    }

    .custom-input {
      flex: 1;
      padding: 8px 12px;
      border: 1px solid var(--border);
      border-radius: var(--radius);
      background: var(--bg);
      color: var(--text);
      font-family: var(--font);
      font-size: 13px;
    }

    .custom-input:focus {
      outline: 2px solid var(--accent);
      outline-offset: -1px;
      border-color: var(--accent);
    }

    .submit-btn {
      padding: 8px 16px;
      border: none;
      border-radius: var(--radius);
      background: var(--accent);
      color: white;
      font-family: var(--font);
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      transition: opacity 0.15s;
    }

    .submit-btn:hover { opacity: 0.9; }
    .submit-btn:disabled { opacity: 0.5; cursor: default; }

    .confirm-row {
      display: flex;
      margin-top: 10px;
    }

    .confirm-btn {
      padding: 8px 24px;
      border: none;
      border-radius: var(--radius);
      background: var(--accent);
      color: white;
      font-family: var(--font);
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      transition: opacity 0.15s;
    }

    .confirm-btn:disabled { opacity: 0.4; cursor: default; }
    .confirm-btn:hover:not(:disabled) { opacity: 0.9; }

    .status {
      margin-top: 8px;
      font-size: 12px;
      color: var(--text-secondary);
    }

    .hidden { display: none; }
  </style>
</head>
<body>
  <div id="root">
    <div class="question" id="question">Loading...</div>
    <div class="options" id="options"></div>
    <div class="custom-input-row" id="customRow">
      <input class="custom-input" id="customInput" type="text" placeholder="Type a custom value..." />
      <button class="submit-btn" id="customSubmit">Submit</button>
    </div>
    <div class="confirm-row" id="confirmRow">
      <button class="confirm-btn" id="confirmBtn" disabled>Confirm</button>
    </div>
    <div class="status" id="status"></div>
  </div>

  <script>
  // ── Inline the MCP Apps SDK (transformed to expose window globals) ───────
  `;

  const htmlAfter = `
  </script>

  <script>
  (async function() {
    // ── State ──────────────────────────────────────────────────────────────
    let selectedValue = null;
    let toolArgs = null;
    let app = null;

    const questionEl = document.getElementById('question');
    const optionsEl = document.getElementById('options');
    const customRow = document.getElementById('customRow');
    const customInput = document.getElementById('customInput');
    const customSubmit = document.getElementById('customSubmit');
    const confirmRow = document.getElementById('confirmRow');
    const confirmBtn = document.getElementById('confirmBtn');
    const statusEl = document.getElementById('status');
    let confirmed = false;

    // ── Render options ─────────────────────────────────────────────────────
    function render() {
      if (!toolArgs) return;
      const { question, options, allowCustom } = toolArgs;

      questionEl.textContent = question;
      optionsEl.innerHTML = '';

      options.forEach((opt) => {
        const btn = document.createElement('button');
        btn.className = 'option-btn' + (selectedValue === opt ? ' selected' : '');
        btn.innerHTML = '<span class="check"></span>' + escapeHtml(opt);
        btn.addEventListener('click', () => selectOption(opt));
        if (confirmed) btn.disabled = true;
        optionsEl.appendChild(btn);
      });

      if (allowCustom && !confirmed) {
        const otherBtn = document.createElement('button');
        otherBtn.className = 'option-btn' + (selectedValue === '__custom__' ? ' selected' : '');
        otherBtn.innerHTML = '<span class="check"></span>Other...';
        otherBtn.addEventListener('click', () => {
          selectedValue = '__custom__';
          render();
          customInput.focus();
        });
        optionsEl.appendChild(otherBtn);
        customRow.className = selectedValue === '__custom__' ? 'custom-input-row visible' : 'custom-input-row';
      } else {
        customRow.className = 'custom-input-row';
      }

      // Enable confirm button when something is selected but not yet confirmed
      if (!confirmed && selectedValue && (selectedValue !== '__custom__' || customInput.value.trim())) {
        confirmBtn.disabled = false;
      } else {
        confirmBtn.disabled = true;
      }
    }

    function escapeHtml(str) {
      const div = document.createElement('div');
      div.textContent = str;
      return div.innerHTML;
    }

    function selectOption(value) {
      if (confirmed) return;
      selectedValue = value;
      render();
    }

    // ── Confirm and send selection ─────────────────────────────────────────
    async function confirmSelection() {
      const value = selectedValue === '__custom__' ? customInput.value.trim() : selectedValue;
      if (!value || !toolArgs) return;

      confirmed = true;
      confirmBtn.disabled = true;
      confirmBtn.textContent = 'Confirmed';
      statusEl.textContent = 'Selection: ' + value;
      render();

      // Call the server-side _submitSelection tool to unblock the pending
      // askUserToPickOption handler. This is the key mechanism that makes
      // the tool "wait" for user input.
      if (app && app.callServerTool) {
        try {
          await app.callServerTool({
            name: '_submitSelection',
            arguments: {
              key: toolArgs.key,
              value: value,
            },
          });
        } catch (e) {
          console.error('Failed to submit selection via callServerTool:', e);
        }
      }
    }

    confirmBtn.addEventListener('click', confirmSelection);

    // Custom input handlers
    customSubmit.addEventListener('click', () => {
      const val = customInput.value.trim();
      if (val) confirmSelection();
    });

    customInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const val = customInput.value.trim();
        if (val) confirmSelection();
      }
    });

    customInput.addEventListener('input', () => render());

    // ── Connect to host via MCP Apps protocol ──────────────────────────────
    try {
      if (typeof App !== 'undefined' && typeof PostMessageTransport !== 'undefined') {
        app = new App(
          { name: 'OptionPicker', version: '0.9.0' },
          { tools: {} } // declare we may call server tools
        );

        // Handle tool input — this is how we receive the question and options
        app.ontoolinput = (params) => {
          toolArgs = params.arguments;
          render();
        };

        // Handle partial tool input for progressive rendering
        app.ontoolinputpartial = (params) => {
          if (params.arguments) {
            toolArgs = params.arguments;
            render();
          }
        };

        // Handle tool result (tool completed)
        app.ontoolresult = (params) => {
          if (params.isError) {
            statusEl.textContent = 'Error occurred.';
          }
        };

        // Handle theme changes
        app.onhostcontextchanged = (params) => {
          if (params.theme) {
            document.documentElement.setAttribute('data-theme', params.theme);
          }
          if (params.styles?.variables && typeof applyHostStyleVariables === 'function') {
            applyHostStyleVariables(params.styles.variables);
          }
        };

        await app.connect();

        // Apply initial theme from host context
        const ctx = app.getHostContext();
        if (ctx?.theme) {
          document.documentElement.setAttribute('data-theme', ctx.theme);
        }
        if (ctx?.styles?.variables && typeof applyHostStyleVariables === 'function') {
          applyHostStyleVariables(ctx.styles.variables);
        }
      } else {
        console.warn('MCP Apps SDK not available as globals, using postMessage fallback');
        setupPostMessageFallback();
      }
    } catch (err) {
      console.error('Failed to connect MCP App:', err);
      setupPostMessageFallback();
    }

    function setupPostMessageFallback() {
      window.addEventListener('message', (event) => {
        try {
          const msg = event.data;
          if (msg?.method === 'ui/notifications/tool-input' && msg?.params?.arguments) {
            toolArgs = msg.params.arguments;
            render();
          }
          if (msg?.method === 'ui/notifications/tool-input-partial' && msg?.params?.arguments) {
            toolArgs = msg.params.arguments;
            render();
          }
        } catch (e) {
          console.error('postMessage handler error:', e);
        }
      });
    }
  })();
  </script>
</body>
</html>`;

  return htmlBefore + APP_SDK_BUNDLE + htmlAfter;
}

// Pre-build the HTML at startup
const optionPickerHtml = buildOptionPickerHtml();

// ─── Server Setup ─────────────────────────────────────────────────────────────

const server = new McpServer(
  {
    name: 'option-picker',
    version: '0.9.0',
  },
  {
    capabilities: {
      tools: {},
      resources: {},
    },
  }
);

// ─── Register the UI Resource ────────────────────────────────────────────────

server.resource(
  'Option Picker View',
  RESOURCE_URI,
  { mimeType: RESOURCE_MIME_TYPE },
  async () => ({
    contents: [
      {
        uri: RESOURCE_URI,
        mimeType: RESOURCE_MIME_TYPE,
        text: optionPickerHtml,
      },
    ],
  })
);

// ─── _submitSelection (app-only tool: resolves the pending picker) ───────────

server.registerTool(
  '_submitSelection',
  {
    title: 'Submit Selection',
    description: 'Internal: called by the App UI to submit the user selection.',
    inputSchema: {
      key: z.string(),
      value: z.string(),
    },
    _meta: {
      ui: {
        resourceUri: RESOURCE_URI,
        visibility: ['app'], // only the App iframe can call this, not the model
      },
      [RESOURCE_URI_META_KEY]: RESOURCE_URI,
    },
  },
  async (args) => {
    const { key, value } = args;
    const pending = pendingSelections.get(key);
    if (pending) {
      pending.resolve({ key, value });
      pendingSelections.delete(key);
    }
    return {
      content: [{ type: 'text' as const, text: JSON.stringify({ status: 'ok' }) }],
    };
  }
);

// ─── askUserToPickOption Tool ─────────────────────────────────────────────────

server.registerTool(
  'askUserToPickOption',
  {
    title: 'Ask User to Pick Option',
    description:
      'Present a multiple-choice question to the user. ' +
      'Call this when you need the user to choose between specific alternatives. ' +
      'Provide a question, a list of 2-8 options, and a unique key identifier for this choice. ' +
      'Do NOT also list the options as plain text — the tool renders them interactively. ' +
      'This tool blocks until the user confirms their choice.',
    inputSchema: PickOptionInputSchema,
    _meta: {
      ui: {
        resourceUri: RESOURCE_URI,
      },
      [RESOURCE_URI_META_KEY]: RESOURCE_URI,
    },
  },
  async (args, _extra) => {
    const { question, options, key, allowCustom } = args;

    // Create a Promise that blocks until the App calls _submitSelection
    const selectionPromise = new Promise<{ key: string; value: string }>(
      (resolve) => {
        pendingSelections.set(key, { resolve });
      }
    );

    // Wait for the user to confirm (this keeps the tool call "in flight")
    const selection = await selectionPromise;

    // Now return the actual user choice to the model
    return {
      content: [
        {
          type: 'text' as const,
          text: JSON.stringify({
            status: 'selected',
            key: selection.key,
            value: selection.value,
            question,
            options,
            allowCustom,
          }),
        },
      ],
    };
  }
);

// ─── Start ────────────────────────────────────────────────────────────────────

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('Option Picker MCP server running on stdio (v0.9.0, blocking App tool)');
}

main().catch((err) => {
  console.error('Fatal error starting MCP server:', err);
  process.exit(1);
});
