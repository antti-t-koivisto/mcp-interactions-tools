import { z } from 'zod';

/** Shape that every tool app module must export */
export interface AppToolDefinition {
  /** Tool name as the LLM sees it */
  name: string;
  /** Internal submit tool name (e.g. '_submitConfirmation') */
  submitName: string;
  /** Human-readable display name */
  title: string;
  /** Description for the LLM */
  description: string;
  /** Zod input schema shape */
  inputSchema: Record<string, z.ZodType>;
  /** Resource URI for this app's HTML */
  resourceUri: string;
  /** Resource display name */
  resourceName: string;
  /**
   * Whether this tool blocks by default.
   * If `shouldBlock` is also provided, it overrides this at runtime.
   */
  blocking: boolean;
  /**
   * Optional runtime check: given the tool arguments, return true if
   * the tool should block for a user response. Used by showNotification
   * to block only when an actionLabel is provided.
   */
  shouldBlock?: (args: Record<string, unknown>) => boolean;
  /** Build the HTML string for this tool's UI */
  buildHtml: () => string;
  /** Process the raw submitted value into the final return object */
  formatResult: (args: Record<string, unknown>, submitted: { key: string; value: string }) => unknown;
}
