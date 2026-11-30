import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import * as tar from "tar";
import { scanRisks } from "./risks";
import { countTerms, tokenize } from "./text";
import type {
  Chunk,
  CodeSymbol,
  DirStat,
  FileMeta,
  GraphEdge,
  GraphNode,
  IndexedFile,
  LanguageStat,
  RepoIndex,
  RepoSummary
} from "./types";

const MAX_FILES = 600;
const MAX_FILE_BYTES = 180_000;
const MAX_TOTAL_BYTES = 4_500_000;

const SKIP_DIRS = new Set([
  "node_modules", ".git", ".next", "dist", "build", "out", "vendor", "target",
  "coverage", ".turbo", ".cache", "__pycache__", ".venv", "venv", ".idea", ".vscode"
]);

const CODE_EXT = new Map<string, string>([
  [".ts", "TypeScript"], [".tsx", "TypeScript"], [".js", "JavaScript"],
  [".jsx", "JavaScript"], [".mjs", "JavaScript"], [".cjs", "JavaScript"],
  [".py", "Python"], [".go", "Go"], [".rs", "Rust"], [".rb", "Ruby"],
  [".java", "Java"], [".kt", "Kotlin"], [".swift", "Swift"], [".c", "C"],
  [".h", "C"], [".cpp", "C++"], [".hpp", "C++"], [".cs", "C#"], [".php", "PHP"],
  [".vue", "Vue"], [".svelte", "Svelte"], [".sql", "SQL"], [".css", "CSS"],
  [".scss", "CSS"], [".md", "Markdown"], [".json", "JSON"], [".yml", "YAML"],
  [".yaml", "YAML"], [".toml", "TOML"], [".sh", "Shell"]
]);

const RESOLVE_EXT = [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".py", ".go", ".rs"];

const IGNORED_FILES = new Set([
  "package-lock.json", "yarn.lock", "pnpm-lock.yaml", "bun.lockb", "composer.lock",
  "cargo.lock", "poetry.lock", ".ds_store"
]);

export function languageFor(filePath: string): string {
  return CODE_EXT.get(path.extname(filePath).toLowerCase()) ?? "Other";
}

export function parseGithubUrl(input: string): { owner: string; repo: string; branch: string } {
  const cleaned = input
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\.git$/i, "")
    .replace(/\/+$/, "");

  const parts = cleaned.split("/").filter(Boolean);
  if (parts[0]?.toLowerCase() === "github.com") parts.shift();
  if (parts.length < 2) {
    throw new Error("Paste a GitHub URL like github.com/owner/repo");
  }

  const owner = parts[0];
  const repo = parts[1];
  if (!/^[A-Za-z0-9_.-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(repo)) {
    throw new Error("That does not look like a GitHub repository URL");
  }

  const treeIndex = parts.indexOf("tree");
  const branch = treeIndex > 1 && parts[treeIndex + 1] ? parts[treeIndex + 1] : "main";
  return { owner, repo, branch };
}

async function walkFiles(root: string): Promise<{ path: string; content: string; bytes: number }[]> {
  const results: { path: string; content: string; bytes: number }[] = [];
  let totalBytes = 0;

  async function walk(current: string): Promise<void> {
    if (results.length >= MAX_FILES || totalBytes >= MAX_TOTAL_BYTES) return;
    const entries = await fs.readdir(current, { withFileTypes: true });

    for (const entry of entries) {
      if (results.length >= MAX_FILES || totalBytes >= MAX_TOTAL_BYTES) return;
      const absolute = path.join(current, entry.name);

      if (entry.isDirectory()) {
        if (SKIP_DIRS.has(entry.name)) continue;
        await walk(absolute);
        continue;
      }

      if (!entry.isFile()) continue;
      const relative = path.relative(root, absolute).split(path.sep).join("/");
      if (IGNORED_FILES.has(entry.name.toLowerCase())) continue;

      const ext = path.extname(entry.name).toLowerCase();
      if (!CODE_EXT.has(ext) && !entry.name.toLowerCase().startsWith("readme")) continue;

      const stat = await fs.stat(absolute);
      if (stat.size > MAX_FILE_BYTES) continue;

      const buffer = await fs.readFile(absolute);
      if (buffer.subarray(0, 1000).includes(0)) continue;

      const content = buffer.toString("utf8");
      if (content.split("\n").some((line) => line.length > 4000)) continue;

      totalBytes += buffer.byteLength;
      results.push({ path: relative, content, bytes: buffer.byteLength });
    }
  }

  await walk(root);
  return results.sort((left, right) => left.path.localeCompare(right.path));
}

