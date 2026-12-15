import fs from "node:fs";
import path from "node:path";
import { Firecrawl } from "firecrawl";
import { parseMarkdownIntoSections } from "@/lib/markdown";
import type { DocSection } from "@/lib/types";

export { parseMarkdownIntoSections };

export interface RetrievedDoc {
  title: string;
  sourceUrl: string;
  markdown: string;
  sections: DocSection[];
  firecrawlScrapeId?: string;
  provider: "firecrawl" | "local_fixture";
}

/**
 * Uses the official Firecrawl Node SDK (`firecrawl`) to fetch and convert
 * live documentation URLs into clean Markdown while preserving code blocks.
 * Works with `FIRECRAWL_API_KEY` or Firecrawl's keyless free tier.
 */
export async function retrieveDocumentationViaFirecrawl(
  url: string
): Promise<RetrievedDoc> {
  const apiKey = process.env.FIRECRAWL_API_KEY?.trim();
  const client = apiKey ? new Firecrawl({ apiKey }) : new Firecrawl();

  const response = await client.scrape(url, {
    formats: ["markdown"],
    onlyMainContent: true,
  });

  const markdown =
    (typeof response === "object" && response !== null && "markdown" in response
      ? String((response as { markdown?: string }).markdown ?? "")
      : "") || "";

  if (!markdown.trim()) {
    throw new Error(`Firecrawl returned empty markdown for ${url}`);
  }

  const metadata =
    typeof response === "object" && response !== null && "metadata" in response
      ? ((response as { metadata?: Record<string, unknown> }).metadata ?? {})
      : {};

  const parsed = parseMarkdownIntoSections(markdown);
  const metaTitle =
    typeof metadata.title === "string" && metadata.title.trim()
      ? metadata.title.trim()
      : parsed.title;

  return {
    title: metaTitle,
    sourceUrl: url,
    markdown,
    sections: parsed.sections,
    firecrawlScrapeId:
      typeof metadata.scrapeId === "string" ? metadata.scrapeId : undefined,
    provider: "firecrawl",
  };
}

/**
 * Loads one of Canary's controlled open-source fixture READMEs directly from disk.
 */
export function retrieveLocalFixtureDoc(
  fixtureDirName: string,
  publicUrl: string
): RetrievedDoc {
  const readmePath = path.join(
    process.cwd(),
    "fixtures",
    fixtureDirName,
    "README.md"
  );
  const markdown = fs.readFileSync(readmePath, "utf8");
  const parsed = parseMarkdownIntoSections(markdown);
  return {
    title: parsed.title,
    sourceUrl: publicUrl,
    markdown,
    sections: parsed.sections,
    provider: "local_fixture",
  };
}
