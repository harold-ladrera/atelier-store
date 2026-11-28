"use client";

import Link from "next/link";
import { useActionState } from "react";
import { addToBag, type BagActionState } from "@/app/bag/actions";
import { SpinnerIcon } from "./icons";

const initial: BagActionState = { status: "idle", message: "" };

/** Posts only the slug; the server prices the line and checks live stock. */
export function AddToBag({ slug, soldOut }: { slug: string; soldOut: boolean }) {
  const [state, action, pending] = useActionState(addToBag, initial);

  return (
    <form action={action} className="stack gap-2">
      <input type="hidden" name="slug" value={slug} />
      <button type="submit" className="btn btn-primary btn-block" disabled={soldOut || pending}>
        {pending && <SpinnerIcon className="animate-spin" />}
        {soldOut ? "Sold out" : pending ? "Adding…" : "Add to bag"}
      </button>
      <p
        role="status"
        className={`min-h-5 text-sm ${state.status === "error" ? "text-sale" : "text-ink-muted"}`}
      >
        {state.message}
        {state.status === "ok" && (
          <>
            {" "}
            <Link href="/bag" className="link text-ink">
              View bag
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
