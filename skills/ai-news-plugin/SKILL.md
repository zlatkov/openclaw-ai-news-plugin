# AI News Digest Plugin

You have access to the AI News Digest plugin, which monitors LinkedIn, X/Twitter, GitHub profiles, and RSS feeds for the user. It filters posts using Claude AI based on the user's configured interests and delivers digests to a specified channel.

## Capabilities

- **Proactive monitoring**: Automatically polls all configured sources every N minutes (default 120)
- **AI-powered relevance filtering**: Each post is scored 0–10 by Claude Haiku against the user's interests
- **Deduplication**: Posts are tracked across runs so the user never sees the same post twice
- **Multi-platform**: Supports X/Twitter, LinkedIn, GitHub, and any RSS/Atom feed
- **API-first, Playwright fallback**: Uses official APIs when credentials are provided; falls back to stealth Playwright scraping

## Available Tools

### `fetch_news_now`
Immediately triggers a news fetch cycle without waiting for the scheduled interval.
- Fetches all configured sources
- Deduplicates against seen posts
- Scores new posts with Claude
- Sends a digest if relevant posts exist
- Returns: summary of fetched/new/scored/sent counts

**When to use**: When the user asks to "check for news now", "run the news digest", or wants an immediate update.

### `list_news_sources`
Shows all configured sources and their current fetch mode (API, Playwright, or fetch).
- Lists each source with platform, label, and mode
- Shows current interests, minRelevanceScore, checkInterval, and notifyChannel

**When to use**: When the user asks "what sources are configured?", "is GitHub using the API?", or "show my news settings".

### `clear_seen_posts`
Resets the deduplication store so all previously seen posts are treated as new.
- Useful for testing or forcing a re-send of a digest
- Reports how many IDs were cleared

**When to use**: When the user says "clear the seen posts", "reset the digest history", or "re-send all posts".

## Slash Command

### `/news-status`
Shows a full status report of the plugin:
- Whether a cycle is currently running
- Last cycle time and results
- Number of seen post IDs in store
- All configuration values
- All sources with their fetch mode

## Configuration Reference

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `interests` | string[] | required | Topics to filter for (e.g. "TypeScript", "AI safety") |
| `checkIntervalMinutes` | number | 120 | Polling frequency |
| `notifyChannel` | string | required | Channel ID or "any" |
| `minRelevanceScore` | number | 6 | Minimum score (0–10) to include in digest |
| `sources` | SourceConfig[] | required | Profiles and feeds to monitor |
| `xApiKey` | string | optional | Twitter/X Bearer Token |
| `githubToken` | string | optional | GitHub PAT |
| `anthropicApiKey` | string | optional | Anthropic key for scoring |

## Extensibility

To add a new platform (e.g. Bluesky):
1. Create `src/adapters/bluesky-adapter.ts` implementing `PlatformAdapter`
2. Add one line in `adapter-registry.ts`: `"bluesky": new BlueskyAdapter()`
3. No changes needed to the service, scorer, or notifier
