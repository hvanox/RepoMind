import { requireUser } from "@/lib/auth";
import { listInvoices, getMonthlyRevenue } from "@/lib/db";
import { RevenueChart } from "@/components/RevenueChart";
import { InvoiceTable } from "@/components/InvoiceTable";

export default async function DashboardPage() {
  const user = await requireUser();
  const [revenue, invoices] = await Promise.all([
    getMonthlyRevenue(user.workspaceId),
    listInvoices(user.workspaceId, 12)
  ]);

  return (
    <section>
      <header>
        <h1>Billing</h1>
        <p>{invoices.length} invoices in the last 90 days</p>
      </header>
      <RevenueChart series={revenue.series} total={revenue.current} />
      <InvoiceTable invoices={invoices} />
    </section>
  );
}
