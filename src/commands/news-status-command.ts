import { getSeenCount } from "../store/seen-posts-store.js";
import { getAdapterStatus } from "../adapters/adapter-registry.js";
import type { NewsService } from "../service/news-service.js";
import type { PluginConfig } from "../types/index.js";

export interface OpenClawCommandApi {
  register(command: {
    name: string;
    description: string;
    handler: (args: string) => Promise<string>;
  }): void;
}

export function registerNewsStatusCommand(
  commandApi: OpenClawCommandApi,
  service: NewsService,
  config: PluginConfig
): void {
  commandApi.register({
    name: "news-status",
    description: "Show the current status of the AI News Digest plugin",
    handler: async (_args) => {
      const seenCount = await getSeenCount();
      const lastCycleAt = service.getLastCycleAt();
      const lastResult = service.getLastCycleResult();
      const cycleRunning = service.isRunning();
      const adapterStatuses = getAdapterStatus(config.sources, config);

      const lines: string[] = [
        "## AI News Digest — Plugin Status",
        "",
        `**Cycle running:** ${cycleRunning ? "Yes" : "No"}`,
        `**Last cycle:** ${lastCycleAt ? lastCycleAt.toLocaleString() : "Never"}`,
      ];

      if (lastResult) {
        lines.push(
          `**Last result:** fetched=${lastResult.fetched}, new=${lastResult.newPosts}, ` +
          `scored=${lastResult.scored}, sent=${lastResult.sent}`
        );
      }

      lines.push(
        "",
        `**Seen post IDs in store:** ${seenCount}`,
        `**Check interval:** every ${config.checkIntervalMinutes} min`,
        `**Min relevance score:** ${config.minRelevanceScore}/10`,
        `**Notify channel:** ${config.notifyChannel}`,
        `**Interests:** ${config.interests.join(", ")}`,
        "",
        `**Sources (${adapterStatuses.length}):**`
      );

      for (const s of adapterStatuses) {
        lines.push(`  • [${s.platform.toUpperCase()}] ${s.label} — ${s.mode}`);
      }

      return lines.join("\n");
    },
  });
}