function extractImports(filePath: string, content: string): string[] {
  const specifiers = new Set<string>();
  const ext = path.extname(filePath).toLowerCase();

  if ([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".vue", ".svelte"].includes(ext)) {
    for (const match of content.matchAll(/\bfrom\s+["']([^"']+)["']/g)) {
      specifiers.add(match[1]);
    }
    for (const match of content.matchAll(/\brequire\s*\(\s*["']([^"']+)["']\s*\)/g)) {
      specifiers.add(match[1]);
    }
    for (const match of content.matchAll(/^\s*import\s+["']([^"']+)["']/gm)) {
      specifiers.add(match[1]);
    }
  }

  if (ext === ".py") {
    for (const match of content.matchAll(/^\s*(?:from\s+([\w.]+)\s+import|import\s+([\w.]+))/gm)) {
      specifiers.add((match[1] ?? match[2] ?? "").replace(/\./g, "/"));
    }
  }

  return [...specifiers];
}

function extractSymbols(content: string): CodeSymbol[] {
  const symbols: CodeSymbol[] = [];
  const seen = new Set<string>();
  const lines = content.split(/\r?\n/);

  const patterns: { kind: CodeSymbol["kind"]; re: RegExp }[] = [
    { kind: "route", re: /export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE)\b/ },
    { kind: "function", re: /^\s*export\s+(?:async\s+)?function\s+([A-Za-z0-9_$]+)/ },
    { kind: "function", re: /^\s*(?:async\s+)?function\s+([A-Za-z0-9_$]+)/ },
    { kind: "class", re: /^\s*(?:export\s+)?(?:default\s+)?class\s+([A-Za-z0-9_$]+)/ },
    { kind: "const", re: /^\s*export\s+const\s+([A-Za-z0-9_$]+)/ },
    { kind: "type", re: /^\s*(?:export\s+)?(?:type|interface)\s+([A-Za-z0-9_$]+)/ },
    { kind: "def", re: /^\s*def\s+([A-Za-z0-9_]+)/ },
    { kind: "class", re: /^\s*class\s+([A-Za-z0-9_]+)/ }
  ];

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (line.length > 300) continue;
    for (const pattern of patterns) {
      const match = line.match(pattern.re);
      if (!match) continue;
      const key = `${pattern.kind}:${match[1]}`;
      if (seen.has(key)) continue;
      seen.add(key);
      symbols.push({ name: match[1], kind: pattern.kind, line: index + 1 });
      break;
    }
  }

  return symbols;
}

function resolveImport(from: string, specifier: string, fileSet: Set<string>): string | null {
  let base: string | null = null;

  if (specifier.startsWith("@/")) {
    base = `src/${specifier.slice(2)}`;
  } else if (specifier.startsWith(".")) {
    base = path.posix.normalize(path.posix.join(path.posix.dirname(from), specifier));
  } else {
    return null;
  }

  const candidates = [
    base,
    ...RESOLVE_EXT.map((ext) => `${base}${ext}`),
    ...RESOLVE_EXT.map((ext) => `${base}/index${ext}`)
  ];

  return candidates.find((candidate) => fileSet.has(candidate)) ?? null;
}

function topDir(filePath: string): string {
  const parts = filePath.split("/");
  if (parts[0] === "src" && parts.length > 2) return `${parts[0]}/${parts[1]}`;
  return parts.length > 1 ? parts[0] : "root";
}

