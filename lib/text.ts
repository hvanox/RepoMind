const STOPWORDS = new Set([
  "the", "a", "an", "and", "or", "of", "to", "in", "on", "for", "is", "are", "was",
  "were", "be", "been", "it", "this", "that", "these", "those", "with", "as", "at",
  "by", "from", "how", "what", "where", "when", "which", "who", "why", "does", "do",
  "did", "can", "could", "should", "would", "i", "we", "you", "they", "my", "our",
  "me", "us", "there", "here", "about", "into", "over", "under", "between", "not",
  "no", "yes", "if", "then", "than", "so", "but", "also", "just", "any", "all"
]);

export function tokenize(input: string): string[] {
  const expanded = input
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_\-./\\:]+/g, " ")
    .toLowerCase();

  return expanded
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 1 && !STOPWORDS.has(token));
}

export function countTerms(tokens: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const token of tokens) {
    counts.set(token, (counts.get(token) ?? 0) + 1);
  }
  return counts;
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function plural(count: number, singular: string, pluralForm?: string): string {
  return count === 1 ? singular : (pluralForm ?? `${singular}s`);
}

export function compactPath(path: string, max = 42): string {
  if (path.length <= max) return path;
  const parts = path.split("/");
  const file = parts.pop() ?? path;
  let out = file;
  while (parts.length > 0 && out.length + parts[parts.length - 1].length + 1 <= max) {
    out = `${parts.pop()}/${out}`;
  }
  return `…/${out}`;
}

export function timeAgo(iso: string): string {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}
