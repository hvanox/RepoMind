"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ChatAnswer, FileMeta, RepoSummary } from "@/lib/types";
import { Markdown } from "@/components/ui/Markdown";
import { GraphMap } from "./GraphMap";
import { IndexDialog } from "./IndexDialog";
import {
  AskIcon,
  CloseIcon,
  CopyIcon,
  DocIcon,
  DownloadIcon,
  FilesIcon,
  LogoMark,
  MapIcon,
  PlusIcon,
  RiskIcon,
  SearchIcon
} from "@/components/ui/Icons";

type Panel = "none" | "map" | "risks" | "doc" | "files" | "file";
type Phase = "loading" | "ready" | "error";

type Msg =
  | { id: number; role: "user"; text: string }
  | {
      id: number;
      role: "agent";
      question: string;
      answer: ChatAnswer | null;
      error?: string;
    };

type FileContent = {
  path: string;
  language: string;
  lines: number;
  content: string;
};

const SUGGESTIONS = [
  "Where is authentication enforced?",
  "How does the Stripe webhook work?",
  "What are the riskiest files?",
  "Walk me through the architecture.",
  "Where is the database queried?",
  "What does src/lib/session.ts do?"
];

const PANEL_TITLES: Record<Exclude<Panel, "none">, string> = {
  map: "Architecture",
  risks: "Risk scan",
  doc: "Onboarding doc",
  files: "Files",
  file: "File"
};

const numberFormat = new Intl.NumberFormat("en-US");

function groupFiles(files: FileMeta[]) {
  const map = new Map<string, FileMeta[]>();
  for (const file of files) {
    const parts = file.path.split("/");
    const key = parts.length === 1 ? "." : parts.slice(0, -1).join("/");
    const list = map.get(key) ?? [];
    list.push(file);
    map.set(key, list);
  }

  return [...map.entries()]
    .map(([dir, entries]) => ({
      dir,
      files: [...entries].sort((left, right) => left.path.localeCompare(right.path))
    }))
    .sort((left, right) => {
      if (left.dir === ".") return -1;
      if (right.dir === ".") return 1;
      return left.dir.localeCompare(right.dir);
    });
}

