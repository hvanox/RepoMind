import { ensureDemoRepo } from "@/lib/demo";
import { Landing, type DemoStats } from "@/components/landing/Landing";

export const dynamic = "force-dynamic";

const FALLBACK: DemoStats = {
  files: 21,
  lines: 563,
  symbols: 38,
  links: 26,
  chunks: 45,
  risks: 7,
  high: 2,
  indexMs: 12
};

export default async function HomePage() {
  let stats = FALLBACK;

  try {
    const repo = await ensureDemoRepo();
    stats = {
      files: repo.summary.stats.files,
      lines: repo.summary.stats.lines,
      symbols: repo.summary.stats.symbols,
      links: repo.summary.graph.edges.length,
      chunks: repo.chunks.length,
      risks: repo.summary.stats.risks,
      high: repo.summary.stats.highRisks,
      indexMs: repo.summary.stats.indexMs
    };
  } catch {
    // The landing page still renders with the measured defaults if the demo cannot be read.
  }

  return <Landing stats={stats} />;
}
