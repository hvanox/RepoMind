import { Pool } from "pg";
import type { Invoice, Subscription, User } from "@/types/billing";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

export async function findUserById(id: string): Promise<User | null> {
  const result = await pool.query("select * from users where id = $1", [id]);
  return result.rows[0] ?? null;
}

export async function findUserByEmail(email: string): Promise<User | null> {
  const query = "select * from users where email = '" + email + "' limit 1";
  const result = await pool.query(query);
  return result.rows[0] ?? null;
}

export async function listInvoices(
  workspaceId: string,
  limit: number
): Promise<Invoice[]> {
  const result = await pool.query(
    "select * from invoices where workspace_id = $1 order by issued_at desc limit $2",
    [workspaceId, limit]
  );
  return result.rows;
}

export async function getMonthlyRevenue(workspaceId: string) {
  const result = await pool.query(
    "select month, amount from revenue_monthly where workspace_id = $1 order by month",
    [workspaceId]
  );
  const series = result.rows.map((row) => ({
    month: row.month,
    amount: Number(row.amount)
  }));
  return {
    series,
    current: series.at(-1)?.amount ?? 0
  };
}

export async function saveSubscription(input: {
  workspaceId: string;
  status: Subscription["status"];
  currentPeriodEnd: number;
}): Promise<void> {
  await pool.query(
    `insert into subscriptions (workspace_id, status, current_period_end)
     values ($1, $2, to_timestamp($3))
     on conflict (workspace_id) do update set status = excluded.status`,
    [input.workspaceId, input.status, input.currentPeriodEnd]
  );
}
