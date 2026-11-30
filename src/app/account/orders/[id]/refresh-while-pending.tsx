"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const INTERVAL_MS = 3000;
const MAX_ATTEMPTS = 20; // About a minute; Stripe usually delivers within seconds.

/**
 * While an order awaits its payment webhook, re-render the page every few
 * seconds so it flips to "Paid" without a manual reload. The status itself
 * always comes from the server.
 */
export function RefreshWhilePending() {
  const router = useRouter();
  const [attempts, setAttempts] = useState(0);

  useEffect(() => {
    if (attempts >= MAX_ATTEMPTS) return;
    const timer = setTimeout(() => {
      router.refresh();
      setAttempts((n) => n + 1);
    }, INTERVAL_MS);
    return () => clearTimeout(timer);
  }, [attempts, router]);

  if (attempts < MAX_ATTEMPTS) {
    return (
      <p role="status" className="text-sm text-ink-muted">
        Checking for confirmation…
      </p>
    );
  }
  return (
    <button type="button" onClick={() => router.refresh()} className="btn btn-ghost self-start">
      Refresh status
    </button>
  );
}
