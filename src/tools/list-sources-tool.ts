import { getAdapterStatus } from "../adapters/adapter-registry.js";
import type { PluginConfig } from "../types/index.js";
import type { OpenClawToolApi } from "./fetch-now-tool.js";

export function registerListSourcesTool(
  toolApi: OpenClawToolApi,
  config: PluginConfig
): void {
  toolApi.register({
    name: "list_news_sources",
    description:
      "Lists all configured news sources along with their platform, fetch mode " +
      "(API or Playwright/fetch), and current status.",
    parameters: {},
    handler: async (_params) => {
      const statuses = getAdapterStatus(config.sources, config);

      if (statuses.length === 0) {
        return "No sources configured. Add sources in the plugin config.";
      }

      const rows = statuses.map(
        (s) => `• [${s.platform.toUpperCase()}] ${s.label} — mode: ${s.mode}`
      );

      return [
        `Configured sources (${statuses.length}):`,
        ...rows,
        "",
        `Interests: ${config.interests.join(", ")}`,
        `Min relevance score: ${config.minRelevanceScore}/10`,
        `Check interval: every ${config.checkIntervalMinutes} min`,
        `Notify channel: ${config.notifyChannel}`,
      ].join("\n");
    },
  });
}
