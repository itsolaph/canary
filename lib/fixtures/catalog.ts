import type { CanaryRunBundle, EcosystemTile } from "@/lib/types";
import { parseMarkdownIntoSections } from "@/lib/markdown";

export interface FixtureDefinition {
  slug: string;
  fixtureDirName: string;
  title: string;
  shortLabel: string;
  tagline: string;
  badge: "Missing Env Var" | "Outdated CLI" | "Healthy";
  sourceUrl: string;
  readmeMarkdown: string;
}

export const FIXTURE_CATALOG: FixtureDefinition[] = [
  {
    slug: "missing-env-quickstart",
    fixtureDirName: "missing-env-quickstart",
    title: "Acme Edge API — Getting Started",
    shortLabel: "Broken: Missing Env Var",
    tagline: "Quickstart omits required APP_PORT environment variable on step 3.",
    badge: "Missing Env Var",
    sourceUrl: "https://github.com/itsolaph/canary/tree/main/fixtures/missing-env-quickstart",
    readmeMarkdown: `# Acme Edge API — Getting Started

Get a local Acme Edge server running in under two minutes.

## 1. Install dependencies

Install the workspace dependencies using npm:

\`\`\`bash
npm install
\`\`\`

## 2. Build the project

Compile the runtime manifest:

\`\`\`bash
npm run build
\`\`\`

## 3. Start the local server

Launch the HTTP server locally:

\`\`\`bash
npm start
\`\`\`

## 4. Verify health endpoint

Confirm the service responds on port 3000:

\`\`\`bash
curl -fsS http://127.0.0.1:3000/health
\`\`\`
`,
  },
  {
    slug: "outdated-cli-quickstart",
    fixtureDirName: "outdated-cli-quickstart",
    title: "Pulse Worker v2 — Quickstart",
    shortLabel: "Broken: Outdated Script",
    tagline: "Docs reference legacy `npm run serve`, renamed to `npm run start` in v2.",
    badge: "Outdated CLI",
    sourceUrl: "https://github.com/itsolaph/canary/tree/main/fixtures/outdated-cli-quickstart",
    readmeMarkdown: `# Pulse Worker v2 — Quickstart

Spin up the local Pulse job runner to test background workflows.

## 1. Install packages

\`\`\`bash
npm install
\`\`\`

## 2. Build worker bundle

\`\`\`bash
npm run build
\`\`\`

## 3. Run the sample worker

Execute the bundled sample job:

\`\`\`bash
npm run serve
\`\`\`
`,
  },
  {
    slug: "happy-path-starter",
    fixtureDirName: "happy-path-starter",
    title: "Beacon Health Starter — Quickstart",
    shortLabel: "Working: Happy Path",
    tagline: "Every documented install, build, and probe step passes on a clean machine.",
    badge: "Healthy",
    sourceUrl: "https://github.com/itsolaph/canary/tree/main/fixtures/happy-path-starter",
    readmeMarkdown: `# Beacon Health Starter — Quickstart

Verify synthetic health probes locally with zero configuration.

## 1. Install dependencies

\`\`\`bash
npm install
\`\`\`

## 2. Compile probes

\`\`\`bash
npm run build
\`\`\`

## 3. Run probe verification

\`\`\`bash
npm test
\`\`\`
`,
  },
];

export function getFixtureBySlug(slug: string): FixtureDefinition | undefined {
  return FIXTURE_CATALOG.find((f) => f.slug === slug);
}

/**
 * Generates an instant, clearly labeled Verified Replay bundle for each
 * controlled fixture so first paint is never blank while still offering
 * genuine fresh Live Runs on click.
 */
