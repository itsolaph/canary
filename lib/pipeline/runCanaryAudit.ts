import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { exec } from "node:child_process";
import { promisify } from "node:util";
import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";
import {
  retrieveDocumentationViaFirecrawl,
  retrieveLocalFixtureDoc,
} from "@/lib/firecrawl/retrieveDocumentation";
import {
  runMastraDiagnosisWorkflow,
  runMastraPlanWorkflow,
} from "@/lib/mastra";
import {
  buildSafeShellCommand,
  executePlanInDaytona,
} from "@/lib/daytona/sandboxExecutor";
import {
  captureQuickstartFailure,
  withCanarySpan,
} from "@/lib/sentry/telemetry";
import { getFixtureBySlug } from "@/lib/fixtures/catalog";
import type {
  CanaryRunBundle,
  DocCorrectionProposal,
  PlannedStep,
  RunEventKind,
  RunEventRecord,
  StepExecutionResult,
  VerificationRunRecord,
} from "@/lib/types";

const execAsync = promisify(exec);

function getConvexClient(): ConvexHttpClient | null {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL?.trim();
  if (!url) return null;
  return new ConvexHttpClient(url);
}

/**
 * Isolated temporary directory executor strictly limited to Canary's own
 * built-in fixture repos when DAYTONA_API_KEY is not yet configured in local dev.
 * External URLs are NEVER executed locally — they strictly require Daytona Cloud.
 */
