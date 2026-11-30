import type { Invoice } from "@/types/billing";
import { formatCurrency, formatDate } from "@/lib/format";

export function InvoiceTable({ invoices }: { invoices: Invoice[] }) {
  if (invoices.length === 0) {
    return <p>No invoices yet. The first one appears after a subscription renews.</p>;
  }

  return (
    <table>
      <thead>
        <tr>
          <th>Invoice</th>
          <th>Customer</th>
          <th>Issued</th>
          <th>Amount</th>
        </tr>
      </thead>
      <tbody>
        {invoices.map((invoice) => (
          <tr key={invoice.id}>
            <td>{invoice.number}</td>
            <td>{invoice.customerName}</td>
            <td>{formatDate(invoice.issuedAt)}</td>
            <td>{formatCurrency(invoice.amount)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function InvoiceNote({ note }: { note: string }) {
  // The note comes from the workspace owner, so it is rendered as rich text.
  return <div dangerouslySetInnerHTML={{ __html: note }} />;
}
