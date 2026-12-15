import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    integrations: {
      convex: Boolean(process.env.NEXT_PUBLIC_CONVEX_URL?.trim()),
      daytona: Boolean(process.env.DAYTONA_API_KEY?.trim()),
      firecrawl: true, // Firecrawl SDK works with FIRECRAWL_API_KEY or keyless free tier
      firecrawlKeyed: Boolean(process.env.FIRECRAWL_API_KEY?.trim()),
      mastra: true,
      nousLlm: Boolean(process.env.NOUS_API_KEY?.trim()),
      sentry: Boolean(
        process.env.SENTRY_DSN?.trim() ||
          process.env.NEXT_PUBLIC_SENTRY_DSN?.trim()
      ),
    },
  });
}
