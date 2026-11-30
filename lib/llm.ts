import type { RepoIndex, SearchHit } from "./types";

type Message = { role: "system" | "user"; content: string };

export function llmConfigured(): boolean {
  return Boolean(process.env.OPENAI_API_KEY ?? process.env.LLM_API_KEY);
}

export async function composeWithLlm(
  repo: RepoIndex,
  question: string,
  hits: SearchHit[]
): Promise<string | null> {
  const apiKey = process.env.OPENAI_API_KEY ?? process.env.LLM_API_KEY;
  if (!apiKey) return null;

  const baseUrl = (process.env.LLM_BASE_URL ?? "https://api.openai.com/v1").replace(/\/$/, "");
  const model = process.env.LLM_MODEL ?? "gpt-4o-mini";

  const context = hits
    .slice(0, 6)
    .map(
      (hit) =>
        `<file path="${hit.chunk.path}" lines="${hit.chunk.start}-${hit.chunk.end}">\n${hit.chunk.text}\n</file>`
    )
    .join("\n\n")
    .slice(0, 12_000);

  const messages: Message[] = [
    {
      role: "system",
      content:
        "You are RepoMind, a codebase onboarding agent. Answer only from the supplied repository context. " +
        "Be concrete. Use markdown, at most one short table, and keep the answer under 160 words. " +
        "Cite the exact line for every claim as `path:line` — never a range. " +
        "Do not speculate about runtime behavior, missing files or configuration: if the context does not " +
        "answer the question, say so and name what you did find. Never invent files, routes or settings."
    },
    {
      role: "user",
      content: `Repository: ${repo.summary.owner}/${repo.summary.name}\nQuestion: ${question}\n\nContext:\n${context}`
    }
  ];

  try {
    const payload: Record<string, unknown> = {
      model,
      messages,
      temperature: 0.15,
      max_tokens: 900
    };
    if (model.includes("gpt-oss")) payload.reasoning_effort = "low";

    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(20_000)
    });

    if (!response.ok) return null;
    const data = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const text = data.choices?.[0]?.message?.content?.trim();
    return text && text.length > 20 ? text : null;
  } catch {
    return null;
  }
}
