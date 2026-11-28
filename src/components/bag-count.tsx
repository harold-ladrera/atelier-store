import Link from "next/link";
import { getCart } from "@/lib/cart";
import { BagIcon } from "./icons";

/** Header bag link. Static fallback shows 0; `BagCount` streams the real count. */
export function BagLink({ count }: { count: number }) {
  return (
    <Link href="/bag" className="btn-icon relative" aria-label={`Bag, ${count} ${count === 1 ? "item" : "items"}`}>
      <BagIcon />
      <span className="absolute top-[0.95rem] left-1/2 -translate-x-1/2 text-[0.5625rem] leading-none tabular-nums">
        {count > 99 ? "99+" : count}
      </span>
    </Link>
  );
}

/** Purchasable units, matching the bag page. Reads the bag cookie: render inside <Suspense fallback={<BagLink count={0} />}>. */
export async function BagCount() {
  return <BagLink count={(await getCart()).itemCount} />;
}
