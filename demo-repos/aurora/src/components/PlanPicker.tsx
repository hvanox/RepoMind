"use client";

import { useState } from "react";
import { formatCurrency } from "@/lib/format";
import type { Plan } from "@/types/billing";

export function PlanPicker({ plans }: { plans: Plan[] }) {
  const [selected, setSelected] = useState(plans[0]?.id);

  async function checkout() {
    const response = await fetch("/api/checkout", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ planId: selected })
    });
    const data = await response.json();
    if (data.url) window.location.href = data.url;
  }

  return (
    <div>
      {plans.map((plan) => (
        <button
          key={plan.id}
          onClick={() => setSelected(plan.id)}
          aria-pressed={selected === plan.id}
        >
          {plan.name} · {formatCurrency(plan.monthly)}
        </button>
      ))}
      <button onClick={checkout}>Continue to checkout</button>
    </div>
  );
}
