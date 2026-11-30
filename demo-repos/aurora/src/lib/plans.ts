import type { Plan } from "@/types/billing";

const PLANS: Plan[] = [
  { id: "starter", name: "Starter", priceId: "price_starter_29", monthly: 29 },
  { id: "growth", name: "Growth", priceId: "price_growth_99", monthly: 99 },
  { id: "scale", name: "Scale", priceId: "price_scale_299", monthly: 299 }
];

export function getPlan(id: string): Plan | undefined {
  return PLANS.find((plan) => plan.id === id);
}

export function listPlans(): Plan[] {
  return PLANS;
}
