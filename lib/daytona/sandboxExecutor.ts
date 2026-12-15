import fs from "node:fs";
import path from "node:path";
import { Daytona } from "@daytona/sdk";
import type { PlannedStep, StepExecutionResult } from "@/lib/types";

export interface SandboxRunCallbacks {
  onSandboxReady?: (sandboxId: string) => Promise<void> | void;
  onStepStart?: (step: PlannedStep) => Promise<void> | void;
  onTerminalChunk?: (
    step: PlannedStep,
    stream: "stdout" | "stderr" | "system",
    text: string
  ) => Promise<void> | void;
  onStepDone?: (result: StepExecutionResult) => Promise<void> | void;
}

export interface SandboxAuditOutcome {
  sandboxId: string;
  results: StepExecutionResult[];
  allPassed: boolean;
  firstFailedStep?: StepExecutionResult;
  timeToFirstFailureMs?: number;
}

const STEP_TIMEOUT_SECONDS = 15;

/**
 * Wraps any approved command with strict non-interactive safeguards so
 * interactive `[y/N]` prompts fail fast instead of hanging the judge demo.
 */
export function buildSafeShellCommand(
  step: PlannedStep,
  extraEnv?: Record<string, string>
): string {
  const envPrefix = Object.entries({
    CI: "1",
    DEBIAN_FRONTEND: "noninteractive",
    ...(extraEnv ?? {}),
  })
    .map(([k, v]) => `${k}=${JSON.stringify(v)}`)
    .join(" ");

  if (step.operation === "start_server_and_probe") {
    const probe = step.probeUrl || "http://127.0.0.1:3000/health";
    // Start server in background with stdout/stderr redirected to log so Daytona
    // does not block, wait briefly, check process liveness, then probe endpoint.
    return [
      `${envPrefix} sh -c '${step.command.replace(/'/g, "'\\''")} > /tmp/canary-server.log 2>&1 < /dev/null &`,
      `PID=$!; sleep 1.2;`,
      `if ! kill -0 $PID 2>/dev/null; then cat /tmp/canary-server.log; exit 1; fi;`,
      `OUT=$(curl -fsS --max-time 4 ${probe} 2>&1); CODE=$?;`,
      `cat /tmp/canary-server.log;`,
      `echo "$OUT";`,
      `kill $PID 2>/dev/null || true;`,
      `exit $CODE'`,
    ].join(" ");
  }

  return `${envPrefix} ${step.command} < /dev/null`;
}

function collectFixtureFiles(
  fixtureDirName: string
): Array<{ relativePath: string; content: Buffer }> {
  const root = path.join(process.cwd(), "fixtures", fixtureDirName);
  const out: Array<{ relativePath: string; content: Buffer }> = [];

  const walk = (dir: string, prefix = "") => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === "node_modules" || entry.name === "dist") continue;
      const full = path.join(dir, entry.name);
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        walk(full, rel);
      } else {
        out.push({ relativePath: rel, content: fs.readFileSync(full) });
      }
    }
  };

  walk(root);
  return out;
}

/**
 * Provisions a fresh, disposable Daytona cloud sandbox (`@daytona/sdk@2`),
 * uploads the target quickstart workspace or snippet harness, runs every
 * validated step with hard timeouts, and tears the sandbox down cleanly.
 */
export async function executePlanInDaytona(params: {
  steps: PlannedStep[];
  fixtureDirName?: string;
  externalSnippetCode?: { filename: string; code: string };
  envOverrides?: Record<string, string>;
  callbacks?: SandboxRunCallbacks;
}): Promise<SandboxAuditOutcome> {
  const apiKey = process.env.DAYTONA_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "DAYTONA_API_KEY is not configured. Add it to .env.local to execute live isolated sandboxes."
    );
  }

  const daytona = new Daytona({ apiKey });
  const runStart = Date.now();
  const sandbox = await daytona.v0.create({
    language: "typescript",
    envVars: {
      CI: "1",
      DEBIAN_FRONTEND: "noninteractive",
      ...(params.envOverrides ?? {}),
    },
  });

  const sandboxId = sandbox.id;
  await params.callbacks?.onSandboxReady?.(sandboxId);

  const workDir = "/home/daytona/canary-workspace";
  const results: StepExecutionResult[] = [];
  let firstFailedStep: StepExecutionResult | undefined;
  let timeToFirstFailureMs: number | undefined;

  try {
    await sandbox.process.executeCommand(
      `mkdir -p ${workDir}`,
      undefined,
      undefined,
      10
    );

    // Upload controlled fixture workspace or snippet files into isolated sandbox
    if (params.fixtureDirName) {
      const files = collectFixtureFiles(params.fixtureDirName);
      for (const file of files) {
        const remotePath = `${workDir}/${file.relativePath}`;
        const remoteParent = path.posix.dirname(remotePath);
        if (remoteParent !== workDir) {
          await sandbox.process.executeCommand(
            `mkdir -p ${remoteParent}`,
            undefined,
            undefined,
            10
          );
        }
        await sandbox.fs.uploadFile(file.content, remotePath);
      }
    } else if (params.externalSnippetCode) {
      await sandbox.fs.uploadFile(
        Buffer.from(params.externalSnippetCode.code, "utf8"),
        `${workDir}/${params.externalSnippetCode.filename}`
      );
    }

    for (const step of params.steps) {
      await params.callbacks?.onStepStart?.(step);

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
        await params.callbacks?.onTerminalChunk?.(
          step,
          "system",
          `[skip] Requires user credentials (${step.requiredEnvHint ?? "API key"}) — labeled honestly as Needs Credentials.`
        );
        await params.callbacks?.onStepDone?.(skipped);
        continue;
      }

      const stepT0 = Date.now();
      const safeCommand = buildSafeShellCommand(step, params.envOverrides);

      const execRes = await sandbox.process.executeCommand(
        safeCommand,
        workDir,
        params.envOverrides,
        STEP_TIMEOUT_SECONDS
      );

      const durationMs = Date.now() - stepT0;
      const exitCode = typeof execRes.exitCode === "number" ? execRes.exitCode : 1;
      const outputText = (execRes.result ?? "").trim();

      if (outputText) {
        await params.callbacks?.onTerminalChunk?.(
          step,
          exitCode === 0 ? "stdout" : "stderr",
          outputText
        );
      }

      const stepResult: StepExecutionResult = {
        stepNumber: step.stepNumber,
        sectionId: step.sectionId,
        title: step.title,
        command: step.command,
        tier: step.tier,
        status: exitCode === 0 ? "passed" : "failed",
        exitCode,
        stdout: exitCode === 0 ? outputText : "",
        stderr: exitCode === 0 ? "" : outputText,
        durationMs,
        sandboxId,
      };
      results.push(stepResult);
      await params.callbacks?.onStepDone?.(stepResult);

      if (exitCode !== 0) {
        firstFailedStep = stepResult;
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
    try {
      await daytona.v0.delete(sandbox);
    } catch {
      // Best-effort cleanup; Daytona TTL cleans up orphaned sandboxes.
    }
    try {
      await daytona.close();
    } catch {
      // Ignore close errors.
    }
  }
}