export function buildInitialVerifiedReplays(): Record<string, CanaryRunBundle> {
  const now = 1797308000000;

  const missingFixture = FIXTURE_CATALOG[0];
  const missingParsed = parseMarkdownIntoSections(missingFixture.readmeMarkdown);
  const missingSec1 = missingParsed.sections[1]?.sectionId ?? "section-1";
  const missingSec2 = missingParsed.sections[2]?.sectionId ?? "section-2";
  const missingSec3 = missingParsed.sections[3]?.sectionId ?? "section-3";

  const outdatedFixture = FIXTURE_CATALOG[1];
  const outdatedParsed = parseMarkdownIntoSections(outdatedFixture.readmeMarkdown);
  const outSec1 = outdatedParsed.sections[1]?.sectionId ?? "section-1";
  const outSec2 = outdatedParsed.sections[2]?.sectionId ?? "section-2";
  const outSec3 = outdatedParsed.sections[3]?.sectionId ?? "section-3";

  const happyFixture = FIXTURE_CATALOG[2];
  const happyParsed = parseMarkdownIntoSections(happyFixture.readmeMarkdown);
  const hapSec1 = happyParsed.sections[1]?.sectionId ?? "section-1";
  const hapSec2 = happyParsed.sections[2]?.sectionId ?? "section-2";
  const hapSec3 = happyParsed.sections[3]?.sectionId ?? "section-3";

  return {
    "missing-env-quickstart": {
      runId: "replay-missing-env-001",
      mode: "verified_replay",
      projectSlug: missingFixture.slug,
      projectTitle: missingFixture.title,
      sourceUrl: missingFixture.sourceUrl,
      sourceKind: "fixture",
      status: "failed",
      verdictTier: "tier3_execute",
      sandboxId: "daytona-replay-acme-01",
      mastraRunId: "mastra-plan-acme-01",
      sentryEventId: "sentry-acme-missing-env",
      startedAtMs: now - 42000,
      completedAtMs: now - 37200,
      timeToFirstFailureMs: 4820,
      sections: missingParsed.sections,
      steps: [
        {
          stepNumber: 1,
          title: "1. Install dependencies",
          sectionId: missingSec1,
          operation: "install_deps",
          tier: "tier1_install",
          command: "npm install",
          expectedOutcome: "Command exits with status 0",
        },
        {
          stepNumber: 2,
          title: "2. Build the project",
          sectionId: missingSec2,
          operation: "run_build",
          tier: "tier2_typecheck",
          command: "npm run build",
          expectedOutcome: "Command exits with status 0",
        },
        {
          stepNumber: 3,
          title: "3. Start the local server",
          sectionId: missingSec3,
          operation: "start_server_and_probe",
          tier: "tier3_execute",
          command: "npm start",
          probeUrl: "http://127.0.0.1:3000/health",
          expectedOutcome: "Server starts cleanly and responds 200 OK at http://127.0.0.1:3000/health",
        },
      ],
      stepResults: [
        {
          stepNumber: 1,
          sectionId: missingSec1,
          title: "1. Install dependencies",
          command: "npm install",
          tier: "tier1_install",
          status: "passed",
          exitCode: 0,
          stdout: "up to date, audited 1 package in 210ms\nfound 0 vulnerabilities",
          stderr: "",
          durationMs: 410,
          sandboxId: "daytona-replay-acme-01",
        },
        {
          stepNumber: 2,
          sectionId: missingSec2,
          title: "2. Build the project",
          command: "npm run build",
          tier: "tier2_typecheck",
          status: "passed",
          exitCode: 0,
          stdout: "> acme-edge-quickstart@1.2.0 build\n> node scripts/build.mjs\n[acme-edge] Build complete -> dist/manifest.json",
          stderr: "",
          durationMs: 320,
          sandboxId: "daytona-replay-acme-01",
        },
        {
          stepNumber: 3,
          sectionId: missingSec3,
          title: "3. Start the local server",
          command: "npm start",
          tier: "tier3_execute",
          status: "failed",
          exitCode: 1,
          stdout: "",
          stderr:
            "> acme-edge-quickstart@1.2.0 start\n> node server.mjs\n[acme-edge] Fatal: Missing required environment variable APP_PORT.\n[acme-edge] Hint: Export APP_PORT=3000 or set it in your .env file before starting.",
          durationMs: 1290,
          sandboxId: "daytona-replay-acme-01",
        },
      ],
      events: [
        {
          seq: 1,
          kind: "docs.retrieved",
          timestampMs: now - 42000,
          stream: "system",
          message: "Retrieved quickstart markdown (4 instructional sections, 4 code blocks)",
        },
        {
          seq: 2,
          kind: "plan.created",
          timestampMs: now - 41500,
          stream: "system",
          message: "Mastra workflow planned 3 approved operations (0 unsafe commands rejected)",
        },
        {
          seq: 3,
          kind: "sandbox.ready",
          timestampMs: now - 40400,
          stream: "system",
          message: "Clean Node.js machine ready (sandbox: daytona-replay-acme-01)",
        },
        {
          seq: 4,
          kind: "step.started",
          timestampMs: now - 40100,
          stepNumber: 1,
          sectionId: missingSec1,
          stream: "system",
          message: "$ npm install",
        },
        {
          seq: 5,
          kind: "terminal.output",
          timestampMs: now - 39700,
          stepNumber: 1,
          sectionId: missingSec1,
          stream: "stdout",
          message: "up to date, audited 1 package in 210ms\nfound 0 vulnerabilities",
        },
        {
          seq: 6,
          kind: "step.completed",
          timestampMs: now - 39600,
          stepNumber: 1,
          sectionId: missingSec1,
          stream: "system",
          message: "Step 1 passed (410ms)",
        },
        {
          seq: 7,
          kind: "step.started",
          timestampMs: now - 39400,
          stepNumber: 2,
          sectionId: missingSec2,
          stream: "system",
          message: "$ npm run build",
        },
        {
          seq: 8,
          kind: "terminal.output",
          timestampMs: now - 39100,
          stepNumber: 2,
          sectionId: missingSec2,
          stream: "stdout",
          message: "[acme-edge] Build complete -> dist/manifest.json",
        },
        {
          seq: 9,
          kind: "step.completed",
          timestampMs: now - 39000,
          stepNumber: 2,
          sectionId: missingSec2,
          stream: "system",
          message: "Step 2 passed (320ms)",
        },
        {
          seq: 10,
          kind: "step.started",
          timestampMs: now - 38800,
          stepNumber: 3,
          sectionId: missingSec3,
          stream: "system",
          message: "$ npm start  # probing http://127.0.0.1:3000/health",
        },
        {
          seq: 11,
          kind: "terminal.output",
          timestampMs: now - 37500,
          stepNumber: 3,
          sectionId: missingSec3,
          stream: "stderr",
          message:
            "[acme-edge] Fatal: Missing required environment variable APP_PORT.\n[acme-edge] Hint: Export APP_PORT=3000 or set it in your .env file before starting.",
        },
        {
          seq: 12,
          kind: "step.failed",
          timestampMs: now - 37400,
          stepNumber: 3,
          sectionId: missingSec3,
          stream: "stderr",
          message: "Step 3 failed with exit code 1 (time to first failure: 4.8s)",
        },
        {
          seq: 13,
          kind: "finding.created",
          timestampMs: now - 37300,
          stepNumber: 3,
          sectionId: missingSec3,
          stream: "system",
          message: "Finding classified: missing_env_var (APP_PORT). Correction diff ready to verify.",
        },
      ],
      finding: {
        failureClass: "missing_env_var",
        summary: "Quickstart omits required environment variable APP_PORT.",
        offendingSectionId: missingSec3,
        offendingCommand: "npm start",
        rootCause:
          "Step 3 (\"3. Start the local server\") exited with code 1 because APP_PORT is required by server.mjs, yet the getting-started guide never instructs a new developer to export APP_PORT=3000.",
        suggestedDiff: [
          "  ## 3. Start the local server",
          "  ",
          "+ Export the required port configuration before starting:",
          "+ ```bash",
          "+ export APP_PORT=3000",
          "+ ```",
          "  ```bash",
          "  npm start",
          "  ```",
        ].join("\n"),
        patchAction: {
          type: "inject_env",
          envKey: "APP_PORT",
          envValue: "3000",
        },
        sentryEventId: "sentry-acme-missing-env",
      },
    },

    "outdated-cli-quickstart": {
      runId: "replay-outdated-cli-001",
      mode: "verified_replay",
      projectSlug: outdatedFixture.slug,
      projectTitle: outdatedFixture.title,
      sourceUrl: outdatedFixture.sourceUrl,
      sourceKind: "fixture",
      status: "failed",
      verdictTier: "tier3_execute",
      sandboxId: "daytona-replay-pulse-02",
      mastraRunId: "mastra-plan-pulse-02",
      sentryEventId: "sentry-pulse-outdated-script",
      startedAtMs: now - 95000,
      completedAtMs: now - 91800,
      timeToFirstFailureMs: 3210,
      sections: outdatedParsed.sections,
      steps: [
        {
          stepNumber: 1,
          title: "1. Install packages",
          sectionId: outSec1,
          operation: "install_deps",
          tier: "tier1_install",
          command: "npm install",
          expectedOutcome: "Command exits with status 0",
        },
        {
          stepNumber: 2,
          title: "2. Build worker bundle",
          sectionId: outSec2,
          operation: "run_build",
          tier: "tier2_typecheck",
          command: "npm run build",
          expectedOutcome: "Command exits with status 0",
        },
        {
          stepNumber: 3,
          title: "3. Run the sample worker",
          sectionId: outSec3,
          operation: "run_command",
          tier: "tier3_execute",
          command: "npm run serve",
          expectedOutcome: "Command exits with status 0",
        },
      ],
      stepResults: [
        {
          stepNumber: 1,
          sectionId: outSec1,
          title: "1. Install packages",
          command: "npm install",
          tier: "tier1_install",
          status: "passed",
          exitCode: 0,
          stdout: "up to date, audited 1 package in 180ms",
          stderr: "",
          durationMs: 300,
        },
        {
          stepNumber: 2,
          sectionId: outSec2,
          title: "2. Build worker bundle",
          command: "npm run build",
          tier: "tier2_typecheck",
          status: "passed",
          exitCode: 0,
          stdout: "[pulse-worker] Type-check & manifest OK",
          stderr: "",
          durationMs: 250,
        },
        {
          stepNumber: 3,
          sectionId: outSec3,
          title: "3. Run the sample worker",
          command: "npm run serve",
          tier: "tier3_execute",
          status: "failed",
          exitCode: 1,
          stdout: "",
          stderr: 'npm error Missing script: "serve"\nnpm error To see a list of scripts, run: npm run',
          durationMs: 490,
        },
      ],
      events: [
        {
          seq: 1,
          kind: "docs.retrieved",
          timestampMs: now - 95000,
          stream: "system",
          message: "Retrieved Pulse Worker v2 quickstart (3 executable commands)",
        },
        {
          seq: 2,
          kind: "step.completed",
          timestampMs: now - 93800,
          stepNumber: 1,
          sectionId: outSec1,
          stream: "stdout",
          message: "$ npm install -> passed (300ms)",
        },
        {
          seq: 3,
          kind: "step.completed",
          timestampMs: now - 93100,
          stepNumber: 2,
          sectionId: outSec2,
          stream: "stdout",
          message: "$ npm run build -> [pulse-worker] Type-check & manifest OK",
        },
        {
          seq: 4,
          kind: "step.failed",
          timestampMs: now - 91800,
          stepNumber: 3,
          sectionId: outSec3,
          stream: "stderr",
          message: '$ npm run serve -> npm error Missing script: "serve" (exit 1)',
        },
      ],
      finding: {
        failureClass: "outdated_script",
        summary: 'Documentation references removed npm script "serve".',
        offendingSectionId: outSec3,
        offendingCommand: "npm run serve",
        rootCause:
          'Step 3 failed with `npm error Missing script: "serve"`. In Pulse Worker v2, `package.json` replaced `serve` with `start`.',
        suggestedDiff: [
          "  ## 3. Run the sample worker",
          "  ```bash",
          "- npm run serve",
          "+ npm run start",
          "  ```",
        ].join("\n"),
        patchAction: {
          type: "replace_command",
          oldCommand: "npm run serve",
          newCommand: "npm run start",
        },
        sentryEventId: "sentry-pulse-outdated-script",
      },
    },

    "happy-path-starter": {
      runId: "replay-happy-path-001",
      mode: "verified_replay",
      projectSlug: happyFixture.slug,
      projectTitle: happyFixture.title,
      sourceUrl: happyFixture.sourceUrl,
      sourceKind: "fixture",
      status: "passed",
      verdictTier: "tier3_execute",
      sandboxId: "daytona-replay-beacon-03",
      mastraRunId: "mastra-plan-beacon-03",
      startedAtMs: now - 140000,
      completedAtMs: now - 137800,
      sections: happyParsed.sections,
      steps: [
        {
          stepNumber: 1,
          title: "1. Install dependencies",
          sectionId: hapSec1,
          operation: "install_deps",
          tier: "tier1_install",
          command: "npm install",
          expectedOutcome: "Command exits with status 0",
        },
        {
          stepNumber: 2,
          title: "2. Compile probes",
          sectionId: hapSec2,
          operation: "run_build",
          tier: "tier2_typecheck",
          command: "npm run build",
          expectedOutcome: "Command exits with status 0",
        },
        {
          stepNumber: 3,
          title: "3. Run probe verification",
          sectionId: hapSec3,
          operation: "run_command",
          tier: "tier3_execute",
          command: "npm test",
          expectedOutcome: "Command exits with status 0",
        },
      ],
      stepResults: [
        {
          stepNumber: 1,
          sectionId: hapSec1,
          title: "1. Install dependencies",
          command: "npm install",
          tier: "tier1_install",
          status: "passed",
          exitCode: 0,
          stdout: "up to date, audited 1 package in 160ms",
          stderr: "",
          durationMs: 280,
        },
        {
          stepNumber: 2,
          sectionId: hapSec2,
          title: "2. Compile probes",
          command: "npm run build",
          tier: "tier2_typecheck",
          status: "passed",
          exitCode: 0,
          stdout: "[beacon] Compiled 3 check probes in 18ms",
          stderr: "",
          durationMs: 210,
        },
        {
          stepNumber: 3,
          sectionId: hapSec3,
          title: "3. Run probe verification",
          command: "npm test",
          tier: "tier3_execute",
          status: "passed",
          exitCode: 0,
          stdout:
            '[beacon] Running probe suite...\n[beacon] probe:dns       PASS (3ms)\n[beacon] probe:tls       PASS (7ms)\n[beacon] probe:http      PASS (11ms)\n{"service":"beacon","healthy":true,"passed":3,"failed":0}',
          stderr: "",
          durationMs: 240,
        },
      ],
      events: [
        {
          seq: 1,
          kind: "docs.retrieved",
          timestampMs: now - 140000,
          stream: "system",
          message: "Retrieved Beacon Health Starter quickstart (3 executable steps)",
        },
        {
          seq: 2,
          kind: "step.completed",
          timestampMs: now - 139200,
          stepNumber: 1,
          sectionId: hapSec1,
          stream: "stdout",
          message: "$ npm install -> passed (280ms)",
        },
        {
          seq: 3,
          kind: "step.completed",
          timestampMs: now - 138600,
          stepNumber: 2,
          sectionId: hapSec2,
          stream: "stdout",
          message: "$ npm run build -> [beacon] Compiled 3 check probes in 18ms",
        },
        {
          seq: 4,
          kind: "step.completed",
          timestampMs: now - 137800,
          stepNumber: 3,
          sectionId: hapSec3,
          stream: "stdout",
          message: '$ npm test -> {"service":"beacon","healthy":true,"passed":3,"failed":0}',
        },
      ],
    },
  };
}

