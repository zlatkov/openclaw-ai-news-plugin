import Parser from "rss-parser";
import { BaseAdapter } from "./base-adapter.js";
import type { Post, SourceConfig, PluginConfig } from "../types/index.js";

const parser = new Parser({ timeout: 10_000 });

export class RssAdapter extends BaseAdapter {
  readonly platform = "rss";

  async fetchPosts(source: SourceConfig, _config: PluginConfig): Promise<Post[]> {
    return this.safeCall(`RSS(${source.label})`, async () => {
      const feed = await parser.parseURL(source.url);
      const posts: Post[] = [];

      for (const item of feed.items ?? []) {
        const text = item.contentSnippet ?? item.content ?? item.title ?? "";
        if (!text.trim()) continue;

        const url = item.link ?? source.url;
        const publishedAt = item.isoDate ?? item.pubDate ?? new Date().toISOString();

        posts.push({
          id: this.makeId("rss", source.label, url + text.slice(0, 200)),
          platform: "rss",
          sourceLabel: source.label,
          author: item.creator ?? feed.title ?? source.label,
          text,
          url,
          publishedAt,
        });
      }

      return posts;
    });
  }
}
