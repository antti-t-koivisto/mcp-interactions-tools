import { z } from 'zod';
import { AppToolDefinition } from '../../shared/types.js';
import { buildOptionPickerHtml } from './html.js';

export const optionPickerDef: AppToolDefinition = {
  name: 'askUserToPickOption',
  submitName: '_submitSelection',
  title: 'Ask User to Pick Option',
  description:
    'ALWAYS use this tool instead of listing options as text or asking "which do you prefer?" in prose. ' +
    'Use when: the user\'s request is ambiguous and there are 2-8 possible approaches, ' +
    'technologies, strategies, or interpretations to choose from. ' +
    'You should generate the options yourself based on context — don\'t ask the user to list them. ' +
    'Examples: choosing a framework, picking a refactoring strategy, selecting an architecture pattern, ' +
    'deciding between implementation approaches. ' +
    'Set multiSelect=true when multiple options can apply (e.g. "which features?"). ' +
    'NEVER list the same options as plain text — the tool renders them as an interactive picker. ' +
    'Blocks until the user confirms.',
  inputSchema: {
    question: z.string().describe('Human-readable question to display'),
    options: z.array(z.string()).min(2).max(8).describe('2-8 options for the user to pick from'),
    key: z.string().describe('Short lowercase identifier for this choice (e.g. "language", "database")'),
    allowCustom: z.boolean().optional().default(true).describe('Whether the user may type a custom value (default true)'),
    multiSelect: z.boolean().optional().default(false).describe('Allow selecting multiple options (default false). When true, returns a JSON array of selected values.'),
  },
  resourceUri: 'ui://option-picker/view.html',
  resourceName: 'Option Picker View',
  blocking: true,
  buildHtml: buildOptionPickerHtml,
  formatResult: (args, submitted) => {
    const multiSelect = args.multiSelect as boolean;
    const returnValue = multiSelect
      ? (() => {
          try { return JSON.parse(submitted.value); }
          catch { return [submitted.value]; }
        })()
      : submitted.value;

    return {
      status: 'selected',
      key: submitted.key,
      value: returnValue,
      question: args.question,
      options: args.options,
      allowCustom: args.allowCustom,
      multiSelect: args.multiSelect,
    };
  },
};
