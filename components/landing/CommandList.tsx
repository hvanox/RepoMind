"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { DemoStats } from "./Landing";
import { ArrowUpRightIcon, SearchIcon } from "@/components/ui/Icons";

type Capability = {
  name: string;
  description: string;
  metric: string;
  href: string;
};

function capabilities(stats: DemoStats): Capability[] {
  return [
    {
      name: "Ask with citations",
      description:
        "Every answer names the file and line range it came from. Open the citation and read the evidence.",
      metric: "4",
      href: "/app?demo=1&q=Where%20is%20authentication%20enforced%3F"
    },
    {
      name: "Map the architecture",
      description:
        "A resolved import graph shows which files carry the system, which are leaves, and where the risky code sits.",
      metric: String(stats.links),
      href: "/app?demo=1&panel=map"
    },
    {
      name: "Generate onboarding",
      description:
        "One document with the stack, the directory map, the key flows, a reading order and the findings to fix first.",
      metric: "1",
      href: "/app?demo=1&panel=doc"
    },
    {
      name: "Scan risky code",
      description:
        "Static rules find committed keys, eval, SQL concatenation, unsanitized HTML and unfinished session checks.",
      metric: String(stats.risks),
      href: "/app?demo=1&panel=risks"
    },
    {
      name: "Trace a request",
      description:
        "Follow checkout from the route handler to Stripe, the webhook and the subscription write in the database.",
      metric: "3",
      href: "/app?demo=1&q=How%20does%20the%20Stripe%20webhook%20work%3F"
    },
    {
      name: "Read any file",
      description:
        "The explorer keeps every indexed file one click away, with line numbers and the exact range behind each citation.",
      metric: String(stats.files),
      href: "/app?demo=1&panel=files"
    }
  ];
}

export function CommandList({ stats }: { stats: DemoStats }) {
  const items = useMemo(() => capabilities(stats), [stats]);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const filtered = items.filter((item) =>
    `${item.name} ${item.description}`.toLowerCase().includes(query.trim().toLowerCase())
  );

  function move(direction: 1 | -1) {
    if (filtered.length === 0) return;
    setActive((current) => (current + direction + filtered.length) % filtered.length);
  }

  return (
    <section className="section field-paper" id="features">
      <div className="features-inner">
        <div className="features-head" data-reveal>
          <h2 className="section-title">What it does</h2>
          <span className="features-count">
            {items.length} capabilities · {stats.files} files indexed
          </span>
        </div>

        <label className="sr-only" htmlFor="capability-filter">
          Filter capabilities
        </label>
        <input
          id="capability-filter"
          className="feature-search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              move(1);
            }
            if (event.key === "ArrowUp") {
              event.preventDefault();
              move(-1);
            }
          }}
          placeholder="Filter capabilities"
          autoComplete="off"
          spellCheck={false}
        />

        <div className="feature-list" role="list">
          {filtered.map((item, index) => (
            <Link
              key={item.name}
              href={item.href}
              className={`feature-row${index === active ? " is-active" : ""}`}
              role="listitem"
              onMouseEnter={() => setActive(index)}
              onFocus={() => setActive(index)}
            >
              <span className="feature-main">
                <span className="feature-name">{item.name}</span>
                <span className="feature-desc">{item.description}</span>
              </span>
              <span className="feature-meta" aria-hidden="true">
                {item.metric}
              </span>
            </Link>
          ))}
          {filtered.length === 0 && (
            <p className="feature-empty">
              Nothing matches “{query}”. Try “risk”, “map” or “document”.
            </p>
          )}
        </div>

        <Link className="features-cta" href="/app?demo=1">
          Open the workspace
          <ArrowUpRightIcon size={17} />
        </Link>
      </div>
    </section>
  );
}

export function CommandListHint() {
  return (
    <p className="features-count">
      <SearchIcon size={12} /> Type to filter
    </p>
  );
}
