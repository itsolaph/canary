"use client";

import { useEffect, useRef } from "react";
import type {
  CanaryRunBundle,
  StepExecutionResult,
  VerificationRunRecord,
} from "@/lib/types";

interface MissionPaneProps {
  bundle: CanaryRunBundle;
  visibleStepResults: StepExecutionResult[];
  activeStepNumber?: number;
  isRunning: boolean;
  isVerifying: boolean;
  verification?: VerificationRunRecord;
  onVerifyCorrection: () => void;
}

export function MissionPane({
  bundle,
  isRunning,
  isVerifying,
  verification,
  onVerifyCorrection,
}: MissionPaneProps) {
  const verifyOutRef = useRef<HTMLPreElement>(null);

  useEffect(() => {
    if (verification && verification.status !== "idle" && verifyOutRef.current) {
      verifyOutRef.current.scrollTop = verifyOutRef.current.scrollHeight;
    }
  }, [verification]);

  const showFinding = !isRunning && Boolean(bundle.finding);
  const canVerify =
    showFinding &&
    bundle.sourceKind === "fixture" &&
    bundle.finding?.patchAction &&
    bundle.finding.patchAction.type !== "none";

  if (isRunning) {
    return (
      <div className="flex items-center justify-between border-t border-[#c7cbef] bg-[#f3f5ff] px-7 py-5 text-[14px] text-[#1421a5]">
        <span>Executing documented steps inside a clean machine…</span>
        <span className="font-mono text-[12px] text-[#49528a]">
          Mastra workflow active
        </span>
      </div>
    );
  }

  // Passing state
  if (bundle.status === "passed") {
    return (
      <div className="grid grid-cols-1 border-t border-[#c7cbef] bg-[#f3f5ff] md:grid-cols-12">
        <div className="flex flex-col justify-between px-7 py-7 md:col-span-7 md:border-r md:border-[#c7cbef]">
          <div>
            <span className="text-[12px] font-semibold tracking-[0.06em] text-[#0f8a4b] uppercase">
              Verdict · Verified Clean
            </span>
            <h4 className="mt-2 text-[26px] leading-[1.15] font-medium tracking-[-0.025em] text-[#0d1359]">
              Every documented step succeeded on a fresh machine.
            </h4>
          </div>
          <p className="mt-3 max-w-xl text-[14px] leading-[1.6] text-[#49528a]">
            A brand-new developer copying this quickstart completes install,
            build, and verification cleanly with zero undocumented prerequisites.
          </p>
        </div>

        <div className="flex flex-col justify-center px-7 py-7 md:col-span-5">
          <dl className="grid grid-cols-2 gap-6">
            <div>
              <dt className="text-[12px] text-[#49528a]">Steps Passed</dt>
              <dd className="mt-1 text-[28px] font-medium tracking-tight text-[#0f8a4b] tabular-nums">
                {bundle.stepResults.filter((r) => r.status === "passed").length}/
                {bundle.steps.length}
              </dd>
            </div>
            <div>
              <dt className="text-[12px] text-[#49528a]">Sandbox Exit</dt>
              <dd className="mt-1 font-mono text-[28px] font-medium text-[#0d1359]">
                0
              </dd>
            </div>
          </dl>
        </div>
      </div>
    );
  }

  // Honest Neutral state
  if (bundle.status === "needs_credentials") {
    return (
      <div className="border-t border-[#c7cbef] bg-[#f3f5ff] px-7 py-7">
        <span className="text-[12px] font-semibold tracking-[0.06em] text-[#49528a] uppercase">
          Honest Verdict · Needs Credentials
        </span>
        <h4 className="mt-2 text-[24px] font-medium tracking-[-0.025em] text-[#0d1359]">
          Skipped execution without issuing a false failure.
        </h4>
        <p className="mt-2 max-w-2xl text-[14px] leading-[1.6] text-[#49528a]">
          Canary detected API key or secret placeholders in this documentation
          and classified those snippets neutrally instead of marking them broken.
        </p>
      </div>
    );
  }

  if (!showFinding || !bundle.finding) {
    return null;
  }

  return (
    <div className="border-t border-[#c7cbef] bg-white">
      {/* Spacious 50/50 Verdict & Suggested Diff Band */}
      <div className="grid grid-cols-1 divide-y divide-[#c7cbef] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        {/* Left: Root-cause Diagnosis + Verification Trigger */}
        <div className="flex flex-col justify-between px-7 py-7 lg:col-span-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
              <span className="font-semibold tracking-[0.06em] text-[#d92d20] uppercase">
                Failure Diagnosed · {bundle.finding.failureClass.replace(/_/g, " ")}
              </span>
              <div className="flex items-center gap-3 font-mono text-[11px] text-[#49528a]">
                {bundle.mastraRunId && (
                  <span>mastra:{bundle.mastraRunId.slice(0, 8)}</span>
                )}
                {bundle.finding.sentryEventId && (
                  <span>sentry:{bundle.finding.sentryEventId.slice(0, 8)}</span>
                )}
              </div>
            </div>

            <h4 className="mt-3 text-[26px] leading-[1.15] font-medium tracking-[-0.03em] text-[#0d1359]">
              {bundle.finding.summary}
            </h4>

            <p className="mt-3 text-[14px] leading-[1.65] text-[#49528a]">
              {bundle.finding.rootCause}
            </p>
          </div>

          {canVerify && (
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onVerifyCorrection}
                disabled={isVerifying}
                className="inline-flex cursor-pointer items-center justify-between gap-8 bg-[#0038ff] px-6 py-3.5 text-[14px] font-medium text-white transition hover:bg-[#1421a5] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span>
                  {isVerifying
                    ? "Verifying fix in fresh sandbox…"
                    : "Verify Correction in Fresh Sandbox"}
                </span>
                <span>{isVerifying ? "···" : "↗"}</span>
              </button>
              <span className="text-[12.5px] text-[#49528a]">
                Original failure stays preserved
              </span>
            </div>
          )}
        </div>

        {/* Right: Clean Proposed README Diff */}
        <div className="flex flex-col justify-between bg-[#f3f5ff] px-7 py-7 lg:col-span-6">
          <div className="mb-3 flex items-center justify-between text-[12px]">
            <span className="font-semibold tracking-[0.06em] text-[#1421a5] uppercase">
              Suggested Documentation Patch
            </span>
            <span className="font-mono text-[11.5px] text-[#49528a]">
              README.md
            </span>
          </div>

          <pre className="flex-1 overflow-x-auto border border-[#1e2758] bg-[#0b0f2e] p-5 font-mono text-[12.5px] leading-[1.65] whitespace-pre-wrap break-words">
            {bundle.finding.suggestedDiff.split("\n").map((line, i) => {
              const isAdd = line.startsWith("+");
              const isDel = line.startsWith("-");
              return (
                <div
                  key={i}
                  className={
                    isAdd
                      ? "bg-[#0f8a4b]/25 text-[#6ce9a6]"
                      : isDel
                        ? "bg-[#d92d20]/25 text-[#fecaca]"
                        : "text-[#95a0d8]"
                  }
                >
                  {line}
                </div>
              );
            })}
          </pre>
        </div>
      </div>

      {/* Full-Width Fresh Sandbox Verification Proof (when executed) */}
      {verification && verification.status !== "idle" && (
        <div
          className={`grid grid-cols-1 border-t border-[#c7cbef] lg:grid-cols-12 ${
            verification.status === "passed" ? "bg-[#ecfdf3]" : "bg-[#fff5f5]"
          }`}
        >
          <div className="flex flex-col justify-center px-7 py-6 lg:col-span-5 lg:border-r lg:border-[#c7cbef]">
            <div className="flex items-center justify-between text-[12px]">
              <span
                className={`font-semibold tracking-[0.06em] uppercase ${
                  verification.status === "passed"
                    ? "text-[#0f8a4b]"
                    : "text-[#d92d20]"
                }`}
              >
                {verification.status === "passed"
                  ? "Correction Verified · Pass"
                  : "Verification Failed"}
              </span>
              <span className="font-mono text-[11.5px] text-[#49528a] tabular-nums">
                {verification.durationMs}ms
              </span>
            </div>
            <h5 className="mt-2 text-[20px] font-medium tracking-[-0.02em] text-[#0d1359]">
              {verification.appliedPatchLabel}
            </h5>
            <p className="mt-1.5 font-mono text-[11.5px] text-[#49528a]">
              Fresh sandbox: {verification.sandboxId}
            </p>
          </div>

          <div className="px-7 py-5 lg:col-span-7">
            <pre
              ref={verifyOutRef}
              className="max-h-44 overflow-auto border border-[#0f8a4b]/30 bg-[#0b0f2e] p-4 font-mono text-[12px] leading-[1.6] text-[#a6f4c5] whitespace-pre-wrap break-words"
            >
              {verification.stdout}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
