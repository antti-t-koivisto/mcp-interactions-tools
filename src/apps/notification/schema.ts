import { z } from 'zod';
import { AppToolDefinition } from '../../shared/types.js';
import { buildNotificationHtml } from './html.js';

export const notificationDef: AppToolDefinition = {
  name: 'showNotification',
  submitName: '_submitNotificationAction',
  title: 'Show Notification',
  description:
    'Use this tool instead of writing "Done!", "Success!", "Error:", or status updates in plain text. ' +
    'Use to VISUALLY report outcomes: builds passed, tests failed, operations completed, warnings found, ' +
    'or to show progress during multi-step work. ' +
    'type="success" for completions, "error" for failures, "warning" for issues, "progress" with a percentage. ' +
    'Add actionLabel to let the user take a follow-up action (e.g. "View Details", "Fix Now"). ' +
    'Returns immediately unless actionLabel is set. ' +
    'NEVER write the same status as plain text — the tool renders it as a styled card.',
  inputSchema: {
    key: z.string().describe('Unique identifier for this notification'),
    title: z.string().describe('Notification title'),
    message: z.string().optional().describe('Notification body text'),
    type: z.enum(['success', 'error', 'warning', 'info', 'progress']).optional().default('info')
      .describe('Notification type affecting icon and color (default: info)'),
    progress: z.number().min(0).max(100).optional()
      .describe('Progress percentage (0-100) for progress-type notifications'),
    actionLabel: z.string().optional()
      .describe('Optional action button label. If present, the tool blocks until the button is clicked.'),
  },
  resourceUri: 'ui://notification/view.html',
  resourceName: 'Notification View',
  // blocking=true ensures the _submit tool is registered.
  // shouldBlock checks at runtime whether to actually wait for a response.
  blocking: true,
  shouldBlock: (args) => !!args.actionLabel,
  buildHtml: buildNotificationHtml,
  formatResult: (_args, submitted) => {
    const parsed = JSON.parse(submitted.value);
    return {
      status: parsed.action ? 'action_clicked' : 'displayed',
      key: submitted.key,
    };
  },
};
