#!/usr/bin/env node
/**
 * MCP Server — Copilot Interaction Tools
 *
 * A standalone MCP server that exposes interactive tools for collecting user
 * input during AI agent sessions. Each tool renders as an inline MCP App
 * (HTML iframe) in VS Code Copilot Chat.
 *
 * Tools:
 *   - askUserToPickOption  — Multiple-choice picker (single or multi-select)
 *   - askUserToConfirm     — Approve/reject confirmation dialog
 *   - askUserForInput      — Structured form input
 *   - askUserForRating     — Star or numeric rating with optional comment
 *   - showNotification     — Status/progress notification (conditionally blocking)
 *   - askUserToRank        — Drag-and-drop priority ranking
 *   - askUserToReviewTable — Sortable, selectable, editable data table
 *
 * Run directly:  node out/mcp-server.js
 * Or spawned by the extension via registerMcpServerDefinitionProvider.
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { PendingStore } from './shared/pending-store.js';
import { registerAppTool } from './shared/register-tool.js';

// Import tool definitions
import { optionPickerDef } from './apps/option-picker/schema.js';
import { confirmationDef } from './apps/confirmation/schema.js';
import { formInputDef } from './apps/form-input/schema.js';
import { ratingDef } from './apps/rating/schema.js';
import { notificationDef } from './apps/notification/schema.js';
import { rankingDef } from './apps/ranking/schema.js';
import { tableReviewDef } from './apps/table-review/schema.js';

const VERSION = '0.12.0';

const store = new PendingStore();

const server = new McpServer(
  { name: 'copilot-interaction-tools', version: VERSION },
  { capabilities: { tools: {}, resources: {} } }
);

// Register all tools
const tools = [
  optionPickerDef,
  confirmationDef,
  formInputDef,
  ratingDef,
  notificationDef,
  rankingDef,
  tableReviewDef,
];

for (const def of tools) {
  registerAppTool(server, store, def);
}

// ─── Start ────────────────────────────────────────────────────────────────────

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`Copilot Interaction Tools MCP server running on stdio (v${VERSION})`);
}

main().catch((err) => {
  console.error('Fatal error starting MCP server:', err);
  process.exit(1);
});
