"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CommandList } from "./CommandList";
import { LiveDemo } from "./LiveDemo";
import { useMotion } from "./useMotion";
import { ArrowUpRightIcon, LogoMark } from "@/components/ui/Icons";

export type DemoStats = {
  files: number;
  lines: number;
  symbols: number;
  links: number;
  chunks: number;
  risks: number;
  high: number;
  indexMs: number;
};

const FALLBACK: DemoStats = {
  files: 21,
  lines: 563,
  symbols: 38,
  links: 26,
  chunks: 45,
  risks: 7,
  high: 2,
  indexMs: 12
};

export function Landing({ stats = FALLBACK }: { stats?: DemoStats }) {
  const scope = useMotion();
  const router = useRouter();
  const [url, setUrl] = useState("");

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = url.trim();
    if (!value) {
      router.push("/app?demo=1");
      return;
    }
    router.push(`/app?url=${encodeURIComponent(value)}`);
  }

  return (
    <div className="landing" ref={scope}>
      <header className="landing-nav wrap">
        <Link className="wordmark" href="/">
          <LogoMark size={20} />
          RepoMind
        </Link>
        <nav className="nav-links" aria-label="Primary">
          <a href="#how">How it works</a>
          <a href="#demo">Demo</a>
          <Link className="nav-open" href="/app?demo=1">
            Open workspace
          </Link>
        </nav>
      </header>

      <main>
        <section className="hero">
          <div className="hero-annot hero-annot-left" aria-hidden="true">
            src/lib/auth.ts:13
            <br />
            the session check
          </div>
          <div className="hero-annot hero-annot-right" aria-hidden="true">
            webhooks/stripe/route.ts:18
            <br />
            signature verified here
          </div>

          <h1 className="hero-title">
            <span className="line">
              <span>Read the code</span>
            </span>
            <span className="line">
              <span>before you run it.</span>
            </span>
          </h1>

          <p className="hero-sub">
            RepoMind indexes any repository, answers with file-level citations, maps the
            architecture and writes the onboarding doc your team never did.
          </p>

          <form className="hero-form" onSubmit={submit}>
            <label className="sr-only" htmlFor="repo-url">
              GitHub repository URL
            </label>
            <input
              id="repo-url"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="github.com/owner/repo"
              autoComplete="off"
              spellCheck={false}
            />
            <button type="submit">Index repository</button>
          </form>

          <p className="hero-alt">
            or{" "}
            <Link href="/app?demo=1">
              open the Aurora demo — {stats.files} files, no key needed
            </Link>
          </p>

          <div className="hero-foot wrap">
            <span>Local-first index · no account</span>
            <span>Version 0.1 · 2026</span>
          </div>
        </section>

        <CommandList stats={stats} />

        <section className="section field-dark" id="how">
          <div className="wrap">
            <div className="steps-head" data-reveal>
              <h2 className="section-title">From URL to answer.</h2>
            </div>

            <div className="step-bar" data-reveal>
              <div className="step" style={{ flexGrow: 1.05 }}>
                <span className="step-duration">3 seconds</span>
                <p className="step-copy">
                  <b>Paste a URL</b>
                  A public repository, or the bundled Aurora demo.
                </p>
              </div>
              <div className="step" style={{ flexGrow: 0.9 }}>
                <span className="step-duration">{stats.indexMs} ms</span>
                <p className="step-copy">
                  <b>Index the tree</b>
                  Files, symbols, imports and line chunks, in one pass.
                </p>
              </div>
              <div className="step" style={{ flexGrow: 1 }}>
                <span className="step-duration">120 ms</span>
                <p className="step-copy">
                  <b>Ask a question</b>
                  Retrieval, then an extractive answer with citations.
                </p>
              </div>
              <div className="step" style={{ flexGrow: 1.15 }}>
                <span className="step-duration">1 minute</span>
                <p className="step-copy">
                  <b>Ship the doc</b>
                  Onboarding written from the index, not from memory.
                </p>
              </div>
            </div>

            <div className="steps-foot">
              <span>The index is built in this process. No queue, no database, no account.</span>
              <span>Times measured on the Aurora demo.</span>
            </div>
          </div>
        </section>

        <section className="section field-paper" id="showcase">
          <div className="wrap">
            <div className="showcase-head" data-reveal>
              <h2 className="section-title">The first week, compressed.</h2>
              <p className="section-lead">
                The old way is a search box and a guess. The new way is a question with a file
                attached. Same repository, different first day.
              </p>
            </div>

            <div className="showcase-specimens" data-reveal>
              <figure className="specimen specimen-old">
                <figcaption className="specimen-caption">
                  <span className="specimen-index">01</span>
                  Without context
                </figcaption>
                <div className="specimen-stage">
                  <span className="specimen-word old">
                    grep
                    <span className="specimen-strike" aria-hidden="true" />
                  </span>
                </div>
                <p className="specimen-foot">
                  <span className="specimen-cmd">$ grep -rn &quot;session&quot; .</span>
                  <span className="specimen-note">matches, not answers</span>
                </p>
              </figure>

              <figure className="specimen specimen-new">
                <figcaption className="specimen-caption">
                  <span className="specimen-index">02</span>
                  With a citation
                </figcaption>
                <div className="specimen-stage">
                  <span className="specimen-word new">
                    ask
                    <span className="cursor" aria-hidden="true" />
                  </span>
                </div>
                <p className="specimen-foot">
                  <span className="specimen-cite">src/lib/auth.ts:13</span>
                  <span className="specimen-note">one line, with a path</span>
                </p>
              </figure>
            </div>
          </div>
        </section>

        <LiveDemo />

        <section className="section field-paper" id="proof">
          <div className="wrap">
            <div className="proof-head" data-reveal>
              <h2 className="section-title">
                Measured on
                <span>the demo.</span>
              </h2>
              <p className="section-lead">
                Not a benchmark of every repository. These are the numbers from the Aurora index
                this page just used.
              </p>
            </div>

            <table className="proof-table" data-reveal>
              <thead>
                <tr>
                  <th scope="col">Measure</th>
                  <th scope="col">Value</th>
                  <th scope="col">What it counts</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Files indexed</td>
                  <td>
                    <span data-count={stats.files}>{stats.files}</span>
                  </td>
                  <td>Text files inside the repository</td>
                </tr>
                <tr>
                  <td>Lines read</td>
                  <td>
                    <span data-count={stats.lines} data-count-format="number">
                      {stats.lines.toLocaleString()}
                    </span>
                  </td>
                  <td>Every line available to retrieval</td>
                </tr>
                <tr>
                  <td>Symbols found</td>
                  <td>
                    <span data-count={stats.symbols}>{stats.symbols}</span>
                  </td>
                  <td>Functions, classes, types and routes</td>
                </tr>
                <tr>
                  <td>Import links</td>
                  <td>
                    <span data-count={stats.links}>{stats.links}</span>
                  </td>
                  <td>Local imports resolved to indexed files</td>
                </tr>
                <tr>
                  <td>Index time</td>
                  <td>
                    <span data-count={stats.indexMs}>{stats.indexMs}</span> ms
                  </td>
                  <td>One process, no database</td>
                </tr>
                <tr>
                  <td>Risk findings</td>
                  <td>
                    <span data-count={stats.risks}>{stats.risks}</span> ·{" "}
                    <span data-count={stats.high}>{stats.high}</span> high
                  </td>
                  <td>Static rules, ranked by severity</td>
                </tr>
                <tr>
                  <td>Citations per answer</td>
                  <td>up to 4</td>
                  <td>Each one names a file and a line range</td>
                </tr>
              </tbody>
            </table>

            <p className="proof-note">
              The workspace reads the same index. Re-indexing the demo is one request.
            </p>
          </div>
        </section>

        <section className="section field-dark" id="faq">
          <div className="wrap faq-grid">
            <h2 className="section-title" data-reveal>
              Questions
            </h2>
            <div className="faq-list" data-reveal>
              <p className="faq-item">
                <strong>Does my code leave this machine?</strong> The demo is bundled. A GitHub
                URL is downloaded over HTTPS into this process and indexed in memory; nothing is
                uploaded. If you set an LLM key, retrieved excerpts go to that provider, and the
                answer says so.
              </p>
              <p className="faq-item">
                <strong>Do I need an API key?</strong> No. The retrieval agent answers from the
                index. A key only changes how the final prose is composed.
              </p>
              <p className="faq-item">
                <strong>What can it read?</strong> JavaScript, TypeScript, Python, Go, Rust,
                Markdown, JSON, CSS, SQL and other text files. Symbol and import extraction is
                deepest for JS/TS and Python.
              </p>
              <p className="faq-item">
                <strong>How are citations produced?</strong> The index splits files into
                overlapping line chunks, ranks them with BM25, then the answer names the best
                chunk’s file and line. Open a citation to read it.
              </p>
              <p className="faq-item">
                <strong>Is this a security review?</strong> No. The risk scan is a small set of
                static rules. It finds patterns; it does not prove a repository is safe.
              </p>
              <p className="faq-item">
                <strong>Can it index a private repository?</strong> Not in this build. It fetches
                public GitHub tarballs. Private support needs a token and a permission model.
              </p>
              <p className="faq-item">
                <strong>How large a repository?</strong> Up to 600 files and about 4.5 MB of text.
                Larger repositories are truncated at the limit.
              </p>
              <p className="faq-item">
                <strong>Why local-first?</strong> The index lives in the app process. There is no
                account, no database server and no telemetry.
              </p>
            </div>
          </div>
        </section>

        <Link className="cta" href="/app?demo=1" aria-label="Open RepoMind and index a repository">
          <span className="cta-note">Paste a repository. Read it in minutes.</span>
          <span className="cta-arrow">
            <ArrowUpRightIcon size={48} />
          </span>
          <span className="cta-word">Index</span>
        </Link>
      </main>

      <footer className="footer">
        <div className="footer-word" aria-hidden="true">
          RepoMind
        </div>
        <div className="wrap">
          <div className="footer-grid">
            <div className="footer-places">
              <Link href="/app?demo=1">Open the workspace</Link>
              <Link href="/app?demo=1&q=What%20are%20the%20riskiest%20files%3F">
                Ask the demo
              </Link>
              <a href="#how">How it works</a>
            </div>
            <div className="footer-cols">
              <div>
                <span>Product</span>
                <Link href="/app?demo=1">Workspace</Link>
                <a href="#features">Capabilities</a>
                <a href="#demo">Live demo</a>
              </div>
              <div>
                <span>The build</span>
                <span>Version 0.1</span>
                <span>Next.js 15 · React 19</span>
                <span>Local-first</span>
              </div>
              <div>
                <span>Notes</span>
                <span>No accounts</span>
                <span>No telemetry</span>
                <span>Aurora demo included</span>
              </div>
            </div>
          </div>
          <div className="footer-legal">
            <span>RepoMind · 2026</span>
            <a href="#top">Back to top</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
