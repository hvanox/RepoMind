"use client";

import { useEffect, useRef, useState } from "react";
import type { RepoSummary } from "@/lib/types";
import { CloseIcon, GithubIcon } from "@/components/ui/Icons";

const STAGES = [
  "Fetching the tarball",
  "Reading text files",
  "Resolving local imports",
  "Scanning risky patterns",
  "Chunking for retrieval"
];

export function IndexDialog({
  open,
  onClose,
  onIndexed
}: {
  open: boolean;
  onClose: () => void;
  onIndexed: (id: string, summary: RepoSummary) => void;
}) {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState(0);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      const timer = setTimeout(() => inputRef.current?.focus(), 40);
      return () => clearTimeout(timer);
    }
    setBusy(false);
    setStage(0);
    setError("");
    return undefined;
  }, [open]);

  useEffect(() => {
    if (!busy) return undefined;
    const timer = setInterval(() => {
      setStage((current) => (current < STAGES.length - 1 ? current + 1 : current));
    }, 520);
    return () => clearInterval(timer);
  }, [busy]);

  useEffect(() => {
    if (!open) return undefined;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy, onClose]);

  async function index(target: string) {
    if (busy) return;
    setBusy(true);
    setStage(0);
    setError("");

    try {
      const response = await fetch("/api/repos", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(target === "demo" ? { demo: true } : { url: target })
      });
      const data = (await response.json()) as {
        id?: string;
        summary?: RepoSummary;
        error?: string;
      };
      if (!response.ok || !data.id || !data.summary) {
        throw new Error(data.error ?? "The repository could not be indexed.");
      }
      setStage(STAGES.length);
      await new Promise((resolve) => setTimeout(resolve, 420));
      onIndexed(data.id, data.summary);
      setUrl("");
      setBusy(false);
      onClose();
    } catch (caught) {
      setBusy(false);
      setStage(0);
      setError(caught instanceof Error ? caught.message : "The repository could not be indexed.");
    }
  }

  if (!open) return null;

  return (
    <div
      className="overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="index-title">
        <div className="dialog-head">
          <div>
            <h2 id="index-title">Index a repository</h2>
            <p>
              A public GitHub URL is downloaded over HTTPS and indexed in this process. Nothing is
              uploaded.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-icon btn-ghost"
            onClick={onClose}
            disabled={busy}
            aria-label="Close"
          >
            <CloseIcon size={15} />
          </button>
        </div>

        <form
          className="dialog-form"
          onSubmit={(event) => {
            event.preventDefault();
            void index(url.trim());
          }}
        >
          <label className="sr-only" htmlFor="index-url">
            GitHub repository URL
          </label>
          <input
            ref={inputRef}
            id="index-url"
            className="dialog-input"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://github.com/owner/repo"
            autoComplete="off"
            spellCheck={false}
            disabled={busy}
          />

          {error && <div className="dialog-error">{error}</div>}

          {busy && (
            <>
              <div className="index-stages">
                {STAGES.map((label, index) => (
                  <div
                    key={label}
                    className={`index-stage${index < stage ? " done" : ""}`}
                  >
                    <span className="tick" />
                    {label}
                  </div>
                ))}
              </div>
              <div className="index-bar">
                <span style={{ width: `${Math.min(100, (stage / STAGES.length) * 100)}%` }} />
              </div>
            </>
          )}

          {!busy && (
            <div className="dialog-actions">
              <button type="submit" className="btn btn-primary" disabled={url.trim().length < 3}>
                <GithubIcon size={14} />
                Index repository
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => void index("demo")}>
                Use Aurora demo
              </button>
            </div>
          )}
        </form>

        {!busy && (
          <div className="dialog-demo">
            <span>600 files max · public repositories · no account</span>
            <span>demo indexes in under a second</span>
          </div>
        )}
      </div>
    </div>
  );
}
