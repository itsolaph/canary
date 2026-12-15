import type { CodeBlock, DocSection } from "@/lib/types";

const SHELL_LINE_PREFIX =
  /^(\$\s*)?(npm|pnpm|yarn|bun|npx|git|curl|wget|cd|mkdir|export|node|python3?|pip3?|uv|docker|convex|mastra|daytona|echo|cat|ls|cp|mv|sh|bash|zsh)\b/;

export function inferCodeBlockLanguage(rawLang: string, code: string): string {
  const cleaned = rawLang.trim().toLowerCase();
  if (cleaned) return cleaned;

  const trimmed = code.trim();
  if (!trimmed) return "text";

  if (
    /^[\[{]/.test(trimmed) &&
    /[\]}]$/.test(trimmed) &&
    /"[^"]+"\s*:/.test(trimmed)
  ) {
    return "json";
  }

  if (
    /\b(import\s+[\w{*\s,]+\s+from|export\s+(default|const|function|async)|const\s+\w+\s*=|let\s+\w+\s*=|async\s+function|console\.log\(|await\s+\w+|require\()/.test(
      trimmed
    ) ||
    /^\s*\/\//m.test(trimmed)
  ) {
    return "typescript";
  }

  if (/^\s*(from\s+\S+\s+import|def\s+\w+\(|print\()/m.test(trimmed)) {
    return "python";
  }

  const meaningfulLines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));

  if (
    meaningfulLines.length > 0 &&
    meaningfulLines.every((l) => SHELL_LINE_PREFIX.test(l))
  ) {
    return "bash";
  }

  return "text";
}

/**
 * Pure, isomorphic markdown parser converting documentation into ordered
 * instructional sections while preserving headings, prose, and fenced code blocks.
 */
export function parseMarkdownIntoSections(markdown: string): {
  title: string;
  sections: DocSection[];
} {
  const lines = markdown.split(/\r?\n/);
  let docTitle = "Quickstart Documentation";
  const sections: DocSection[] = [];

  let currentHeading = "Overview";
  let currentLines: string[] = [];
  let sectionIndex = 0;

  const flushSection = () => {
    const rawMarkdown = currentLines.join("\n").trim();
    if (!rawMarkdown) return;

    const codeBlocks: CodeBlock[] = [];
    const proseLines: string[] = [];
    let inFence = false;
    let fenceLang = "bash";
    let fenceBuf: string[] = [];
    let fenceStart = 0;

    currentLines.forEach((line, idx) => {
      const trimmed = line.trim();
      if (!inFence && trimmed.startsWith("```")) {
        inFence = true;
        fenceLang = trimmed.slice(3).trim().split(/\s+/)[0] || "";
        fenceBuf = [];
        fenceStart = idx + 1;
        return;
      }
      if (inFence && trimmed.startsWith("```")) {
        inFence = false;
        const code = fenceBuf.join("\n").trim();
        if (code) {
          codeBlocks.push({
            id: `sec-${sectionIndex}-cb-${codeBlocks.length}`,
            language: inferCodeBlockLanguage(fenceLang, code),
            code,
            lineStart: fenceStart,
            lineEnd: idx,
          });
        }
        return;
      }
      if (inFence) {
        fenceBuf.push(line);
      } else if (!trimmed.startsWith("#")) {
        proseLines.push(line);
      }
    });

    const slugPart = currentHeading
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 32);

    sections.push({
      sectionId: `section-${sectionIndex}-${slugPart || "step"}`,
      index: sectionIndex,
      heading: currentHeading,
      prose: proseLines.join("\n").trim(),
      codeBlocks,
      rawMarkdown,
    });
    sectionIndex += 1;
  };

  let insideCodeFence = false;
  for (const line of lines) {
    if (line.trim().startsWith("```")) {
      insideCodeFence = !insideCodeFence;
      currentLines.push(line);
      continue;
    }
    if (!insideCodeFence && /^#\s+/.test(line)) {
      if (docTitle === "Quickstart Documentation") {
        docTitle = line.replace(/^#\s+/, "").trim();
      }
      continue;
    }
    if (!insideCodeFence && /^#{2,3}\s+/.test(line)) {
      flushSection();
      currentHeading = line.replace(/^#{2,3}\s+/, "").trim();
      currentLines = [line];
      continue;
    }
    currentLines.push(line);
  }
  flushSection();

  return { title: docTitle, sections };
}
