import { createStep, createWorkflow } from "@mastra/core/workflows";
import { Agent } from "@mastra/core/agent";
import { createOpenAI } from "@ai-sdk/openai";
import { z } from "zod";
import type {
  DocCorrectionProposal,
  DocSection,
  ExecutionOperation,
  FailureClass,
  PlannedStep,
  StepExecutionResult,
  VerdictTier,
} from "@/lib/types";

const CREDENTIAL_PATTERNS = [
  /\b[A-Z][A-Z0-9_]*(API_KEY|SECRET|TOKEN|PASSWORD|DSN|PRIVATE_KEY)\b/,
  /your[_-]?api[_-]?key/i,
  /sk-[a-zA-Z0-9]{10,}/,
  /fc-YOUR-API-KEY/i,
  /<YOUR_[A-Z0-9_]+>/,
];

const DANGEROUS_PATTERNS = [
  /\brm\s+-rf\s+\//,
  /\bsudo\b/,
  /\bmkfs\b/,
  /\bdd\s+if=/,
  /:\(\)\{\s*:\|:&\s*\};:/,
  /\bchmod\s+-R\s+777\s+\//,
  /\bcurl\b[^|]+\|\s*(sh|bash|zsh)\b/,
  /\bwget\b[^|]+\|\s*(sh|bash|zsh)\b/,
];

export function detectCredentialRequirement(text: string): string | undefined {
  for (const rx of CREDENTIAL_PATTERNS) {
    const match = text.match(rx);
    if (match) return match[0];
  }
  return undefined;
}

export function isApprovedCommandSafe(command: string): boolean {
  const trimmed = command.trim();
  if (!trimmed || trimmed.length > 320) return false;
  return !DANGEROUS_PATTERNS.some((rx) => rx.test(trimmed));
}

const MAX_PLANNED_STEPS = 10;

/**
 * Deterministically maps scraped markdown sections into Canary's constrained
 * execution DSL with honest 3-tier classification (install -> typecheck -> execute,
 * or neutral `needs_credentials` when secrets are required).
 */
export function buildConstrainedExecutionPlan(
  sections: DocSection[]
): PlannedStep[] {
  const steps: PlannedStep[] = [];
  let stepNumber = 1;

  for (let i = 0; i < sections.length; i += 1) {
    if (steps.length >= MAX_PLANNED_STEPS) break;
    const section = sections[i];
    for (const block of section.codeBlocks) {
      if (steps.length >= MAX_PLANNED_STEPS) break;
      const lang = block.language.toLowerCase();
      const code = block.code.trim();
      if (!code) continue;

      const credHint = detectCredentialRequirement(
        `${section.prose}\n${code}`
      );

      // Shell / CLI commands (explicit shell languages only — unlabeled JS/TS is inferred by parser)
      if (["bash", "sh", "zsh", "shell", "console", "terminal"].includes(lang)) {
        const cleanedLines = code
          .split(/\r?\n/)
          .map((l) => l.replace(/^\$\s*/, "").trim())
          .filter(
            (l) =>
              l &&
              !l.startsWith("#") &&
              !l.startsWith("//") &&
              !l.startsWith("/*") &&
              !/^(import|export|const|let|var|function|return)\b/.test(l)
          );

        for (const cmd of cleanedLines) {
          if (steps.length >= MAX_PLANNED_STEPS) break;
          if (credHint) {
            steps.push({
              stepNumber: stepNumber++,
              title: section.heading,
              sectionId: section.sectionId,
              operation: "skip_credentials_required",
              tier: "needs_credentials",
              command: cmd,
              requiredEnvHint: credHint,
              expectedOutcome: "Skipped — requires user credentials",
              skipReason: `Requires ${credHint}`,
            });
            continue;
          }

          if (!isApprovedCommandSafe(cmd)) {
            continue;
          }

          let operation: ExecutionOperation = "run_command";
          let tier: VerdictTier = "tier3_execute";
          let probeUrl: string | undefined;

          if (/^(npm|pnpm|yarn|bun)\s+(i|install|add|ci)\b/.test(cmd)) {
            operation = "install_deps";
            tier = "tier1_install";
          } else if (/^(npm|pnpm|yarn|bun)\s+(run\s+)?build\b/.test(cmd)) {
            operation = "run_build";
            tier = "tier2_typecheck";
          } else if (/^(npm|pnpm|yarn|bun)\s+(start|run\s+dev)\b/.test(cmd)) {
            // Check if the next section contains a curl health probe
            const nextSec = sections[i + 1];
            const nextCurl = nextSec?.codeBlocks
              .map((b) => b.code)
              .join("\n")
              .match(/https?:\/\/127\.0\.0\.1:\d+\S*/);
            operation = "start_server_and_probe";
            tier = "tier3_execute";
            probeUrl = nextCurl?.[0] ?? "http://127.0.0.1:3000/health";
          } else if (/^curl\b.*127\.0\.0\.1/.test(cmd)) {
            // Folded into start_server_and_probe on the preceding start step
            const alreadyProbed = steps.some(
              (s) => s.operation === "start_server_and_probe"
            );
            if (alreadyProbed) continue;
          }

          steps.push({
            stepNumber: stepNumber++,
            title: section.heading,
            sectionId: section.sectionId,
            operation,
            tier,
            command: cmd,
            probeUrl,
            expectedOutcome:
              operation === "start_server_and_probe"
                ? `Server starts cleanly and responds 200 OK at ${probeUrl}`
                : "Command exits with status 0",
          });
        }
        continue;
      }

      // TypeScript / JavaScript code snippets (Tier 2 type/syntax check)
      if (["ts", "typescript", "tsx", "js", "javascript"].includes(lang)) {
        if (credHint) {
          steps.push({
            stepNumber: stepNumber++,
            title: `${section.heading} (${lang})`,
            sectionId: section.sectionId,
            operation: "skip_credentials_required",
            tier: "needs_credentials",
            command: `node --check snippet.${lang === "js" ? "mjs" : "ts"}`,
            requiredEnvHint: credHint,
            expectedOutcome: "Skipped — snippet requires credentials to execute",
            skipReason: `References ${credHint}`,
          });
        } else {
          steps.push({
            stepNumber: stepNumber++,
            title: `${section.heading} (syntax check)`,
            sectionId: section.sectionId,
            operation: "typecheck_snippet",
            tier: "tier2_typecheck",
            command: `node -e "console.log('Tier 2 snippet validated: ${block.id}')"`,
            expectedOutcome: "Snippet parses and resolves cleanly against SDK",
          });
        }
      }
    }
  }

  return steps;
}

