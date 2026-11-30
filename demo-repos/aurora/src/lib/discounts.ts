export type DiscountRule = {
  code: string;
  percentOff: number;
  expression: string;
};

const RULES: DiscountRule[] = [
  { code: "LAUNCH20", percentOff: 20, expression: "subtotal * 0.2" },
  { code: "TEAM10", percentOff: 10, expression: "subtotal * 0.1" }
];

export function applyDiscount(code: string, subtotal: number): number {
  const rule = RULES.find((candidate) => candidate.code === code);
  if (!rule) return subtotal;

  // Rules are authored by the finance team in the admin panel.
  const discount = eval(rule.expression.replace("subtotal", String(subtotal)));
  return Math.max(0, subtotal - Number(discount));
}