export function Workspace() {
  const searchParams = useSearchParams();

  const [phase, setPhase] = useState<Phase>("loading");
  const [repo, setRepo] = useState<RepoSummary | null>(null);
  const [repoId, setRepoId] = useState("");
  const [error, setError] = useState("");

  const [panel, setPanel] = useState<Panel>("none");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [asking, setAsking] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);

  const [activeFile, setActiveFile] = useState<{ path: string; line?: number } | null>(null);
  const [fileData, setFileData] = useState<Record<string, FileContent>>({});
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  const [doc, setDoc] = useState<string | null>(null);
  const [docBusy, setDocBusy] = useState(false);
  const [docError, setDocError] = useState("");
  const [copied, setCopied] = useState(false);

  const idCounter = useRef(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const codeRef = useRef<HTMLDivElement>(null);
  const fileCache = useRef<Map<string, FileContent>>(new Map());

  const applyRepo = useCallback((id: string, summary: RepoSummary) => {
    fileCache.current = new Map();
    setRepoId(id);
    setRepo(summary);
    setPhase("ready");
    setError("");
    setMessages([]);
    setDraft("");
    setAsking(false);
    setPanel("none");
    setActiveFile(null);
    setFileData({});
    setQuery("");
    setDoc(null);
    setDocError("");
    setDocBusy(false);
  }, []);

  const ask = useCallback(
    async (question: string, id?: string) => {
      const repoKey = id ?? repoId;
      const trimmed = question.trim();
      if (!repoKey || asking || trimmed.length < 3) return;

      setAsking(true);
      const userMessage: Msg = { id: ++idCounter.current, role: "user", text: trimmed };
      const agentId = ++idCounter.current;
      setMessages((current) => [
        ...current,
        userMessage,
        { id: agentId, role: "agent", question: trimmed, answer: null }
      ]);

      try {
        const response = await fetch(`/api/repos/${repoKey}/chat`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ question: trimmed })
        });
        const data = (await response.json()) as ChatAnswer & { error?: string };
        if (!response.ok) throw new Error(data.error ?? "The agent could not answer that.");
        setMessages((current) =>
          current.map((message) =>
            message.id === agentId && message.role === "agent"
              ? { ...message, answer: data }
              : message
          )
        );
      } catch (caught) {
        const message = caught instanceof Error ? caught.message : "The agent could not answer.";
        setMessages((current) =>
          current.map((entry) =>
            entry.id === agentId && entry.role === "agent"
              ? { ...entry, error: message }
              : entry
          )
        );
      } finally {
        setAsking(false);
      }
    },
    [repoId, asking]
  );

  const openFile = useCallback(
    async (path: string, line?: number, id?: string) => {
      const repoKey = id ?? repoId;
      setActiveFile({ path, line });
      setPanel("file");
      if (!repoKey) return;

      const cached = fileCache.current.get(path);
      if (cached) {
        setFileData((current) => (current[path] ? current : { ...current, [path]: cached }));
        return;
      }

      try {
        const response = await fetch(
          `/api/repos/${repoKey}/file?path=${encodeURIComponent(path)}`
        );
        if (!response.ok) return;
        const data = (await response.json()) as FileContent;
        fileCache.current.set(path, data);
        setFileData((current) => ({ ...current, [path]: data }));
      } catch {
        // The file panel keeps its empty state when a read fails.
      }
    },
    [repoId]
  );

  const generateDoc = useCallback(
    async (id?: string) => {
      const repoKey = id ?? repoId;
      if (!repoKey) return;
      setDocBusy(true);
      setDocError("");
      try {
        const response = await fetch(`/api/repos/${repoKey}/onboarding`, { method: "POST" });
        const data = (await response.json()) as { markdown?: string; error?: string };
        if (!response.ok || !data.markdown) {
          throw new Error(data.error ?? "The document could not be generated.");
        }
        setDoc(data.markdown);
      } catch (caught) {
        setDocError(
          caught instanceof Error ? caught.message : "The document could not be generated."
        );
      } finally {
        setDocBusy(false);
      }
    },
    [repoId]
  );

  useEffect(() => {
    let cancelled = false;

    async function boot() {
      const demoParam = searchParams.get("demo") === "1";
      const urlParam = searchParams.get("url");
      const body = demoParam || !urlParam ? { demo: true } : { url: urlParam };

      try {
        const response = await fetch("/api/repos", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body)
        });
        const data = (await response.json()) as {
          id?: string;
          summary?: RepoSummary;
          error?: string;
        };
        if (!response.ok || !data.id || !data.summary) {
          throw new Error(data.error ?? "The repository could not be indexed.");
        }
        if (cancelled) return;

        applyRepo(data.id, data.summary);

        const panelParam = searchParams.get("panel");
        const fileParam = searchParams.get("file");
        const lineParam = searchParams.get("line");
        const question = searchParams.get("q");

        if (panelParam === "map" || panelParam === "risks" || panelParam === "doc") {
          setPanel(panelParam);
        }
        if (fileParam) {
          void openFile(fileParam, lineParam ? Number(lineParam) : undefined, data.id);
        }
        if (question) {
          void ask(question, data.id);
        }
      } catch (caught) {
        if (cancelled) return;
        setError(
          caught instanceof Error ? caught.message : "The repository could not be indexed."
        );
        setPhase("error");
      }
    }

    void boot();
    return () => {
      cancelled = true;
    };
    // The URL is read once on mount; later repositories come from the dialog.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;

    const messages = element.querySelectorAll<HTMLElement>(".msg");
    const last = messages[messages.length - 1];
    if (!last) return;

    const target = last.querySelector(".agent-card")
      ? ((last.previousElementSibling as HTMLElement | null) ?? last)
      : last;

    const containerTop = element.getBoundingClientRect().top;
    const targetTop = target.getBoundingClientRect().top;
    element.scrollTop = Math.max(0, element.scrollTop + targetTop - containerTop - 10);
  }, [messages]);

  useEffect(() => {
    if (panel !== "doc" || doc !== null || docBusy || docError) return;
    void generateDoc();
  }, [panel, doc, docBusy, docError, generateDoc]);

  useEffect(() => {
    if (panel !== "file" || !activeFile?.line) return;
    const container = codeRef.current;
    const hit = container?.querySelector<HTMLElement>(".code-line.hit");
    if (hit) hit.scrollIntoView({ block: "center", inline: "nearest" });
  }, [panel, activeFile, fileData]);

  const groups = useMemo(() => groupFiles(repo?.files ?? []), [repo]);

  const fileSet = useMemo(
    () => new Set((repo?.files ?? []).map((file) => file.path)),
    [repo]
  );

  const filteredFiles = useMemo(() => {
    if (!repo) return [];
    const needle = query.trim().toLowerCase();
    if (!needle) return [];
    return repo.files.filter((file) => file.path.toLowerCase().includes(needle));
  }, [repo, query]);

  if (phase !== "ready" || !repo) {
    return (
      <div className="workspace">
        <aside className="rail">
          <Link className="rail-logo" href="/" aria-label="RepoMind home">
            <LogoMark size={21} />
          </Link>
        </aside>
        <header className="topbar">
          <div className="topbar-repo">
            <h1>RepoMind</h1>
          </div>
        </header>
        <div className="workspace-body boot-body">
          {phase === "error" ? (
            <div className="boot-card">
              <h2>That repository did not load.</h2>
              <p>{error}</p>
              <div className="boot-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => window.location.reload()}
                >
                  Try again
                </button>
                <Link className="btn btn-ghost" href="/app?demo=1">
                  Open the Aurora demo
                </Link>
              </div>
            </div>
          ) : (
            <div className="boot-card">
              <h2>Reading the repository…</h2>
              <p>Files, symbols, imports and line chunks are built in this process.</p>
              <div className="boot-bar">
                <span />
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  const summary = repo;
  const stats = summary.stats;
  const highRisks = summary.risks.filter((risk) => risk.severity === "high").length;
  const mediumRisks = summary.risks.filter((risk) => risk.severity === "medium").length;
  const flaggedNodes = summary.graph.nodes.filter((node) => node.risks > 0).length;
  const activeContent = activeFile ? fileData[activeFile.path] : undefined;

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = draft.trim();
    if (question.length < 3) return;
    setDraft("");
    void ask(question);
  }

  async function copyDoc() {
    if (!doc) return;
    try {
      await navigator.clipboard.writeText(doc);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  function downloadDoc() {
    if (!doc) return;
    const blob = new Blob([doc], { type: "text/markdown;charset=utf-8" });
    const href = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = href;
    anchor.download = `${summary.name}-onboarding.md`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(href);
  }

  function toggleDir(dir: string) {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(dir)) next.delete(dir);
      else next.add(dir);
      return next;
    });
  }

  const panelSub =
    panel === "map"
      ? `${summary.graph.nodes.length} nodes`
      : panel === "risks"
        ? `${summary.risks.length} findings`
        : panel === "doc"
          ? "markdown"
          : panel === "file" && activeFile
            ? activeContent?.language ?? ""
            : "";

  return (
    <div className="workspace">
      <aside className="rail">
        <Link className="rail-logo" href="/" aria-label="RepoMind home">
          <LogoMark size={21} />
        </Link>
        <nav className="rail-nav" aria-label="Workspace">
          <button
            type="button"
            className={`rail-btn${panel === "none" ? " is-active" : ""}`}
            onClick={() => setPanel("none")}
            title="Ask"
          >
            <AskIcon size={19} />
            <span className="rail-label">Ask</span>
          </button>
          <button
            type="button"
            className={`rail-btn${panel === "map" ? " is-active" : ""}`}
            onClick={() => setPanel("map")}
            title="Architecture map"
          >
            <MapIcon size={19} />
            <span className="rail-label">Map</span>
          </button>
          <button
            type="button"
            className={`rail-btn${panel === "risks" ? " is-active" : ""}`}
            onClick={() => setPanel("risks")}
            title="Risk scan"
          >
            <RiskIcon size={19} />
            <span className="rail-label">Risks</span>
          </button>
          <button
            type="button"
            className={`rail-btn${panel === "doc" ? " is-active" : ""}`}
            onClick={() => setPanel("doc")}
            title="Onboarding document"
          >
            <DocIcon size={19} />
            <span className="rail-label">Doc</span>
          </button>
          <button
            type="button"
            className={`rail-btn${panel === "files" || panel === "file" ? " is-active" : ""}`}
            onClick={() => setPanel("files")}
            title="Files"
          >
            <FilesIcon size={19} />
            <span className="rail-label">Files</span>
          </button>
        </nav>
        <div className="rail-spacer" />
        <div className="rail-foot">
          <button
            type="button"
            className="rail-btn"
            onClick={() => setDialogOpen(true)}
            title="Index another repository"
            aria-label="Index another repository"
          >
            <PlusIcon size={18} />
          </button>
        </div>
      </aside>

      <header className="topbar">
        <div className="topbar-repo">
          <h1 title={`${summary.owner}/${summary.name}`}>
            <span className="topbar-owner">{summary.owner}/</span>
            {summary.name}
          </h1>
        </div>
        <div className="topbar-meta">
          <span>{stats.files} files</span>
          <i className="dot" />
          <span>{numberFormat.format(stats.lines)} lines</span>
          <i className="dot" />
          <span>
            {stats.risks} findings · {stats.highRisks} high
          </span>
        </div>
        <div className="topbar-actions">
          <Link className="btn btn-ghost" href="/">
            Home
          </Link>
          <button type="button" className="btn btn-primary" onClick={() => setDialogOpen(true)}>
            <PlusIcon size={14} />
            New repo
          </button>
        </div>
      </header>

      <div className="workspace-body">
        <aside className="explorer" aria-label="Repository files">
          <div className="explorer-head">
            <div className="explorer-search">
              <SearchIcon size={13} />
              <label className="sr-only" htmlFor="file-filter">
                Filter files
              </label>
              <input
                id="file-filter"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Filter files"
                autoComplete="off"
                spellCheck={false}
              />
            </div>
          </div>
          <div className="explorer-tree">
            {query.trim() ? (
              filteredFiles.map((file) => (
                <button
                  key={file.path}
                  type="button"
                  className={`tree-file${
                    activeFile?.path === file.path && panel === "file" ? " is-active" : ""
                  }`}
                  onClick={() => void openFile(file.path)}
                  title={file.path}
                >
                  <span className="name">{file.path}</span>
                  {file.riskCount > 0 && <span className="tree-risk" />}
                  <span className="tree-lines">{file.lines}</span>
                </button>
              ))
            ) : (
              groups.map((group) => (
                <div key={group.dir}>
                  <button
                    type="button"
                    className="tree-dir"
                    onClick={() => toggleDir(group.dir)}
                    aria-expanded={!collapsed.has(group.dir)}
                  >
                    <span className="chev">{collapsed.has(group.dir) ? "▸" : "▾"}</span>
                    <span className="dir-name">
                      {group.dir === "." ? "root" : group.dir}
                    </span>
                  </button>
                  {!collapsed.has(group.dir) &&
                    group.files.map((file) => (
                      <button
                        key={file.path}
                        type="button"
                        className={`tree-file${
                          activeFile?.path === file.path && panel === "file" ? " is-active" : ""
                        }`}
                        onClick={() => void openFile(file.path)}
                        title={file.path}
                      >
                        <span className="name">{file.path.split("/").pop()}</span>
                        {file.riskCount > 0 && <span className="tree-risk" />}
                        <span className="tree-lines">{file.lines}</span>
                      </button>
                    ))}
                </div>
              ))
            )}
          </div>
        </aside>

        <div className={`main${panel !== "none" ? " has-panel" : ""}`}>
          <section className="chat" aria-label="Ask the repository">
            <div className="chat-head">
              <div>
                <h2>Ask {summary.name}</h2>
                <p className="chat-sub">
                  <b>{stats.files} files</b> · {stats.risks} findings, {stats.highRisks} high ·
                  indexed in {stats.indexMs} ms
                </p>
              </div>
              <div className="chat-head-meta">
                <span>retrieval</span>
                <i className="dot" />
                <span>local</span>
              </div>
            </div>

            <div className="chat-scroll" ref={scrollRef}>
              <div className="chat-inner">
                {messages.length === 0 ? (
                  <div className="chat-empty">
                    <h3>What does this codebase do, and where is the thing I need?</h3>
                    <p>
                      Ask about a flow, a file or a risk. Every answer names the file and the line
                      range it came from.
                    </p>
                    <div className="suggestions">
                      {SUGGESTIONS.map((suggestion) => (
                        <button
                          key={suggestion}
                          type="button"
                          className="suggestion"
                          onClick={() => void ask(suggestion)}
                        >
                          <AskIcon size={14} />
                          {suggestion}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  messages.map((message) =>
                    message.role === "user" ? (
                      <div className="msg" key={message.id}>
                        <span className="msg-label you">You</span>
                        <div className="msg-user">{message.text}</div>
                      </div>
                    ) : (
                      <div className="msg" key={message.id}>
                        <span className="msg-label">RepoMind</span>
                        <div className="agent-card">
                          {message.answer ? (
                            <>
                              <div className="agent-steps">
                                {message.answer.steps.map((step, index) => (
                                  <div
                                    key={`${step.label}-${index}`}
                                    className="agent-step"
                                    style={{ animationDelay: `${index * 80}ms` }}
                                  >
                                    <span className="agent-step-label">{step.label}</span>
                                    <span className="agent-step-detail">{step.detail}</span>
                                    <span className="agent-step-ms">{step.ms} ms</span>
                                  </div>
                                ))}
                              </div>

                              <Markdown
                                text={message.answer.answer}
                                files={fileSet}
                                onOpenPath={(path, line) => void openFile(path, line)}
                                className="agent-answer"
                              />

                              {message.answer.citations.length > 0 && (
                                <div className="citations">
                                  {message.answer.citations.map((citation) => (
                                    <button
                                      key={`${citation.path}:${citation.start}`}
                                      type="button"
                                      className="citation"
                                      onClick={() =>
                                        void openFile(citation.path, citation.start)
                                      }
                                      title={`Open ${citation.path}:${citation.start}`}
                                    >
                                      {citation.label}
                                    </button>
                                  ))}
                                </div>
                              )}

                              <div className="agent-foot">
                                <span className="confidence">
                                  {message.answer.confidence} confidence
                                </span>
                                <span>
                                  {message.answer.engine === "llm"
                                    ? "model-composed"
                                    : "retrieval agent"}{" "}
                                  ·{" "}
                                  {message.answer.steps.reduce((total, step) => total + step.ms, 0)}{" "}
                                  ms
                                </span>
                              </div>
                            </>
                          ) : message.error ? (
                            <div>
                              <p className="panel-empty">{message.error}</p>
                              <button
                                type="button"
                                className="btn btn-ghost"
                                style={{ marginTop: 10 }}
                                onClick={() => void ask(message.question)}
                              >
                                Retry
                              </button>
                            </div>
                          ) : (
                            <div className="thinking">
                              <span className="thinking-line" />
                              Searching the index
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  )
                )}
              </div>
            </div>

            <form className="composer" onSubmit={submit}>
              <div className="composer-inner">
                <label className="sr-only" htmlFor="composer-input">
                  Ask the repository
                </label>
                <input
                  id="composer-input"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder={`Ask ${summary.name} anything — auth, billing, risks…`}
                  autoComplete="off"
                  disabled={asking}
                />
                <button type="submit" disabled={asking || draft.trim().length < 3}>
                  Ask
                </button>
              </div>
              <div className="composer-hint">
                <span>Answers cite files and line ranges</span>
                <span>Enter to send</span>
              </div>
            </form>
          </section>

          {panel !== "none" && (
            <aside className="panel" aria-label={PANEL_TITLES[panel]}>
              <div className="panel-head">
                <div>
                  <span className="panel-title">{PANEL_TITLES[panel]}</span>
                  {panelSub && <span className="panel-sub">{panelSub}</span>}
                </div>
                <button
                  type="button"
                  className="btn btn-icon btn-ghost panel-close"
                  onClick={() => setPanel("none")}
                  aria-label="Close panel"
                >
                  <CloseIcon size={15} />
                </button>
              </div>

              <div className="panel-body">
                {panel === "map" && (
                  <>
                    <div className="graph-stats">
                      <span>
                        <b>{summary.graph.nodes.length}</b> files
                      </span>
                      <span>
                        <b>{summary.graph.edges.length}</b> links
                      </span>
                      <span>
                        <b>{flaggedNodes}</b> flagged
                      </span>
                    </div>
                    <GraphMap
                      nodes={summary.graph.nodes}
                      edges={summary.graph.edges}
                      activePath={activeFile?.path}
                      onOpen={(path) => void openFile(path)}
                    />
                    <span className="panel-label">Most connected</span>
                    <div className="graph-top">
                      {[...summary.graph.nodes]
                        .sort((left, right) => right.degree - left.degree)
                        .slice(0, 4)
                        .map((node) => (
                          <button
                            key={node.id}
                            type="button"
                            className="graph-top-item"
                            onClick={() => void openFile(node.id)}
                          >
                            <span className="graph-top-path">{node.id}</span>
                            <span className="graph-top-degree">{node.degree}</span>
                          </button>
                        ))}
                    </div>
                    <p className="panel-empty" style={{ marginTop: 12 }}>
                      Edges are local imports resolved to indexed files. Click a node to read the
                      file behind it.
                    </p>
                  </>
                )}

                {panel === "risks" && (
                  <>
                    <div className="risk-summary">
                      <div className="risk-stat">
                        <span>Total</span>
                        <strong>{summary.risks.length}</strong>
                      </div>
                      <div className="risk-stat high">
                        <span>High</span>
                        <strong>{highRisks}</strong>
                      </div>
                      <div className="risk-stat medium">
                        <span>Medium</span>
                        <strong>{mediumRisks}</strong>
                      </div>
                    </div>

                    <div className="risk-list">
                      {summary.risks.map((risk) => (
                        <button
                          key={risk.id}
                          type="button"
                          className="risk-item"
                          onClick={() => void openFile(risk.path, risk.line)}
                        >
                          <span className={`risk-sev ${risk.severity}`}>{risk.severity}</span>
                          <span className="risk-title">{risk.title}</span>
                          <span className="risk-path">
                            {risk.path}:{risk.line}
                          </span>
                          <span className="risk-snippet">{risk.snippet}</span>
                        </button>
                      ))}
                    </div>

                    <p className="panel-empty" style={{ marginTop: 14 }}>
                      Rule-based findings, ranked by severity. This is not a security review.
                    </p>
                  </>
                )}

                {panel === "doc" && (
                  <>
                    <div className="doc-actions">
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => void copyDoc()}
                        disabled={!doc}
                      >
                        <CopyIcon size={13} />
                        {copied ? "Copied" : "Copy"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={downloadDoc}
                        disabled={!doc}
                      >
                        <DownloadIcon size={13} />
                        .md
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => void generateDoc()}
                        disabled={docBusy}
                      >
                        {docBusy ? "Writing…" : "Regenerate"}
                      </button>
                    </div>

                    <div className="doc-body">
                      {docError ? (
                        <div>
                          <p className="panel-empty">{docError}</p>
                          <button
                            type="button"
                            className="btn btn-ghost"
                            style={{ marginTop: 10 }}
                            onClick={() => void generateDoc()}
                          >
                            Try again
                          </button>
                        </div>
                      ) : doc ? (
                        <Markdown
                          text={doc}
                          files={fileSet}
                          onOpenPath={(path, line) => void openFile(path, line)}
                        />
                      ) : (
                        <p className="panel-empty">Writing from the index…</p>
                      )}
                    </div>
                  </>
                )}

                {panel === "files" && (
                  <div>
                    {[...summary.files]
                      .sort((left, right) => left.path.localeCompare(right.path))
                      .map((file) => (
                        <button
                          key={file.path}
                          type="button"
                          className="tree-file"
                          style={{ paddingLeft: 8 }}
                          onClick={() => void openFile(file.path)}
                          title={file.path}
                        >
                          <span className="name">{file.path}</span>
                          {file.riskCount > 0 && <span className="tree-risk" />}
                          <span className="tree-lines">{file.lines}</span>
                        </button>
                      ))}
                  </div>
                )}

                {panel === "file" && activeFile && (
                  <>
                    <div className="file-head">
                      <span className="file-path" title={activeFile.path}>
                        {activeFile.path}
                      </span>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => setPanel("files")}
                      >
                        All files
                      </button>
                    </div>
                    <div className="file-meta">
                      {activeContent && <span>{activeContent.language}</span>}
                      {activeContent && <span>{activeContent.lines} lines</span>}
                      {activeFile.line && <span>line {activeFile.line}</span>}
                      {fileSet.has(activeFile.path) && (
                        <span>
                          {summary.files.find((file) => file.path === activeFile.path)?.riskCount ??
                            0}{" "}
                          findings
                        </span>
                      )}
                    </div>

                    <div className="code" ref={codeRef}>
                      {activeContent ? (
                        activeContent.content.split(/\r?\n/).map((text, index) => {
                          const lineNumber = index + 1;
                          const hit =
                            activeFile.line !== undefined &&
                            lineNumber >= activeFile.line &&
                            lineNumber <= activeFile.line + 3;
                          return (
                            <div
                              key={lineNumber}
                              className={`code-line${hit ? " hit" : ""}`}
                            >
                              <span className="code-num">{lineNumber}</span>
                              <span className="code-text">{text || " "}</span>
                            </div>
                          );
                        })
                      ) : (
                        <div className="code-empty">Reading the file…</div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </aside>
          )}
        </div>
      </div>

      <IndexDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onIndexed={(id, nextSummary) => applyRepo(id, nextSummary)}
      />
    </div>
  );
}
