import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyCorrectionInFreshSandbox } from "@/lib/pipeline/runCanaryAudit";

const VerifySchema = z.object({
  runId: z.string().min(1),
  projectSlug: z.string().min(1),
  steps: z.array(
    z.object({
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
    })
  ),
  patchAction: z.object({
    type: z.enum(["inject_env", "replace_command", "none"]),
    envKey: z.string().optional(),
    envValue: z.string().optional(),
    oldCommand: z.string().optional(),
    newCommand: z.string().optional(),
  }),
});

export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = VerifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid verification payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const verification = await verifyCorrectionInFreshSandbox(parsed.data);
    return NextResponse.json({ verification });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to verify correction";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
