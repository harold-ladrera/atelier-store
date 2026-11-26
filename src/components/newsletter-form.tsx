"use client";

import { useState } from "react";

// UI only: no subscription backend exists yet. Wire `onSubmit` to a Server
// Action once a mailing-list provider is chosen.
export function NewsletterForm() {
  const [submitted, setSubmitted] = useState(false);

  if (submitted) {
    return (
      <p role="status" className="text-sm">
        Thank you. Please check your inbox to confirm your subscription.
      </p>
    );
  }

  return (
    <form
      className="flex w-full flex-col gap-3 sm:flex-row sm:gap-0"
      onSubmit={(e) => {
        e.preventDefault();
        setSubmitted(true);
      }}
    >
      <label htmlFor="newsletter-email" className="sr-only">
        Email address
      </label>
      <input
        id="newsletter-email"
        name="email"
        type="email"
        required
        autoComplete="email"
        placeholder="Email address"
        className="field sm:border-r-0"
      />
      <button type="submit" className="btn btn-primary shrink-0">
        Subscribe
      </button>
    </form>
  );
}
