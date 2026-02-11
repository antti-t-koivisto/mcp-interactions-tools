import { z } from 'zod';
import { AppToolDefinition } from '../../shared/types.js';
import { buildRatingHtml } from './html.js';

export const ratingDef: AppToolDefinition = {
  name: 'askUserForRating',
  submitName: '_submitRating',
  title: 'Ask User for Rating',
  description:
    'Use this tool to collect quality feedback or satisfaction scores from the user. ' +
    'Use AFTER completing a task (refactoring, review, generation) to get the user\'s assessment. ' +
    'Use when the user asks to evaluate, score, or rate something. ' +
    'Use categories for multi-dimensional feedback (e.g. ["Readability", "Performance", "Correctness"]). ' +
    'Star ratings (1-5) work for quick feedback; numeric (1-10) for detailed scoring. ' +
    'Blocks until the user submits.',
  inputSchema: {
    key: z.string().describe('Unique identifier for this rating request'),
    title: z.string().describe('Title displayed above the rating UI'),
    ratingType: z.enum(['stars', 'numeric']).optional().default('stars')
      .describe('Rating style: "stars" (1-5) or "numeric" (1-10) (default: stars)'),
    categories: z.array(z.string()).optional()
      .describe('Optional category labels for multi-aspect ratings (e.g. ["Quality", "Speed", "UX"])'),
    showComment: z.boolean().optional().default(true)
      .describe('Whether to show a feedback textarea (default: true)'),
    commentPlaceholder: z.string().optional().default('Any additional feedback...')
      .describe('Placeholder for the comment textarea'),
  },
  resourceUri: 'ui://rating/view.html',
  resourceName: 'Rating View',
  blocking: true,
  buildHtml: buildRatingHtml,
  formatResult: (_args, submitted) => {
    const parsed = JSON.parse(submitted.value);
    return {
      status: 'rated',
      key: submitted.key,
      rating: parsed.rating,
      ...(parsed.comment ? { comment: parsed.comment } : {}),
    };
  },
};
