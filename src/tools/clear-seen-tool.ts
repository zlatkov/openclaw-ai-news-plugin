import { clearAllSeen, getSeenCount } from "../store/seen-posts-store.js";
import type { OpenClawToolApi } from "./fetch-now-tool.js";

export function registerClearSeenTool(toolApi: OpenClawToolApi): void {
  toolApi.register({
    name: "clear_seen_posts",
    description:
      "Resets the deduplication store so that all previously seen posts will be " +
      "treated as new on the next cycle. Useful for re-sending a digest or testing.",
    parameters: {},
    handler: async (_params) => {
      const countBefore = await getSeenCount();
      await clearAllSeen();
      return `Cleared ${countBefore} seen post ID(s). Next cycle will re-fetch all posts.`;
    },
  });
}
