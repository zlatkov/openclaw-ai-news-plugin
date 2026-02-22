import { Octokit } from "@octokit/rest";
import { BaseAdapter } from "./base-adapter.js";
import { withStealthPage } from "./playwright-utils.js";
import type { Post, SourceConfig, PluginConfig } from "../types/index.js";

/**
 * Extract GitHub username from a profile URL.
 * Accepts: https://github.com/username or https://github.com/username/repo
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

export class GitHubAdapter extends BaseAdapter {
  readonly platform = "github";

  async fetchPosts(source: SourceConfig, config: PluginConfig): Promise<Post[]> {
    const token = source.apiKey ?? config.githubToken;

    if (token) {
      return this.fetchViaApi(source, token);
    }
    return this.fetchViaPlaywright(source);
  }

  // ── API path ──────────────────────────────────────────────────────────────

  private async fetchViaApi(source: SourceConfig, token: string): Promise<Post[]> {
    return this.safeCall(`GitHub API(${source.label})`, async () => {
      const username = extractUsername(source.url);
      if (!username) throw new Error(`Cannot extract GitHub username from: ${source.url}`);

      const octokit = new Octokit({ auth: token });
      const { data: events } = await octokit.activity.listPublicEventsForUser({
        username,
        per_page: 30,
      });

      const posts: Post[] = [];

      for (const event of events) {
        let text = "";
        let url = `https://github.com/${username}`;

        if (event.type === "PushEvent") {
          const commits = (event.payload as { commits?: { message: string }[] }).commits ?? [];
          text = commits.map((c) => c.message).join(" | ");
          url = `https://github.com/${username}`;
        } else if (event.type === "CreateEvent") {
          const payload = event.payload as { ref_type?: string; ref?: string };
          text = `Created ${payload.ref_type ?? "ref"}: ${payload.ref ?? ""}`;
        } else if (event.type === "IssuesEvent") {
          const payload = event.payload as { action?: string; issue?: { title: string; html_url: string } };
          text = `${payload.action ?? "updated"} issue: ${payload.issue?.title ?? ""}`;
          url = payload.issue?.html_url ?? url;
        } else if (event.type === "PullRequestEvent") {
          const payload = event.payload as { action?: string; pull_request?: { title: string; html_url: string } };
          text = `${payload.action ?? "updated"} PR: ${payload.pull_request?.title ?? ""}`;
          url = payload.pull_request?.html_url ?? url;
        } else if (event.type === "ReleaseEvent") {
          const payload = event.payload as { action?: string; release?: { name: string; html_url: string } };
          text = `${payload.action ?? "published"} release: ${payload.release?.name ?? ""}`;
          url = payload.release?.html_url ?? url;
        } else {
          continue; // skip less useful events
        }

        if (!text.trim()) continue;

        posts.push({
          id: this.makeId("github", source.label, event.id + text),
          platform: "github",
          sourceLabel: source.label,
          author: username,
          text,
          url,
          publishedAt: event.created_at ?? new Date().toISOString(),
        });
      }

      return posts;
    });
  }

  // ── Playwright fallback ───────────────────────────────────────────────────

  private async fetchViaPlaywright(source: SourceConfig): Promise<Post[]> {
    return this.safeCall(`GitHub Playwright(${source.label})`, async () => {
      const username = extractUsername(source.url);
      if (!username) throw new Error(`Cannot extract GitHub username from: ${source.url}`);

      return withStealthPage(async (page) => {
        await page.goto(`https://github.com/${username}`, { waitUntil: "domcontentloaded", timeout: 30_000 });

        const items = await page.$$eval(
          ".js-contribution-activity-listing .Box-row, [data-hovercard-type='repository'] .f5",
          (els) =>
            els.slice(0, 20).map((el) => ({
              text: (el as HTMLElement).innerText?.trim() ?? "",
              url: (el.querySelector("a") as HTMLAnchorElement | null)?.href ?? "",
            }))
        );

        return items
          .filter((i) => i.text)
          .map((item) => ({
            id: this.makeId("github", source.label, item.url + item.text.slice(0, 200)),
            platform: "github",
            sourceLabel: source.label,
            author: username,
            text: item.text,
            url: item.url || `https://github.com/${username}`,
            publishedAt: new Date().toISOString(),
          }));
      });
    });
  }
}
