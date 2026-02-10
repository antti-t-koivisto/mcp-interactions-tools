import * as esbuild from 'esbuild';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ─── Pre-transform the MCP Apps browser SDK bundle ─────────────────────────
// The app-with-deps.js is a self-contained browser bundle (ESM) that we need
// to inline into HTML <script> tags. Transform its `export{...}` into window
// globals at build time so we don't need to ship node_modules at runtime.

function loadAndTransformAppSdkBundle() {
  const bundlePath = path.join(
    __dirname, 'node_modules', '@modelcontextprotocol', 'ext-apps',
    'dist', 'src', 'app-with-deps.js'
  );
  let raw = fs.readFileSync(bundlePath, 'utf-8');

  const exportMatch = raw.match(/export\{([^}]+)\}\s*;?\s*$/);
  if (exportMatch) {
    const assignments = [];
    const pairs = exportMatch[1].split(',').map(s => s.trim());
    for (const pair of pairs) {
      const parts = pair.split(/\s+as\s+/);
      const localName = parts[0].trim();
      const exportedName = (parts[1] || parts[0]).trim();
      if (['App', 'PostMessageTransport', 'applyHostStyleVariables',
           'applyDocumentTheme', 'getDocumentTheme', 'applyHostFonts',
           'RESOURCE_URI_META_KEY', 'RESOURCE_MIME_TYPE'].includes(exportedName)) {
        assignments.push(`window.${exportedName} = ${localName};`);
      }
    }
    raw = raw.replace(/export\{[^}]+\}\s*;?\s*$/, assignments.join('\n'));
  }

  return raw;
}

const appSdkBundle = loadAndTransformAppSdkBundle();

// ─── Build ──────────────────────────────────────────────────────────────────

const shared = {
  bundle: true,
  platform: 'node',
  target: 'es2022',
  sourcemap: true,
  minify: false,
};

// Extension entry point (runs in VS Code extension host)
await esbuild.build({
  ...shared,
  entryPoints: ['src/extension.ts'],
  outfile: 'out/extension.js',
  format: 'cjs',
  external: ['vscode'],
});

// MCP server (spawned as a child process by the extension)
await esbuild.build({
  ...shared,
  entryPoints: ['src/mcp-server.ts'],
  outfile: 'out/mcp-server.js',
  format: 'cjs',
  // Inject the pre-transformed SDK bundle as a string constant
  define: {
    'APP_SDK_BUNDLE': JSON.stringify(appSdkBundle),
  },
});

console.log('Build complete.');
