"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useConvexReady } from "@/components/ConvexClientProvider";
import type { CanaryRunBundle } from "@/lib/types";

interface ConvexRecentRunsBarProps {
  activeRunId: string;
  onSelectConvexRun: (bundle: CanaryRunBundle) => void;
  integrations?: {
    convex: boolean;
    daytona: boolean;
    firecrawlKeyed: boolean;
    mastra: boolean;
    sentry: boolean;
  } | null;
}

function ConvexRunsList({
  activeRunId,
  onSelectConvexRun,
}: {
  activeRunId: string;
  onSelectConvexRun: (bundle: CanaryRunBundle) => void;
}) {
  const recentRuns = useQuery(api.runs.listRecentRuns, { limit: 6 });
  const selectedBundle = useQuery(
    api.runs.getRunBundle,
    activeRunId.startsWith("run-") ? { runId: activeRunId } : "skip"
  );

  if (!recentRuns || recentRuns.length === 0) {
    return (
      <p className="text-[13px] text-white/65">
        Convex realtime connected — click Run Live to persist an audit event
        stream.
      </p>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      {recentRuns.map((run) => {
        const isSelected = run.runId === activeRunId;
        const dotColor =
          run.status === "passed"
            ? "bg-[#32d583]"
            : run.status === "failed"
              ? "bg-[#f97066]"
              : "bg-[#7dd3fc]";

        return (
          <button
            key={run._id}
            type="button"
            onClick={() => {
              if (selectedBundle && selectedBundle.run.runId === run.runId) {
                onSelectConvexRun({
                  runId: selectedBundle.run.runId,
                  mode: selectedBundle.run.mode,
                  projectSlug: selectedBundle.run.projectSlug,
                  projectTitle: selectedBundle.run.projectTitle,
                  sourceUrl: selectedBundle.run.sourceUrl,
                  sourceKind: selectedBundle.run.sourceKind,
                  status: selectedBundle.run.status as CanaryRunBundle["status"],
                  verdictTier: selectedBundle.run
                    .verdictTier as CanaryRunBundle["verdictTier"],
                  sandboxId: selectedBundle.run.sandboxId,
                  mastraRunId: selectedBundle.run.mastraRunId,
                  firecrawlScrapeId: selectedBundle.run.firecrawlScrapeId,
                  sentryEventId: selectedBundle.run.sentryEventId,
                  startedAtMs: selectedBundle.run.startedAtMs,
                  completedAtMs: selectedBundle.run.completedAtMs,
                  timeToFirstFailureMs:
                    selectedBundle.run.timeToFirstFailureMs,
                  sections: JSON.parse(selectedBundle.run.sectionsJson),
                  steps: JSON.parse(selectedBundle.run.stepsJson),
                  stepResults: JSON.parse(selectedBundle.run.stepResultsJson),
                  events: selectedBundle.events.map((e) => ({
                    seq: e.seq,
                    kind: e.kind as CanaryRunBundle["events"][number]["kind"],
                    timestampMs: e.timestampMs,
                    stepNumber: e.stepNumber,
                    sectionId: e.sectionId,
                    stream: e.stream,
                    message: e.message,
                    detail: e.detail,
                  })),
                  finding: selectedBundle.finding
                    ? {
                        failureClass: selectedBundle.finding
                          .failureClass as NonNullable<
                          CanaryRunBundle["finding"]
                        >["failureClass"],
                        summary: selectedBundle.finding.summary,
                        offendingSectionId:
                          selectedBundle.finding.offendingSectionId,
                        offendingCommand:
                          selectedBundle.finding.offendingCommand,
                        rootCause: selectedBundle.finding.rootCause,
                        suggestedDiff: selectedBundle.finding.suggestedDiff,
                        patchAction: JSON.parse(
                          selectedBundle.finding.patchActionJson
                        ),
                        sentryEventId: selectedBundle.finding.sentryEventId,
                      }
                    : undefined,
                  verification: selectedBundle.verification
                    ? {
                        status: selectedBundle.verification.status,
                        sandboxId: selectedBundle.verification.sandboxId,
                        appliedPatchLabel:
                          selectedBundle.verification.appliedPatchLabel,
                        stdout: selectedBundle.verification.stdout,
                        durationMs: selectedBundle.verification.durationMs,
                        verifiedAtMs: selectedBundle.verification.verifiedAtMs,
                      }
                    : undefined,
                });
              }
            }}
            className={`inline-flex cursor-pointer items-center gap-2 border px-3.5 py-1.5 font-mono text-[11.5px] transition ${
              isSelected
                ? "border-white bg-white text-[#1421a5]"
                : "border-white/25 text-white/85 hover:border-white hover:text-white"
            }`}
          >
            <span className={`h-1.5 w-1.5 ${dotColor}`} />
            <span>{run.projectSlug}</span>
            <span className="opacity-70">{run.status}</span>
          </button>
        );
      })}
    </div>
  );
}

export function ConvexRecentRunsBar({
  activeRunId,
  onSelectConvexRun,
  integrations,
}: ConvexRecentRunsBarProps) {
  const ready = useConvexReady();

  const stack = [
    { name: "Convex", on: integrations?.convex ?? ready },
    { name: "Firecrawl", on: integrations?.firecrawlKeyed ?? false },
    { name: "Mastra", on: integrations?.mastra ?? true },
    { name: "Daytona", on: integrations?.daytona ?? false },
    { name: "Sentry", on: integrations?.sentry ?? false },
  ];

  return (
    <footer className="bg-[#1421a5] text-white">
      <div className="mx-auto max-w-[1360px] px-8 py-16">
        <div className="grid grid-cols-1 gap-10 border-b border-white/20 pb-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="flex items-center gap-2.5 text-[20px] font-medium tracking-[-0.02em]">
              <span className="inline-block h-3 w-3 bg-white" />
              <span>Canary</span>
            </div>
            <p className="mt-3 max-w-sm text-[14px] leading-[1.6] text-white/75">
              Executable documentation CI built for Build Break (Shipmas) Week
              1. Catch silent quickstart drift before your next developer hits
              it.
            </p>
          </div>

          <div className="lg:col-span-7">
            <p className="mb-3 text-[12px] font-semibold tracking-[0.08em] text-white/70 uppercase">
              Recent Convex Realtime Runs
            </p>
            {ready ? (
              <ConvexRunsList
                activeRunId={activeRunId}
                onSelectConvexRun={onSelectConvexRun}
              />
            ) : (
              <p className="text-[13px] text-white/65">
                Verified replay active · connect Convex URL for live event feed.
              </p>
            )}
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 text-[12.5px] text-white/75">
          <div className="flex flex-wrap items-center gap-6">
            {stack.map((item) => (
              <span
                key={item.name}
                className="inline-flex items-center gap-2"
                title={
                  item.on
                    ? `${item.name} connected`
                    : `${item.name} awaiting key in .env.local`
                }
              >
                <span
                  className={`h-1.5 w-1.5 ${
                    item.on ? "bg-[#32d583]" : "bg-white/30"
                  }`}
                />
                <span className={item.on ? "text-white" : "text-white/55"}>
                  {item.name}
                </span>
              </span>
            ))}
          </div>

          <a
            href="https://buildbreak.sh"
            target="_blank"
            rel="noreferrer"
            className="text-white/80 transition hover:text-white"
          >
            Built for Build Break 2026 ↗
          </a>
        </div>
      </div>
    </footer>
  );
}
