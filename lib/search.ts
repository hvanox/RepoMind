import type { RepoIndex, SearchHit } from "./types";
import { tokenize } from "./text";

export function searchChunks(repo: RepoIndex, query: string, limit = 8): SearchHit[] {
  const queryTokens = [...new Set(tokenize(query))];
  if (queryTokens.length === 0) return [];

  const totalChunks = Math.max(1, repo.chunks.length);
  const k1 = 1.4;
  const b = 0.75;
  const hits: SearchHit[] = [];

  for (const chunk of repo.chunks) {
    if (chunk.tokens.length === 0) continue;
    const frequencies = new Map<string, number>();
    for (const token of chunk.tokens) {
      frequencies.set(token, (frequencies.get(token) ?? 0) + 1);
    }

    let score = 0;
    for (const token of queryTokens) {
      const tf = frequencies.get(token) ?? 0;
      if (tf === 0) continue;
      const df = repo.terms.get(token) ?? 0;
      const idf = Math.log(1 + (totalChunks - df + 0.5) / (df + 0.5));
      const norm = tf + k1 * (1 - b + b * (chunk.tokens.length / Math.max(1, repo.avgChunkLength)));
      score += idf * ((tf * (k1 + 1)) / norm);
    }

    if (score === 0) continue;

    const pathLower = chunk.path.toLowerCase();
    for (const token of queryTokens) {
      if (pathLower.includes(token)) score += 0.9;
    }

    const textLower = chunk.text.toLowerCase();
    const phrase = queryTokens.join(" ");
    if (phrase.length > 4 && textLower.includes(phrase)) score += 2.2;

    hits.push({ chunk, score });
  }

  return hits.sort((left, right) => right.score - left.score).slice(0, limit);
}

export function bestLine(chunk: { text: string; start: number }, query: string): number {
  const tokens = [...new Set(tokenize(query))];
  if (tokens.length === 0) return chunk.start;

  const lines = chunk.text.split("\n");
  let bestIndex = 0;
  let bestScore = -1;

  lines.forEach((line, index) => {
    const lower = line.toLowerCase();
    let score = 0;
    for (const token of tokens) {
      if (lower.includes(token)) score += token.length > 4 ? 2 : 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestIndex = index;
    }
  });

  return chunk.start + bestIndex;
}

export function quoteFromChunk(
  chunk: { text: string; start: number; end: number },
  query: string,
  maxLines = 7
): { text: string; line: number } {
  const lines = chunk.text.split("\n");
  const line = bestLine(chunk, query);
  const relative = Math.max(0, Math.min(lines.length - 1, line - chunk.start));
  const from = Math.max(0, relative - 2);
  const to = Math.min(lines.length, from + maxLines);
  const text = lines
    .slice(from, to)
    .map((entry) => entry.trimEnd())
    .join("\n")
    .trim();
  return { text, line: chunk.start + from };
}
