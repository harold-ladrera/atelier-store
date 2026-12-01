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

/** `className` sets the type size (default `text-sm`); product cards pass a smaller one. */
export function StockIndicator({ stock, className = "text-sm" }: { stock: number; className?: string }) {
  const { state, label } = stockStatus(stock);

  return (
    <p className={`cluster gap-2 ${className} ${text[state]}`}>
      <span aria-hidden="true" className={`size-1.5 rounded-pill ${dot[state]}`} />
      {label}
    </p>
  );
}