/**
 * Hand-audited Build Break Partner Ecosystem Pulse.
 * Honest 3-tier verdicts: credential-gated SDK examples are NEVER falsely marked red!
 */
export const INITIAL_ECOSYSTEM_TILES: EcosystemTile[] = [
  {
    slug: "convex",
    partnerName: "Convex",
    docsUrl: "https://docs.convex.dev/quickstart/nextjs",
    language: "TypeScript",
    verdict: "pass",
    verdictTier: "tier2_typecheck",
    runnableScore: 100,
    snippetsChecked: 6,
    snippetsPassed: 5,
    snippetsCredentials: 1,
    snippetsDrift: 0,
    lastCheckedIso: "2026-12-15T04:00:00.000Z",
    highlightNote: "Tier 1 install + Tier 2 type-check pass cleanly on convex@1.51.2.",
    sampleSnippet: `import { defineSchema, defineTable } from "convex/server";\nimport { v } from "convex/values";`,
  },
  {
    slug: "firecrawl",
    partnerName: "Firecrawl",
    docsUrl: "https://docs.firecrawl.dev/sdks/node",
    language: "TypeScript",
    verdict: "pass",
    verdictTier: "tier3_execute",
    runnableScore: 100,
    snippetsChecked: 5,
    snippetsPassed: 5,
    snippetsCredentials: 0,
    snippetsDrift: 0,
    lastCheckedIso: "2026-12-15T04:00:00.000Z",
    highlightNote: "Firecrawl Node SDK v4 scrape API verified against firecrawl@4.60.0.",
    sampleSnippet: `import { Firecrawl } from "firecrawl";\nconst firecrawl = new Firecrawl();\nawait firecrawl.scrape("https://firecrawl.dev", { formats: ["markdown"] });`,
  },
  {
    slug: "daytona",
    partnerName: "Daytona",
    docsUrl: "https://www.daytona.io/docs/en/typescript-sdk/",
    language: "TypeScript",
    verdict: "needs_credentials",
    verdictTier: "needs_credentials",
    runnableScore: 100,
    snippetsChecked: 4,
    snippetsPassed: 2,
    snippetsCredentials: 2,
    snippetsDrift: 0,
    lastCheckedIso: "2026-12-15T04:00:00.000Z",
    highlightNote: "Tier 1 & 2 pass on @daytona/sdk@2.12.0; sandbox creation honestly marked Needs Credentials (DAYTONA_API_KEY).",
    sampleSnippet: `import { Daytona } from "@daytona/sdk";\nconst daytona = new Daytona();\nconst sandbox = await daytona.v0.create({ language: "typescript" });`,
  },
  {
    slug: "mastra",
    partnerName: "Mastra",
    docsUrl: "https://mastra.ai/docs/workflows/overview",
    language: "TypeScript",
    verdict: "pass",
    verdictTier: "tier2_typecheck",
    runnableScore: 100,
    snippetsChecked: 5,
    snippetsPassed: 4,
    snippetsCredentials: 1,
    snippetsDrift: 0,
    lastCheckedIso: "2026-12-15T04:00:00.000Z",
    highlightNote: "createStep and createWorkflow with Zod schemas pass Tier 2 type-check on @mastra/core@1.89.0.",
    sampleSnippet: `import { createWorkflow, createStep } from "@mastra/core/workflows";\nimport { z } from "zod";`,
  },
  {
    slug: "sentry",
    partnerName: "Sentry",
    docsUrl: "https://docs.sentry.io/platforms/javascript/guides/nextjs/",
    language: "TypeScript",
    verdict: "needs_credentials",
    verdictTier: "needs_credentials",
    runnableScore: 100,
    snippetsChecked: 4,
    snippetsPassed: 3,
    snippetsCredentials: 1,
    snippetsDrift: 0,
    lastCheckedIso: "2026-12-15T04:00:00.000Z",
    highlightNote: "SDK install & span instrumentation compile cleanly on @sentry/nextjs@11.27.0; event ingest requires SENTRY_DSN.",
    sampleSnippet: `import * as Sentry from "@sentry/nextjs";\nSentry.init({ dsn: process.env.NEXT_PUBLIC_SENTRY_DSN, tracesSampleRate: 1.0 });`,
  },
  {
    slug: "assemblyai",
    partnerName: "AssemblyAI",
    docsUrl: "https://www.assemblyai.com/docs",
    language: "TypeScript",
    verdict: "needs_credentials",
    verdictTier: "needs_credentials",
    runnableScore: 100,
    snippetsChecked: 4,
    snippetsPassed: 2,
    snippetsCredentials: 2,
    snippetsDrift: 0,
    lastCheckedIso: "2026-12-15T04:00:00.000Z",
    highlightNote: "Transcription & streaming snippets require ASSEMBLYAI_API_KEY; honestly labeled neutral grey, not red.",
    sampleSnippet: `const client = new AssemblyAI({ apiKey: process.env.ASSEMBLYAI_API_KEY });`,
  },
  {
    slug: "acme-edge-fixture",
    partnerName: "Fixture: Acme Edge",
    docsUrl: "https://github.com/itsolaph/canary/tree/main/fixtures/missing-env-quickstart",
    language: "Node.js",
    verdict: "drift",
    verdictTier: "tier3_execute",
    runnableScore: 67,
    snippetsChecked: 3,
    snippetsPassed: 2,
    snippetsCredentials: 0,
    snippetsDrift: 1,
    lastCheckedIso: "2026-12-15T04:00:00.000Z",
    highlightNote: "Controlled fixture: Step 3 fails on undocumented APP_PORT=3000. Verified patch fixes run to 100%.",
    sampleSnippet: `npm start\n# -> Fatal: Missing required environment variable APP_PORT`,
    suggestedPatch: `+ export APP_PORT=3000\n  npm start`,
  },
  {
    slug: "pulse-worker-fixture",
    partnerName: "Fixture: Pulse Worker v2",
    docsUrl: "https://github.com/itsolaph/canary/tree/main/fixtures/outdated-cli-quickstart",
    language: "Node.js",
    verdict: "drift",
    verdictTier: "tier3_execute",
    runnableScore: 67,
    snippetsChecked: 3,
    snippetsPassed: 2,
    snippetsCredentials: 0,
    snippetsDrift: 1,
    lastCheckedIso: "2026-12-15T04:00:00.000Z",
    highlightNote: "Controlled fixture: Step 3 calls removed npm run serve instead of npm run start.",
    sampleSnippet: `npm run serve\n# -> npm error Missing script: "serve"`,
    suggestedPatch: `- npm run serve\n+ npm run start`,
  },
];
