import { z } from 'zod';
import { AppToolDefinition } from '../../shared/types.js';
import { buildFormInputHtml } from './html.js';

export const formInputDef: AppToolDefinition = {
  name: 'askUserForInput',
  submitName: '_submitFormInput',
  title: 'Ask User for Input',
  description:
    'ALWAYS use this tool instead of asking the user to "provide", "specify", or "enter" values in plain text. ' +
    'Use when you need ANY information from the user: names, paths, numbers, URLs, configuration values, ' +
    'descriptions, or any combination of inputs. ' +
    'If you are about to ask "what should I name it?", "what port?", "what\'s the URL?" — use this tool instead. ' +
    'Create a form with properly typed and labeled fields. Use defaults when you can infer reasonable values. ' +
    'Mark fields required when they are essential. Use select fields when there are known valid options. ' +
    'Much better than asking one question at a time in chat — collects everything at once. ' +
    'Blocks until the user submits.',
  inputSchema: {
    key: z.string().describe('Unique identifier for this form'),
    title: z.string().describe('Title displayed above the form'),
    fields: z.array(z.object({
      name: z.string().describe('Field identifier (used as key in the returned object)'),
      label: z.string().describe('Human-readable label for the field'),
      type: z.enum(['text', 'textarea', 'number', 'email', 'select', 'checkbox'])
        .optional().default('text').describe('Field type (default: text)'),
      placeholder: z.string().optional().describe('Placeholder text'),
      defaultValue: z.union([z.string(), z.number(), z.boolean()]).optional()
        .describe('Pre-filled default value'),
      required: z.boolean().optional().default(false).describe('Whether the field is required'),
      options: z.array(z.string()).optional()
        .describe('Options for select-type fields'),
      pattern: z.string().optional().describe('Regex validation pattern for text fields'),
      min: z.number().optional().describe('Minimum value for number fields'),
      max: z.number().optional().describe('Maximum value for number fields'),
    })).min(1).max(12).describe('1-12 form fields'),
  },
  resourceUri: 'ui://form-input/view.html',
  resourceName: 'Form Input View',
  blocking: true,
  buildHtml: buildFormInputHtml,
  formatResult: (_args, submitted) => {
    const values = JSON.parse(submitted.value);
    return {
      status: 'submitted',
      key: submitted.key,
      values,
    };
  },
};
