import type { OrderStatus as Status } from "@/db/schema";

const copy: Record<Status, { label: string; dot: string; text: string }> = {
  pending: { label: "Awaiting payment", dot: "border border-ink-muted", text: "text-ink-muted" },
  processing: { label: "Payment processing", dot: "bg-sale", text: "text-ink" },
  paid: { label: "Paid", dot: "bg-success", text: "text-ink" },
  expired: { label: "Checkout not completed", dot: "border border-ink-muted", text: "text-ink-muted" },
  failed: { label: "Payment failed", dot: "bg-sale", text: "text-sale" },
};

/** Status pill matching StockIndicator's dot-and-label treatment. */
export function OrderStatus({ status }: { status: Status }) {
  const { label, dot, text } = copy[status];
  return (
    <p className={`cluster gap-2 text-sm ${text}`}>
      <span aria-hidden="true" className={`size-1.5 rounded-pill ${dot}`} />
      {label}
    </p>
  );
}

export const orderDate = new Intl.DateTimeFormat("en-US", { day: "numeric", month: "long", year: "numeric" });

/** Short, human-friendly reference derived from the order's uuid. */
export const orderNumber = (id: string) => id.slice(0, 8).toUpperCase();
