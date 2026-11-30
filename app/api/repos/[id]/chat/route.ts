import { NextResponse } from "next/server";
import { answerQuestion } from "@/lib/agent";
import { getRepo } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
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

  let question = "";
  try {
    const body = (await request.json()) as { question?: string };
    question = (body.question ?? "").trim();
  } catch {
    return NextResponse.json({ error: "Expected a JSON body." }, { status: 400 });
  }

  if (question.length < 3) {
    return NextResponse.json({ error: "Ask a question about the repository." }, { status: 400 });
  }
  if (question.length > 600) {
    return NextResponse.json({ error: "Keep the question under 600 characters." }, { status: 400 });
  }

  const answer = await answerQuestion(repo, question);
  return NextResponse.json(answer);
}
