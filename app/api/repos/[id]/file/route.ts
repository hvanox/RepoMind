import { NextResponse } from "next/server";
import { getRepo } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const repo = getRepo(id);
  if (!repo) {
    return NextResponse.json(
      { error: "That repository is not in memory. Index it again." },
      { status: 404 }
    );
  }

  const filePath = new URL(request.url).searchParams.get("path") ?? "";
  const file = repo.files.find((entry) => entry.path === filePath);
  if (!file) {
    return NextResponse.json({ error: "File not found in the index." }, { status: 404 });
  }

  return NextResponse.json({
    path: file.path,
    language: file.language,
    lines: file.lines,
    content: file.content
  });
}
