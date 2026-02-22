import { BaseAdapter } from "./base-adapter.js";
import { withStealthPage } from "./playwright-utils.js";
import type { Post, SourceConfig, PluginConfig } from "../types/index.js";

/**
 * Extract LinkedIn username/company from a profile URL.
 * Accepts: https://linkedin.com/in/username or https://linkedin.com/company/name
 */
function extractHandle(url: string): { type: "in" | "company"; handle: string } | null {
  try {
    const { pathname } = new URL(url);
    const parts = pathname.split("/").filter(Boolean);
    if (parts[0] === "in" && parts[1]) return { type: "in", handle: parts[1] };
    if (parts[0] === "company" && parts[1]) return { type: "company", handle: parts[1] };
    return null;
  } catch {
    return null;
  }
}

export class LinkedInAdapter extends BaseAdapter {
  readonly platform = "linkedin";

  async fetchPosts(source: SourceConfig, _config: PluginConfig): Promise<Post[]> {
    return this.safeCall(`LinkedIn(${source.label})`, async () => {
      const handle = extractHandle(source.url);
      if (!handle) throw new Error(`Cannot extract LinkedIn handle from: ${source.url}`);

      return withStealthPage(async (page) => {
        // LinkedIn requires login for most content; we attempt the public activity page
        const activityUrl =
          handle.type === "in"
            ? `https://www.linkedin.com/in/${handle.handle}/recent-activity/all/`
            : `https://www.linkedin.com/company/${handle.handle}/posts/`;

        await page.goto(activityUrl, { waitUntil: "domcontentloaded", timeout: 30_000 });

        // LinkedIn often redirects to login — detect and bail gracefully
        const currentUrl = page.url();
        if (currentUrl.includes("linkedin.com/login") || currentUrl.includes("linkedin.com/authwall")) {
          console.warn(
            `[ai-news-plugin] LinkedIn(${source.label}): redirected to login page. ` +
            "LinkedIn requires authentication to view activity. No posts fetched."
          );
          return [];
        }

        // Wait for posts to render
        await page.waitForSelector(".feed-shared-update-v2", { timeout: 10_000 }).catch(() => undefined);

        const posts = await page.$$eval(
          ".feed-shared-update-v2",
          (els, label) =>
            els.slice(0, 20).map((el) => {
              const textEl = el.querySelector(".feed-shared-text, .update-components-text");
              const timeEl = el.querySelector("time, .feed-shared-actor__sub-description");
              const linkEl = el.querySelector("a[href*='/posts/'], a[href*='/activity/']");
              return {
                author: label as string,
                text: (textEl as HTMLElement | null)?.innerText?.trim() ?? "",
                publishedAt: timeEl?.getAttribute("datetime") ?? new Date().toISOString(),
                url: (linkEl as HTMLAnchorElement | null)?.href ?? activityUrl,
              };
            }),
          source.label
        );

        return posts
          .filter((p) => p.text)
          .map((p) => ({
            id: this.makeId("linkedin", source.label, p.url + p.text.slice(0, 200)),
            platform: "linkedin",
            sourceLabel: source.label,
            author: p.author,
            text: p.text,
            url: p.url,
            publishedAt: p.publishedAt,
          }));
      });
    });
  }
}
