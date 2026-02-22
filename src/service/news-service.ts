import { getAdapter } from "../adapters/adapter-registry.js";
import { scorePosts } from "../scoring/relevance-scorer.js";
import { hasBeenSeen, markAllAsSeen } from "../store/seen-posts-store.js";
import { sendDigest } from "../gateway/notifier.js";
import type { PluginConfig, Post, ScoredPost } from "../types/index.js";
import type { GatewayApi } from "../gateway/notifier.js";

export interface CycleResult {
  fetched: number;
  newPosts: number;
  scored: number;
  sent: number;
}

export class NewsService {
  private config: PluginConfig;
  private gateway: GatewayApi;
  private intervalHandle: ReturnType<typeof setInterval> | null = null;
  private running = false;
  private lastCycleAt: Date | null = null;
  private lastCycleResult: CycleResult | null = null;

  constructor(config: PluginConfig, gateway: GatewayApi) {
    this.config = config;
    this.gateway = gateway;
  }

  /** Start the background polling loop */
  start(): void {
    if (this.intervalHandle) return;

    const intervalMs = this.config.checkIntervalMinutes * 60_000;

    console.log(
      `[ai-news-plugin] Starting — polling every ${this.config.checkIntervalMinutes} min, ` +
      `${this.config.sources.length} source(s) configured.`
    );

    // Run immediately on start, then on interval
    void this.runCycle();
    this.intervalHandle = setInterval(() => void this.runCycle(), intervalMs);
  }

  /** Stop the background polling loop */
  stop(): void {
    if (this.intervalHandle) {
      clearInterval(this.intervalHandle);
      this.intervalHandle = null;
    }
    console.log("[ai-news-plugin] Service stopped.");
  }

  /** Update config (e.g., after hot reload) */
  updateConfig(config: PluginConfig): void {
    this.config = config;
  }

  getLastCycleAt(): Date | null { return this.lastCycleAt; }
  getLastCycleResult(): CycleResult | null { return this.lastCycleResult; }
  isRunning(): boolean { return this.running; }

  /**
   * Execute one full fetch → dedup → score → filter → notify cycle.
   * A mutex guard prevents overlapping runs.
   */
  async runCycle(): Promise<CycleResult> {
    if (this.running) {
      console.warn("[ai-news-plugin] Cycle already in progress, skipping.");
      return { fetched: 0, newPosts: 0, scored: 0, sent: 0 };
    }

    this.running = true;

    try {
      // ── 1. Fetch from all sources ───────────────────────────────────────
      const allPosts: Post[] = [];
      for (const source of this.config.sources) {
        const adapter = getAdapter(source, this.config);
        const posts = await adapter.fetchPosts(source, this.config);
        allPosts.push(...posts);
      }

      console.log(`[ai-news-plugin] Fetched ${allPosts.length} total posts.`);

      // ── 2. Deduplicate ──────────────────────────────────────────────────
      const newPosts: Post[] = [];
      for (const post of allPosts) {
        if (!(await hasBeenSeen(post.id))) {
          newPosts.push(post);
        }
      }

      console.log(`[ai-news-plugin] ${newPosts.length} new (unseen) posts.`);

      // ── 3. Score with Claude ────────────────────────────────────────────
      const scored: ScoredPost[] = newPosts.length > 0
        ? await scorePosts(newPosts, this.config)
        : [];

      // ── 4. Filter by minimum relevance score ────────────────────────────
      const relevant = scored.filter(
        (p) => p.relevanceScore >= this.config.minRelevanceScore
      );

      console.log(
        `[ai-news-plugin] ${relevant.length} posts passed score threshold ` +
        `(min=${this.config.minRelevanceScore}).`
      );

      // ── 5. Mark ALL new posts as seen (not just relevant ones) ──────────
      await markAllAsSeen(newPosts.map((p) => p.id));

      // ── 6. Send digest ──────────────────────────────────────────────────
      if (relevant.length > 0) {
        await sendDigest(relevant, this.config, this.gateway);
      } else {
        console.log("[ai-news-plugin] No relevant posts to send.");
      }

      const result: CycleResult = {
        fetched: allPosts.length,
        newPosts: newPosts.length,
        scored: scored.length,
        sent: relevant.length,
      };

      this.lastCycleAt = new Date();
      this.lastCycleResult = result;

      return result;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`[ai-news-plugin] Cycle error: ${message}`);
      return { fetched: 0, newPosts: 0, scored: 0, sent: 0 };
    } finally {
      this.running = false;
    }
  }
}
