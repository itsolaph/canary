"use client";

import { useState } from "react";
import type { EcosystemTile } from "@/lib/types";

interface EcosystemWallProps {
  tiles: EcosystemTile[];
  onInspectUrl: (url: string) => void;
  onOpenFixture: (slug: string) => void;
}

export function EcosystemWall({
  tiles,
  onInspectUrl,
  onOpenFixture,
}: EcosystemWallProps) {
  const [expandedSlug, setExpandedSlug] = useState<string | null>(null);

  const passCount = tiles.filter((t) => t.verdict === "pass").length;
  const credCount = tiles.filter((t) => t.verdict === "needs_credentials").length;
  const driftCount = tiles.filter((t) => t.verdict === "drift").length;

  return (
    <section id="pulse" className="border-t border-[#c7cbef] bg-[#f3f5ff] py-24">
      <div className="mx-auto max-w-[1360px] px-8">
        {/* Section Heading */}
        <div className="mb-12 flex flex-wrap items-end justify-between gap-8">
          <div>
            <p className="text-[12px] font-semibold tracking-[0.08em] text-[#0038ff] uppercase">
              Honest 3-Tier Policy
            </p>
            <h2 className="mt-2 text-[clamp(32px,4vw,48px)] leading-[1.06] font-medium tracking-[-0.035em] text-[#0d1359]">
              Build Break Documentation Pulse
            </h2>
            <p className="mt-3 max-w-xl text-[15px] leading-[1.6] text-[#49528a]">
              Snippets requiring user API keys are classified neutrally as{" "}
              <strong className="font-medium text-[#0d1359]">
                Needs Credentials
              </strong>
              . Red drift entries require reproducible stderr evidence plus a
              verified fix diff.
            </p>
          </div>

          <dl className="flex items-center gap-10 border border-[#c7cbef] bg-white px-8 py-5">
            <div>
              <dt className="text-[12px] text-[#49528a]">Pass</dt>
              <dd className="mt-0.5 text-[28px] font-medium text-[#0f8a4b] tabular-nums">
                {String(passCount).padStart(2, "0")}
              </dd>
            </div>
            <div className="h-10 w-px bg-[#c7cbef]" />
            <div>
              <dt className="text-[12px] text-[#49528a]">Needs Creds</dt>
              <dd className="mt-0.5 text-[28px] font-medium text-[#0d1359] tabular-nums">
                {String(credCount).padStart(2, "0")}
              </dd>
            </div>
            <div className="h-10 w-px bg-[#c7cbef]" />
            <div>
              <dt className="text-[12px] text-[#49528a]">Drift</dt>
              <dd className="mt-0.5 text-[28px] font-medium text-[#d92d20] tabular-nums">
                {String(driftCount).padStart(2, "0")}
              </dd>
            </div>
          </dl>
        </div>

        {/* Sharp Architectural Table */}
        <div className="border border-[#c7cbef] bg-white">
          <div className="hidden grid-cols-[1.2fr_120px_130px_70px_2.4fr_110px] gap-4 border-b border-[#c7cbef] bg-[#f8f9ff] px-6 py-3.5 text-[11.5px] font-semibold tracking-[0.06em] text-[#49528a] uppercase md:grid">
            <span>Target</span>
            <span>Status</span>
            <span>Tier</span>
            <span className="text-right">Score</span>
            <span>Audit Summary</span>
            <span className="text-right">Action</span>
          </div>

          <div className="divide-y divide-[#e2e5f8]">
            {tiles.map((tile) => {
              const isPass = tile.verdict === "pass";
              const isDrift = tile.verdict === "drift";
              const isFixture = tile.slug.includes("fixture");
              const isOpen = expandedSlug === tile.slug;
              const tierDisplay =
                tile.verdictTier === "tier2_typecheck"
                  ? "Tier 2 · Type"
                  : tile.verdictTier === "tier3_execute"
                    ? "Tier 3 · Exec"
                    : tile.verdictTier === "needs_credentials"
                      ? "Credentials"
                      : "Tier 1 · Install";

              return (
                <div key={tile.slug} className="transition hover:bg-[#f8f9ff]">
                  <div
                    onClick={() => setExpandedSlug(isOpen ? null : tile.slug)}
                    className="grid cursor-pointer grid-cols-1 items-center gap-4 px-6 py-4 md:grid-cols-[1.2fr_120px_130px_70px_2.4fr_110px]"
                  >
                    <div>
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`h-2 w-2 shrink-0 ${
                            isDrift
                              ? "bg-[#d92d20]"
                              : isPass
                                ? "bg-[#0f8a4b]"
                                : "bg-[#8d95c7]"
                          }`}
                        />
                        <span className="text-[15px] font-medium text-[#0d1359]">
                          {tile.partnerName}
                        </span>
                      </div>
                      <p className="mt-0.5 pl-4.5 text-[12px] text-[#49528a]">
                        {tile.language} · {tile.snippetsChecked} snippets
                      </p>
                    </div>

                    <div className="text-[12.5px] font-semibold">
                      {isPass && <span className="text-[#0f8a4b]">Pass</span>}
                      {isDrift && <span className="text-[#d92d20]">Drift</span>}
                      {!isPass && !isDrift && (
                        <span className="text-[#49528a]">Needs Creds</span>
                      )}
                    </div>

                    <div className="font-mono text-[12px] text-[#49528a]">
                      {tierDisplay}
                    </div>

                    <div className="text-right font-mono text-[14px] font-semibold text-[#0d1359] tabular-nums">
                      {tile.runnableScore}%
                    </div>

                    <div className="text-[13.5px] leading-snug text-[#49528a]">
                      {tile.highlightNote}
                    </div>

                    <div
                      className="flex justify-end"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (isFixture) {
                            onOpenFixture(
                              tile.slug === "acme-edge-fixture"
                                ? "missing-env-quickstart"
                                : "outdated-cli-quickstart"
                            );
                          } else {
                            onInspectUrl(tile.docsUrl);
                          }
                        }}
                        className="cursor-pointer border border-[#1421a5] px-3.5 py-1.5 text-[12px] font-medium text-[#1421a5] transition hover:bg-[#0038ff] hover:border-[#0038ff] hover:text-white"
                      >
                        {isFixture ? "Inspect" : "Scan ↗"}
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="grid grid-cols-1 gap-6 border-t border-[#e2e5f8] bg-[#f3f5ff] px-8 py-6 md:grid-cols-2">
                      <div>
                        <div className="mb-2 flex items-center justify-between text-[12px]">
                          <span className="font-semibold text-[#1421a5] uppercase">
                            Audited Sample
                          </span>
                          <a
                            href={tile.docsUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[#0038ff] hover:underline"
                          >
                            Open Documentation ↗
                          </a>
                        </div>
                        <pre className="overflow-x-auto bg-[#0b0f2e] p-4 font-mono text-[12px] leading-[1.6] text-[#dbe0ff] whitespace-pre-wrap break-words">
                          {tile.sampleSnippet}
                        </pre>
                      </div>

                      <div>
                        <div className="mb-2 text-[12px] font-semibold text-[#1421a5] uppercase">
                          {tile.suggestedPatch
                            ? "Suggested Fix"
                            : "Audit Rationale"}
                        </div>
                        {tile.suggestedPatch ? (
                          <pre className="overflow-x-auto bg-[#0b0f2e] p-4 font-mono text-[12px] leading-[1.6] text-[#6ce9a6] whitespace-pre-wrap break-words">
                            {tile.suggestedPatch}
                          </pre>
                        ) : (
                          <p className="border border-[#c7cbef] bg-white p-4 text-[13.5px] leading-[1.6] text-[#49528a]">
                            {tile.highlightNote}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
