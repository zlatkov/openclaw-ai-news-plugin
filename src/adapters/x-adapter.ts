import { TwitterApi } from "twitter-api-v2";
import { BaseAdapter } from "./base-adapter.js";
import { withStealthPage } from "./playwright-utils.js";
import type { Post, SourceConfig, PluginConfig } from "../types/index.js";

/**
 * Extract Twitter/X username from a profile URL.
 * Accepts: https://twitter.com/username or https://x.com/username
 */
function extractUsername(url: string): string | null {
  try {
    const { pathname } = new URL(url);
    const parts = pathname.split("/").filter(Boolean);
    return parts[0] ?? null;
  } catch {
    return null;
  }
}

export class XAdapter extends BaseAdapter {
  readonly platform = "x";

  async fetchPosts(source: SourceConfig, config: PluginConfig): Promise<Post[]> {
    const bearerToken = source.apiKey ?? config.xApiKey;

    if (bearerToken) {
      return this.fetchViaApi(source, bearerToken);
    }
    return this.fetchViaPlaywright(source);
  }

  // ── Twitter API v2 path ───────────────────────────────────────────────────

  private async fetchViaApi(source: SourceConfig, bearerToken: string): Promise<Post[]> {
    return this.safeCall(`X API(${source.label})`, async () => {
      const username = extractUsername(source.url);
      if (!username) throw new Error(`Cannot extract X username from: ${source.url}`);

      const client = new TwitterApi(bearerToken);
      const user = await client.v2.userByUsername(username, {
        "user.fields": ["id", "name"],
      });

      if (!user.data) throw new Error(`User not found: ${username}`);

      const timeline = await client.v2.userTimeline(user.data.id, {
        max_results: 20,
        "tweet.fields": ["created_at", "text"],
        exclude: ["retweets", "replies"],
      });

      const posts: Post[] = [];
      for (const tweet of timeline.data.data ?? []) {
        posts.push({
          id: this.makeId("x", source.label, tweet.id),
          platform: "x",
          sourceLabel: source.label,
          author: username,
          text: tweet.text,
          url: `https://x.com/${username}/status/${tweet.id}`,
          publishedAt: tweet.created_at ?? new Date().toISOString(),
        });
      }

      return posts;
    });
  }

  // ── Playwright fallback ───────────────────────────────────────────────────

  private async fetchViaPlaywright(source: SourceConfig): Promise<Post[]> {
    return this.safeCall(`X Playwright(${source.label})`, async () => {
      const username = extractUsername(source.url);
      if (!username) throw new Error(`Cannot extract X username from: ${source.url}`);

      return withStealthPage(async (page) => {
        await page.goto(`https://x.com/${username}`, {
          waitUntil: "networkidle",
          timeout: 30_000,
        });

        // Wait for tweet articles to appear
        await page.waitForSelector("article[data-testid='tweet']", { timeout: 15_000 }).catch(() => undefined);

        const tweets = await page.$$eval(
          "article[data-testid='tweet']",
          (articles) =>
            articles.slice(0, 20).map((article) => {
              const textEl = article.querySelector("[data-testid='tweetText']");
              const timeEl = article.querySelector("time");
              const linkEl = article.querySelector("a[href*='/status/']");
              return {
                text: (textEl as HTMLElement | null)?.innerText?.trim() ?? "",
                publishedAt: timeEl?.getAttribute("datetime") ?? new Date().toISOString(),
                url: (linkEl as HTMLAnchorElement | null)?.href ?? `https://x.com/${username}`,
              };
            })
        );

        return tweets
          .filter((t) => t.text)
          .map((t) => ({
            id: this.makeId("x", source.label, t.url + t.text.slice(0, 200)),
            platform: "x",
            sourceLabel: source.label,
            author: username,
            text: t.text,
            url: t.url,
            publishedAt: t.publishedAt,
          }));
      });
    });
  }
}
