"use client";

import { useEffect, useRef } from "react";
import type { CanaryRunBundle, RunEventRecord } from "@/lib/types";

interface TerminalPaneProps {
  bundle: CanaryRunBundle;
  visibleEvents: RunEventRecord[];
  isRunning: boolean;
  elapsedMs: number;
}

export function TerminalPane({
  bundle,
  visibleEvents,
  isRunning,
  elapsedMs,
}: TerminalPaneProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isRunning) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [visibleEvents.length, isRunning]);

  const hasFailure =
    !isRunning &&
    (bundle.status === "failed" ||
      visibleEvents.some((e) => e.kind === "step.failed"));

  const hasPassed =
    !isRunning &&
    bundle.status === "passed" &&
    visibleEvents.length > 0 &&
    !hasFailure;

  const formattedClock = `${String(Math.floor(elapsedMs / 1000)).padStart(
    2,
    "0"
  )}.${String(Math.floor((elapsedMs % 1000) / 100))}s`;

  return (
    <section className="flex h-[560px] flex-col bg-[#0b0f2e] text-[#e6e9ff]">
      {/* Console header */}
      <div className="flex shrink-0 items-center justify-between border-b border-[#1e2758] px-7 py-4">
        <div className="flex items-center gap-3">
          <span className="text-[12px] font-semibold tracking-[0.06em] text-white uppercase">
            Clean Machine
          </span>
          <span className="text-[#354387]">/</span>
          <span className="font-mono text-[11.5px] text-[#95a0d8]">
            {bundle.sandboxId || "daytona-sandbox"}
          </span>
        </div>

        <div className="flex items-center gap-4 font-mono text-[11.5px] tabular-nums">
          <span className="inline-flex items-center gap-2">
            <span
              className={`h-2 w-2 ${
                isRunning
                  ? "bg-[#38bdf8]"
                  : hasFailure
                    ? "bg-[#f97066]"
                    : hasPassed
                      ? "bg-[#32d583]"
                      : "bg-[#95a0d8]"
              }`}
            />
            <span className="text-white/90">
              {isRunning
                ? "Executing"
                : bundle.mode === "live"
                  ? "Live Run"
                  : "Verified Replay"}
            </span>
          </span>
          <span className="text-[#95a0d8]">{formattedClock}</span>
        </div>
      </div>

      {/* Console log stream */}
      <div className="canary-scroll-dark flex-1 overflow-y-auto px-7 py-6 font-mono text-[12.5px] leading-[1.7]">
        {visibleEvents.length === 0 && (
          <div className="flex h-full items-center justify-center text-[#7884c2]">
            Provisioning clean sandbox…
          </div>
        )}

        <div className="space-y-1.5">
          {visibleEvents.map((ev) => {
            const relSec = Math.max(
              0,
              (ev.timestampMs - bundle.startedAtMs) / 1000
            ).toFixed(1);

            if (ev.kind === "step.started") {
              return (
                <div
                  key={ev.seq}
                  className="mt-4 flex items-baseline gap-4 border-t border-[#1e2758] pt-3.5 first:mt-0 first:border-t-0 first:pt-0"
                >
                  <span className="w-10 shrink-0 text-[10.5px] text-[#6673b3] tabular-nums">
                    +{relSec}s
                  </span>
                  <span className="font-semibold text-[#7dd3fc]">
                    {ev.message}
                  </span>
                </div>
              );
            }

            if (ev.kind === "step.failed") {
              return (
                <div
                  key={ev.seq}
                  className="mt-2 flex items-baseline gap-4 border-l-2 border-[#f97066] bg-[#d92d20]/20 py-2 pr-3 pl-3 text-[#fecaca]"
                >
                  <span className="w-10 shrink-0 text-[10.5px] text-[#fca5a5]/80 tabular-nums">
                    +{relSec}s
                  </span>
                  <span className="font-semibold">{ev.message}</span>
                </div>
              );
            }

            if (ev.stream === "stderr") {
              return (
                <div
                  key={ev.seq}
                  className="flex items-baseline gap-4 border-l-2 border-[#f97066]/60 bg-[#d92d20]/10 py-1.5 pr-3 pl-3 text-[#fecaca]"
                >
                  <span className="w-10 shrink-0 text-[10.5px] text-[#f97066]/70 tabular-nums">
                    +{relSec}s
                  </span>
                  <pre className="whitespace-pre-wrap break-words font-mono text-[12px]">
                    {ev.message}
                  </pre>
                </div>
              );
            }

            if (ev.kind === "step.completed") {
              return (
                <div
                  key={ev.seq}
                  className="flex items-baseline gap-4 text-[#6ce9a6]"
                >
                  <span className="w-10 shrink-0 text-[10.5px] text-[#515e9e] tabular-nums">
                    +{relSec}s
                  </span>
                  <span>{ev.message}</span>
                </div>
              );
            }

            if (ev.stream === "stdout") {
              return (
                <div
                  key={ev.seq}
                  className="flex items-baseline gap-4 text-[#dbe0ff]"
                >
                  <span className="w-10 shrink-0 text-[10.5px] text-[#515e9e] tabular-nums">
                    +{relSec}s
                  </span>
                  <pre className="whitespace-pre-wrap break-words font-mono text-[12px]">
                    {ev.message}
                  </pre>
                </div>
              );
            }

            return (
              <div
                key={ev.seq}
                className="flex items-baseline gap-4 text-[#8c97cf]"
              >
                <span className="w-10 shrink-0 text-[10.5px] text-[#515e9e] tabular-nums">
                  +{relSec}s
                </span>
                <span className="text-[11.5px]">{ev.message}</span>
              </div>
            );
          })}

          {isRunning && (
            <div className="flex items-center gap-2.5 pt-3 text-[#7dd3fc]">
              <span className="inline-block h-3.5 w-2 bg-[#7dd3fc] animate-cursor" />
              <span className="text-[11.5px] text-[#95a0d8]">
                streaming sandbox events via Convex
              </span>
            </div>
          )}
        </div>
        <div ref={bottomRef} />
      </div>

      {/* Bottom bar */}
      <div
        className={`flex shrink-0 items-center justify-between border-t px-7 py-3 font-mono text-[11px] ${
          hasFailure
            ? "border-[#d92d20]/40 bg-[#250e1a] text-[#fecaca]"
            : hasPassed
              ? "border-[#0f8a4b]/50 bg-[#0b2321] text-[#a6f4c5]"
              : "border-[#1e2758] bg-[#080c24] text-[#8c97cf]"
        }`}
      >
        <span>
          {hasFailure
            ? "Halted at first error · Original failure preserved"
            : hasPassed
              ? "Exit 0 · Every documented step passed cleanly"
              : "Non-interactive sandbox · 15s step timeout"}
        </span>
        <span className="tabular-nums">
          {hasFailure && bundle.timeToFirstFailureMs
            ? `Time to first failure: ${(bundle.timeToFirstFailureMs / 1000).toFixed(2)}s`
            : `Run ${bundle.runId.slice(-8)}`}
        </span>
      </div>
    </section>
  );
}
