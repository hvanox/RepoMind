export type User = {
  id: string;
  name: string;
  email: string;
  workspaceId: string;
};

export type Invoice = {
  id: string;
  number: string;
  customerName: string;
  amount: number;
  issuedAt: string;
};

export type Subscription = {
  workspaceId: string;
  status: "active" | "past_due" | "canceled" | "trialing";
  currentPeriodEnd: number;
};

export type Plan = {
  id: string;
  name: string;
  priceId: string;
  monthly: number;
};
