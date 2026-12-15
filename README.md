# Canary — Executable Documentation & Quickstart CI

**Your documentation is lying. Catch it in the act.**

Canary puts any getting-started guide in front of a clean isolated machine, follows every documented step in order, streams live terminal output alongside a paragraph-synchronized canary-yellow execution indicator, catches the exact moment a brand-new developer gets stuck, and verifies the proposed documentation fix in a fresh sandbox.

Built for **Build Break (Shipmas) Week 1** ([buildbreak.sh](https://buildbreak.sh)).

---

## Partner Stack Architecture (Load-Bearing Mapping)

Every partner sits directly on the critical execution path:

| Partner | Architectural Role | Primary Source Files |
|---|---|---|
| **Convex** | Event-sourced execution control plane (`projects`, `runs`, `runEvents`, `findings`, `verificationRuns`, `ecosystemTiles`), reactive subscriptions for live runs, and nightly scheduled sweeps (`crons.ts`). | `convex/schema.ts`, `convex/runs.ts`, `convex/events.ts`, `convex/wall.ts`, `convex/crons.ts`, `components/ConvexRecentRunsBar.tsx` |
| **Firecrawl** | Live documentation ingestion (`firecrawl` Node SDK v4) converting quickstart URLs into structured sections and ordered fenced code blocks. | `lib/firecrawl/retrieveDocumentation.ts` |
| **Mastra** | Typed agentic workflows (`@mastra/core` `createWorkflow` / `createStep` + Zod) handling constrained execution planning, safety validation, failure root-cause diagnosis, and documentation diff proposals. | `lib/mastra/index.ts`, `lib/mastra/workflows/canaryAuditWorkflow.ts` |
| **Daytona** | Isolated, disposable cloud sandboxes (`@daytona/sdk@2` `daytona.v0.create` + `sandbox.process.executeCommand`) with non-interactive `CI=1` guards and 15s step timeouts for both original runs and fresh correction verifications. | `lib/daytona/sandboxExecutor.ts` |
| **Sentry** | Distributed pipeline spans (`Sentry.startSpan`) and structured failure capture (`Sentry.captureException`) linking failing quickstart runs directly to Sentry event IDs. | `lib/sentry/telemetry.ts`, `instrumentation.ts`, `sentry.*.config.ts` |

---

## Honest 3-Tier Verdict Policy

Most doc snippets require API keys or are partial fragments. Canary refuses to create false-red alerts:

1. **Tier 1 · Install:** Dependency installation and package resolution.
2. **Tier 2 · Build / Type-check:** Compiling code samples against current SDKs without needing secrets.
3. **Tier 3 · Execute:** Full end-to-end execution of self-contained quickstarts and controlled fixture repositories.
4. **Needs Credentials (Neutral Grey):** Any snippet referencing `*_API_KEY`, `*_SECRET`, `*_TOKEN`, or placeholder credentials is honestly labeled **Needs Credentials** rather than failing red.

---

## Local Development & Verification

```bash
npm install
cp .env.example .env.local
# Populate DAYTONA_API_KEY, NOUS_API_KEY, SENTRY_DSN, and optional FIRECRAWL_API_KEY
npx convex dev
npm run dev
```

Run automated tests:

```bash
npx vitest run
```

---

## Controlled Open-Source Demo Fixtures

Canary ships with three transparent, real Node.js repositories inside `fixtures/`:

- `fixtures/missing-env-quickstart/` — **Acme Edge API** (omits required `APP_PORT=3000` in README; fails on Step 3; verified fix passes cleanly).
- `fixtures/outdated-cli-quickstart/` — **Pulse Worker v2** (docs still call removed `npm run serve` instead of `npm run start`).
- `fixtures/happy-path-starter/` — **Beacon Health Starter** (passes every documented step with exit 0).
