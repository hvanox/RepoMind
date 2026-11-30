import type { IndexedFile, Risk, RiskSeverity } from "./types";

type Rule = {
  id: string;
  title: string;
  detail: string;
  severity: RiskSeverity;
  test: (line: string, file: IndexedFile) => boolean;
  unless?: (line: string) => boolean;
};

const RULES: Rule[] = [
  {
    id: "hardcoded-secret",
    title: "Hardcoded credential",
    detail:
      "A live-looking key is committed in the source. Move it to an environment variable and rotate the key.",
    severity: "high",
    test: (line) =>
      /\b(sk_live_[A-Za-z0-9]{8,}|sk_test_[A-Za-z0-9]{8,}|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/.test(
        line
      ) ||
      /\b(api[_-]?key|secret|token|password)\s*[:=]\s*["'][^"']{12,}["']/i.test(line),
    unless: (line) => /process\.env|import\.meta\.env/.test(line)
  },
  {
    id: "eval",
    title: "Dynamic code execution",
    detail:
      "eval or new Function runs a string as code. Replace it with a parsed rule format or an allow-listed function map.",
    severity: "high",
    test: (line) => /\beval\s*\(|new\s+Function\s*\(/.test(line)
  },
  {
    id: "sql-concat",
    title: "SQL built by concatenation",
    detail:
      "User input is concatenated into a query. Use a parameterized query so the driver escapes it.",
    severity: "high",
    test: (line) =>
      /["'`]\s*(select|insert|update|delete)\b[^"'`]*["'`]\s*\+/i.test(line) ||
      /\+\s*["'`]\s*(limit|order|where|and|or)\b/i.test(line)
  },
  {
    id: "dangerous-html",
    title: "Unsanitized HTML",
    detail:
      "dangerouslySetInnerHTML renders a string as markup. Sanitize it first or render text instead.",
    severity: "medium",
    test: (line) => /dangerouslySetInnerHTML/.test(line)
  },
  {
    id: "insecure-secret-fallback",
    title: "Secret with a fallback",
    detail:
      "A missing environment variable silently falls back to a known value. Fail closed instead.",
    severity: "medium",
    test: (line) =>
      /process\.env\.[A-Z0-9_]*(SECRET|KEY|TOKEN)[A-Z0-9_]*\s*\?\?\s*["'][^"']+["']/.test(line)
  },
  {
    id: "session-expiry",
    title: "Session expiry not checked",
    detail:
      "The session payload carries an expiry but it is never enforced. Reject expired sessions before trusting the user id.",
    severity: "medium",
    test: (line) => /TODO[^\n]*expiresAt|TODO[^\n]*expiry/i.test(line)
  },
  {
    id: "insecure-url",
    title: "Plain HTTP URL",
    detail: "A non-local URL is sent over HTTP. Use HTTPS for redirects and callbacks.",
    severity: "medium",
    test: (line) => /["']http:\/\/(?!localhost|127\.0\.0\.1)[^"']+["']/.test(line)
  },
  {
    id: "todo",
    title: "Unfinished work",
    detail: "A TODO marks work that was left in the path. Check whether it belongs in this release.",
    severity: "low",
    test: (line) => /\b(TODO|FIXME|HACK)\b/.test(line)
  }
];

export function scanRisks(files: IndexedFile[]): Risk[] {
  const risks: Risk[] = [];

  for (const file of files) {
    const lines = file.content.split(/\r?\n/);
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index];
      if (line.length > 400) continue;

      for (const rule of RULES) {
        if (rule.unless?.(line)) continue;
        if (!rule.test(line, file)) continue;

        risks.push({
          id: `${rule.id}:${file.path}:${index + 1}`,
          path: file.path,
          line: index + 1,
          severity: rule.severity,
          rule: rule.id,
          title: rule.title,
          detail: rule.detail,
          snippet: line.trim().slice(0, 180)
        });
      }
    }
  }

  const order: Record<RiskSeverity, number> = { high: 0, medium: 1, low: 2 };
  return risks.sort(
    (left, right) =>
      order[left.severity] - order[right.severity] ||
      left.path.localeCompare(right.path) ||
      left.line - right.line
  );
}

export function riskCounts(risks: Risk[]) {
  return {
    total: risks.length,
    high: risks.filter((risk) => risk.severity === "high").length,
    medium: risks.filter((risk) => risk.severity === "medium").length,
    low: risks.filter((risk) => risk.severity === "low").length
  };
}
