/**
 * Shared HTML template builder for MCP App tools.
 *
 * Produces a self-contained HTML string with:
 *  - CSS reset and shared theme variables
 *  - The MCP Apps browser SDK (injected at build time)
 *  - Shared App initialization, theme handling, and submit helper
 *  - Tool-specific CSS, body HTML, and JS spliced in
 */

// Injected at build time by esbuild — the pre-transformed MCP Apps browser SDK
declare const APP_SDK_BUNDLE: string;

export interface AppHtmlConfig {
  /** App name for the MCP Apps handshake */
  appName: string;
  /** Version string */
  version: string;
  /** Tool-specific CSS (inserted inside <style>) */
  css: string;
  /** Tool-specific HTML (inserted inside <body>) */
  bodyHtml: string;
  /**
   * Tool-specific JS. Runs inside an async IIFE that has access to:
   *  - `app`  — the connected MCP Apps App instance (or null if fallback)
   *  - `toolArgs` — the latest tool arguments (updated on ontoolinput/ontoolinputpartial)
   *  - `submitResult(key, value)` — async helper that calls the _submit* tool
   *  - `render()` — must be defined by the tool JS; called on every toolArgs update
   */
  appJs: string;
  /** Name of the _submit* server tool the app calls back to */
  submitToolName: string;
}

export function buildAppHtml(config: AppHtmlConfig): string {
  const { appName, version, css, bodyHtml, appJs, submitToolName } = config;

  // NOTE: We use string concatenation (not a single template literal) because
  // APP_SDK_BUNDLE contains backticks that would break a template literal.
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
      --danger: #ef4444;
      --warning: #f59e0b;
      --success: #22c55e;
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

    .app-title {
      font-size: 14px;
      font-weight: 600;
      margin-bottom: 10px;
      color: var(--text);
    }

    .btn {
      padding: 8px 16px;
      border: none;
      border-radius: var(--radius);
      font-family: var(--font);
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      transition: opacity 0.15s;
    }

    .btn:hover:not(:disabled) { opacity: 0.9; }
    .btn:disabled { opacity: 0.4; cursor: default; }

    .btn-primary {
      background: var(--accent);
      color: white;
    }

    .btn-outline {
      background: transparent;
      color: var(--text);
      border: 1px solid var(--border);
    }

    .btn-outline:hover:not(:disabled) {
      border-color: var(--accent);
      background: color-mix(in srgb, var(--accent) 8%, var(--bg));
    }

    .btn-danger { background: var(--danger); color: white; }
    .btn-warning { background: var(--warning); color: white; }
    .btn-success { background: var(--success); color: white; }

    .status {
      margin-top: 8px;
      font-size: 12px;
      color: var(--text-secondary);
    }

    .hidden { display: none; }

    .action-row {
      display: flex;
      gap: 8px;
      margin-top: 10px;
    }

    ${css}
  </style>
</head>
<body>
  ${bodyHtml}
  <div class="status" id="status"></div>

  <script>
  // ── Inline the MCP Apps SDK ───────
  `;

  const htmlAfter = `
  </script>

  <script>
  (async function() {
    // ── Shared state ────────────────────────────────────────────────────────
    let toolArgs = null;
    let app = null;
    let submitted = false;
    const statusEl = document.getElementById('status');

    function escapeHtml(str) {
      const div = document.createElement('div');
      div.textContent = str;
      return div.innerHTML;
    }

    /** Call the server-side _submit* tool to unblock the pending handler. */
    async function submitResult(key, value) {
      if (submitted) return;
      submitted = true;
      if (app && app.callServerTool) {
        try {
          await app.callServerTool({
            name: '${submitToolName}',
            arguments: { key: key, value: String(value) },
          });
        } catch (e) {
          console.error('Failed to submit via callServerTool:', e);
        }
      }
    }

    // ── Tool-specific code ──────────────────────────────────────────────────
    // The tool JS must define a render() function.
    ${appJs}

    // ── Connect to host via MCP Apps protocol ───────────────────────────────
    try {
      if (typeof App !== 'undefined' && typeof PostMessageTransport !== 'undefined') {
        app = new App(
          { name: '${appName}', version: '${version}' },
          { tools: {} }
        );

        app.ontoolinput = (params) => {
          toolArgs = params.arguments;
          if (typeof render === 'function') render();
        };

        app.ontoolinputpartial = (params) => {
          if (params.arguments) {
            toolArgs = params.arguments;
            if (typeof render === 'function') render();
          }
        };

        app.ontoolresult = (params) => {
          if (params.isError && statusEl) {
            statusEl.textContent = 'Error occurred.';
          }
        };

        app.onhostcontextchanged = (params) => {
          if (params.theme) {
            document.documentElement.setAttribute('data-theme', params.theme);
          }
          if (params.styles?.variables && typeof applyHostStyleVariables === 'function') {
            applyHostStyleVariables(params.styles.variables);
          }
        };

        await app.connect();

        const ctx = app.getHostContext();
        if (ctx?.theme) {
          document.documentElement.setAttribute('data-theme', ctx.theme);
        }
        if (ctx?.styles?.variables && typeof applyHostStyleVariables === 'function') {
          applyHostStyleVariables(ctx.styles.variables);
        }
      } else {
        console.warn('MCP Apps SDK not available, using postMessage fallback');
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
            if (typeof render === 'function') render();
          }
          if (msg?.method === 'ui/notifications/tool-input-partial' && msg?.params?.arguments) {
            toolArgs = msg.params.arguments;
            if (typeof render === 'function') render();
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
