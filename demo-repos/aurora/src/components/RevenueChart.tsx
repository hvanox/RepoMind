"use client";

import { useMemo } from "react";
import { formatCurrency } from "@/lib/format";

type Point = { month: string; amount: number };

export function RevenueChart({ series, total }: { series: Point[]; total: number }) {
  const max = useMemo(
    () => Math.max(...series.map((point) => point.amount), 1),
    [series]
  );

  return (
    <figure>
      <figcaption>
        Monthly revenue <strong>{formatCurrency(total)}</strong>
      </figcaption>
      <ol>
        {series.map((point) => (
          <li key={point.month}>
            <span>{point.month}</span>
            <span
              aria-hidden="true"
              style={{ width: `${Math.round((point.amount / max) * 100)}%` }}
            />
            <span>{formatCurrency(point.amount)}</span>
          </li>
        ))}
      </ol>
    </figure>
  );
}