function buildChunks(files: IndexedFile[]): Chunk[] {
  const chunks: Chunk[] = [];

  for (const file of files) {
    const lines = file.content.split(/\r?\n/);
    if (lines.length === 0) continue;

    const isDoc = file.language === "Markdown";
    const size = isDoc ? 56 : 42;
    const overlap = isDoc ? 12 : 10;

    if (lines.length <= size) {
      const text = lines.join("\n").trim();
      if (text.length > 40) {
        chunks.push({
          id: `${file.path}:1`,
          path: file.path,
          start: 1,
          end: lines.length,
          text,
          tokens: tokenize(text)
        });
      }
      continue;
    }

    for (let start = 0; start < lines.length; start += size - overlap) {
      const end = Math.min(lines.length, start + size);
      const text = lines.slice(start, end).join("\n").trim();
      if (text.length > 40) {
        chunks.push({
          id: `${file.path}:${start + 1}`,
          path: file.path,
          start: start + 1,
          end,
          text,
          tokens: tokenize(text)
        });
      }
      if (end >= lines.length) break;
    }
  }

  return chunks;
}

function summariseLanguages(files: IndexedFile[]): LanguageStat[] {
  const map = new Map<string, LanguageStat>();
  for (const file of files) {
    const current = map.get(file.language) ?? { name: file.language, files: 0, lines: 0 };
    current.files += 1;
    current.lines += file.lines;
    map.set(file.language, current);
  }
  return [...map.values()].sort((left, right) => right.lines - left.lines);
}

function summariseDirs(files: IndexedFile[]): DirStat[] {
  const map = new Map<string, DirStat>();
  for (const file of files) {
    const name = topDir(file.path);
    const current = map.get(name) ?? { name, files: 0, lines: 0 };
    current.files += 1;
    current.lines += file.lines;
    map.set(name, current);
  }
  return [...map.values()].sort((left, right) => right.lines - left.lines).slice(0, 8);
}

function buildGraph(files: IndexedFile[], edges: GraphEdge[]): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const degree = new Map<string, number>();
  for (const edge of edges) {
    degree.set(edge.source, (degree.get(edge.source) ?? 0) + 1);
    degree.set(edge.target, (degree.get(edge.target) ?? 0) + 1);
  }

  const nodes = files.map((file) => ({
    id: file.path,
    dir: topDir(file.path),
    language: file.language,
    lines: file.lines,
    risks: file.riskCount,
    degree: degree.get(file.path) ?? 0
  }));

  return { nodes, edges };
}

export function buildIndex(input: {
  id: string;
  name: string;
  owner: string;
  source: "demo" | "github";
  url: string;
  branch: string;
  rawFiles: { path: string; content: string; bytes: number }[];
  indexMs: number;
}): RepoIndex {
  const files: IndexedFile[] = input.rawFiles.map((raw) => ({
    path: raw.path,
    language: languageFor(raw.path),
    lines: raw.content.split(/\r?\n/).length,
    bytes: raw.bytes,
    symbols: extractSymbols(raw.content),
    imports: extractImports(raw.path, raw.content),
    riskCount: 0,
    content: raw.content
  }));

  const risks = scanRisks(files);
  const riskByFile = new Map<string, number>();
  for (const risk of risks) {
    riskByFile.set(risk.path, (riskByFile.get(risk.path) ?? 0) + 1);
  }
  for (const file of files) {
    file.riskCount = riskByFile.get(file.path) ?? 0;
  }

  const fileSet = new Set(files.map((file) => file.path));
  const edgeSet = new Set<string>();
  const edges: GraphEdge[] = [];
  for (const file of files) {
    for (const specifier of file.imports) {
      const target = resolveImport(file.path, specifier, fileSet);
      if (!target || target === file.path) continue;
      const key = `${file.path}->${target}`;
      if (edgeSet.has(key)) continue;
      edgeSet.add(key);
      edges.push({ source: file.path, target });
    }
  }

  const chunks = buildChunks(files);
  const documentFrequency = new Map<string, number>();
  let tokenTotal = 0;
  for (const chunk of chunks) {
    tokenTotal += chunk.tokens.length;
    for (const term of new Set(chunk.tokens)) {
      documentFrequency.set(term, (documentFrequency.get(term) ?? 0) + 1);
    }
  }

  const packageFile = files.find((file) => file.path === "package.json");
  let packageJson: Record<string, unknown> | null = null;
  if (packageFile) {
    try {
      packageJson = JSON.parse(packageFile.content) as Record<string, unknown>;
    } catch {
      packageJson = null;
    }
  }

  const readme =
    files.find((file) => /^readme(\.md)?$/i.test(file.path))?.content ??
    files.find((file) => /(^|\/)readme(\.md)?$/i.test(file.path))?.content ??
    "";

  const summary: RepoSummary = {
    id: input.id,
    name: input.name,
    owner: input.owner,
    source: input.source,
    url: input.url,
    branch: input.branch,
    indexedAt: new Date().toISOString(),
    stats: {
      files: files.length,
      lines: files.reduce((total, file) => total + file.lines, 0),
      symbols: files.reduce((total, file) => total + file.symbols.length, 0),
      risks: risks.length,
      highRisks: risks.filter((risk) => risk.severity === "high").length,
      indexMs: Math.max(1, Math.round(input.indexMs)),
      languages: summariseLanguages(files)
    },
    dirs: summariseDirs(files),
    files: files.map(({ content: _content, ...meta }) => meta),
    graph: buildGraph(files, edges),
    risks,
    readme
  };

  return {
    summary,
    files,
    chunks,
    terms: documentFrequency,
    avgChunkLength: chunks.length === 0 ? 0 : tokenTotal / chunks.length,
    packageJson
  };
}