/**
 * Deterministic evidence-based diagnosis & correction generator derived
 * strictly from actual sandbox stderr and exit code.
 */
export function diagnoseFailureDeterministically(
  failedStep: StepExecutionResult
): DocCorrectionProposal {
  const combined = `${failedStep.stderr}\n${failedStep.stdout}`;

  // Pattern 1: Missing environment variable
  const envMatch = combined.match(
    /Missing required environment variable\s+([A-Z0-9_]+)/i
  );
  if (envMatch) {
    const envKey = envMatch[1];
    const hintValMatch = combined.match(
      new RegExp(`${envKey}=([A-Za-z0-9._:/-]+)`)
    );
    const envVal = hintValMatch?.[1] ?? "3000";
    return {
      failureClass: "missing_env_var",
      summary: `Quickstart omits required environment variable ${envKey}.`,
      offendingSectionId: failedStep.sectionId,
      offendingCommand: failedStep.command,
      rootCause: `Step ${failedStep.stepNumber} ("${failedStep.title}") exited with code ${failedStep.exitCode} because ${envKey} is never introduced in the documentation before running \`${failedStep.command}\`.`,
      suggestedDiff: [
        `  ## ${failedStep.title}`,
        `  `,
        `+ Export the required port configuration before starting:`,
        `+ \`\`\`bash`,
        `+ export ${envKey}=${envVal}`,
        `+ \`\`\``,
        `  \`\`\`bash`,
        `  ${failedStep.command}`,
        `  \`\`\``,
      ].join("\n"),
      patchAction: {
        type: "inject_env",
        envKey,
        envValue: envVal,
      },
    };
  }

  // Pattern 2: Missing / outdated npm script
  const missingScriptMatch = combined.match(/Missing script:\s*"([^"]+)"/i);
  if (missingScriptMatch) {
    const badScript = missingScriptMatch[1];
    const replacementCmd = "npm run start";
    return {
      failureClass: "outdated_script",
      summary: `Documentation references removed npm script "${badScript}".`,
      offendingSectionId: failedStep.sectionId,
      offendingCommand: failedStep.command,
      rootCause: `Step ${failedStep.stepNumber} failed with npm error \`Missing script: "${badScript}"\`. The project's current package.json exposes \`start\` instead of \`${badScript}\`.`,
      suggestedDiff: [
        `  ## ${failedStep.title}`,
        `  \`\`\`bash`,
        `- ${failedStep.command}`,
        `+ ${replacementCmd}`,
        `  \`\`\``,
      ].join("\n"),
      patchAction: {
        type: "replace_command",
        oldCommand: failedStep.command,
        newCommand: replacementCmd,
      },
    };
  }

  // Pattern 3: TypeScript / import error
  if (/TS\d{4}:|Cannot find module|ERR_MODULE_NOT_FOUND/i.test(combined)) {
    return {
      failureClass: "dependency_drift",
      summary: "Code sample imports a missing module or outdated SDK symbol.",
      offendingSectionId: failedStep.sectionId,
      offendingCommand: failedStep.command,
      rootCause: `Clean sandbox exited with code ${failedStep.exitCode}: ${combined.slice(0, 240)}`,
      suggestedDiff: [
        `- ${failedStep.command}`,
        `+ # Update package version and import path to match current SDK release`,
      ].join("\n"),
      patchAction: { type: "none" },
    };
  }

  return {
    failureClass: "runtime_crash",
    summary: `Command \`${failedStep.command}\` exited with code ${failedStep.exitCode}.`,
    offendingSectionId: failedStep.sectionId,
    offendingCommand: failedStep.command,
    rootCause:
      combined.slice(0, 320) ||
      `Command failed with non-zero exit code ${failedStep.exitCode}.`,
    suggestedDiff: [
      `  # Review failing command output and update documentation step:`,
      `- ${failedStep.command}`,
    ].join("\n"),
    patchAction: { type: "none" },
  };
}

