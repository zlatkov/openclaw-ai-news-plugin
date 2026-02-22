import type { PlatformAdapter, SourceConfig, PluginConfig } from "../types/index.js";
import { RssAdapter } from "./rss-adapter.js";
import { GitHubAdapter } from "./github-adapter.js";
import { XAdapter } from "./x-adapter.js";
import { LinkedInAdapter } from "./linkedin-adapter.js";

// ─── Built-in adapters ────────────────────────────────────────────────────

const ADAPTER_MAP: Record<string, PlatformAdapter> = {
  rss: new RssAdapter(),
  github: new GitHubAdapter(),
  x: new XAdapter(),
  linkedin: new LinkedInAdapter(),
};

// ─── Public API ───────────────────────────────────────────────────────────

/**
 * Returns the adapter for the given source, automatically detecting the
 * platform from the config.
 *
 * @throws If no adapter is registered for the requested platform.
 */
export function getAdapter(source: SourceConfig, _config?: PluginConfig): PlatformAdapter {
  const platform = source.platform;
  const adapter = ADAPTER_MAP[platform];
  if (!adapter) {
    throw new Error(
      `[ai-news-plugin] No adapter registered for platform "${platform}". ` +
      `Registered platforms: ${Object.keys(ADAPTER_MAP).join(", ")}`
    );
  }
  return adapter;
}

/**
 * Register a custom adapter for a new platform.
 * Call this from your own plugin extension before the service starts.
 *
 * @example
 * import { registerAdapter } from "./adapters/adapter-registry.js";
 * import { BlueskyAdapter } from "./adapters/bluesky-adapter.js";
 * registerAdapter(new BlueskyAdapter());
 */
export function registerAdapter(adapter: PlatformAdapter): void {
  if (ADAPTER_MAP[adapter.platform]) {
    console.warn(
      `[ai-news-plugin] Overwriting existing adapter for platform "${adapter.platform}"`
    );
  }
  ADAPTER_MAP[adapter.platform] = adapter;
}

/**
 * Returns a snapshot of all registered platform names and whether a given
 * config provides API credentials for each source.
 */
export function getAdapterStatus(
  sources: SourceConfig[],
  config: PluginConfig
): { label: string; platform: string; mode: "API" | "Playwright" | "fetch" }[] {
  return sources.map((source) => {
    let mode: "API" | "Playwright" | "fetch" = "Playwright";

    if (source.platform === "rss") {
      mode = "fetch";
    } else if (source.platform === "github" && (source.apiKey ?? config.githubToken)) {
      mode = "API";
    } else if (source.platform === "x" && (source.apiKey ?? config.xApiKey)) {
      mode = "API";
    }

    return { label: source.label, platform: source.platform, mode };
  });
}
