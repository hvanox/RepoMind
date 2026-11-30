import { requireUser } from "@/lib/auth";
import { listPlans } from "@/lib/plans";
import { formatCurrency } from "@/lib/format";

export default async function SettingsPage() {
  const user = await requireUser();
  const plans = listPlans();

  return (
    <main>
      <h1>Workspace settings</h1>
      <p>Signed in as {user.email}</p>
      <ul>
        {plans.map((plan) => (
          <li key={plan.id}>
            {plan.name} — {formatCurrency(plan.monthly)} per month
          </li>
        ))}
      </ul>
    </main>
  );
}
