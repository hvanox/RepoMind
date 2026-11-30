import { NextResponse } from "next/server";
import { buildOnboarding } from "@/lib/onboarding";
import { getRepo } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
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

  return NextResponse.json({ markdown: buildOnboarding(repo) });
}
