export type VerdictTier =
  | "tier1_install"
  | "tier2_typecheck"
  | "tier3_execute"
  | "needs_credentials"
  | "fragment";

export type RunStatus =
  | "queued"
  | "retrieving"
  | "planning"
  | "provisioning"
  | "executing"
  | "diagnosing"
  | "passed"
  | "failed"
  | "needs_credentials";

export type ExecutionOperation =
  | "install_deps"
  | "run_build"
  | "start_server_and_probe"
  | "run_command"
  | "typecheck_snippet"
  | "skip_credentials_required";

export type FailureClass =
  | "none"
  | "missing_env_var"
  | "outdated_script"
  | "dependency_drift"
  | "type_error"
  | "interactive_prompt_hang"
  | "runtime_crash";

export interface CodeBlock {
  id: string;
  language: string;
  code: string;
  lineStart: number;
  lineEnd: number;
}

export interface DocSection {
  sectionId: string;
  index: number;
  heading: string;
  prose: string;
  codeBlocks: CodeBlock[];
  rawMarkdown: string;
}

export interface PlannedStep {
  stepNumber: number;
  title: string;
  sectionId: string;
  operation: ExecutionOperation;
  tier: VerdictTier;
  command: string;
  probeUrl?: string;
  requiredEnvHint?: string;
  expectedOutcome: string;
  skipReason?: string;
}

export interface StepExecutionResult {
  stepNumber: number;
  sectionId: string;
  title: string;
  command: string;
  tier: VerdictTier;
  status: "passed" | "failed" | "skipped";
  exitCode: number;
  stdout: string;
  stderr: string;
  durationMs: number;
  sandboxId?: string;
}

export interface DocCorrectionProposal {
  failureClass: FailureClass;
  summary: string;
  offendingSectionId: string;
  offendingCommand: string;
  rootCause: string;
  suggestedDiff: string;
  patchAction: {
    type: "inject_env" | "replace_command" | "none";
    envKey?: string;
    envValue?: string;
    oldCommand?: string;
    newCommand?: string;
  };
  sentryEventId?: string;
}

export type RunEventKind =
  | "docs.retrieved"
  | "plan.created"
  | "sandbox.ready"
  | "step.started"
  | "terminal.output"
  | "step.completed"
  | "step.failed"
  | "step.skipped"
  | "finding.created"
  | "correction.proposed"
  | "verification.started"
  | "verification.completed";

export interface RunEventRecord {
  seq: number;
  kind: RunEventKind;
  timestampMs: number;
  stepNumber?: number;
  sectionId?: string;
  stream?: "stdout" | "stderr" | "system";
  message: string;
  detail?: string;
}

export interface VerificationRunRecord {
  status: "idle" | "running" | "passed" | "failed";
  sandboxId?: string;
  appliedPatchLabel: string;
  stdout: string;
  durationMs: number;
  verifiedAtMs: number;
}

export interface CanaryRunBundle {
  runId: string;
  mode: "live" | "verified_replay";
  projectSlug: string;
  projectTitle: string;
  sourceUrl: string;
  sourceKind: "fixture" | "external_url";
  status: RunStatus;
  verdictTier: VerdictTier;
  sandboxId?: string;
  mastraRunId?: string;
  firecrawlScrapeId?: string;
  sentryEventId?: string;
  startedAtMs: number;
  completedAtMs?: number;
  timeToFirstFailureMs?: number;
  sections: DocSection[];
  steps: PlannedStep[];
  stepResults: StepExecutionResult[];
  events: RunEventRecord[];
  finding?: DocCorrectionProposal;
  verification?: VerificationRunRecord;
}

export interface EcosystemTile {
  slug: string;
  partnerName: string;
  docsUrl: string;
  language: string;
  verdict: "pass" | "drift" | "needs_credentials";
  verdictTier: VerdictTier;
  runnableScore: number;
  snippetsChecked: number;
  snippetsPassed: number;
  snippetsCredentials: number;
  snippetsDrift: number;
  lastCheckedIso: string;
  highlightNote: string;
  sampleSnippet: string;
  suggestedPatch?: string;
}
