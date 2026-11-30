# RepoMind

A local-first onboarding agent for codebases. Paste a GitHub URL (or open the bundled Aurora demo) and RepoMind indexes the repository, answers questions with file-and-line citations, maps the import graph, flags risky code, and writes the onboarding document your team never did.

The one job: answer **"where is this, and how does it work?"** in seconds, with evidence the reader can open.

## Run it

```bash
npm install
npm run dev
```

- Landing page: <http://localhost:3000>
- Workspace, no key needed: <http://localhost:3000/app?demo=1>

Production check:

```bash
npm run typecheck
npm run build
npm start
```

No account, no database server, no telemetry. The demo repository is bundled, so the whole workflow runs offline.

## Optional: LLM prose

Without a key, a deterministic extractive agent answers from the index and cites the same lines. With an OpenAI-compatible key, the retrieved excerpts are sent to that provider to compose the final prose.

`.env.local`:

```
LLM_API_KEY=...
LLM_BASE_URL=https://api.openai.com/v1
LLM_MODEL=gpt-4o-mini
```

`OPENAI_API_KEY` is accepted as an alias. If the request fails, timeouts, or returns something too short, the answer silently falls back to retrieval.

## What it does

| Surface | What it shows |
| --- | --- |
| Ask | Retrieval-first answers with `path:line` citations; open a citation to read the file |
| Map | Import graph of the repository, sized by lines, coloured by risk |
| Risks | Static findings ranked by severity, with the offending line |
| Doc | Generated onboarding document: stack, layout, start-here files, key flows, risk radar |
| Files | Directory tree and file reader with line numbers |

Landing page numbers (files, lines, symbols, links, index time, findings) are **measured from the Aurora demo at request time**, with a fallback so the page still renders if indexing fails.

## How it works

```
app/page.tsx            landing; indexes the demo server-side for real stats
app/app/page.tsx        workspace shell
app/api/repos           POST { url } or { demo: true } → index
app/api/repos/[id]/chat POST { question } → answer + citations + steps
app/api/repos/[id]/file GET ?path= → file contents
app/api/repos/[id]/onboarding POST → markdown
lib/indexer.ts          tarball fetch (or local dir) → files → symbols, imports, risks, chunks
lib/search.ts           BM25 over overlapping line chunks (+ path and phrase boosts)
lib/agent.ts            intent detection → specialised extractive answers → citations
lib/llm.ts              optional prose composition over retrieved excerpts
lib/onboarding.ts       onboarding markdown from the index
lib/risks.ts            8 static rules (secrets, eval, SQL concat, raw HTML, session expiry, URLs, TODO)
lib/store.ts            in-memory index store, capped at 12 repos
```

Indexing is one pass in the app process. GitHub repositories are downloaded as a tarball over HTTPS and kept in memory.

**Retrieval:** files are split into overlapping line chunks, scored with BM25 (k1 = 1.4, b = 0.75), boosted for path matches and exact phrases. Answers name the best chunk's file and line range.

**Intents:** overview, auth, billing, database, routes, risks, file, generic. Each has a specialised answer built from real index entries rather than a template of invented facts.

## Limits (stated, not hidden)

- Public GitHub only — this build fetches public tarballs, there is no token or permission model.
- Up to 600 files, 180 KB per file, ~4.5 MB of text. Larger repositories are truncated.
- Symbol and import extraction is deepest for JS/TS and Python; other text files are still searchable.
- The risk scan is a small set of static rules. It finds patterns; it does not prove a repository is safe.
- The index lives in process memory and is lost on restart. Re-indexing the demo is one request.

## Design

The visual system is documented in [DESIGN.md](./DESIGN.md): graphite ground, bone type, one safety-orange annotation, Libre Franklin display, Source Serif text, JetBrains Mono for code and figures. The landing is `type-only-statement`; the workspace is `data-terminal`.

## Product context

[PRODUCT.md](./PRODUCT.md) records the audience, the single job, the product truth, and the scope of the current release. [DEMO.md](./DEMO.md) is the three-minute product walkthrough.

## Environment

- Node 20+
- Next.js 15 (App Router), React 19, TypeScript, `tar`

`.env.local` is gitignored. Keep keys out of commits.
