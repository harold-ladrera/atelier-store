import type { ReactNode } from "react";

/** Heading for one admin section; sits above the page's own Suspense boundary. */
export function AdminPageHeader({
  title,
  action,
  children,
}: {
  title: string;
  /** A primary link or button beside the heading, e.g. "New product". */
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div className="stack gap-2">
        <h2 className="text-h2">{title}</h2>
        {children && <p className="text-ink-muted">{children}</p>}
      </div>
      {action}
    </header>
  );
}
