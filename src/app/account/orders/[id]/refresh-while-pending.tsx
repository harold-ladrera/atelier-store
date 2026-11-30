"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { SpinnerIcon } from "@/components/icons";

const INTERVAL_MS = 3000;
const MAX_ATTEMPTS = 20; // About a minute; Stripe usually delivers within seconds.

/**
 * While an order awaits its payment webhook, re-render the page every few
 * seconds so it flips to "Paid" without a manual reload. The status itself
 * always comes from the server. After about a minute it stops and offers a
 * manual check instead.
 */
export function RefreshWhilePending() {
  const router = useRouter();
  const [attempts, setAttempts] = useState(0);
  const [checking, startCheck] = useTransition();
  const polling = attempts < MAX_ATTEMPTS;

  useEffect(() => {
    if (!polling) return;
    const timer = setTimeout(() => {
      router.refresh();
      setAttempts((n) => n + 1);
    }, INTERVAL_MS);
    return () => clearTimeout(timer);
  }, [polling, attempts, router]);

  if (polling) {
    return (
      <p className="cluster gap-2 text-sm text-ink-muted">
        <SpinnerIcon className="animate-spin" />
        Checking for confirmation…
      </p>
    );
  }
  return (
    <div className="stack items-start gap-3">
      <p className="text-sm text-ink-muted">
        This is taking longer than usual. There&apos;s no need to pay again — we&apos;ll email you as soon as your
        payment is confirmed.
      </p>
      <button
        type="button"
        onClick={() => startCheck(() => router.refresh())}
        disabled={checking}
        className="btn btn-secondary btn-sm"
      >
        {checking && <SpinnerIcon className="animate-spin" />}
        {checking ? "Checking…" : "Check again"}
      </button>
    </div>
  );
}
