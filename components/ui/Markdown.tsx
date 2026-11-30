"use client";

import type { ReactNode } from "react";

type Props = {
  text: string;
  files?: Set<string>;
  onOpenPath?: (path: string, line?: number) => void;
  className?: string;
};

function splitInline(text: string): ReactNode[] {
  return text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return <code key={index}>{part.slice(1, -1)}</code>;
    }
    return <span key={index}>{part}</span>;
  });
}

function CodeText({
  value,
  files,
  onOpenPath
}: {
  value: string;
  files?: Set<string>;
  onOpenPath?: (path: string, line?: number) => void;
}) {
  const match = value.match(/^([\w./@-]+\.(?:tsx?|jsx?|mjs|cjs|py|go|rs|md|json|css|sql|yml|yaml))(?::(\d+))?$/);
  if (!match || !onOpenPath) return <code>{value}</code>;

  const path = match[1];
  const line = match[2] ? Number(match[2]) : undefined;
  const exists = !files || files.has(path) || [...files].some((entry) => entry.endsWith(path));
  if (!exists) return <code>{value}</code>;

  return (
    <button
      type="button"
      className="inline-path"
      onClick={() => onOpenPath(path, line)}
      title={`Open ${value}`}
    >
      {value}
    </button>
  );
}

function inline(text: string, files?: Set<string>, onOpenPath?: (path: string, line?: number) => void) {
  return text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <CodeText
          key={index}
          value={part.slice(1, -1)}
          files={files}
          onOpenPath={onOpenPath}
        />
      );
    }
    return <span key={index}>{part}</span>;
  });
}

function splitRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function isTableStart(lines: string[], index: number): boolean {
  const line = lines[index]?.trim() ?? "";
  const next = lines[index + 1]?.trim() ?? "";
  return (
    line.startsWith("|") &&
    next.startsWith("|") &&
    /^[\s:|-]+$/.test(next) &&
    next.includes("-")
  );
}

export function Markdown({ text, files, onOpenPath, className }: Props) {
  const lines = text.split(/\r?\n/);
  const blocks: ReactNode[] = [];
  let index = 0;
  let key = 0;

  while (index < lines.length) {
    const line = lines[index];

    if (line.trim() === "") {
      index += 1;
      continue;
    }

    if (line.startsWith("```")) {
      const code: string[] = [];
      index += 1;
      while (index < lines.length && !lines[index].startsWith("```")) {
        code.push(lines[index]);
        index += 1;
      }
      index += 1;
      blocks.push(
        <pre key={key++} className="md-code">
          <code>{code.join("\n")}</code>
        </pre>
      );
      continue;
    }

    if (/^#{1,4}\s/.test(line)) {
      const level = line.match(/^#+/)?.[0].length ?? 1;
      const content = line.replace(/^#{1,4}\s/, "");
      const Tag = (level === 1 ? "h2" : level === 2 ? "h3" : "h4") as "h2" | "h3" | "h4";
      blocks.push(<Tag key={key++}>{inline(content, files, onOpenPath)}</Tag>);
      index += 1;
      continue;
    }

    if (line.startsWith(">")) {
      const quote: string[] = [];
      while (index < lines.length && lines[index].startsWith(">")) {
        quote.push(lines[index].replace(/^>\s?/, ""));
        index += 1;
      }
      blocks.push(
        <blockquote key={key++} className="md-quote">
          <pre>{quote.join("\n")}</pre>
        </blockquote>
      );
      continue;
    }

    if (isTableStart(lines, index)) {
      const header = splitRow(line);
      const rows: string[][] = [];
      index += 2;
      while (index < lines.length && lines[index].trim().startsWith("|")) {
        rows.push(splitRow(lines[index]));
        index += 1;
      }
      blocks.push(
        <div key={key++} className="md-table-wrap">
          <table className="md-table">
            <thead>
              <tr>
                {header.map((cell, cellIndex) => (
                  <th key={cellIndex} scope="col">
                    {inline(cell, files, onOpenPath)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {header.map((_, cellIndex) => (
                    <td key={cellIndex}>{inline(row[cellIndex] ?? "", files, onOpenPath)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    if (/^[-*]\s/.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^[-*]\s/.test(lines[index])) {
        items.push(lines[index].replace(/^[-*]\s/, ""));
        index += 1;
      }
      blocks.push(
        <ul key={key++}>
          {items.map((item, itemIndex) => (
            <li key={itemIndex}>{inline(item, files, onOpenPath)}</li>
          ))}
        </ul>
      );
      continue;
    }

    if (/^\d+\.\s/.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^\d+\.\s/.test(lines[index])) {
        items.push(lines[index].replace(/^\d+\.\s/, ""));
        index += 1;
      }
      blocks.push(
        <ol key={key++}>
          {items.map((item, itemIndex) => (
            <li key={itemIndex}>{inline(item, files, onOpenPath)}</li>
          ))}
        </ol>
      );
      continue;
    }

    const paragraph: string[] = [];
    while (
      index < lines.length &&
      lines[index].trim() !== "" &&
      !lines[index].startsWith("```") &&
      !lines[index].startsWith(">") &&
      !/^#{1,4}\s/.test(lines[index]) &&
      !/^[-*]\s/.test(lines[index]) &&
      !/^\d+\.\s/.test(lines[index])
    ) {
      paragraph.push(lines[index]);
      index += 1;
    }
    blocks.push(<p key={key++}>{inline(paragraph.join(" "), files, onOpenPath)}</p>);
  }

  return <div className={className ? `markdown ${className}` : "markdown"}>{blocks}</div>;
}
