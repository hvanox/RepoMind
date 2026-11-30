"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { ChatAnswer } from "@/lib/types";
import { Markdown } from "@/components/ui/Markdown";
import { ArrowUpRightIcon } from "@/components/ui/Icons";

const QUESTIONS = [
  "Where is authentication enforced?",
  "How does the Stripe webhook work?",
  "What are the riskiest files?"
];

const DEFAULT_QUESTION = QUESTIONS[0];

export function LiveDemo() {
  const [data, setData] = useState<ChatAnswer | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [question, setQuestion] = useState(DEFAULT_QUESTION);
  const [draft, setDraft] = useState("");
  const sectionRef = useRef<HTMLDivElement>(null);
  const booted = useRef(false);

  async function run(nextQuestion: string) {
    const trimmed = nextQuestion.trim();
    if (!trimmed || loading) return;

    setQuestion(trimmed);
    setLoading(true);
    setError("");
    setData(null);

    try {
      const repoResponse = await fetch("/api/repos", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ demo: true })
      });
      if (!repoResponse.ok) throw new Error("The demo index is not available.");
      const repo = (await repoResponse.json()) as { id: string };

      const chatResponse = await fetch(`/api/repos/${repo.id}/chat`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: trimmed })
      });
      if (!chatResponse.ok) throw new Error("The agent could not answer that question.");
      setData((await chatResponse.json()) as ChatAnswer);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const element = sectionRef.current;
    if (!element) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting) && !booted.current) {
          booted.current = true;
          void run(DEFAULT_QUESTION);
          observer.disconnect();
        }
      },
      { threshold: 0.3 }
    );

    observer.observe(element);
    return () => observer.disconnect();
    // The first question is intentionally run once when the panel enters view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section className="section field-dark" id="demo">
      <div className="wrap live-grid" ref={sectionRef}>
        <div className="live-copy" data-reveal>
          <h2 className="section-title">Ask the demo repo.</h2>
          <p className="section-lead">
            Aurora is a small billing dashboard with real mistakes in it. This panel is the
            actual agent: it searches the index, opens the evidence and cites the line.
          </p>

          <div className="live-questions">
            {QUESTIONS.map((item) => (
              <button
                key={item}
                type="button"
                className="live-question"
                aria-pressed={question === item && !loading}
                onClick={() => void run(item)}
              >
                {item}
              </button>
            ))}
          </div>

          <p className="live-note">
            No API key. The answer is extracted from {`the bundled index`} on this machine.
          </p>
        </div>

        <div data-reveal style={{ transitionDelay: "90ms" }}>
          <div className="demo-panel" data-ui>
            <div className="demo-panel-head">
              <span>
                <strong>repomind/aurora</strong> · demo index
              </span>
              <span>{loading ? "reading" : data ? "answered" : "ready"}</span>
            </div>

            <div className="demo-panel-body">
              {loading && (
                <div className="demo-loading" aria-label="Searching the repository">
                  <div className="demo-loading-line" />
                  <div className="demo-loading-line" />
                  <div className="demo-loading-line" />
                  <div className="demo-loading-line" />
                </div>
              )}

              {error && !loading && (
                <div>
                  <p className="panel-empty">{error}</p>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ marginTop: 12 }}
                    onClick={() => void run(question)}
                  >
                    Try again
                  </button>
                </div>
              )}

              {data && !loading && (
                <>
                  <div className="agent-steps">
                    {data.steps.map((step, index) => (
                      <div
                        key={step.label}
                        className="agent-step"
                        style={{ animationDelay: `${index * 90}ms` }}
                      >
                        <span className="agent-step-label">{step.label}</span>
                        <span className="agent-step-detail">{step.detail}</span>
                        <span className="agent-step-ms">{step.ms} ms</span>
                      </div>
                    ))}
                  </div>

                  <Markdown text={data.answer} className="agent-answer" />

                  {data.citations.length > 0 && (
                    <div className="citations">
                      {data.citations.map((citation) => (
                        <Link
                          key={`${citation.path}:${citation.start}`}
                          className="citation"
                          href={{
                            pathname: "/app",
                            query: {
                              demo: "1",
                              file: citation.path,
                              line: citation.start
                            }
                          }}
                        >
                          {citation.label}
                          <ArrowUpRightIcon size={11} />
                        </Link>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="demo-panel-foot">
              {data
                ? `${data.engine === "llm" ? "model-composed" : "retrieval agent"} · confidence ${data.confidence} · ${data.citations.length} citations`
                : "The panel runs when it enters the viewport."}
            </div>
          </div>

          <form
            className="composer-inner"
            style={{ marginTop: 8 }}
            onSubmit={(event) => {
              event.preventDefault();
              const next = draft.trim();
              if (!next) return;
              setDraft("");
              void run(next);
            }}
          >
            <label className="sr-only" htmlFor="demo-question">
              Ask the demo repository
            </label>
            <input
              id="demo-question"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Ask about Aurora, or open the workspace"
              autoComplete="off"
            />
            <button type="submit" disabled={loading || draft.trim().length < 3}>
              Ask
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
