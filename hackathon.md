# Hackathon log

- **Project:** Canary
- **Event:** Build Break
- **What it does:** Executable documentation and quickstart CI that runs getting-started guides in clean cloud sandboxes, diagnoses the first failure, and verifies the proposed doc fix.
- **Live app:** https://canary-lime.vercel.app
- **Repo:** https://github.com/itsolaph/canary
- **Frontend:** Vercel
- **Convex deployment:** https://wooden-boar-957.convex.cloud
- **Components:** none
- **Partner stack:** convex, firecrawl, daytona, mastra, sentry
- **Convex features:** schema, tables, indexes, queries, mutations, crons, realtime queries
- **Auth:** none
- **AI models:** deepseek/deepseek-v4.1-flash-1214
- **Started:** 2026-12-15T04:37:09Z
- **Last updated:** 2026-12-25T15:23:00Z

## Partner evidence

- **Convex:** event-sourced control plane with 6 tables, 8 indexes, realtime run subscriptions, and a daily documentation sweep cron (`convex/schema.ts`, `convex/runs.ts`, `convex/events.ts`, `convex/wall.ts`, `convex/crons.ts`, `components/ConvexClientProvider.tsx`, `components/ConvexRecentRunsBar.tsx`)
- **Firecrawl:** scrapes live quickstart URLs into structured markdown sections and ordered code blocks via the Firecrawl Node SDK (`lib/firecrawl/retrieveDocumentation.ts`, `lib/markdown.ts`, `package.json`)
- **Daytona:** provisions isolated disposable cloud sandboxes with non-interactive `CI=1` guards and hard step timeouts for both initial audits and fresh fix verifications (`lib/daytona/sandboxExecutor.ts`, `lib/pipeline/runCanaryAudit.ts`, `package.json`)
- **Mastra:** typed agentic workflows (`canaryPlanWorkflow`, `canaryDiagnosisWorkflow`) for constrained execution planning, root-cause diagnosis, and documentation diff proposals (`lib/mastra/index.ts`, `lib/mastra/workflows/canaryAuditWorkflow.ts`, `package.json`)
- **Sentry:** distributed pipeline spans (`Sentry.startSpan`) and structured failure capture (`Sentry.captureException`) linking failing quickstart runs directly to Sentry event IDs in Convex findings (`lib/sentry/telemetry.ts`, `instrumentation.ts`, `sentry.client.config.ts`, `sentry.server.config.ts`, `sentry.edge.config.ts`, `package.json`)

## Log

### 2026-12-15 - 99fb382
Shipped the full vertical slice of Canary on Next.js 16 and Convex: 6-table event-sourced schema (`projects`, `runs`, `runEvents`, `findings`, `verificationRuns`, `ecosystemTiles`), realtime queries, mutations, and a daily cron (`convex/schema.ts`, `convex/runs.ts`, `convex/events.ts`, `convex/wall.ts`, `convex/crons.ts`). Wired Firecrawl live doc scraping, Mastra plan/diagnosis workflows, Daytona isolated sandbox execution with `CI=1` non-interactive guards, and Sentry distributed spans plus `captureQuickstartFailure`. Added three controlled Node.js fixture repos (`fixtures/missing-env-quickstart/`, `fixtures/outdated-cli-quickstart/`, `fixtures/happy-path-starter/`), an honest 3-tier verdict policy (`Pass` / `Needs Credentials` / `Drift`), a zero-auth interactive workbench (`components/Workstation.tsx`), and passing Vitest tests (`tests/canary.test.ts`).

### 2026-12-15 - 4222421
Pointed fixture source URLs to the public repository (`lib/fixtures/catalog.ts`) and verified live production runs on Vercel (`https://canary-lime.vercel.app`) backed by Convex Cloud (`https://wooden-boar-957.convex.cloud`). Verified end-to-end cloud artifacts on `missing-env-quickstart` (Daytona `d76709c1-d39a-4b85-98c1-137cf7477579`, Mastra `c5a6fc8e-2049-40b3-87ee-d6d29f867000`, Sentry `af857c2043ed4fd884ea5fb3ba26f5b6`), fresh-sandbox fix verification (`e51618cc-6c21-49da-b970-d4ef64385bc0`, `exit 0`), and live external Firecrawl docs scan (`4805234f-a68f-4144-99ef-60f05a99a18c`, `Verified Clean`) (`README.md`, `docs/build-log.md`).

### 2026-12-21 - live-cloud-validation
Executed 20 live cloud scans against real developer-tool quickstarts on the production deployment (`https://canary-lime.vercel.app`), surfacing 3 reproducible systemic `CI=1` non-interactive CLI failures (`npx skills add` exiting 1 with `SKILLS_PROMPT_REQUIRES_TTY` across Langfuse, Auth0, and Inngest quickstarts, each backed by Daytona sandbox IDs and Sentry event IDs in Convex) and 4 raw-JSX markdown negotiation leaks, resulting in 10 upstream bug reports filed with maintainers.

### 2026-12-25
Added the Build Break root `hackathon.md` build log mapping all five load-bearing partner integrations to exact repository files and verified zero-auth production demo health on `https://canary-lime.vercel.app` (HTTP 200, 0 console errors, live Convex realtime runs populated).
