"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FIXTURE_CATALOG,
  INITIAL_ECOSYSTEM_TILES,
  buildInitialVerifiedReplays,
} from "@/lib/fixtures/catalog";
import type {
  CanaryRunBundle,
  RunEventRecord,
  StepExecutionResult,
  VerificationRunRecord,
} from "@/lib/types";
import { DocPane } from "@/components/DocPane";
import { TerminalPane } from "@/components/TerminalPane";
import { MissionPane } from "@/components/MissionPane";
import { EcosystemWall } from "@/components/EcosystemWall";
import { ShareableReportModal } from "@/components/ShareableReportModal";
import { ConvexRecentRunsBar } from "@/components/ConvexRecentRunsBar";

interface IntegrationStatus {
  convex: boolean;
  daytona: boolean;
  firecrawl: boolean;
  firecrawlKeyed: boolean;
  mastra: boolean;
  nousLlm: boolean;
  sentry: boolean;
}

export function Workstation() {
  const initialReplays = useMemo(() => buildInitialVerifiedReplays(), []);
  const [bundle, setBundle] = useState<CanaryRunBundle>(
    initialReplays["missing-env-quickstart"]
  );
  const [urlInput, setUrlInput] = useState("");
  const [isRunning, setIsRunning] = useState(false);
  const [isReplaying, setIsReplaying] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [showReportModal, setShowReportModal] = useState(false);

  const [visibleEventCount, setVisibleEventCount] = useState<number>(
    initialReplays["missing-env-quickstart"].events.length
  );
  const [elapsedMs, setElapsedMs] = useState<number>(
    initialReplays["missing-env-quickstart"].timeToFirstFailureMs ?? 4820
  );
  const [verification, setVerification] = useState<
    VerificationRunRecord | undefined
  >(undefined);
  const [integrations, setIntegrations] = useState<IntegrationStatus | null>(
    null
  );

  const stageRef = useRef<HTMLElement>(null);
  const replayTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then((d) => setIntegrations(d.integrations))
      .catch(() => {});
  }, []);

  const stopReplay = useCallback(() => {
    if (replayTimerRef.current) {
      clearInterval(replayTimerRef.current);
      replayTimerRef.current = null;
    }
    setIsReplaying(false);
  }, []);

  useEffect(() => () => stopReplay(), [stopReplay]);

  const scrollToStage = () => {
    stageRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const startAnimatedReplay = useCallback(
    (target: CanaryRunBundle) => {
      stopReplay();
      setBundle(target);
      setVerification(target.verification);
      setErrorBanner(null);
      setVisibleEventCount(1);
      setElapsedMs(300);
      setIsReplaying(true);

      let cursor = 1;
      const total = target.events.length;
      const startWall = Date.now();

      replayTimerRef.current = setInterval(() => {
        cursor += 1;
        setVisibleEventCount(Math.min(cursor, total));
        setElapsedMs(Date.now() - startWall);
        if (cursor >= total) {
          stopReplay();
          setElapsedMs(
            target.timeToFirstFailureMs ??
              Math.max(
                1200,
                (target.completedAtMs ?? Date.now()) - target.startedAtMs
              )
          );
        }
      }, 360);
    },
    [stopReplay]
  );

  const handleSelectFixture = (slug: string, shouldScroll = false) => {
    const replay = initialReplays[slug];
    if (!replay) return;
    if (shouldScroll) scrollToStage();
    startAnimatedReplay(replay);
  };

  const handleRunLive = async (opts?: {
    fixtureSlug?: string;
    externalUrl?: string;
    scroll?: boolean;
  }) => {
    stopReplay();
    if (opts?.scroll) scrollToStage();
    setErrorBanner(null);
    setVerification(undefined);
    setIsRunning(true);
    setElapsedMs(0);

    const payload = opts?.externalUrl
      ? { externalUrl: opts.externalUrl }
      : {
          fixtureSlug:
            opts?.fixtureSlug ??
            (bundle.sourceKind === "fixture"
              ? bundle.projectSlug
              : "missing-env-quickstart"),
        };

    const tickStart = Date.now();
    const clock = setInterval(() => setElapsedMs(Date.now() - tickStart), 100);

    try {
      const res = await fetch("/api/runs/start", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Audit failed");
      }
      const nextBundle: CanaryRunBundle = data.bundle;
      setBundle(nextBundle);
      setVisibleEventCount(nextBundle.events.length);
      setElapsedMs(
        nextBundle.timeToFirstFailureMs ??
          Math.max(
            400,
            (nextBundle.completedAtMs ?? Date.now()) - nextBundle.startedAtMs
          )
      );
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Failed to run live audit"
      );
    } finally {
      clearInterval(clock);
      setIsRunning(false);
    }
  };

  const handleScanUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = urlInput.trim();
    if (!raw) return;
    const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    await handleRunLive({ externalUrl: normalized, scroll: true });
  };

  const handleVerifyCorrection = async () => {
    if (!bundle.finding) return;
    setIsVerifying(true);
    setErrorBanner(null);
    try {
      const res = await fetch("/api/runs/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          runId: bundle.runId,
          projectSlug: bundle.projectSlug,
          steps: bundle.steps,
          patchAction: bundle.finding.patchAction,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Verification run failed");
      }
      setVerification(data.verification);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Failed to verify correction"
      );
    } finally {
      setIsVerifying(false);
    }
  };

  const visibleEvents: RunEventRecord[] = bundle.events.slice(
    0,
    visibleEventCount
  );

  const visibleStepResults: StepExecutionResult[] = useMemo(() => {
    if (!isReplaying && !isRunning) return bundle.stepResults;
    const completedSteps = new Set<number>();
    for (const ev of visibleEvents) {
      if (
        (ev.kind === "step.completed" ||
          ev.kind === "step.failed" ||
          ev.kind === "step.skipped") &&
        ev.stepNumber
      ) {
        completedSteps.add(ev.stepNumber);
      }
    }
    return bundle.stepResults.filter((r) => completedSteps.has(r.stepNumber));
  }, [bundle.stepResults, isReplaying, isRunning, visibleEvents]);

  const activeEvent = visibleEvents[visibleEvents.length - 1];
  const activeSectionId =
    isReplaying || isRunning ? activeEvent?.sectionId : undefined;
  const activeStepNumber =
    isReplaying || isRunning ? activeEvent?.stepNumber : undefined;

  return (
    <div className="min-h-screen bg-white text-[#0d1359]">
      {/* ====================================================================
          HERO — OtherSync Deep Cobalt (#1421A5) Asymmetric Composition
      ==================================================================== */}
      <div className="relative flex min-h-screen flex-col justify-between bg-[#1421a5] text-white">
        {/* 3-Island Modular Top Nav (flush top edge, 0px corners) */}
        <header className="relative z-10 flex items-start justify-between">
          {/* Left Island: Clean Wordmark */}
          <a
            href="#top"
            className="flex items-center gap-2.5 px-8 py-5 text-[18px] font-medium tracking-[-0.02em] text-white"
          >
            <span className="inline-block h-2.5 w-2.5 bg-white" />
            <span>Canary</span>
          </a>

          {/* Center Island: Stark White 4-Link Block */}
          <nav className="hidden items-center gap-9 bg-white px-10 py-4 text-[14px] text-[#1421a5] md:flex">
            <a
              href="#stage"
              className="underline decoration-[#1421a5] decoration-[1.5px] underline-offset-4"
            >
              Stage
            </a>
            <a href="#stack" className="transition hover:text-[#0038ff]">
              Platform
            </a>
            <a href="#pulse" className="transition hover:text-[#0038ff]">
              Pulse
            </a>
            <button
              type="button"
              onClick={() => setShowReportModal(true)}
              className="cursor-pointer transition hover:text-[#0038ff]"
            >
              Report
            </button>
          </nav>

          {/* Right Island: Sharp Electric Blue CTA Block */}
          <button
            type="button"
            onClick={() => handleRunLive({ scroll: true })}
            disabled={isRunning}
            className="flex min-w-[215px] cursor-pointer items-center justify-between bg-[#0038ff] px-7 py-4 text-[14px] font-medium text-white transition hover:bg-[#0029cc] disabled:opacity-60"
          >
            <span>{isRunning ? "Running Audit…" : "Run Live Audit"}</span>
            <span className="text-[16px] leading-none">↗</span>
          </button>
        </header>

        {/* Center Asymmetric 3-Zone Hero Stage (60%+ negative space) */}
        <div className="relative mx-auto grid w-full max-w-[1380px] flex-1 grid-cols-1 items-center px-8 py-16 lg:grid-cols-12">
          {/* Left Micro-Copy Column */}
          <div className="mb-10 max-w-[270px] lg:col-span-3 lg:mb-0">
            <p className="text-[14px] leading-[1.6] text-white/85">
              Give Canary your getting-started guide. A clean machine runs every
              step, pinpoints where new developers break, and verifies the fix.
            </p>
          </div>

          {/* Center Giant Tight-Tracked Display H1 */}
          <div className="text-left lg:col-span-6 lg:text-center">
            <h1 className="text-[clamp(48px,6.2vw,84px)] leading-[1.02] font-medium tracking-[-0.04em] text-white">
              Your Quickstart
              <br />
              Is Lying to You
            </h1>
          </div>

          {/* Empty Right Balance Column */}
          <div className="hidden lg:col-span-3 lg:block" />
        </div>

        {/* Lower-Right Offset Action Block (OtherSync Signature Placement) */}
        <div className="mx-auto flex w-full max-w-[1380px] items-end justify-between px-8 pb-16">
          <a
            href="#stage"
            className="hidden text-[13px] text-white/65 transition hover:text-white md:inline"
          >
            Scroll to live execution stage ↓
          </a>

          <div className="w-full max-w-[300px] lg:mr-20">
            <button
              type="button"
              onClick={() => handleRunLive({ scroll: true })}
              disabled={isRunning}
              className="flex w-full cursor-pointer items-center justify-between bg-white px-6 py-4 text-[14.5px] font-medium text-[#1421a5] transition hover:bg-[#f3f5ff] disabled:opacity-60"
            >
              <span>{isRunning ? "Running Sandbox…" : "Run Live Sandbox"}</span>
              <span className="text-[16px] leading-none">↗</span>
            </button>
          </div>
        </div>
      </div>

      {/* ====================================================================
          SECTION 2 — Stark White Canvas: Inset Live Execution Stage
      ==================================================================== */}
      <section
        id="stage"
        ref={stageRef}
        className="mx-auto max-w-[1360px] px-8 py-24"
      >
        {/* Clean Stage Header + URL Scanner */}
        <div className="mb-10 flex flex-wrap items-end justify-between gap-8">
          <div>
            <p className="text-[12px] font-semibold tracking-[0.08em] text-[#0038ff] uppercase">
              Interactive Workbench
            </p>
            <h2 className="mt-2 text-[clamp(32px,3.8vw,46px)] leading-[1.06] font-medium tracking-[-0.035em] text-[#0d1359]">
              Watch a clean machine follow your docs.
            </h2>
          </div>

          <form
            onSubmit={handleScanUrlSubmit}
            className="flex w-full max-w-md border border-[#1421a5] bg-white"
          >
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="Paste any quickstart URL to scan…"
              className="min-w-0 flex-1 px-4 py-3 text-[13.5px] text-[#0d1359] placeholder:text-[#8d95c7] focus:outline-none"
            />
            <button
              type="submit"
              disabled={isRunning || !urlInput.trim()}
              className="shrink-0 cursor-pointer whitespace-nowrap bg-[#0038ff] px-6 py-3 text-[13px] font-medium text-white transition hover:bg-[#1421a5] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Scan ↗
            </button>
          </form>
        </div>

        {/* Clean Fixture Selector & Controls */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-[#c7cbef] pb-4">
          <div className="flex flex-wrap items-center gap-6">
            {FIXTURE_CATALOG.map((f, idx) => {
              const selected = bundle.projectSlug === f.slug;
              return (
                <button
                  key={f.slug}
                  type="button"
                  onClick={() => handleSelectFixture(f.slug)}
                  className={`inline-flex cursor-pointer items-center gap-2.5 pb-1 text-[14px] transition ${
                    selected
                      ? "border-b-2 border-[#0038ff] font-medium text-[#1421a5]"
                      : "border-b-2 border-transparent text-[#49528a] hover:text-[#0d1359]"
                  }`}
                >
                  <span className="font-mono text-[11px] text-[#8d95c7]">
                    0{idx + 1}
                  </span>
                  <span>{f.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => startAnimatedReplay(bundle)}
              disabled={isRunning}
              className="cursor-pointer border border-[#c7cbef] px-4 py-2 text-[13px] font-medium text-[#1421a5] transition hover:border-[#1421a5] disabled:opacity-40"
            >
              Replay Step-by-Step
            </button>
            <button
              type="button"
              onClick={() => setShowReportModal(true)}
              className="cursor-pointer border border-[#c7cbef] px-4 py-2 text-[13px] font-medium text-[#1421a5] transition hover:border-[#1421a5]"
            >
              Export Report
            </button>
            <button
              type="button"
              onClick={() => handleRunLive()}
              disabled={isRunning}
              className="cursor-pointer bg-[#1421a5] px-5 py-2 text-[13px] font-medium text-white transition hover:bg-[#0038ff] disabled:opacity-50"
            >
              {isRunning ? "Running…" : "Run Live ↗"}
            </button>
          </div>
        </div>

        {errorBanner && (
          <div className="mb-6 flex items-center justify-between border border-[#d92d20] bg-[#fff5f5] px-5 py-3 text-[13px] text-[#b42318]">
            <span>{errorBanner}</span>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              className="ml-4 shrink-0 cursor-pointer font-medium underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Inset Architectural Stage Frame (2 Spacious Columns + Verdict Band) */}
        <div className="border border-[#c7cbef]">
          <div className="grid grid-cols-1 divide-y divide-[#c7cbef] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
            <div className="lg:col-span-5">
              <DocPane
                bundle={bundle}
                activeSectionId={activeSectionId}
                visibleStepResults={visibleStepResults}
                isRunning={isRunning || isReplaying}
              />
            </div>
            <div className="lg:col-span-7">
              <TerminalPane
                bundle={bundle}
                visibleEvents={visibleEvents}
                isRunning={isRunning || isReplaying}
                elapsedMs={elapsedMs}
              />
            </div>
          </div>

          <MissionPane
            bundle={bundle}
            visibleStepResults={visibleStepResults}
            activeStepNumber={activeStepNumber}
            isRunning={isRunning || isReplaying}
            isVerifying={isVerifying}
            verification={verification}
            onVerifyCorrection={handleVerifyCorrection}
          />
        </div>
      </section>

      {/* ====================================================================
          SECTION 3 — OtherSync 3-Column Swiss Vector Band (#stack)
      ==================================================================== */}
      <section id="stack" className="border-t border-[#c7cbef] bg-white py-24">
        <div className="mx-auto max-w-[1360px] px-8">
          <div className="mb-14 flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="text-[12px] font-semibold tracking-[0.08em] text-[#0038ff] uppercase">
                Load-Bearing Architecture
              </p>
              <h2 className="mt-2 text-[clamp(32px,3.8vw,46px)] leading-[1.06] font-medium tracking-[-0.035em] text-[#0d1359]">
                Five partners. Zero mock theater.
              </h2>
            </div>
            <p className="max-w-md text-[14.5px] leading-[1.6] text-[#49528a]">
              Remove any partner and the verification loop breaks. Every finding
              is backed by real scraping, typed planning, isolated execution,
              and error telemetry.
            </p>
          </div>

          <div className="grid grid-cols-1 divide-y divide-[#c7cbef] border-y border-[#c7cbef] md:grid-cols-3 md:divide-x md:divide-y-0">
            {/* Column 1: Concentric Rings Vector (OtherSync Motif) */}
            <div className="py-10 md:pr-10">
              <svg
                viewBox="0 0 80 80"
                className="mb-8 h-16 w-16 text-[#1421a5]"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.25"
                aria-hidden="true"
              >
                <circle cx="40" cy="40" r="34" />
                <circle cx="40" cy="40" r="24" />
                <circle cx="40" cy="40" r="14" />
                <circle cx="40" cy="40" r="4" fill="currentColor" />
              </svg>
              <p className="text-[12px] font-semibold tracking-[0.06em] text-[#0038ff] uppercase">
                01 · Firecrawl + Mastra
              </p>
              <h3 className="mt-2 text-[22px] font-medium tracking-[-0.025em] text-[#0d1359]">
                Extract &amp; Constrain
              </h3>
              <p className="mt-3 text-[14.5px] leading-[1.65] text-[#49528a]">
                Firecrawl converts live documentation into ordered markdown
                sections. Mastra workflows turn prose into validated operations
                and classify credential-gated snippets honestly.
              </p>
            </div>

            {/* Column 2: Orbital Ellipses Vector */}
            <div className="py-10 md:px-10">
              <svg
                viewBox="0 0 80 80"
                className="mb-8 h-16 w-16 text-[#1421a5]"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.25"
                aria-hidden="true"
              >
                <ellipse cx="40" cy="40" rx="34" ry="15" />
                <ellipse
                  cx="40"
                  cy="40"
                  rx="34"
                  ry="15"
                  transform="rotate(60 40 40)"
                />
                <ellipse
                  cx="40"
                  cy="40"
                  rx="34"
                  ry="15"
                  transform="rotate(120 40 40)"
                />
                <circle cx="40" cy="40" r="3.5" fill="currentColor" />
              </svg>
              <p className="text-[12px] font-semibold tracking-[0.06em] text-[#0038ff] uppercase">
                02 · Daytona + Convex
              </p>
              <h3 className="mt-2 text-[22px] font-medium tracking-[-0.025em] text-[#0d1359]">
                Execute &amp; Stream Live
              </h3>
              <p className="mt-3 text-[14.5px] leading-[1.65] text-[#49528a]">
                Daytona boots disposable non-interactive sandboxes with strict
                timeouts while Convex commits every stdout chunk and step state
                reactively across connected clients.
              </p>
            </div>

            {/* Column 3: Precision Target Grid Vector */}
            <div className="py-10 md:pl-10">
              <svg
                viewBox="0 0 80 80"
                className="mb-8 h-16 w-16 text-[#1421a5]"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.25"
                aria-hidden="true"
              >
                <rect x="8" y="8" width="64" height="64" />
                <line x1="8" y1="40" x2="72" y2="40" />
                <line x1="40" y1="8" x2="40" y2="72" />
                <circle cx="40" cy="40" r="18" />
                <circle cx="40" cy="40" r="3.5" fill="currentColor" />
              </svg>
              <p className="text-[12px] font-semibold tracking-[0.06em] text-[#0038ff] uppercase">
                03 · Sentry + Re-Verify
              </p>
              <h3 className="mt-2 text-[22px] font-medium tracking-[-0.025em] text-[#0d1359]">
                Trace &amp; Prove the Fix
              </h3>
              <p className="mt-3 text-[14.5px] leading-[1.65] text-[#49528a]">
                Sentry captures real execution traces tied to the failing
                section. Canary generates a minimal README diff and re-runs it
                in a fresh sandbox to prove exit 0.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          SECTION 4 — Build Break Documentation Pulse (#pulse)
      ==================================================================== */}
      <EcosystemWall
        tiles={INITIAL_ECOSYSTEM_TILES}
        onInspectUrl={(url) => {
          setUrlInput(url);
          handleRunLive({ externalUrl: url, scroll: true });
        }}
        onOpenFixture={(slug) => handleSelectFixture(slug, true)}
      />

      {/* ====================================================================
          SECTION 5 — Deep Cobalt Footer + Live Convex Runs
      ==================================================================== */}
      <ConvexRecentRunsBar
        activeRunId={bundle.runId}
        integrations={integrations}
        onSelectConvexRun={(loaded) => {
          stopReplay();
          setBundle(loaded);
          setVisibleEventCount(loaded.events.length);
          setVerification(loaded.verification);
          scrollToStage();
        }}
      />

      {showReportModal && (
        <ShareableReportModal
          bundle={bundle}
          verification={verification}
          onClose={() => setShowReportModal(false)}
        />
      )}
    </div>
  );
}
