import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getMonthlyRevenue } from "@/lib/db";
import { formatCurrency } from "@/lib/format";

export default async function HomePage() {
  const user = await requireUser();
  const revenue = await getMonthlyRevenue(user.workspaceId);

  return (
    <main>
      <h1>Good morning, {user.name}</h1>
      <p>Your workspace collected {formatCurrency(revenue.current)} this month.</p>
      <Link href="/dashboard">Open the billing dashboard</Link>
    </main>
  );
}
