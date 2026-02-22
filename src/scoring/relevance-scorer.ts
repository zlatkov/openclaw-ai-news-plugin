import Anthropic from "@anthropic-ai/sdk";
import type { Post, ScoredPost, PluginConfig } from "../types/index.js";

const MAX_TEXT_LENGTH = 1_500;

interface ScoreResult {
  score: number;
  reason: string;
}

function buildPrompt(post: Post, interests: string[]): string {
  const truncatedText = post.text.slice(0, MAX_TEXT_LENGTH);
  const interestList = interests.map((i) => `- ${i}`).join("\n");

  return `You are a relevance filter for a personal news digest. Score the following post based on how relevant it is to the user's interests.

User interests:
${interestList}

Post:
Platform: ${post.platform}
Author: ${post.author}
Text: ${truncatedText}

Respond with a JSON object only (no markdown, no explanation outside JSON):
{"score": <integer 0-10>, "reason": "<one sentence>"}

Scoring guide:
- 0-3: Not relevant to any interest
- 4-6: Loosely related or tangentially useful
- 7-9: Directly relevant to one or more interests
- 10: Extremely high-value signal for these interests`;
}

function parseScoreResult(text: string): ScoreResult {
  // Strip any markdown code fences if present
  const cleaned = text.replace(/```[a-z]*\n?/gi, "").trim();

  try {
    const parsed = JSON.parse(cleaned) as { score?: unknown; reason?: unknown };
    const score = Math.min(10, Math.max(0, Math.round(Number(parsed.score ?? 0))));
    const reason = typeof parsed.reason === "string" ? parsed.reason : "No reason provided.";
    return { score, reason };
  } catch {
    // Fallback: try to extract score with regex
    const match = /["']?score["']?\s*:\s*(\d+)/i.exec(text);
    if (match) {
      return { score: parseInt(match[1], 10), reason: "Score extracted from partial response." };
    }
    return { score: 0, reason: "Failed to parse scoring response." };
  }
}

/**
 * Scores a batch of posts for relevance to the user's interests using
 * claude-haiku-4-5. Posts are processed in series to respect rate limits.
 */
export async function scorePosts(
  posts: Post[],
  config: PluginConfig
): Promise<ScoredPost[]> {
  if (posts.length === 0) return [];

  if (!config.anthropicApiKey) {
    console.warn(
      "[ai-news-plugin] No Anthropic API key configured. " +
      "All posts will receive relevanceScore=0 and will be filtered out unless minRelevanceScore=0."
    );
    return posts.map((p) => ({
      ...p,
      relevanceScore: 0,
      relevanceReason: "Scoring skipped: no Anthropic API key configured.",
    }));
  }

  const client = new Anthropic({ apiKey: config.anthropicApiKey });
  const scored: ScoredPost[] = [];

  for (const post of posts) {
    try {
      const message = await client.messages.create({
        model: "claude-haiku-4-5-20251001",
        max_tokens: 128,
        messages: [
          {
            role: "user",
            content: buildPrompt(post, config.interests),
          },
        ],
      });

      const responseText =
        message.content[0]?.type === "text" ? message.content[0].text : "";
      const { score, reason } = parseScoreResult(responseText);

      scored.push({ ...post, relevanceScore: score, relevanceReason: reason });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`[ai-news-plugin] Scoring failed for post ${post.id}: ${message}`);
      scored.push({ ...post, relevanceScore: 0, relevanceReason: "Scoring error." });
    }
  }

  return scored;
}
