import { z } from "zod";

export const SourceConfigSchema = z.object({
  url: z.string().url("Source URL must be a valid URL"),
  platform: z.enum(["x", "linkedin", "github", "rss"]),
  label: z.string().min(1, "Source label cannot be empty"),
  apiKey: z.string().optional(),
});

export const PluginConfigSchema = z.object({
  interests: z
    .array(z.string().min(1))
    .min(1, "At least one interest must be configured"),
  checkIntervalMinutes: z.number().positive().default(120),
  notifyChannel: z.string().min(1, "notifyChannel is required"),
  minRelevanceScore: z.number().min(0).max(10).default(6),
  sources: z
    .array(SourceConfigSchema)
    .min(1, "At least one source must be configured"),
  xApiKey: z.string().optional(),
  githubToken: z.string().optional(),
  anthropicApiKey: z.string().optional(),
});

export type PluginConfigInput = z.input<typeof PluginConfigSchema>;
export type PluginConfig = z.output<typeof PluginConfigSchema>;
