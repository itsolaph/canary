"use client";

import type { CanaryRunBundle, DocSection, StepExecutionResult } from "@/lib/types";

interface DocPaneProps {
  bundle: CanaryRunBundle;
  activeSectionId?: string;
  visibleStepResults: StepExecutionResult[];
  isRunning: boolean;
}

export function DocPane({
  bundle,
  activeSectionId,
  visibleStepResults,
  isRunning,
}: DocPaneProps) {
  const resultBySection = new Map<string, StepExecutionResult>();
  for (const res of visibleStepResults) {
    resultBySection.set(res.sectionId, res);
  }

  return (
    <section className="flex h-[560px] flex-col bg-white">
      {/* Crisp column header */}
      <div className="flex shrink-0 items-center justify-between border-b border-[#c7cbef] px-7 py-4">
        <div className="flex items-center gap-3">
          <span className="text-[12px] font-semibold tracking-[0.06em] text-[#1421a5] uppercase">
            Quickstart Source
          </span>
          <span className="text-[#c7cbef]">/</span>
          <span className="text-[12px] text-[#49528a]">
            {bundle.sourceKind === "fixture" ? "Controlled Fixture" : "Firecrawl Scrape"}
          </span>
        </div>
        <a
          href={bundle.sourceUrl}
          target="_blank"
          rel="noreferrer"
          className="max-w-[230px] truncate text-[12px] text-[#1421a5] transition hover:text-[#0038ff]"
        >
          {bundle.sourceKind === "fixture"
            ? `fixtures/${bundle.projectSlug}`
            : bundle.sourceUrl.replace(/^https?:\/\//, "")}{" "}
          ↗
        </a>
      </div>

      {/* Spacious document stream */}
      <div className="canary-scroll flex-1 overflow-y-auto px-7 py-6">
        <div className="mb-6 border-b border-[#e2e5f8] pb-5">
          <h3 className="text-[24px] font-medium tracking-[-0.03em] text-[#0d1359]">
            {bundle.projectTitle}
          </h3>
          <p className="mt-1 text-[13px] text-[#49528a]">
            {bundle.sections.length} sections · {bundle.steps.length} executable commands
          </p>
        </div>

        <div className="divide-y divide-[#e2e5f8]">
          {bundle.sections.map((sec: DocSection, idx: number) => {
            const stepRes = resultBySection.get(sec.sectionId);
            const isActive = isRunning && activeSectionId === sec.sectionId;
            const isFailed = stepRes?.status === "failed";
            const isPassed = stepRes?.status === "passed";
            const isSkipped = stepRes?.status === "skipped";

            let rail = "bg-transparent";
            let rowBg = "";
            let badge: { label: string; cls: string } | null = null;

            if (isActive) {
              rail = "bg-[#0038ff]";
              rowBg = "bg-[#f3f5ff]";
              badge = { label: "Running", cls: "text-[#0038ff]" };
            } else if (isFailed) {
              rail = "bg-[#d92d20]";
              rowBg = "bg-[#fff5f5]";
              badge = {
                label: `Failed · exit ${stepRes.exitCode}`,
                cls: "text-[#d92d20]",
              };
            } else if (isPassed) {
              rail = "bg-[#0f8a4b]";
              badge = {
                label: `Pass · ${stepRes.durationMs}ms`,
                cls: "text-[#0f8a4b]",
              };
            } else if (isSkipped) {
              rail = "bg-[#8d95c7]";
              badge = { label: "Needs Credentials", cls: "text-[#49528a]" };
            }

            return (
              <article
                key={sec.sectionId}
                className={`relative py-5 pl-5 pr-3 transition-colors duration-300 ${rowBg}`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute top-0 bottom-0 left-0 w-[3px] transition-colors duration-300 ${rail}`}
                />

                <div className="flex items-baseline justify-between gap-4">
                  <div className="flex items-baseline gap-3">
                    <span className="font-mono text-[11px] text-[#8d95c7] tabular-nums">
                      {String(idx).padStart(2, "0")}
                    </span>
                    <h4 className="text-[15px] font-medium tracking-[-0.015em] text-[#0d1359]">
                      {sec.heading}
                    </h4>
                  </div>

                  {badge && (
                    <span
                      className={`shrink-0 text-[11.5px] font-semibold tabular-nums ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                  )}
                </div>

                {sec.prose && (
                  <p className="mt-1.5 pl-7 text-[13.5px] leading-[1.6] text-[#49528a]">
                    {sec.prose}
                  </p>
                )}

                {sec.codeBlocks.map((cb) => (
                  <pre
                    key={cb.id}
                    className={`mt-3 ml-7 overflow-x-auto border px-4 py-2.5 font-mono text-[12.5px] leading-[1.55] whitespace-pre-wrap ${
                      isFailed
                        ? "border-[#d92d20]/40 bg-[#1a0b10] text-[#fecaca]"
                        : isActive
                          ? "border-[#0038ff] bg-[#0b0f2e] text-white"
                          : "border-[#c7cbef] bg-[#f3f5ff] text-[#0d1359]"
                    }`}
                  >
                    {cb.code}
                  </pre>
                ))}

                {!isActive &&
                  isFailed &&
                  bundle.finding &&
                  bundle.finding.offendingSectionId === sec.sectionId && (
                    <div className="mt-3 ml-7 border-l-2 border-[#d92d20] pl-3 text-[13px] font-medium text-[#b42318]">
                      {bundle.finding.summary}
                    </div>
                  )}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
