import type { ScoredPost, PluginConfig } from "../types/index.js";

// Minimal typing for the OpenClaw gateway API passed into the register function
export interface GatewayApi {
  call(method: string, params: Record<string, unknown>): Promise<unknown>;
}

const PLATFORM_EMOJI: Record<string, string> = {
  x: "🐦",
  linkedin: "💼",
  github: "🐙",
  rss: "📰",
};

/**
 * Formats a list of scored posts into a human-readable digest message (Markdown).
 */
export function formatDigestMessage(posts: ScoredPost[], runAt: Date): string {
  const header = `## 📬 AI News Digest — ${runAt.toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  })}`;

  const lines: string[] = [header, ""];

  // Group by source label
  const bySource = new Map<string, ScoredPost[]>();
  for (const post of posts) {
    const group = bySource.get(post.sourceLabel) ?? [];
    group.push(post);
    bySource.set(post.sourceLabel, group);
  }

  for (const [label, sourcePosts] of bySource) {
    const emoji = PLATFORM_EMOJI[sourcePosts[0]?.platform ?? ""] ?? "🔗";
    lines.push(`### ${emoji} ${label}`);

    for (const post of sourcePosts) {
      const score = `**Score ${post.relevanceScore}/10**`;
      const reason = post.relevanceReason;
      const shortText =
        post.text.length > 280 ? post.text.slice(0, 277) + "…" : post.text;

      lines.push(`- ${score} — ${reason}`);
      lines.push(`  > ${shortText}`);
      lines.push(`  [View post](${post.url})`);
      lines.push("");
    }
  }

  if (posts.length === 0) {
    lines.push("_No new relevant posts found this cycle._");
  }

  return lines.join("\n");
}

/**
 * Sends the digest to the configured OpenClaw channel via the gateway.
 */
export async function sendDigest(
  posts: ScoredPost[],
  config: PluginConfig,
  gateway: GatewayApi
): Promise<void> {
  const message = formatDigestMessage(posts, new Date());

  await gateway.call("message.send", {
    channel: config.notifyChannel,
    content: message,
    metadata: {
      plugin: "ai-news-plugin",
      postCount: posts.length,
    },
  });

  console.log(
    `[ai-news-plugin] Sent digest with ${posts.length} post(s) to channel "${config.notifyChannel}"`
  );
}
