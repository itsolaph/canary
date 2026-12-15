import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  projects: defineTable({
    slug: v.string(),
    title: v.string(),
    tagline: v.string(),
    sourceUrl: v.string(),
    sourceKind: v.union(v.literal("fixture"), v.literal("external_url")),
    fixtureDirName: v.optional(v.string()),
    badge: v.string(),
    lastStatus: v.string(),
    lastCheckedAt: v.number(),
  }).index("by_slug", ["slug"]),

  runs: defineTable({
    runId: v.string(),
    mode: v.union(v.literal("live"), v.literal("verified_replay")),
    projectSlug: v.string(),
    projectTitle: v.string(),
    sourceUrl: v.string(),
    sourceKind: v.union(v.literal("fixture"), v.literal("external_url")),
    status: v.string(),
    verdictTier: v.string(),
    sandboxId: v.optional(v.string()),
    mastraRunId: v.optional(v.string()),
    firecrawlScrapeId: v.optional(v.string()),
    sentryEventId: v.optional(v.string()),
    startedAtMs: v.number(),
    completedAtMs: v.optional(v.number()),
    timeToFirstFailureMs: v.optional(v.number()),
    sectionsJson: v.string(),
    stepsJson: v.string(),
    stepResultsJson: v.string(),
  })
    .index("by_runId", ["runId"])
    .index("by_project_started", ["projectSlug", "startedAtMs"])
    .index("by_started", ["startedAtMs"]),

  runEvents: defineTable({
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
  }).index("by_run_seq", ["runId", "seq"]),

  findings: defineTable({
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
  }).index("by_runId", ["runId"]),

  verificationRuns: defineTable({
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
  }).index("by_runId", ["runId"]),

  ecosystemTiles: defineTable({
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
  }).index("by_slug", ["slug"]),
});
