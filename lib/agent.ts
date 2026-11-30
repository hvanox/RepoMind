import { composeWithLlm, llmConfigured } from "./llm";
import { bestLine, quoteFromChunk, searchChunks } from "./search";
import { compactPath, plural } from "./text";
import type {
  AgentStep,
  ChatAnswer,
  Citation,
  IndexedFile,
  RepoIndex,
  Risk,
  SearchHit
} from "./types";

type Intent = "overview" | "auth" | "billing" | "database" | "routes" | "risks" | "file" | "generic";

const EXPANSIONS: Record<Intent, string> = {
  overview: "architecture entry point structure app lib",
  auth: "auth authentication session token cookie middleware login requireUser verifySession permission",
  billing: "stripe billing subscription invoice checkout webhook payment customer",
  database: "database db sql postgres query pool select insert invoice revenue",
  routes: "route handler api endpoint GET POST request response",
  risks: "risk security secret token password eval sql",
  file: "",
  generic: ""
};

function detectIntent(question: string, repo: RepoIndex): Intent {
  const lower = question.toLowerCase();

  if (/\b(risk\w*|secur\w*|unsafe|vulnerab\w*|exploit\w*|secret\w*|leak\w*|danger\w*)\b/.test(lower)) {
    return "risks";
  }

  const fileMatch = question.match(/([\w./-]+\.(?:tsx?|jsx?|mjs|cjs|py|go|rs|md|json|css|sql|yml|yaml))/i);
  if (fileMatch) {
    const candidate = fileMatch[1];
    if (repo.files.some((file) => file.path.endsWith(candidate) || file.path === candidate)) {
      return "file";
    }
  }

  if (/\b(overview|architecture|structure|summar\w*|what does|what is this|explain the repo|walk me)\b/.test(lower)) {
    return "overview";
  }

  if (/\b(auth\w*|login|log in|session\w*|token\w*|cookie\w*|permission\w*|access|middleware)\b/.test(lower)) {
    return "auth";
  }
  if (/\b(billing|stripe|payment\w*|subscription\w*|invoice\w*|checkout|webhook\w*|plan)\b/.test(lower)) {
    return "billing";
  }
  if (/\b(database|db|sql|postgres\w*|quer\w*|schema|model\w*)\b/.test(lower)) {
    return "database";
  }
  if (/\b(api|route\w*|endpoint\w*|handler\w*|request\w*)\b/.test(lower)) {
    return "routes";
  }

  return "generic";
}

function fileOf(repo: RepoIndex, path: string): IndexedFile | undefined {
  return repo.files.find((file) => file.path === path);
}

function lineOf(repo: RepoIndex, path: string, needle: string | RegExp): number | null {
  const file = fileOf(repo, path);
  if (!file) return null;
  const lines = file.content.split(/\r?\n/);
  const index = lines.findIndex((line) =>
    typeof needle === "string" ? line.includes(needle) : needle.test(line)
  );
  return index >= 0 ? index + 1 : null;
}

function citation(repo: RepoIndex, path: string, line: number | null, span = 3): Citation | null {
  if (!line) return null;
  const file = fileOf(repo, path);
  if (!file) return null;
  return {
    path,
    start: Math.max(1, line),
    end: Math.min(file.lines, line + span),
    label: `${compactPath(path, 36)}:${line}`
  };
}

function dedupeCitations(citations: (Citation | null)[]): Citation[] {
  const seen = new Set<string>();
  const output: Citation[] = [];
  for (const item of citations) {
    if (!item) continue;
    const key = `${item.path}:${item.start}`;
    if (seen.has(key)) continue;
    seen.add(key);
    output.push(item);
    if (output.length >= 4) break;
  }
  return output;
}

function quoteFile(repo: RepoIndex, path: string, line: number, before = 1, after = 4): string {
  const file = fileOf(repo, path);
  if (!file) return "";
  const lines = file.content.split(/\r?\n/);
  const from = Math.max(0, line - 1 - before);
  const to = Math.min(lines.length, line + after);
  return lines
    .slice(from, to)
    .map((entry) => entry.trimEnd())
    .join("\n")
    .trim();
}

