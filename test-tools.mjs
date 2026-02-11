#!/usr/bin/env node
/**
 * Automated test script for Copilot Interaction Tools.
 *
 * Spawns the MCP server as a child process, connects via STDIO,
 * and calls each tool with realistic arguments — simulating what
 * an LLM agent would do. For blocking tools, a parallel "user"
 * calls the _submit* tool after a short delay to simulate user input.
 *
 * Usage: node test-tools.mjs
 */

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { fileURLToPath } from 'url';
import path from 'path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverPath = path.join(__dirname, 'out', 'mcp-server.js');

// ─── Test scenarios ──────────────────────────────────────────────────────────

const tests = [
  {
    name: 'askUserToPickOption (single select)',
    tool: 'askUserToPickOption',
    args: {
      question: 'Which framework should we use?',
      options: ['React', 'Vue', 'Svelte', 'Angular'],
      key: 'test-framework',
      allowCustom: true,
      multiSelect: false,
    },
    submitTool: '_submitSelection',
    submitArgs: { key: 'test-framework', value: 'React' },
    validate: (result) => {
      const data = JSON.parse(result.content[0].text);
      assert(data.status === 'selected', `Expected status=selected, got ${data.status}`);
      assert(data.value === 'React', `Expected value=React, got ${data.value}`);
    },
  },
  {
    name: 'askUserToPickOption (multi select)',
    tool: 'askUserToPickOption',
    args: {
      question: 'Which features do you want?',
      options: ['Auth', 'Logging', 'Caching', 'Metrics'],
      key: 'test-features',
      allowCustom: false,
      multiSelect: true,
    },
    submitTool: '_submitSelection',
    submitArgs: { key: 'test-features', value: JSON.stringify(['Auth', 'Caching']) },
    validate: (result) => {
      const data = JSON.parse(result.content[0].text);
      assert(data.status === 'selected', `Expected status=selected`);
      assert(Array.isArray(data.value), `Expected array value`);
      assert(data.value.length === 2, `Expected 2 items, got ${data.value.length}`);
    },
  },
  {
    name: 'askUserToConfirm (approve)',
    tool: 'askUserToConfirm',
    args: {
      key: 'test-confirm',
      title: 'Delete 3 files?',
      message: 'This will permanently remove old-config.json, temp.log, and cache.db',
      severity: 'danger',
      confirmLabel: 'Delete',
      cancelLabel: 'Cancel',
    },
    submitTool: '_submitConfirmation',
    submitArgs: { key: 'test-confirm', value: JSON.stringify({ approved: true }) },
    validate: (result) => {
      const data = JSON.parse(result.content[0].text);
      assert(data.status === 'confirmed', `Expected status=confirmed`);
      assert(data.approved === true, `Expected approved=true`);
    },
  },
  {
    name: 'askUserToConfirm (reject)',
    tool: 'askUserToConfirm',
    args: {
      key: 'test-reject',
      title: 'Deploy to production?',
      message: 'This will push the current build to production.',
      severity: 'warning',
    },
    submitTool: '_submitConfirmation',
    submitArgs: { key: 'test-reject', value: JSON.stringify({ approved: false }) },
    validate: (result) => {
      const data = JSON.parse(result.content[0].text);
      assert(data.approved === false, `Expected approved=false`);
    },
  },
  {
    name: 'askUserForInput',
    tool: 'askUserForInput',
    args: {
      key: 'test-form',
      title: 'Project Configuration',
      fields: [
        { name: 'projectName', label: 'Project Name', type: 'text', required: true },
        { name: 'port', label: 'Port', type: 'number', defaultValue: 3000, min: 1024, max: 65535 },
        { name: 'framework', label: 'Framework', type: 'select', options: ['Express', 'Fastify', 'Koa'] },
        { name: 'useTypeScript', label: 'Use TypeScript', type: 'checkbox', defaultValue: true },
      ],
    },
    submitTool: '_submitFormInput',
    submitArgs: {
      key: 'test-form',
      value: JSON.stringify({
        projectName: 'my-api',
        port: 8080,
        framework: 'Fastify',
        useTypeScript: true,
      }),
    },
    validate: (result) => {
      const data = JSON.parse(result.content[0].text);
      assert(data.status === 'submitted', `Expected status=submitted`);
      assert(data.values.projectName === 'my-api', `Expected projectName=my-api`);
      assert(data.values.port === 8080, `Expected port=8080`);
      assert(data.values.useTypeScript === true, `Expected useTypeScript=true`);
    },
  },
  {
    name: 'askUserForRating (stars)',
    tool: 'askUserForRating',
    args: {
      key: 'test-rating-stars',
      title: 'How was the refactoring?',
      ratingType: 'stars',
      showComment: true,
      commentPlaceholder: 'Any thoughts?',
    },
    submitTool: '_submitRating',
    submitArgs: {
      key: 'test-rating-stars',
      value: JSON.stringify({ rating: 4, comment: 'Good but could improve error handling' }),
    },
    validate: (result) => {
      const data = JSON.parse(result.content[0].text);
      assert(data.status === 'rated', `Expected status=rated`);
      assert(data.rating === 4, `Expected rating=4`);
      assert(data.comment.includes('error handling'), `Expected comment about error handling`);
    },
  },
  {
    name: 'askUserForRating (numeric with categories)',
    tool: 'askUserForRating',
    args: {
      key: 'test-rating-cats',
      title: 'Rate this code review',
      ratingType: 'numeric',
      categories: ['Quality', 'Speed', 'Thoroughness'],
      showComment: false,
    },
    submitTool: '_submitRating',
    submitArgs: {
      key: 'test-rating-cats',
      value: JSON.stringify({ rating: { Quality: 8, Speed: 6, Thoroughness: 9 } }),
    },
    validate: (result) => {
      const data = JSON.parse(result.content[0].text);
      assert(data.status === 'rated', `Expected status=rated`);
      assert(data.rating.Quality === 8, `Expected Quality=8`);
      assert(data.rating.Speed === 6, `Expected Speed=6`);
    },
  },
  {
    name: 'showNotification (non-blocking, no action)',
    tool: 'showNotification',
    args: {
      key: 'test-notif',
      title: 'Build Succeeded',
      message: 'All 42 tests passed in 3.2s',
      type: 'success',
    },
    submitTool: null, // non-blocking — no submit needed
    submitArgs: null,
    validate: (result) => {
      const data = JSON.parse(result.content[0].text);
      assert(data.status === 'displayed', `Expected status=displayed`);
    },
  },
  {
    name: 'showNotification (blocking with action)',
    tool: 'showNotification',
    args: {
      key: 'test-notif-action',
      title: 'Lint Errors Found',
      message: '3 warnings in auth.ts',
      type: 'warning',
      actionLabel: 'Fix Now',
    },
    submitTool: '_submitNotificationAction',
    submitArgs: {
      key: 'test-notif-action',
      value: JSON.stringify({ action: 'clicked' }),
    },
    validate: (result) => {
      const data = JSON.parse(result.content[0].text);
      assert(data.status === 'action_clicked', `Expected status=action_clicked`);
    },
  },
  {
    name: 'askUserToRank',
    tool: 'askUserToRank',
    args: {
      key: 'test-rank',
      title: 'Prioritize these tasks',
      items: ['Fix login bug', 'Write unit tests', 'Update README', 'Add dark mode', 'Refactor DB queries'],
    },
    submitTool: '_submitRanking',
    submitArgs: {
      key: 'test-rank',
      value: JSON.stringify(['Fix login bug', 'Refactor DB queries', 'Write unit tests', 'Add dark mode', 'Update README']),
    },
    validate: (result) => {
      const data = JSON.parse(result.content[0].text);
      assert(data.status === 'ranked', `Expected status=ranked`);
      assert(data.ranking[0] === 'Fix login bug', `Expected first item = Fix login bug`);
      assert(data.ranking.length === 5, `Expected 5 items`);
    },
  },
  {
    name: 'askUserToReviewTable',
    tool: 'askUserToReviewTable',
    args: {
      key: 'test-table',
      title: 'Review Dependencies',
      columns: [
        { key: 'name', label: 'Package', sortable: true },
        { key: 'current', label: 'Current', sortable: true },
        { key: 'latest', label: 'Latest', editable: true, sortable: true },
      ],
      rows: [
        { name: 'express', current: '4.18.2', latest: '4.21.0' },
        { name: 'lodash', current: '4.17.21', latest: '4.17.21' },
        { name: 'axios', current: '1.6.0', latest: '1.7.2' },
        { name: 'zod', current: '3.22.0', latest: '3.23.8' },
      ],
      selectable: 'multi',
    },
    submitTool: '_submitTableReview',
    submitArgs: {
      key: 'test-table',
      value: JSON.stringify({
        selectedRows: [0, 2, 3],
        data: [
          { name: 'express', current: '4.18.2', latest: '4.21.0' },
          { name: 'lodash', current: '4.17.21', latest: '4.17.21' },
          { name: 'axios', current: '1.6.0', latest: '1.7.2' },
          { name: 'zod', current: '3.22.0', latest: '3.23.8' },
        ],
      }),
    },
    validate: (result) => {
      const data = JSON.parse(result.content[0].text);
      assert(data.status === 'reviewed', `Expected status=reviewed`);
      assert(data.selectedRows.length === 3, `Expected 3 selected rows`);
      assert(data.data.length === 4, `Expected 4 data rows`);
    },
  },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

// ─── Main ────────────────────────────────────────────────────────────────────

async function main() {
  console.log('Starting MCP server...');
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [serverPath],
  });

  const client = new Client({ name: 'test-client', version: '1.0.0' });
  await client.connect(transport);
  console.log('Connected to MCP server.\n');

  // List available tools
  const { tools: availableTools } = await client.listTools();
  const toolNames = availableTools.map((t) => t.name);
  console.log(`Server exposes ${availableTools.length} tools: ${toolNames.join(', ')}\n`);

  // List available resources
  const { resources } = await client.listResources();
  console.log(`Server exposes ${resources.length} resources:`);
  for (const r of resources) {
    console.log(`  ${r.uri} (${r.mimeType})`);
  }
  console.log('');

  // Run each test
  let passed = 0;
  let failed = 0;

  for (const test of tests) {
    process.stdout.write(`  ${test.name}... `);

    try {
      // Verify the tool exists
      assert(toolNames.includes(test.tool), `Tool ${test.tool} not found`);

      if (test.submitTool) {
        // For blocking tools: call the main tool and the submit tool in parallel.
        // The main tool blocks until _submit* resolves it.
        const [result] = await Promise.all([
          client.callTool({ name: test.tool, arguments: test.args }),
          // Small delay then "user" submits
          new Promise((resolve) =>
            setTimeout(async () => {
              const r = await client.callTool({
                name: test.submitTool,
                arguments: test.submitArgs,
              });
              resolve(r);
            }, 200)
          ),
        ]);

        test.validate(result);
      } else {
        // Non-blocking tools
        const result = await client.callTool({ name: test.tool, arguments: test.args });
        test.validate(result);
      }

      console.log('\x1b[32mPASS\x1b[0m');
      passed++;
    } catch (err) {
      console.log('\x1b[31mFAIL\x1b[0m — ' + err.message);
      failed++;
    }
  }

  console.log(`\n${'─'.repeat(50)}`);
  console.log(`Results: ${passed} passed, ${failed} failed, ${tests.length} total`);

  await client.close();
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
