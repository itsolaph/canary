import { internalMutation, mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const listEcosystemTiles = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("ecosystemTiles").collect();
  },
});

export const upsertEcosystemTile = mutation({
  args: {
    slug: v.string(),
    partnerName: v.string(),
    docsUrl: v.string(),
    language: v.string(),
    verdict: v.union(
      v.literal("pass"),
      v.literal("drift"),
      v.literal("needs_credentials")
    ),
    verdictTier: v.string(),
    runnableScore: v.number(),
    snippetsChecked: v.number(),
    snippetsPassed: v.number(),
    snippetsCredentials: v.number(),
    snippetsDrift: v.number(),
    lastCheckedIso: v.string(),
    highlightNote: v.string(),
    sampleSnippet: v.string(),
    suggestedPatch: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("ecosystemTiles")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .first();
    if (existing) {
      await ctx.db.patch(existing._id, args);
      return existing._id;
    }
    return await ctx.db.insert("ecosystemTiles", args);
  },
});

export const markScheduledHeartbeat = internalMutation({
  args: {},
  handler: async (ctx) => {
    const tiles = await ctx.db.query("ecosystemTiles").collect();
    const nowIso = new Date().toISOString();
    for (const tile of tiles) {
      await ctx.db.patch(tile._id, { lastCheckedIso: nowIso });
    }
    return { refreshed: tiles.length, at: nowIso };
  },
});
