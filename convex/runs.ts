import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const createRun = mutation({
  args: {
    runId: v.string(),
    mode: v.union(v.literal("live"), v.literal("verified_replay")),
    projectSlug: v.string(),
    projectTitle: v.string(),
    sourceUrl: v.string(),
    sourceKind: v.union(v.literal("fixture"), v.literal("external_url")),
    status: v.string(),
    verdictTier: v.string(),
    startedAtMs: v.number(),
    sectionsJson: v.string(),
    stepsJson: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("runs")
      .withIndex("by_runId", (q) => q.eq("runId", args.runId))
      .first();
    if (existing) return existing._id;

    return await ctx.db.insert("runs", {
      ...args,
      stepResultsJson: "[]",
    });
  },
});

export const updateRunState = mutation({
  args: {
    runId: v.string(),
    status: v.optional(v.string()),
    verdictTier: v.optional(v.string()),
    sandboxId: v.optional(v.string()),
    mastraRunId: v.optional(v.string()),
    firecrawlScrapeId: v.optional(v.string()),
    sentryEventId: v.optional(v.string()),
    completedAtMs: v.optional(v.number()),
    timeToFirstFailureMs: v.optional(v.number()),
    sectionsJson: v.optional(v.string()),
    stepsJson: v.optional(v.string()),
    stepResultsJson: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("runs")
      .withIndex("by_runId", (q) => q.eq("runId", args.runId))
      .first();
    if (!existing) return null;

    const patch: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(args)) {
      if (k !== "runId" && val !== undefined) {
        patch[k] = val;
      }
    }
    await ctx.db.patch(existing._id, patch);
    return existing._id;
  },
});

export const saveFinding = mutation({
  args: {
    runId: v.string(),
    failureClass: v.string(),
    summary: v.string(),
    offendingSectionId: v.string(),
    offendingCommand: v.string(),
    rootCause: v.string(),
    suggestedDiff: v.string(),
    patchActionJson: v.string(),
    sentryEventId: v.optional(v.string()),
    createdAtMs: v.number(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("findings")
      .withIndex("by_runId", (q) => q.eq("runId", args.runId))
      .first();
    if (existing) {
      await ctx.db.patch(existing._id, args);
      return existing._id;
    }
    return await ctx.db.insert("findings", args);
  },
});

export const saveVerification = mutation({
  args: {
    runId: v.string(),
    status: v.union(
      v.literal("idle"),
      v.literal("running"),
      v.literal("passed"),
      v.literal("failed")
    ),
    sandboxId: v.optional(v.string()),
    appliedPatchLabel: v.string(),
    stdout: v.string(),
    durationMs: v.number(),
    verifiedAtMs: v.number(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("verificationRuns")
      .withIndex("by_runId", (q) => q.eq("runId", args.runId))
      .first();
    if (existing) {
      await ctx.db.patch(existing._id, args);
      return existing._id;
    }
    return await ctx.db.insert("verificationRuns", args);
  },
});

export const getRunBundle = query({
  args: { runId: v.string() },
  handler: async (ctx, args) => {
    const run = await ctx.db
      .query("runs")
      .withIndex("by_runId", (q) => q.eq("runId", args.runId))
      .first();
    if (!run) return null;

    const events = await ctx.db
      .query("runEvents")
      .withIndex("by_run_seq", (q) => q.eq("runId", args.runId))
      .order("asc")
      .collect();

    const finding = await ctx.db
      .query("findings")
      .withIndex("by_runId", (q) => q.eq("runId", args.runId))
      .first();

    const verification = await ctx.db
      .query("verificationRuns")
      .withIndex("by_runId", (q) => q.eq("runId", args.runId))
      .first();

    return {
      run,
      events,
      finding,
      verification,
    };
  },
});

export const listRecentRuns = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const cap = Math.min(args.limit ?? 12, 30);
    return await ctx.db
      .query("runs")
      .withIndex("by_started")
      .order("desc")
      .take(cap);
  },
});
