import { z } from 'zod';
import { AppToolDefinition } from '../../shared/types.js';
import { buildConfirmationHtml } from './html.js';

export const confirmationDef: AppToolDefinition = {
  name: 'askUserToConfirm',
  submitName: '_submitConfirmation',
  title: 'Ask User to Confirm',
  description:
    'ALWAYS use this tool instead of asking "should I proceed?", "is this okay?", or "are you sure?" in prose. ' +
    'Use BEFORE any action that modifies, deletes, overwrites, or could break something. ' +
    'This includes: deleting files, overwriting code, running migrations, changing configs, ' +
    'removing dependencies, making breaking changes, deploying, or any irreversible operation. ' +
    'Set severity="danger" for deletions and data loss. Set severity="warning" for risky but recoverable changes. ' +
    'Describe WHAT will happen in the message so the user can make an informed decision. ' +
    'Blocks until the user approves or rejects.',
  inputSchema: {
    key: z.string().describe('Unique identifier for this confirmation request'),
    title: z.string().describe('Short title for the confirmation dialog'),
    message: z.string().describe('Detailed message explaining what the user is confirming'),
    details: z.string().optional().describe('Optional additional details or context (shown in collapsible section)'),
    severity: z.enum(['info', 'warning', 'danger']).optional().default('info')
      .describe('Visual severity level affecting styling (default: info)'),
    confirmLabel: z.string().optional().default('Approve')
      .describe('Label for the confirm button (default: "Approve")'),
    cancelLabel: z.string().optional().default('Reject')
      .describe('Label for the cancel button (default: "Reject")'),
  },
  resourceUri: 'ui://confirmation/view.html',
  resourceName: 'Confirmation View',
  blocking: true,
  buildHtml: buildConfirmationHtml,
  formatResult: (_args, submitted) => {
    const parsed = JSON.parse(submitted.value);
    return {
      status: 'confirmed',
      key: submitted.key,
      approved: parsed.approved,
    };
  },
};
