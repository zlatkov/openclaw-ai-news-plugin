import { createHash } from "node:crypto";
import type { PlatformAdapter } from "../types/index.js";

export abstract class BaseAdapter implements PlatformAdapter {
  abstract readonly platform: string;
  abstract fetchPosts(
    source: import("../types/index.js").SourceConfig,
    config: import("../types/index.js").PluginConfig
  ): Promise<import("../types/index.js").Post[]>;

  /**
   * Wraps a fetch call so that adapter errors surface as an empty array
   * rather than crashing the whole cycle.
   */
  protected async safeCall<T>(
    label: string,
    fn: () => Promise<T[]>
  ): Promise<T[]> {
    try {
      return await fn();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`[ai-news-plugin] ${label} fetch failed: ${message}`);
      return [];
    }
  }

  /**
   * Generates a stable post ID from platform + sourceLabel + a content hash.
   * Using a hash means the ID stays consistent even if the URL changes slightly.
   */
  protected makeId(platform: string, sourceLabel: string, content: string): string {
    const hash = createHash("sha256")
      .update(content)
      .digest("hex")
      .slice(0, 12);
    return `${platform}:${sourceLabel}:${hash}`;
  }
}