export async function indexDemoRepo(root: string): Promise<RepoIndex> {
  const started = performance.now();
  const rawFiles = await walkFiles(root);
  return buildIndex({
    id: "demo-aurora",
    name: "aurora",
    owner: "repomind",
    source: "demo",
    url: "repomind://demo/aurora",
    branch: "main",
    rawFiles,
    indexMs: performance.now() - started
  });
}

async function downloadTarball(owner: string, repo: string, branch: string): Promise<Buffer> {
  const branches = branch === "main" ? ["main", "master"] : [branch, "main", "master"];
  let lastError = "";

  for (const candidate of branches) {
    const url = `https://codeload.github.com/${owner}/${repo}/tar.gz/refs/heads/${candidate}`;
    try {
      const response = await fetch(url, {
        headers: { "user-agent": "RepoMind/0.1" },
        signal: AbortSignal.timeout(25_000),
        cache: "no-store"
      });

      if (!response.ok) {
        lastError = `${response.status}`;
        continue;
      }

      const length = Number(response.headers.get("content-length") ?? 0);
      if (length > 60_000_000) {
        throw new Error("That repository is too large to index (over 60 MB).");
      }

      return Buffer.from(await response.arrayBuffer());
    } catch (error) {
      lastError = error instanceof Error ? error.message : "network error";
    }
  }

  throw new Error(
    `Could not download ${owner}/${repo} (${lastError}). Use a public repository, or open the bundled demo.`
  );
}

export async function indexGithubRepo(url: string): Promise<RepoIndex> {
  const { owner, repo, branch } = parseGithubUrl(url);
  const started = performance.now();
  const buffer = await downloadTarball(owner, repo, branch);
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), "repomind-"));

  try {
    const archive = path.join(temp, "repo.tgz");
    const extractRoot = path.join(temp, "repo");
    await fs.writeFile(archive, buffer);
    await fs.mkdir(extractRoot, { recursive: true });

    await tar.x({
      file: archive,
      cwd: extractRoot,
      strip: 1,
      filter: (entryPath) => {
        const parts = entryPath.split("/");
        if (parts.some((part) => SKIP_DIRS.has(part))) return false;
        const name = parts[parts.length - 1]?.toLowerCase() ?? "";
        if (IGNORED_FILES.has(name)) return false;
        const ext = path.extname(name);
        return CODE_EXT.has(ext) || name.startsWith("readme");
      }
    });

    const rawFiles = await walkFiles(extractRoot);
    return buildIndex({
      id: `gh-${owner}-${repo}`.toLowerCase(),
      name: repo,
      owner,
      source: "github",
      url: `https://github.com/${owner}/${repo}`,
      branch,
      rawFiles,
      indexMs: performance.now() - started
    });
  } finally {
    await fs.rm(temp, { recursive: true, force: true }).catch(() => undefined);
  }
}
