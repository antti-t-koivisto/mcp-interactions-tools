import * as vscode from 'vscode';
import * as path from 'path';

// ─── Activation ─────────────────────────────────────────────────────────────

export function activate(context: vscode.ExtensionContext) {
  const mcpServerPath = path.join(context.extensionPath, 'out', 'mcp-server.js');
  const onDidChange = new vscode.EventEmitter<void>();

  // Register the MCP server so VS Code spawns it automatically
  context.subscriptions.push(
    vscode.lm.registerMcpServerDefinitionProvider('option-picker.mcp', {
      onDidChangeMcpServerDefinitions: onDidChange.event,

      provideMcpServerDefinitions(
        _token: vscode.CancellationToken
      ): vscode.McpServerDefinition[] {
        const def = new vscode.McpStdioServerDefinition(
          'Option Picker',
          process.execPath,
          [mcpServerPath]
        );
        def.cwd = vscode.Uri.file(context.extensionPath);
        return [def];
      },

      resolveMcpServerDefinition(
        server: vscode.McpServerDefinition,
        _token: vscode.CancellationToken
      ): vscode.McpServerDefinition {
        return server;
      },
    })
  );

  context.subscriptions.push(onDidChange);
}

export function deactivate() {}
