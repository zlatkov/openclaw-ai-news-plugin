/**
 * ai-news-plugin — Entry point
 *
 * OpenClaw calls `register(api)` once on plugin load.
 * This function wires up:
 *  - Background NewsService (polling + digest)
 *  - Agent tools: fetch_news_now, list_news_sources, clear_seen_posts
 *  - Slash command: /news-status
 */

import { PluginConfigSchema } from "./config/schema.js";
import { NewsService } from "./service/news-service.js";
import { registerFetchNowTool } from "./tools/fetch-now-tool.js";
import { registerListSourcesTool } from "./tools/list-sources-tool.js";
import { registerClearSeenTool } from "./tools/clear-seen-tool.js";
import { registerNewsStatusCommand } from "./commands/news-status-command.js";

// ─── OpenClaw plugin API surface (minimal typing) ─────────────────────────

export interface OpenClawApi {
  config: Record<string, unknown>;
  gateway: {
    call(method: string, params: Record<string, unknown>): Promise<unknown>;
  };
  tools: {
    register(tool: {
      name: string;
      description: string;
      parameters?: Record<string, unknown>;
      handler: (params: Record<string, unknown>) => Promise<string>;
    }): void;
  };
  commands: {
    register(command: {
      name: string;
      description: string;
      handler: (args: string) => Promise<string>;
    }): void;
  };
  onConfigChange?: (callback: (newConfig: Record<string, unknown>) => void) => void;
}

// ─── Plugin registration ──────────────────────────────────────────────────

export default function register(api: OpenClawApi): void {
  // ── Parse & validate config ────────────────────────────────────────────
  const parseResult = PluginConfigSchema.safeParse(api.config);

  if (!parseResult.success) {
    const errors = parseResult.error.errors
      .map((e) => `  ${e.path.join(".")}: ${e.message}`)
      .join("\n");
    throw new Error(`[ai-news-plugin] Invalid configuration:\n${errors}`);
  }

  const config = parseResult.data;

  // ── Create service ─────────────────────────────────────────────────────
  const service = new NewsService(config, api.gateway);

  // ── Register agent tools ───────────────────────────────────────────────
  registerFetchNowTool(api.tools, service);
  registerListSourcesTool(api.tools, config);
  registerClearSeenTool(api.tools);

  // ── Register slash command ─────────────────────────────────────────────
  registerNewsStatusCommand(api.commands, service, config);

  // ── Hot-reload config support (optional) ──────────────────────────────
  if (typeof api.onConfigChange === "function") {
    api.onConfigChange((rawConfig) => {
      const reparse = PluginConfigSchema.safeParse(rawConfig);
      if (reparse.success) {
        service.updateConfig(reparse.data);
        console.log("[ai-news-plugin] Config reloaded.");
      } else {
        console.error("[ai-news-plugin] Config reload failed validation — keeping previous config.");
      }
    });
  }

  // ── Start the background service ───────────────────────────────────────
  service.start();

  console.log("[ai-news-plugin] Plugin registered and service started.");
}
