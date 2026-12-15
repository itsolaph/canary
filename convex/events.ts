import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const appendEvent = mutation({
  args: {
    runId: v.string(),
    seq: v.number(),
    kind: v.string(),
    timestampMs: v.number(),
    stepNumber: v.optional(v.number()),
    sectionId: v.optional(v.string()),
    stream: v.optional(
      v.union(v.literal("stdout"), v.literal("stderr"), v.literal("system"))
    ),
    message: v.string(),
    detail: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("runEvents", args);
  },
});

export const listRunEvents = query({
  args: { runId: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("runEvents")
      .withIndex("by_run_seq", (q) => q.eq("runId", args.runId))
      .order("asc")
      .collect();
  },
});