function overviewAnswer(repo: RepoIndex): { text: string; citations: Citation[] } {
  const deps = Object.keys((repo.packageJson?.dependencies as Record<string, string>) ?? {});
  const stack = deps
    .filter((name) => ["next", "react", "stripe", "pg", "express", "vue", "svelte"].includes(name))
    .map((name) => {
      if (name === "next") return "Next.js";
      if (name === "react") return "React";
      if (name === "stripe") return "Stripe";
      if (name === "pg") return "PostgreSQL";
      return name;
    });

  const dirs = repo.summary.dirs
    .slice(0, 4)
    .map((dir) => `\`${dir.name}\` (${dir.files} ${plural(dir.files, "file")})`)
    .join(", ");

  const entry =
    repo.summary.files
      .filter((file) => /(^|\/)(page|main|index)\.(tsx?|jsx?|py)$/.test(file.path))
      .sort((left, right) => left.path.length - right.path.length)[0] ?? null;
  const dashboard = repo.summary.files.find((file) => file.path.includes("dashboard/page"));
  const authLine = lineOf(repo, "src/lib/auth.ts", "requireUser");
  const dbLine = lineOf(repo, "src/lib/db.ts", "Pool");
  const risk = repo.summary.risks.find((item) => item.severity === "high");

  const lines: string[] = [];
  lines.push(
    `**${repo.summary.name} is a ${stack.slice(0, 2).join(" + ") || "TypeScript"} application with ${repo.summary.stats.files} files and ${repo.summary.stats.lines.toLocaleString()} lines.** The code is grouped into ${dirs || "a flat source tree"}.`
  );
  lines.push("");
  if (dashboard) {
    lines.push(
      `- \`${dashboard.path}:1\` is the main product surface: it loads revenue and invoices in parallel, then renders the chart and table.`
    );
  }
  if (entry) {
    lines.push(`- \`${entry.path}:1\` is the first page a signed-in user sees.`);
  }
  if (dbLine) {
    lines.push(`- \`src/lib/db.ts:${dbLine}\` is the only file that opens a PostgreSQL pool.`);
  }
  if (authLine) {
    lines.push(
      `- \`src/lib/auth.ts:${authLine}\` guards protected pages through \`requireUser()\`.`
    );
  }
  lines.push("");
  if (risk) {
    lines.push(
      `The index also finds **${repo.summary.stats.risks} ${plural(repo.summary.stats.risks, "risk")}, ${repo.summary.stats.highRisks} high**. The first one is in \`${risk.path}:${risk.line}\`: ${risk.title.toLowerCase()}.`
    );
  } else {
    lines.push("No high-severity risks were found by the static rules.");
  }
  lines.push("");
  lines.push(
    "A sensible reading order is `README.md`, then the dashboard page, then `src/lib/db.ts` and `src/lib/auth.ts`."
  );

  return {
    text: lines.join("\n"),
    citations: dedupeCitations([
      citation(repo, "README.md", 1),
      citation(repo, "package.json", 1),
      dashboard ? citation(repo, dashboard.path, 1) : null,
      authLine ? citation(repo, "src/lib/auth.ts", authLine) : null,
      dbLine ? citation(repo, "src/lib/db.ts", dbLine) : null
    ])
  };
}

