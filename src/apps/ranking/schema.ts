import { z } from 'zod';
import { AppToolDefinition } from '../../shared/types.js';
import { buildRankingHtml } from './html.js';

export const rankingDef: AppToolDefinition = {
  name: 'askUserToRank',
  submitName: '_submitRanking',
  title: 'Ask User to Rank',
  description:
    'Use this tool instead of asking "which is most important?" or "what should I work on first?" in prose. ' +
    'Use when there are 3+ items and their RELATIVE ORDER matters: prioritizing tasks, ranking features, ' +
    'ordering requirements, sequencing work items, or any situation where the user needs to express preferences. ' +
    'You should identify the items yourself from context and present them for ranking. ' +
    'The user reorders via drag-and-drop. Returns items in the user\'s chosen order. ' +
    'Blocks until confirmed.',
  inputSchema: {
    key: z.string().describe('Unique identifier for this ranking request'),
    title: z.string().describe('Title/instruction displayed above the list'),
    items: z.array(z.string()).min(2).max(20)
      .describe('2-20 items for the user to arrange in order of preference'),
  },
  resourceUri: 'ui://ranking/view.html',
  resourceName: 'Ranking View',
  blocking: true,
  buildHtml: buildRankingHtml,
  formatResult: (_args, submitted) => {
    const ranking = JSON.parse(submitted.value);
    return {
      status: 'ranked',
      key: submitted.key,
      ranking,
    };
  },
};