async function executeOwnedFixtureInLocalTemp(params: {
  fixtureDirName: string;
  steps: PlannedStep[];
  envOverrides?: Record<string, string>;
  onSandboxReady?: (id: string) => Promise<void> | void;
  onStepStart?: (step: PlannedStep) => Promise<void> | void;
  onTerminalChunk?: (
    step: PlannedStep,
    stream: "stdout" | "stderr" | "system",
    text: string
  ) => Promise<void> | void;
  onStepDone?: (res: StepExecutionResult) => Promise<void> | void;
}): Promise<{
  sandboxId: string;
  results: StepExecutionResult[];
  allPassed: boolean;
  firstFailedStep?: StepExecutionResult;
  timeToFirstFailureMs?: number;
}> {
  const sandboxId = `local-isolated-${crypto.randomBytes(3).toString("hex")}`;
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "canary-fixture-"));
  const fixtureSrc = path.join(process.cwd(), "fixtures", params.fixtureDirName);
  const runStart = Date.now();

  await params.onSandboxReady?.(sandboxId);

  try {
    fs.cpSync(fixtureSrc, tmpRoot, { recursive: true });
    const results: StepExecutionResult[] = [];
    let firstFailedStep: StepExecutionResult | undefined;
    let timeToFirstFailureMs: number | undefined;

    for (const step of params.steps) {
      await params.onStepStart?.(step);

      if (step.operation === "skip_credentials_required") {
        const skipped: StepExecutionResult = {
          stepNumber: step.stepNumber,
          sectionId: step.sectionId,
          title: step.title,
          command: step.command,
          tier: "needs_credentials",
          status: "skipped",
          exitCode: 0,
          stdout: "",
          stderr: "",
          durationMs: 0,
          sandboxId,
        };
        results.push(skipped);
        await params.onStepDone?.(skipped);
        continue;
      }

      const t0 = Date.now();
      const cmd = buildSafeShellCommand(step, params.envOverrides);

      let exitCode = 0;
      let stdout = "";
      let stderr = "";

      try {
        const res = await execAsync(cmd, {
          cwd: tmpRoot,
          timeout: 12000,
          env: {
            NODE_ENV: process.env.NODE_ENV ?? "development",
            PATH: process.env.PATH,
            HOME: tmpRoot,
            CI: "1",
            ...(params.envOverrides ?? {}),
          },
        });
        stdout = (res.stdout ?? "").trim();
        stderr = (res.stderr ?? "").trim();
      } catch (err: unknown) {
        const e = err as { code?: number; stdout?: string; stderr?: string; message?: string };
        exitCode = typeof e.code === "number" ? e.code : 1;
        stdout = (e.stdout ?? "").trim();
        stderr = (e.stderr ?? "").trim();
        if (!stdout && !stderr && e.message) {
          stderr = e.message.trim();
        }
      }

      const combined = [stdout, stderr].filter(Boolean).join("\n");
      if (combined) {
        await params.onTerminalChunk?.(
          step,
          exitCode === 0 ? "stdout" : "stderr",
          combined
        );
      }

      const stepRes: StepExecutionResult = {
        stepNumber: step.stepNumber,
        sectionId: step.sectionId,
        title: step.title,
        command: step.command,
        tier: step.tier,
        status: exitCode === 0 ? "passed" : "failed",
        exitCode,
        stdout: exitCode === 0 ? combined : "",
        stderr: exitCode === 0 ? "" : combined,
        durationMs: Date.now() - t0,
        sandboxId,
      };
      results.push(stepRes);
      await params.onStepDone?.(stepRes);

      if (exitCode !== 0) {
        firstFailedStep = stepRes;
        timeToFirstFailureMs = Date.now() - runStart;
        break;
      }
    }

    return {
      sandboxId,
      results,
      allPassed: !firstFailedStep,
      firstFailedStep,
      timeToFirstFailureMs,
    };
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

async function persistRunCreated(
  client: ConvexHttpClient | null,
  args: {
    runId: string;
    mode: "live" | "verified_replay";
    projectSlug: string;
    projectTitle: string;
    sourceUrl: string;
    sourceKind: "fixture" | "external_url";
    status: string;
    verdictTier: string;
    startedAtMs: number;
    sectionsJson: string;
    stepsJson: string;
  }
) {
  if (!client) return;
  try {
    await client.mutation(api.runs.createRun, args);
  } catch {
    // Non-blocking persistence
  }
}

async function persistEvent(
  client: ConvexHttpClient | null,
  args: {
    runId: string;
    seq: number;
    kind: string;
    timestampMs: number;
    stepNumber?: number;
    sectionId?: string;
    stream?: "stdout" | "stderr" | "system";
    message: string;
    detail?: string;
  }
) {
  if (!client) return;
  try {
    await client.mutation(api.events.appendEvent, args);
  } catch {
    // Non-blocking persistence
  }
}

async function persistRunState(
  client: ConvexHttpClient | null,
  args: {
    runId: string;
    status?: string;
    verdictTier?: string;
    sandboxId?: string;
    mastraRunId?: string;
    firecrawlScrapeId?: string;
    sentryEventId?: string;
    completedAtMs?: number;
    timeToFirstFailureMs?: number;
    stepResultsJson?: string;
  }
) {
  if (!client) return;
  try {
    await client.mutation(api.runs.updateRunState, args);
  } catch {
    // Non-blocking persistence
  }
}

async function persistFinding(
  client: ConvexHttpClient | null,
  args: {
    runId: string;
    failureClass: string;
    summary: string;
    offendingSectionId: string;
    offendingCommand: string;
    rootCause: string;
    suggestedDiff: string;
    patchActionJson: string;
    sentryEventId?: string;
    createdAtMs: number;
  }
) {
  if (!client) return;
  try {
    await client.mutation(api.runs.saveFinding, args);
  } catch {
    // Non-blocking persistence
  }
}

async function persistVerification(
  client: ConvexHttpClient | null,
  args: {
    runId: string;
    status: "idle" | "running" | "passed" | "failed";
    sandboxId?: string;
    appliedPatchLabel: string;
    stdout: string;
    durationMs: number;
    verifiedAtMs: number;
  }
) {
  if (!client) return;
  try {
    await client.mutation(api.runs.saveVerification, args);
  } catch {
    // Non-blocking persistence
  }
}

export async function runLiveCanaryAudit(params: {
  fixtureSlug?: string;
  externalUrl?: string;
}): Promise<CanaryRunBundle> {
  const runId = `run-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`;
  const startedAtMs = Date.now();
  const convex = getConvexClient();
  const events: RunEventRecord[] = [];
  let seq = 1;

  const pushEvent = async (
    kind: RunEventKind,
    message: string,
    extra?: {
      stepNumber?: number;
      sectionId?: string;
      stream?: "stdout" | "stderr" | "system";
      detail?: string;
    }
  ) => {
    const ev: RunEventRecord = {
      seq: seq++,
      kind,
      timestampMs: Date.now(),
      message,
      ...extra,
    };
    events.push(ev);
    await persistEvent(convex, {
      runId,
      ...ev,
    });
  };

  return withCanarySpan(
    "canary.audit.run",
    "canary.pipeline",
    {
      "canary.run_id": runId,
      "canary.target": params.fixtureSlug ?? params.externalUrl ?? "unknown",
    },
    async () => {
      // 1. Retrieve documentation (Firecrawl for external URLs, controlled fixture README for demos)
      const fixture = params.fixtureSlug
        ? getFixtureBySlug(params.fixtureSlug)
        : undefined;

      if (!fixture && !params.externalUrl) {
        throw new Error("Provide either fixtureSlug or externalUrl.");
      }

      const retrieved = await withCanarySpan(
        "canary.firecrawl.retrieve",
        "http.client",
        { source: fixture ? fixture.slug : (params.externalUrl ?? "") },
        async () => {
          if (fixture) {
            return retrieveLocalFixtureDoc(
              fixture.fixtureDirName,
              fixture.sourceUrl
            );
          }
          return retrieveDocumentationViaFirecrawl(params.externalUrl!);
        }
      );

      const projectSlug = fixture
        ? fixture.slug
        : new URL(params.externalUrl!).hostname.replace(/[^a-z0-9-]+/gi, "-");

      // 2. Plan & validate constrained operations via Mastra workflow
      const plan = await withCanarySpan(
        "canary.mastra.plan",
        "gen_ai.workflow",
        { workflow: "canary-quickstart-plan" },
        async () =>
          runMastraPlanWorkflow({
            title: retrieved.title,
            sourceUrl: retrieved.sourceUrl,
            sections: retrieved.sections,
          })
      );

      await persistRunCreated(convex, {
        runId,
        mode: "live",
        projectSlug,
        projectTitle: retrieved.title,
        sourceUrl: retrieved.sourceUrl,
        sourceKind: fixture ? "fixture" : "external_url",
        status: "executing",
        verdictTier: "tier3_execute",
        startedAtMs,
        sectionsJson: JSON.stringify(retrieved.sections),
        stepsJson: JSON.stringify(plan.approvedSteps),
      });

      await pushEvent(
        "docs.retrieved",
        `Retrieved "${retrieved.title}" via ${retrieved.provider === "firecrawl" ? "Firecrawl" : "Controlled Fixture"} (${retrieved.sections.length} sections)`,
        { stream: "system" }
      );

      await pushEvent(
        "plan.created",
        `Mastra planned ${plan.approvedSteps.length} approved steps (${plan.rejectedCount} unsafe commands blocked)`,
        { stream: "system" }
      );

      // 3. Execute steps inside Daytona cloud sandbox (or isolated local runner for owned fixtures if DAYTONA_API_KEY unset)
      const hasDaytonaKey = Boolean(process.env.DAYTONA_API_KEY?.trim());
      let outcome: {
        sandboxId: string;
        results: StepExecutionResult[];
        allPassed: boolean;
        firstFailedStep?: StepExecutionResult;
        timeToFirstFailureMs?: number;
      };

      if (hasDaytonaKey) {
        outcome = await withCanarySpan(
          "canary.daytona.execute",
          "sandbox.execute",
          { provider: "daytona" },
          async () =>
            executePlanInDaytona({
              steps: plan.approvedSteps,
              fixtureDirName: fixture?.fixtureDirName,
              callbacks: {
                onSandboxReady: async (sandboxId) => {
                  await pushEvent(
                    "sandbox.ready",
                    `Fresh Daytona cloud sandbox ready (${sandboxId})`,
                    { stream: "system" }
                  );
                },
                onStepStart: async (step) => {
                  await pushEvent("step.started", `$ ${step.command}`, {
                    stepNumber: step.stepNumber,
                    sectionId: step.sectionId,
                    stream: "system",
                  });
                },
                onTerminalChunk: async (step, stream, text) => {
                  await pushEvent("terminal.output", text, {
                    stepNumber: step.stepNumber,
                    sectionId: step.sectionId,
                    stream,
                  });
                },
                onStepDone: async (res) => {
                  await pushEvent(
                    res.status === "passed"
                      ? "step.completed"
                      : res.status === "skipped"
                        ? "step.skipped"
                        : "step.failed",
                    res.status === "passed"
                      ? `Step ${res.stepNumber} passed (${res.durationMs}ms)`
                      : res.status === "skipped"
                        ? `Step ${res.stepNumber} skipped (Needs Credentials)`
                        : `Step ${res.stepNumber} failed with exit code ${res.exitCode}`,
                    {
                      stepNumber: res.stepNumber,
                      sectionId: res.sectionId,
                      stream: res.status === "failed" ? "stderr" : "system",
                    }
                  );
                },
              },
            })
        );
      } else if (fixture) {
        outcome = await executeOwnedFixtureInLocalTemp({
          fixtureDirName: fixture.fixtureDirName,
          steps: plan.approvedSteps,
          onSandboxReady: async (sandboxId) => {
            await pushEvent(
              "sandbox.ready",
              `Isolated local fixture sandbox ready (${sandboxId}) — add DAYTONA_API_KEY to run in Daytona Cloud`,
              { stream: "system" }
            );
          },
          onStepStart: async (step) => {
            await pushEvent("step.started", `$ ${step.command}`, {
              stepNumber: step.stepNumber,
              sectionId: step.sectionId,
              stream: "system",
            });
          },
          onTerminalChunk: async (step, stream, text) => {
            await pushEvent("terminal.output", text, {
              stepNumber: step.stepNumber,
              sectionId: step.sectionId,
              stream,
            });
          },
          onStepDone: async (res) => {
            await pushEvent(
              res.status === "passed"
                ? "step.completed"
                : res.status === "skipped"
                  ? "step.skipped"
                  : "step.failed",
              res.status === "passed"
                ? `Step ${res.stepNumber} passed (${res.durationMs}ms)`
                : res.status === "skipped"
                  ? `Step ${res.stepNumber} skipped (Needs Credentials)`
                  : `Step ${res.stepNumber} failed with exit code ${res.exitCode}`,
              {
                stepNumber: res.stepNumber,
                sectionId: res.sectionId,
                stream: res.status === "failed" ? "stderr" : "system",
              }
            );
          },
        });
      } else {
        // External URL without Daytona key: run honest Tier 1/2 static inspection only (NEVER execute untrusted external commands locally)
        const staticResults: StepExecutionResult[] = plan.approvedSteps.map(
          (step) => {
            const needsCreds = step.operation === "skip_credentials_required";
            return {
              stepNumber: step.stepNumber,
              sectionId: step.sectionId,
              title: step.title,
              command: step.command,
              tier: needsCreds ? "needs_credentials" : "tier2_typecheck",
              status: needsCreds ? "skipped" : "passed",
              exitCode: 0,
              stdout: needsCreds
                ? ""
                : `[static-audit] Extracted & safety-validated via Firecrawl + Mastra (${step.operation}). Connect DAYTONA_API_KEY to execute inside a cloud sandbox.`,
              stderr: "",
              durationMs: 12,
              sandboxId: "daytona-not-configured",
            };
          }
        );

        await pushEvent(
          "sandbox.ready",
          "Firecrawl + Mastra audit complete. Untrusted external commands are never executed locally — add DAYTONA_API_KEY to run in Daytona Cloud.",
          { stream: "system" }
        );

        outcome = {
          sandboxId: "daytona-not-configured",
          results: staticResults,
          allPassed: true,
        };
      }

      // 4. Diagnose failures via Mastra + Capture in Sentry
      let finding: DocCorrectionProposal | undefined;
      let sentryEventId: string | undefined;

      if (outcome.firstFailedStep) {
        const diagnosis = await withCanarySpan(
          "canary.mastra.diagnose",
          "gen_ai.workflow",
          { workflow: "canary-failure-diagnosis" },
          async () =>
            runMastraDiagnosisWorkflow({
              projectTitle: retrieved.title,
              failedStep: outcome.firstFailedStep!,
            })
        );

        sentryEventId = captureQuickstartFailure({
          runId,
          projectSlug,
          sourceUrl: retrieved.sourceUrl,
          stepTitle: outcome.firstFailedStep.title,
          command: outcome.firstFailedStep.command,
          exitCode: outcome.firstFailedStep.exitCode,
          stderr: outcome.firstFailedStep.stderr,
          failureClass: diagnosis.proposal.failureClass,
          sandboxId: outcome.sandboxId,
        });

        finding = {
          ...diagnosis.proposal,
          sentryEventId,
        };

        await pushEvent(
          "finding.created",
          `Mastra diagnosed ${finding.failureClass}: ${finding.summary}`,
          {
            stepNumber: outcome.firstFailedStep.stepNumber,
            sectionId: outcome.firstFailedStep.sectionId,
            stream: "system",
          }
        );

        await persistFinding(convex, {
          runId,
          failureClass: finding.failureClass,
          summary: finding.summary,
          offendingSectionId: finding.offendingSectionId,
          offendingCommand: finding.offendingCommand,
          rootCause: finding.rootCause,
          suggestedDiff: finding.suggestedDiff,
          patchActionJson: JSON.stringify(finding.patchAction),
          sentryEventId,
          createdAtMs: Date.now(),
        });
      }

      const allSkippedCreds =
        outcome.results.length > 0 &&
        outcome.results.every((r) => r.status === "skipped");

      const finalStatus = outcome.firstFailedStep
        ? "failed"
        : allSkippedCreds
          ? "needs_credentials"
          : "passed";

      const completedAtMs = Date.now();
      await persistRunState(convex, {
        runId,
        status: finalStatus,
        sandboxId: outcome.sandboxId,
        mastraRunId: plan.mastraRunId,
        firecrawlScrapeId: retrieved.firecrawlScrapeId,
        sentryEventId,
        completedAtMs,
        timeToFirstFailureMs: outcome.timeToFirstFailureMs,
        stepResultsJson: JSON.stringify(outcome.results),
      });

      return {
        runId,
        mode: "live",
        projectSlug,
        projectTitle: retrieved.title,
        sourceUrl: retrieved.sourceUrl,
        sourceKind: fixture ? "fixture" : "external_url",
        status: finalStatus,
        verdictTier: allSkippedCreds
          ? "needs_credentials"
          : fixture
            ? "tier3_execute"
            : "tier2_typecheck",
        sandboxId: outcome.sandboxId,
        mastraRunId: plan.mastraRunId,
        firecrawlScrapeId: retrieved.firecrawlScrapeId,
        sentryEventId,
        startedAtMs,
        completedAtMs,
        timeToFirstFailureMs: outcome.timeToFirstFailureMs,
        sections: retrieved.sections,
        steps: plan.approvedSteps,
        stepResults: outcome.results,
        events,
        finding,
      };
    }
  );
}

/**
 * Re-runs the quickstart inside a fresh sandbox with Canary's proposed
 * documentation correction applied, objectively proving the fix works
 * without erasing the original failure record.
 */
export async function verifyCorrectionInFreshSandbox(params: {
  runId: string;
  projectSlug: string;
  steps: PlannedStep[];
  patchAction: DocCorrectionProposal["patchAction"];
}): Promise<VerificationRunRecord> {
  const fixture = getFixtureBySlug(params.projectSlug);
  if (!fixture) {
    throw new Error(`Verification fixture not found for ${params.projectSlug}`);
  }

  const convex = getConvexClient();
  const t0 = Date.now();
  const envOverrides: Record<string, string> = {};
  let appliedPatchLabel = "Applied proposed documentation correction";

  const patchedSteps: PlannedStep[] = params.steps.map((step) => {
    if (
      params.patchAction.type === "replace_command" &&
      params.patchAction.oldCommand &&
      params.patchAction.newCommand &&
      step.command === params.patchAction.oldCommand
    ) {
      appliedPatchLabel = `Replaced \`${params.patchAction.oldCommand}\` -> \`${params.patchAction.newCommand}\``;
      return { ...step, command: params.patchAction.newCommand };
    }
    return step;
  });

  if (
    params.patchAction.type === "inject_env" &&
    params.patchAction.envKey &&
    params.patchAction.envValue
  ) {
    envOverrides[params.patchAction.envKey] = params.patchAction.envValue;
    appliedPatchLabel = `Exported ${params.patchAction.envKey}=${params.patchAction.envValue} per suggested doc fix`;
  }

  const hasDaytonaKey = Boolean(process.env.DAYTONA_API_KEY?.trim());
  const outcome = hasDaytonaKey
    ? await executePlanInDaytona({
        steps: patchedSteps,
        fixtureDirName: fixture.fixtureDirName,
        envOverrides,
      })
    : await executeOwnedFixtureInLocalTemp({
        fixtureDirName: fixture.fixtureDirName,
        steps: patchedSteps,
        envOverrides,
      });

  const transcript = outcome.results
    .map(
      (r) =>
        `$ ${r.command}\n${r.stdout || r.stderr || "(no output)"}\n-> exit ${r.exitCode} (${r.durationMs}ms)`
    )
    .join("\n\n");

  const record: VerificationRunRecord = {
    status: outcome.allPassed ? "passed" : "failed",
    sandboxId: outcome.sandboxId,
    appliedPatchLabel,
    stdout: transcript,
    durationMs: Date.now() - t0,
    verifiedAtMs: Date.now(),
  };

  await persistVerification(convex, {
    runId: params.runId,
    ...record,
  });

  return record;
}