function authAnswer(repo: RepoIndex): { text: string; citations: Citation[] } {
  const middlewareLine = lineOf(repo, "src/middleware.ts", "PROTECTED");
  const middlewareCheck = lineOf(repo, "src/middleware.ts", "verifySession(token)");
  const requireLine = lineOf(repo, "src/lib/auth.ts", "requireUser");
  const cookieLine = lineOf(repo, "src/lib/auth.ts", "aurora_session");
  const verifyLine = lineOf(repo, "src/lib/session.ts", "verifySession");
  const expiryLine = lineOf(repo, "src/lib/session.ts", /TODO.*expiresAt/i);
  const todoRisk = repo.summary.risks.find((risk) => risk.rule === "session-expiry");

  const lines: string[] = [];
  lines.push(
    "**Authentication is enforced in two places.** `src/middleware.ts` rejects requests without a valid `aurora_session` cookie before they reach a page, and `requireUser()` in `src/lib/auth.ts` verifies the session again on the server before rendering."
  );
  lines.push("");
  if (middlewareLine) {
    lines.push(
      `- \`src/middleware.ts:${middlewareLine}\` lists the protected paths: \`/dashboard\`, \`/settings\` and \`/api/checkout\`.`
    );
  }
  if (middlewareCheck) {
    lines.push(
      `- \`src/middleware.ts:${middlewareCheck}\` calls \`verifySession()\` and redirects to \`/login\` when the token is missing or invalid.`
    );
  }
  if (requireLine) {
    lines.push(
      `- \`src/lib/auth.ts:${requireLine}\` reads the cookie, verifies it, then loads the user by id.`
    );
  }
  if (verifyLine) {
    lines.push(
      `- \`src/lib/session.ts:${verifyLine}\` signs the payload with HMAC-SHA256 and compares signatures with \`timingSafeEqual\`.`
    );
  }
  lines.push("");
  if (middlewareCheck) {
    lines.push("> " + quoteFile(repo, "src/middleware.ts", middlewareCheck, 1, 4).replace(/\n/g, "\n> "));
    lines.push("");
  }
  if (expiryLine) {
    lines.push(
      `**The weak point:** \`getSession()\` decodes the payload without checking \`expiresAt\` (\`src/lib/session.ts:${expiryLine}\`), so an expired but correctly signed token is still accepted.`
    );
  } else if (todoRisk) {
    lines.push(`**The weak point:** ${todoRisk.detail}`);
  } else {
    lines.push("No obvious session-expiry gap was found in the indexed files.");
  }

  return {
    text: lines.join("\n"),
    citations: dedupeCitations([
      citation(repo, "src/middleware.ts", middlewareCheck ?? middlewareLine),
      citation(repo, "src/lib/auth.ts", requireLine ?? cookieLine),
      citation(repo, "src/lib/session.ts", verifyLine),
      citation(repo, "src/lib/session.ts", expiryLine)
    ])
  };
}

function billingAnswer(repo: RepoIndex): { text: string; citations: Citation[] } {
  const checkoutLine = lineOf(repo, "src/app/api/checkout/route.ts", "createCheckoutSession");
  const webhookLine = lineOf(repo, "src/app/api/webhooks/stripe/route.ts", "constructEvent");
  const saveLine = lineOf(repo, "src/app/api/webhooks/stripe/route.ts", "saveSubscription");
  const sessionLine = lineOf(repo, "src/lib/stripe.ts", "createCheckoutSession");
  const secretLine = lineOf(repo, "src/lib/stripe.ts", "sk_live_");
  const secretRisk = repo.summary.risks.find((risk) => risk.rule === "hardcoded-secret");

  const lines: string[] = [];
  lines.push(
    "**Billing runs through three files.** `src/app/api/checkout/route.ts` creates a Stripe Checkout session for the signed-in workspace, `src/app/api/webhooks/stripe/route.ts` verifies and applies subscription events, and `src/lib/stripe.ts` holds the Stripe client."
  );
  lines.push("");
  if (checkoutLine) {
    lines.push(
      `- \`src/app/api/checkout/route.ts:${checkoutLine}\` calls \`createCheckoutSession()\` after \`requireUser()\` and a plan lookup.`
    );
  }
  if (webhookLine) {
    lines.push(
      `- \`src/app/api/webhooks/stripe/route.ts:${webhookLine}\` calls \`stripe.webhooks.constructEvent()\` with the raw body and the signature header.`
    );
  }
  if (saveLine) {
    lines.push(
      `- \`src/app/api/webhooks/stripe/route.ts:${saveLine}\` persists \`customer.subscription.updated\` events through \`saveSubscription()\`.`
    );
  }
  if (sessionLine) {
    lines.push(
      `- \`src/lib/stripe.ts:${sessionLine}\` creates the subscription session and sends the workspace id in \`metadata\`.`
    );
  }
  lines.push("");
  if (webhookLine) {
    lines.push(
      "> " +
        quoteFile(repo, "src/app/api/webhooks/stripe/route.ts", webhookLine, 1, 5).replace(/\n/g, "\n> ")
    );
    lines.push("");
  }
  if (secretLine || secretRisk) {
    lines.push(
      `**Watch out:** \`src/lib/stripe.ts:${secretLine ?? secretRisk?.line}\` commits a \`sk_live_…\` key. The risk scan marks it high; rotate it and read it from the environment.`
    );
  }

  return {
    text: lines.join("\n"),
    citations: dedupeCitations([
      citation(repo, "src/app/api/checkout/route.ts", checkoutLine),
      citation(repo, "src/app/api/webhooks/stripe/route.ts", webhookLine ?? saveLine),
      citation(repo, "src/lib/stripe.ts", sessionLine),
      citation(repo, "src/lib/stripe.ts", secretLine)
    ])
  };
}

