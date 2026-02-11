import { z } from 'zod';
import { AppToolDefinition } from '../../shared/types.js';
import { buildTableReviewHtml } from './html.js';

export const tableReviewDef: AppToolDefinition = {
  name: 'askUserToReviewTable',
  submitName: '_submitTableReview',
  title: 'Ask User to Review Table',
  description:
    'Use this tool instead of formatting data as a markdown table in prose. ' +
    'Use whenever you have structured data with multiple attributes that the user needs to inspect, ' +
    'select from, or edit: dependency lists, file inventories, config options, search results, ' +
    'TODO items, test results, or any rows-and-columns data. ' +
    'Set selectable="multi" when the user should pick which items to act on. ' +
    'Set editable=true on columns the user should be able to modify inline. ' +
    'Much better than a static markdown table — supports sorting, selection, and editing. ' +
    'Blocks until confirmed.',
  inputSchema: {
    key: z.string().describe('Unique identifier for this table review'),
    title: z.string().describe('Title displayed above the table'),
    columns: z.array(z.object({
      key: z.string().describe('Column identifier (matches keys in row data)'),
      label: z.string().describe('Column header label'),
      editable: z.boolean().optional().default(false)
        .describe('Whether cells in this column can be edited inline'),
      sortable: z.boolean().optional().default(true)
        .describe('Whether this column can be sorted'),
    })).min(1).max(10).describe('1-10 column definitions'),
    rows: z.array(z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])))
      .min(1).max(100)
      .describe('1-100 data rows as objects keyed by column key'),
    selectable: z.enum(['none', 'single', 'multi']).optional().default('none')
      .describe('Row selection mode: none, single, or multi (default: none)'),
  },
  resourceUri: 'ui://table-review/view.html',
  resourceName: 'Table Review View',
  blocking: true,
  buildHtml: buildTableReviewHtml,
  formatResult: (_args, submitted) => {
    const parsed = JSON.parse(submitted.value);
    return {
      status: 'reviewed',
      key: submitted.key,
      selectedRows: parsed.selectedRows,
      data: parsed.data,
    };
  },
};
