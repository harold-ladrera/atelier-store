import { stockStatus, type StockState } from "@/lib/catalog";

const dot: Record<StockState, string> = {
  "in-stock": "bg-success",
  "low-stock": "bg-sale",
  "sold-out": "border border-ink-muted",
};

const text: Record<StockState, string> = {
  "in-stock": "text-ink",
  "low-stock": "text-sale",
  "sold-out": "text-ink-muted",
};

export function StockIndicator({ stock }: { stock: number }) {
  const { state, label } = stockStatus(stock);

  return (
    <p className={`cluster gap-2 text-sm ${text[state]}`}>
      <span aria-hidden="true" className={`size-1.5 rounded-pill ${dot[state]}`} />
      {label}
    </p>
  );
}