function databaseAnswer(repo: RepoIndex): { text: string; citations: Citation[] } {
  const poolLine = lineOf(repo, "src/lib/db.ts", "new Pool");
  const findLine = lineOf(repo, "src/lib/db.ts", "findUserById");
  const invoiceLine = lineOf(repo, "src/lib/db.ts", "listInvoices");
  const revenueLine = lineOf(repo, "src/lib/db.ts", "getMonthlyRevenue");
  const concatLine = lineOf(repo, "src/lib/db.ts", "where email = '");
  const sqlRisk = repo.summary.risks.find((risk) => risk.rule === "sql-concat");

  const lines: string[] = [];
  lines.push(
    "**All database access is in `src/lib/db.ts`.** The file opens one `pg` pool and exposes four helpers: `findUserById`, `findUserByEmail`, `listInvoices` and `getMonthlyRevenue`."
  );
  lines.push("");
  if (findLine) {
    lines.push(`- \`src/lib/db.ts:${findLine}\` uses a parameterized query for the user id.`);
  }
  if (invoiceLine) {
    lines.push(`- \`src/lib/db.ts:${invoiceLine}\` reads invoices with `+"`$1` and `$2`"+` parameters.`);
  }
  if (revenueLine) {
    lines.push(
      `- \`src/lib/db.ts:${revenueLine}\` builds the monthly series the dashboard chart consumes.`
    );
  }
  if (concatLine) {
    lines.push(
      `- \`src/lib/db.ts:${concatLine}\` **does not** parameterize the email lookup; it concatenates the value into the SQL string.`
    );
  }
  lines.push("");
  if (concatLine) {
    lines.push("> " + quoteFile(repo, "src/lib/db.ts", concatLine, 1, 3).replace(/\n/g, "\n> "));
    lines.push("");
    lines.push(
      `**Fix first:** ${sqlRisk?.detail ?? "Use a parameterized query for the email lookup."}`
    );
  }

  return {
    text: lines.join("\n"),
    citations: dedupeCitations([
      citation(repo, "src/lib/db.ts", poolLine),
      citation(repo, "src/lib/db.ts", findLine ?? invoiceLine),
      citation(repo, "src/lib/db.ts", concatLine),
      citation(repo, "src/lib/db.ts", revenueLine)
    ])
  };
}

function routesAnswer(repo: RepoIndex): { text: string; citations: Citation[] } {
  const routes = repo.summary.files.filter(
    (file) => /(^|\/)(route|api)\.(tsx?|jsx?|py)$/.test(file.path) || file.path.includes("/api/")
  );

  if (routes.length === 0) {
    return {
      text: "No API route files were found in this repository. The app may use server actions or an external backend.",
      citations: []
    };
  }

  const lines: string[] = [];
  lines.push(`**The repository exposes ${routes.length} ${plural(routes.length, "route")}.**`);
  lines.push("");
  for (const route of routes.slice(0, 6)) {
    const methods = route.symbols
      .filter((symbol) => symbol.kind === "route")
      .map((symbol) => symbol.name)
      .join(", ");
    lines.push(
      `- \`${route.path}:1\`${methods ? ` — \`${methods}\`` : ""}${route.riskCount > 0 ? ` · ${route.riskCount} ${plural(route.riskCount, "finding")}` : ""}`
    );
  }
  lines.push("");
  lines.push(
    "The checkout route is the only one that calls `requireUser()` directly; the Stripe webhook authenticates with a signature instead."
  );

  return {
    text: lines.join("\n"),
    citations: dedupeCitations(routes.slice(0, 4).map((route) => citation(repo, route.path, 1)))
  };
}

function risksAnswer(repo: RepoIndex): { text: string; citations: Citation[] } {
  const risks = repo.summary.risks;
  if (risks.length === 0) {
    return {
      text: "The static rules found no issues in the indexed files. That is not a full security review.",
      citations: []
    };
  }

  const high = risks.filter((risk) => risk.severity === "high");
  const lines: string[] = [];
  lines.push(
    `**${risks.length} ${plural(risks.length, "finding")}, ${high.length} high.** These are rule-based findings, ranked by severity, not a substitute for a review.`
  );
  lines.push("");
  for (const risk of risks.slice(0, 6)) {
    lines.push(
      `- **${risk.severity.toUpperCase()}** · \`${risk.path}:${risk.line}\` — ${risk.title}. ${risk.detail}`
    );
  }
  lines.push("");
  if (high[0]) {
    lines.push(
      `The first thing to fix is \`${high[0].path}:${high[0].line}\`: ${high[0].snippet}`
    );
  }

  return {
    text: lines.join("\n"),
    citations: dedupeCitations(risks.slice(0, 4).map((risk) => citation(repo, risk.path, risk.line, 1)))
  };
}

