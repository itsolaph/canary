import * as Sentry from "@sentry/nextjs";
import type { FailureClass } from "@/lib/types";

export async function withCanarySpan<T>(
  name: string,
  op: string,
  attributes: Record<string, string | number | boolean>,
  fn: () => Promise<T>
): Promise<T> {
  return Sentry.startSpan(
    {
      name,
      op,
      attributes,
    },
    async () => fn()
  );
}

/**
 * Captures a genuine documentation execution failure in Sentry and returns
 * the real Sentry event ID so the Canary UI and Convex finding record link
 * directly to the trace.
 */
export function captureQuickstartFailure(params: {
  runId: string;
  projectSlug: string;
  sourceUrl: string;
  stepTitle: string;
  command: string;
  exitCode: number;
  stderr: string;
  failureClass: FailureClass;
  sandboxId?: string;
}): string | undefined {
  const err = new Error(
    `Canary Quickstart Failure [${params.failureClass}] in ${params.projectSlug} (${params.stepTitle}): exit=${params.exitCode}`
  );
  err.name = "CanaryQuickstartFailure";

  let eventId: string | undefined;
  Sentry.withScope((scope) => {
    scope.setLevel("error");
    scope.setTag("canary.run_id", params.runId);
    scope.setTag("canary.project", params.projectSlug);
    scope.setTag("canary.failure_class", params.failureClass);
    if (params.sandboxId) {
      scope.setTag("canary.daytona_sandbox_id", params.sandboxId);
    }
    scope.setContext("canary_execution", {
      sourceUrl: params.sourceUrl,
      stepTitle: params.stepTitle,
      command: params.command,
      exitCode: params.exitCode,
      stderrPreview: params.stderr.slice(0, 1000),
    });
    eventId = Sentry.captureException(err);
  });

  return eventId;
}