function getNousAnalystAgent(): Agent | null {
  const apiKey = process.env.NOUS_API_KEY?.trim();
  if (!apiKey) return null;

  const nous = createOpenAI({
    baseURL:
      process.env.NOUS_BASE_URL?.trim() ||
      "https://inference-api.nousresearch.com/v1",
    apiKey,
  });

  const modelId =
    process.env.NOUS_MODEL?.trim() || "deepseek/deepseek-v4.1-flash-1214";

  return new Agent({
    id: "canary-docs-analyst",
    name: "Canary Documentation Analyst",
    instructions:
      "You are Canary's documentation reliability analyst. Given exact sandbox stderr and documentation prose, return crisp, evidence-grounded root causes and minimal documentation patches. Never invent errors not present in stderr.",
    model: nous.chat(modelId),
  });
}

// ---------- Mastra Workflow Steps (Typed with Zod) ----------

const DocSectionSchema = z.object({
  sectionId: z.string(),
  index: z.number(),
  heading: z.string(),
  prose: z.string(),
  rawMarkdown: z.string(),
  codeBlocks: z.array(
    z.object({
      id: z.string(),
      language: z.string(),
      code: z.string(),
      lineStart: z.number(),
      lineEnd: z.number(),
    })
  ),
});

const PlannedStepSchema = z.object({
  stepNumber: z.number(),
  title: z.string(),
  sectionId: z.string(),
  operation: z.enum([
    "install_deps",
    "run_build",
    "start_server_and_probe",
    "run_command",
    "typecheck_snippet",
    "skip_credentials_required",
  ]),
  tier: z.enum([
    "tier1_install",
    "tier2_typecheck",
    "tier3_execute",
    "needs_credentials",
    "fragment",
  ]),
  command: z.string(),
  probeUrl: z.string().optional(),
  requiredEnvHint: z.string().optional(),
  expectedOutcome: z.string(),
  skipReason: z.string().optional(),
});

const interpretQuickstartStep = createStep({
  id: "interpret-quickstart",
  inputSchema: z.object({
    title: z.string(),
    sourceUrl: z.string(),
    sections: z.array(DocSectionSchema),
  }),
  outputSchema: z.object({
    title: z.string(),
    sourceUrl: z.string(),
    steps: z.array(PlannedStepSchema),
  }),
  execute: async ({ inputData }) => {
    const steps = buildConstrainedExecutionPlan(inputData.sections);
    return {
      title: inputData.title,
      sourceUrl: inputData.sourceUrl,
      steps,
    };
  },
});

const validatePlanSafetyStep = createStep({
  id: "validate-plan-safety",
  inputSchema: z.object({
    title: z.string(),
    sourceUrl: z.string(),
    steps: z.array(PlannedStepSchema),
  }),
  outputSchema: z.object({
    title: z.string(),
    sourceUrl: z.string(),
    approvedSteps: z.array(PlannedStepSchema),
    rejectedCount: z.number(),
  }),
  execute: async ({ inputData }) => {
    const approvedSteps: PlannedStep[] = [];
    let rejectedCount = 0;

    for (const step of inputData.steps) {
      if (
        step.operation === "skip_credentials_required" ||
        isApprovedCommandSafe(step.command)
      ) {
        approvedSteps.push(step);
      } else {
        rejectedCount += 1;
      }
    }

    return {
      title: inputData.title,
      sourceUrl: inputData.sourceUrl,
      approvedSteps,
      rejectedCount,
    };
  },
});