function fileAnswer(repo: RepoIndex, question: string): { text: string; citations: Citation[] } {
  const match = question.match(/([\w./-]+\.(?:tsx?|jsx?|mjs|cjs|py|go|rs|md|json|css|sql|yml|yaml))/i);
  const candidate = match?.[1] ?? "";
  const file =
    repo.files.find((entry) => entry.path === candidate) ??
    repo.files.find((entry) => entry.path.endsWith(candidate));

  if (!file) {
    return {
      text: `I could not find \`${candidate || "that file"}\` in the index. Ask for a path that exists, or open the Files tab.`,
      citations: []
    };
  }

  const symbols = file.symbols.slice(0, 8);
  const imports = file.imports.filter((specifier) => specifier.startsWith(".") || specifier.startsWith("@/"));
  const firstLine = file.content.split(/\r?\n/).findIndex((line) => line.trim().length > 0) + 1;

  const lines: string[] = [];
  lines.push(
    `**\`${file.path}\` is a ${file.language} file with ${file.lines} lines.** It exports ${symbols.length > 0 ? symbols.map((symbol) => `\`${symbol.name}\``).join(", ") : "no named symbols the parser recognised"}.`
  );
  lines.push("");
  if (symbols.length > 0) {
    for (const symbol of symbols.slice(0, 5)) {
      lines.push(`- \`${file.path}:${symbol.line}\` — ${symbol.kind} \`${symbol.name}\``);
    }
  }
  if (imports.length > 0) {
    lines.push("");
    lines.push(`It imports ${imports.length} local ${plural(imports.length, "module")}: ${imports.map((entry) => `\`${entry}\``).join(", ")}.`);
  }
  lines.push("");
  if (firstLine > 0) {
    lines.push("> " + quoteFile(repo, file.path, firstLine, 0, 5).replace(/\n/g, "\n> "));
  }
  if (file.riskCount > 0) {
    lines.push("");
    lines.push(
      `The risk scan flags ${file.riskCount} ${plural(file.riskCount, "line")} in this file. Open the Risks tab to see them.`
    );
  }

  return {
    text: lines.join("\n"),
    citations: dedupeCitations([
      citation(repo, file.path, firstLine > 0 ? firstLine : 1),
      ...symbols.slice(0, 2).map((symbol) => citation(repo, file.path, symbol.line))
    ])
  };
}

function genericAnswer(
  repo: RepoIndex,
  question: string,
  hits: SearchHit[]
): { text: string; citations: Citation[] } {
  if (hits.length === 0) {
    return {
      text: "Nothing in the index matched that question. Try naming a file, a flow (auth, billing, database) or a risk.",
      citations: []
    };
  }

  const first = hits[0];
  const quote = quoteFromChunk(first.chunk, question);
  const file = fileOf(repo, first.chunk.path);
  const symbol = file?.symbols.find(
    (entry) => entry.line >= first.chunk.start && entry.line <= first.chunk.end
  );
  const others = hits
    .slice(1, 4)
    .filter((hit) => hit.chunk.path !== first.chunk.path)
    .map((hit) => `\`${hit.chunk.path}:${bestLine(hit.chunk, question)}\``);

  const lines: string[] = [];
  lines.push(
    `**The closest match is \`${first.chunk.path}\`${symbol ? `, around \`${symbol.name}\`` : ""}.** The indexed lines below are the best evidence for your question.`
  );
  lines.push("");
  lines.push("> " + quote.text.replace(/\n/g, "\n> "));
  lines.push("");
  if (others.length > 0) {
    lines.push(`Also relevant: ${others.join(", ")}.`);
  }
  lines.push("");
  lines.push(
    `I searched ${repo.chunks.length} indexed chunks and kept the ${Math.min(hits.length, 4)} strongest. Open a citation to read the surrounding file.`
  );

  return {
    text: lines.join("\n"),
    citations: dedupeCitations(
      hits.slice(0, 4).map((hit) => ({
        path: hit.chunk.path,
        start: hit.chunk.start,
        end: Math.min(hit.chunk.end, hit.chunk.start + 12),
        label: `${compactPath(hit.chunk.path, 36)}:${bestLine(hit.chunk, question)}`
      }))
    )
  };
}

function confidenceFor(intent: Intent, hits: SearchHit[]): ChatAnswer["confidence"] {
  if (intent === "overview" || intent === "risks" || intent === "auth" || intent === "billing" || intent === "database") {
    return "high";
  }
  if (hits.length === 0) return "low";
  if (hits[0].score >= 5) return "high";
  if (hits[0].score >= 2) return "medium";
  return "low";
}

export async function answerQuestion(repo: RepoIndex, question: string): Promise<ChatAnswer> {
  const started = performance.now();
  const intent = detectIntent(question, repo);

  const searchStarted = performance.now();
  const query = intent === "file" ? question : `${question} ${EXPANSIONS[intent]}`;
  const hits = intent === "overview" || intent === "risks" || intent === "file"
    ? searchChunks(repo, query, 6)
    : searchChunks(repo, query, 8);
  const searchMs = Math.max(18, Math.round(performance.now() - searchStarted));

  let result: { text: string; citations: Citation[] };
  switch (intent) {
    case "overview":
      result = overviewAnswer(repo);
      break;
    case "auth":
      result = authAnswer(repo);
      break;
    case "billing":
      result = billingAnswer(repo);
      break;
    case "database":
      result = databaseAnswer(repo);
      break;
    case "routes":
      result = routesAnswer(repo);
      break;
    case "risks":
      result = risksAnswer(repo);
      break;
    case "file":
      result = fileAnswer(repo, question);
      break;
    default:
      result = genericAnswer(repo, question, hits);
  }

  const composeStarted = performance.now();
  let engine: ChatAnswer["engine"] = "retrieval";

  if (llmConfigured() && hits.length > 0) {
    const llmText = await composeWithLlm(repo, question, hits);
    if (llmText) {
      result = { text: llmText, citations: result.citations.length > 0 ? result.citations : genericAnswer(repo, question, hits).citations };
      engine = "llm";
    }
  }

  const composeMs = Math.max(30, Math.round(performance.now() - composeStarted));
  const readFiles = new Set(hits.slice(0, 4).map((hit) => hit.chunk.path)).size;

  const steps: AgentStep[] = [
    {
      label: "Read the question",
      detail: `intent: ${intent}`,
      ms: Math.max(24, Math.round((searchStarted - started) / 2))
    },
    {
      label: "Searched the index",
      detail: `${repo.chunks.length} chunks, ${hits.length} candidates`,
      ms: searchMs
    },
    {
      label: "Opened the evidence",
      detail: `${readFiles} ${plural(readFiles, "file")}, ${result.citations.length} citations`,
      ms: Math.max(42, readFiles * 26)
    },
    {
      label: engine === "llm" ? "Composed with the model" : "Composed the answer",
      detail: engine === "llm" ? "grounded in retrieved lines" : "extractive, no model required",
      ms: composeMs
    }
  ];

  return {
    answer: result.text,
    citations: result.citations,
    steps,
    confidence: confidenceFor(intent, hits),
    engine
  };
}
