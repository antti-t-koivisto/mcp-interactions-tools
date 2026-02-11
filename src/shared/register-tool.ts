import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { PendingStore } from './pending-store.js';
import { AppToolDefinition } from './types.js';

const RESOURCE_MIME_TYPE = 'text/html;profile=mcp-app';
const RESOURCE_URI_META_KEY = 'ui/resourceUri';

/**
 * Register an MCP App interaction tool.
 *
 * This registers three things:
 *  1. A `ui://` resource serving the tool's HTML
 *  2. A `_submit*` tool (app-only) that resolves the pending promise
 *  3. The main tool (model-visible) that blocks until the user responds
 */
export function registerAppTool(
  server: McpServer,
  store: PendingStore,
  def: AppToolDefinition
): void {
  const html = def.buildHtml();

  // 1. Register the UI resource
  server.resource(
    def.resourceName,
    def.resourceUri,
    { mimeType: RESOURCE_MIME_TYPE },
    async () => ({
      contents: [{ uri: def.resourceUri, mimeType: RESOURCE_MIME_TYPE, text: html }],
    })
  );

  // 2. Register the _submit* tool (app-only visibility)
  server.registerTool(def.submitName, {
    title: `Submit ${def.title}`,
    description: `Internal: called by the ${def.name} App UI to submit the user response.`,
    inputSchema: { key: z.string(), value: z.string() },
    _meta: {
      ui: {
        resourceUri: def.resourceUri,
        visibility: ['app'],
      },
      [RESOURCE_URI_META_KEY]: def.resourceUri,
    },
  }, async (args) => {
    store.resolve(args.key, { key: args.key, value: args.value });
    return {
      content: [{ type: 'text' as const, text: JSON.stringify({ status: 'ok' }) }],
    };
  });

  // 3. Register the main tool
  server.registerTool(def.name, {
    title: def.title,
    description: def.description,
    inputSchema: def.inputSchema,
    _meta: {
      ui: { resourceUri: def.resourceUri },
      [RESOURCE_URI_META_KEY]: def.resourceUri,
    },
  }, async (args) => {
    const typedArgs = args as Record<string, unknown>;
    const shouldBlock = def.shouldBlock
      ? def.shouldBlock(typedArgs)
      : def.blocking;

    if (shouldBlock) {
      const key = typedArgs.key as string;
      const submitted = await store.wait(key);
      const result = def.formatResult(typedArgs, submitted);
      return {
        content: [{ type: 'text' as const, text: JSON.stringify(result) }],
      };
    } else {
      // Non-blocking: return immediately
      return {
        content: [{ type: 'text' as const, text: JSON.stringify({ status: 'displayed', ...typedArgs }) }],
      };
    }
  });
}