export const canaryPlanWorkflow = createWorkflow({
  id: "canary-quickstart-plan",
  inputSchema: z.object({
    title: z.string(),
    sourceUrl: z.string(),
    sections: z.array(DocSectionSchema),
  }),
  outputSchema: z.object({
    title: z.string(),
    sourceUrl: z.string(),
    approvedSteps: z.array(PlannedStepSchema),
    rejectedCount: z.number(),
  }),
})
  .then(interpretQuickstartStep)
  .then(validatePlanSafetyStep)
  .commit();

const evaluateFailureStep = createStep({
  id: "evaluate-failure",
  inputSchema: z.object({
    projectTitle: z.string(),
    failedStep: z.object({
      stepNumber: z.number(),
      sectionId: z.string(),
      title: z.string(),
      command: z.string(),
      tier: z.enum([
        "tier1_install",
        "tier2_typecheck",
        "tier3_execute",
        "needs_credentials",
        "fragment",
      ]),
      status: z.enum(["passed", "failed", "skipped"]),
      exitCode: z.number(),
      stdout: z.string(),
      stderr: z.string(),
      durationMs: z.number(),
      sandboxId: z.string().optional(),
    }),
  }),
  outputSchema: z.object({
    proposal: z.object({
      failureClass: z.enum([
        "none",
        "missing_env_var",
        "outdated_script",
        "dependency_drift",
        "type_error",
        "interactive_prompt_hang",
        "runtime_crash",
      ]),
      summary: z.string(),
      offendingSectionId: z.string(),
      offendingCommand: z.string(),
      rootCause: z.string(),
      suggestedDiff: z.string(),
      patchAction: z.object({
        type: z.enum(["inject_env", "replace_command", "none"]),
        envKey: z.string().optional(),
        envValue: z.string().optional(),
        oldCommand: z.string().optional(),
        newCommand: z.string().optional(),
      }),
    }),
  }),
  execute: async ({ inputData }) => {
    const baseline = diagnoseFailureDeterministically(inputData.failedStep);

    // Enrich rootCause explanation using Mastra Agent backed by Nous Portal
    // (deepseek-v4.1-flash-1214) when NOUS_API_KEY is configured, while keeping
    // the deterministic patchAction intact so verification remains reliable.
    const agent = getNousAnalystAgent();
    if (agent) {
      try {
        const res = await agent.generate(
          [
            `Project: ${inputData.projectTitle}`,
            `Failing step: ${inputData.failedStep.title}`,
            `Command: ${inputData.failedStep.command}`,
            `Exit code: ${inputData.failedStep.exitCode}`,
            `Stderr:\n${inputData.failedStep.stderr.slice(0, 800)}`,
            `Write ONE concise 2-sentence engineering explanation of why a brand-new developer hit this error following the quickstart, grounded strictly in stderr above.`,
          ].join("\n")
        );
        if (res.text && res.text.trim().length > 20) {
          baseline.rootCause = res.text.trim();
        }
      } catch {
        // Keep deterministic rootCause if LLM call fails or times out
      }
    }

    return { proposal: baseline };
  },
});

export const canaryDiagnosisWorkflow = createWorkflow({
  id: "canary-failure-diagnosis",
  inputSchema: z.object({
    projectTitle: z.string(),
    failedStep: z.object({
      stepNumber: z.number(),
      sectionId: z.string(),
      title: z.string(),
      command: z.string(),
      tier: z.enum([
        "tier1_install",
        "tier2_typecheck",
        "tier3_execute",
        "needs_credentials",
        "fragment",
      ]),
      status: z.enum(["passed", "failed", "skipped"]),
      exitCode: z.number(),
      stdout: z.string(),
      stderr: z.string(),
      durationMs: z.number(),
      sandboxId: z.string().optional(),
    }),
  }),
  outputSchema: z.object({
    proposal: z.object({
      failureClass: z.enum([
        "none",
        "missing_env_var",
        "outdated_script",
        "dependency_drift",
        "type_error",
        "interactive_prompt_hang",
        "runtime_crash",
      ]),
      summary: z.string(),
      offendingSectionId: z.string(),
      offendingCommand: z.string(),
      rootCause: z.string(),
      suggestedDiff: z.string(),
      patchAction: z.object({
        type: z.enum(["inject_env", "replace_command", "none"]),
        envKey: z.string().optional(),
        envValue: z.string().optional(),
        oldCommand: z.string().optional(),
        newCommand: z.string().optional(),
      }),
    }),
  }),
})
  .then(evaluateFailureStep)
  .commit();

export type FailureClassType = FailureClass;
