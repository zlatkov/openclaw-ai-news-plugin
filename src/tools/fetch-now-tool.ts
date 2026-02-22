import type { NewsService } from "../service/news-service.js";

export interface OpenClawToolApi {
  register(tool: {
    name: string;
    description: string;
    parameters?: Record<string, unknown>;
    handler: (params: Record<string, unknown>) => Promise<string>;
  }): void;
}

export function registerFetchNowTool(
  toolApi: OpenClawToolApi,
  service: NewsService
): void {
  toolApi.register({
    name: "fetch_news_now",
    description:
      "Immediately triggers a news fetch cycle across all configured sources. " +
      "Fetches posts, scores them with Claude, deduplicates, and sends a digest to the " +
      "configured channel if relevant posts are found. Returns a summary of the cycle.",
    parameters: {},
    handler: async (_params) => {
      const result = await service.runCycle();
      return (
        `News cycle complete:\n` +
        `- Fetched: ${result.fetched} total posts\n` +
        `- New (unseen): ${result.newPosts}\n` +
        `- Scored by Claude: ${result.scored}\n` +
        `- Sent in digest: ${result.sent}`
      );
    },
  });
}
