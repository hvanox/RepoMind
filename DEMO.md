# RepoMind — product walkthrough (3 minutes)

**Before you start:** `npm run dev`, open two tabs — <http://localhost:3000> and <http://localhost:3000/app?demo=1>. Demo works with no network and no API key. If the network is down, everything still runs: the Aurora repo is bundled.

**The sentence you are proving:** every claim about a codebase should be one click from the line that proves it.

---

## 0:00–0:25 — The problem, on the landing page

Say:

> Joining a new repo means a week of `grep` and asking people. The answer to "where is auth?" already exists in the code. It is just buried.

Point at the hero annotations (`src/lib/auth.ts:13`, `webhooks/stripe/route.ts:18`):

> This is the product thesis: the citation in the margin becomes the interface.

Do **not** read the page. One claim, one line, move.

## 0:25–0:45 — Open the demo

Click **open the Aurora demo — 21 files, no key needed**.

Say:

> Aurora is a billing dashboard, deliberately imperfect so the risk scan has something true to report. Everything you see was indexed just now, in this process.

Land on the workspace. Call out the top bar once: `21 files · 563 lines · 7 findings · 2 high`.

## 0:45–1:30 — The money shot: ask, then open the citation

Ask: **`Where is authentication enforced?`**

Wait for the answer, then:

> Two places: middleware and `requireUser`. Both cited.

Click the citation **`src/lib/auth.ts:13`** — the file opens at that line.

Say:

> No trust required. Every claim opens at its line. That is the whole product.

## 1:30–1:55 — Risks

Click **Risks** in the left rail. Open one **high** finding.

Say:

> Static rules, ranked. This is not a security review and the app says so — but it finds the hardcoded secret before a reviewer does.

## 1:55–2:20 — Architecture

Click **Map**.

Say:

> The import graph, sized by lines, coloured by risk. `auth.ts` is the hub — that is where the first hour should go.

## 2:20–2:45 — The onboarding doc

Click **Doc**. Scroll once.

Say:

> Stack, layout, start-here files, auth/billing/data flows, risk radar, commands. Written from the index, not from memory. This is the document every repo is missing, produced in a second.

## 2:45–3:00 — Close

Say:

> Paste any public GitHub URL and it runs the same pipeline: tarball, index, BM25 retrieval, citations. Local-first: the index never leaves the machine. An API key only changes the prose — the evidence is always the index.

Stop. Don't add features.

---

## If something goes wrong

| Problem | Recovery |
| --- | --- |
| Demo slow to load | It is indexing on first request; ~20 ms. If it hangs, refresh `/app?demo=1`. |
| "Repository is not in memory" | The server restarted. Re-open `/app?demo=1`; it re-indexes in one request. |
| LLM answer is odd or slow | Remove `LLM_*` from `.env.local` and restart. The retrieval agent gives the same cited answer deterministically. |
| GitHub URL fails | Go back to the sample. It is the most reliable path; say so plainly. |
| Live internet demo needed | Use a small public repo (under 600 files) and pre-warm it once before presenting. |

## Questions you should be ready for

- **Does my code leave the machine?** Demo is bundled. GitHub is fetched and indexed in memory. Only retrieved excerpts go to an LLM, and only if you set a key.
- **Is this a security review?** No. Eight static rules. It finds patterns.
- **Why not embeddings?** BM25 needs no model, no download, no key, and is inspectable. Citations are exact lines, not nearest neighbours.
- **Private repos?** Not in this build. Needs a token and a permission model.
- **What is measured vs. claimed?** The landing table is read from the live index of Aurora. Nothing on it is hardcoded copy.
