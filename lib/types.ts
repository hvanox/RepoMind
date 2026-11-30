export type SymbolKind =
  | "function"
  | "class"
  | "const"
  | "type"
  | "route"
  | "def"
  | "method";

export type CodeSymbol = {
  name: string;
  kind: SymbolKind;
  line: number;
};

export type FileMeta = {
  path: string;
  language: string;
  lines: number;
  bytes: number;
  symbols: CodeSymbol[];
  imports: string[];
  riskCount: number;
};

export type RiskSeverity = "high" | "medium" | "low";

export type Risk = {
  id: string;
  path: string;
  line: number;
  severity: RiskSeverity;
  rule: string;
  title: string;
  detail: string;
  snippet: string;
};

export type GraphNode = {
  id: string;
  dir: string;
  language: string;
  lines: number;
  risks: number;
  degree: number;
};

export type GraphEdge = {
  source: string;
  target: string;
};

export type RepoGraph = {
  nodes: GraphNode[];
  edges: GraphEdge[];
};

export type LanguageStat = {
  name: string;
  files: number;
  lines: number;
};

export type RepoStats = {
  files: number;
  lines: number;
  symbols: number;
  risks: number;
  highRisks: number;
  indexMs: number;
  languages: LanguageStat[];
};

export type DirStat = {
  name: string;
  files: number;
  lines: number;
};

export type RepoSummary = {
  id: string;
  name: string;
  owner: string;
  source: "demo" | "github";
  url: string;
  branch: string;
  indexedAt: string;
  stats: RepoStats;
  dirs: DirStat[];
  files: FileMeta[];
  graph: RepoGraph;
  risks: Risk[];
  readme: string;
};

export type Chunk = {
  id: string;
  path: string;
  start: number;
  end: number;
  text: string;
  tokens: string[];
};

export type IndexedFile = FileMeta & {
  content: string;
};

export type RepoIndex = {
  summary: RepoSummary;
  files: IndexedFile[];
  chunks: Chunk[];
  terms: Map<string, number>;
  avgChunkLength: number;
  packageJson: Record<string, unknown> | null;
};

export type Citation = {
  path: string;
  start: number;
  end: number;
  label: string;
};

export type AgentStep = {
  label: string;
  detail: string;
  ms: number;
};

export type ChatAnswer = {
  answer: string;
  citations: Citation[];
  steps: AgentStep[];
  confidence: "high" | "medium" | "low";
  engine: "retrieval" | "llm";
};

export type SearchHit = {
  chunk: Chunk;
  score: number;
};
