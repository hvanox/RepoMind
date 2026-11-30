import { NextResponse } from "next/server";
import { ensureDemoRepo } from "@/lib/demo";
import { indexGithubRepo, parseGithubUrl } from "@/lib/indexer";
import { getRepo, listRepos, putRepo } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    repos: listRepos().map((repo) => ({
      id: repo.id,
      name: repo.name,
      owner: repo.owner,
      source: repo.source,
      files: repo.stats.files,
      indexedAt: repo.indexedAt
    }))
  });
}

export async function POST(request: Request) {
  let body: { url?: string; demo?: boolean } = {};
  try {
    body = (await request.json()) as { url?: string; demo?: boolean };
  } catch {
    return NextResponse.json({ error: "Expected a JSON body." }, { status: 400 });
  }

  try {
    if (body.demo) {
      const repo = await ensureDemoRepo();
      return NextResponse.json({ id: repo.summary.id, summary: repo.summary });
    }

    if (!body.url || body.url.trim().length < 3) {
      return NextResponse.json(
        { error: "Paste a public GitHub URL, or open the bundled Aurora demo." },
        { status: 400 }
      );
    }

    const { owner, repo: name } = parseGithubUrl(body.url);
    const id = `gh-${owner}-${name}`.toLowerCase();
    const cached = getRepo(id);
    if (cached) {
      return NextResponse.json({ id, summary: cached.summary, cached: true });
    }

    const indexed = await indexGithubRepo(body.url);
    putRepo(indexed);
    return NextResponse.json({ id: indexed.summary.id, summary: indexed.summary });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Indexing failed.";
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
