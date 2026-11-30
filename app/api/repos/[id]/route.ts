import { NextResponse } from "next/server";
import { getRepo } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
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
  return NextResponse.json({ id, summary: repo.summary });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const repo = getRepo(id);
  if (!repo) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ id, removed: true });
}
