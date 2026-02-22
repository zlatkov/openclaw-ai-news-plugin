// ─── Source configuration ──────────────────────────────────────────────────

export interface SourceConfig {
  /** Profile URL or RSS feed URL */
  url: string;
  /** Platform identifier */
  platform: "x" | "linkedin" | "github" | "rss";
  /** Human-readable label shown in digests and tool output */
  label: string;
  /** Optional per-source API key override */
  apiKey?: string;
}

// ─── Plugin configuration ─────────────────────────────────────────────────

export interface PluginConfig {
  /** Topics the user cares about */
  interests: string[];
  /** Polling interval in minutes (default: 120) */
  checkIntervalMinutes: number;
  /** OpenClaw channel ID or "any" */
  notifyChannel: string;
  /** Minimum relevance score to include in digest (0-10, default: 6) */
  minRelevanceScore: number;
  /** Sources to monitor */
  sources: SourceConfig[];
  /** Twitter/X Bearer Token */
  xApiKey?: string;
  /** GitHub Personal Access Token */
  githubToken?: string;
  /** Anthropic API key */
  anthropicApiKey?: string;
}

// ─── Post ─────────────────────────────────────────────────────────────────

export interface Post {
  /** Stable deduplication ID (platform:sourceLabel:hash) */
  id: string;
  platform: string;
  /** Human-readable source label from config */
  sourceLabel: string;
  author: string;
  /** Full post text (capped at 1,500 chars before scoring) */
  text: string;
  /** Canonical URL to the post */
  url: string;
  /** ISO 8601 timestamp */
  publishedAt: string;
}

// ─── Scored post ──────────────────────────────────────────────────────────

export interface ScoredPost extends Post {
  /** 0–10 relevance score assigned by Claude */
  relevanceScore: number;
  /** One-sentence reason from Claude */
  relevanceReason: string;
}

// ─── Platform adapter contract ────────────────────────────────────────────

export interface PlatformAdapter {
  /** Matches SourceConfig.platform */
  readonly platform: string;
  fetchPosts(source: SourceConfig, config: PluginConfig): Promise<Post[]>;
}

// ─── Seen-posts store DB shape ────────────────────────────────────────────

export interface SeenPostsDb {
  seenIds: string[];
}
