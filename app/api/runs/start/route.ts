import { NextResponse } from "next/server";
import { z } from "zod";
import { runLiveCanaryAudit } from "@/lib/pipeline/runCanaryAudit";

const StartRunSchema = z
  .object({
    fixtureSlug: z.string().min(1).max(80).optional(),
    externalUrl: z.string().url().optional(),
  })
  .refine((d) => Boolean(d.fixtureSlug || d.externalUrl), {
    message: "Provide fixtureSlug or externalUrl",
  });

export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = StartRunSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid audit request", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const bundle = await runLiveCanaryAudit({
      fixtureSlug: parsed.data.fixtureSlug,
      externalUrl: parsed.data.externalUrl,
    });

    return NextResponse.json({ bundle });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to run Canary audit";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
