"use client";

import { useState } from "react";
import type { CanaryRunBundle, VerificationRunRecord } from "@/lib/types";

interface ShareableReportModalProps {
  bundle: CanaryRunBundle;
  verification?: VerificationRunRecord;
  onClose: () => void;
}

export function ShareableReportModal({
  bundle,
  verification,
  onClose,
}: ShareableReportModalProps) {
  const [copied, setCopied] = useState(false);

  const lines = [
    `GETTING STARTED REPORT — ${bundle.projectTitle}`,
    `Source: ${bundle.sourceUrl}`,
    `Machine: ${bundle.mode === "live" ? "Live Run" : "Verified Replay"} (${bundle.sandboxId ?? "sandbox"})`,
    ``,
    ...bundle.steps.map((s) => {
      const r = bundle.stepResults.find((x) => x.stepNumber === s.stepNumber);
      const badge = r
        ? r.status === "passed"
          ? "PASS"
          : r.status === "skipped"
            ? "NEEDS CREDENTIALS"
            : `FAIL (exit ${r.exitCode})`
        : "BLOCKED";
      return `${String(s.stepNumber).padStart(2, "0")} ${s.title.padEnd(28, " ")} ${badge}`;
    }),
    ...(bundle.finding
      ? [
          ``,
          `Finding: ${bundle.finding.summary}`,
          `Time to first failure: ${
            bundle.timeToFirstFailureMs
              ? `${(bundle.timeToFirstFailureMs / 1000).toFixed(2)}s`
              : "n/a"
          }`,
          ...(verification?.status === "passed"
            ? [
                `Correction verified in fresh sandbox: PASS (${verification.durationMs}ms)`,
              ]
            : []),
        ]
      : [``, `Verdict: All documented steps passed on a clean machine.`]),
    ``,
    `Verified with Canary (Convex · Firecrawl · Mastra · Daytona · Sentry)`,
  ];

  const reportText = lines.join("\n");

  const handleCopy = async () => {
    await navigator.clipboard.writeText(reportText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Getting Started Reliability Report"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0f2e]/70 p-4 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-xl border border-[#1421a5] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#c7cbef] bg-[#1421a5] px-7 py-5 text-white">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.1em] text-white/70 uppercase">
              Shareable Artifact
            </p>
            <h3 className="mt-0.5 text-[22px] font-medium tracking-[-0.02em]">
              Getting Started Report
            </h3>
          </div>
          <button
            type="button"
            aria-label="Close report modal"
            onClick={onClose}
            className="cursor-pointer border border-white/30 px-3 py-1.5 text-[12px] text-white transition hover:bg-white hover:text-[#1421a5]"
          >
            Close ×
          </button>
        </div>

        <div className="p-7">
          <pre className="overflow-x-auto bg-[#0b0f2e] p-5 font-mono text-[12px] leading-[1.65] text-[#dbe0ff] whitespace-pre-wrap">
            {reportText}
          </pre>

          <div className="mt-6 flex items-center justify-between gap-4">
            <span className="text-[13px] text-[#49528a]">
              Ready to paste into PRs, Issues, or X
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="cursor-pointer bg-[#0038ff] px-6 py-3 text-[13px] font-medium text-white transition hover:bg-[#1421a5]"
            >
              {copied ? "Copied ✓" : "Copy Report ↗"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
