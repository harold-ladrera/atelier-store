import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { ArrowRightIcon } from "@/components/icons";
import { requireUser } from "@/lib/auth/session";
import { AccountSkeleton } from "./account-skeleton";
import { DetailList } from "./detail-list";

export const metadata: Metadata = {
  title: "Account — Atelier",
  robots: { index: false },
};

// The layout's boundary only covers direct visits; navigating here from another
// account page re-renders below the layout, so the session read needs its own.
export default function AccountOverviewPage() {
  return (
    <Suspense fallback={<AccountSkeleton />}>
      <Overview />
    </Suspense>
  );
}

async function Overview() {
  const { user } = await requireUser("/account");
  const firstName = user.name.trim().split(/\s+/)[0];

  return (
    <div className="stack gap-8">
      <header className="stack gap-2">
        <h2 className="text-h2 break-words">{firstName ? `Welcome back, ${firstName}` : "Welcome back"}</h2>
        <p className="text-ink-muted">Review your details and pick up where you left off.</p>
      </header>

      {/* 1px gaps over a line-coloured ground draw hairlines between cells. */}
      <ul className="grid gap-px border border-line bg-line md:grid-cols-2">
        <Panel title="Account details" href="/account/details" linkLabel="View details">
          <DetailList
            items={[
              { term: "Name", value: user.name },
              { term: "Email", value: user.email },
            ]}
          />
        </Panel>
        <Panel title="New arrivals" href="/collections/new" linkLabel="Shop New In">
          <p className="text-sm text-ink-muted">
            The latest pieces from the atelier, made in small runs and released each season.
          </p>
        </Panel>
      </ul>
    </div>
  );
}

function Panel({
  title,
  href,
  linkLabel,
  children,
}: {
  title: string;
  href: string;
  linkLabel: string;
  children: ReactNode;
}) {
  return (
    <li className="stack gap-6 bg-paper p-6 lg:p-8">
      <h3 className="label">{title}</h3>
      <div className="flex-1">{children}</div>
      <Link href={href} className="btn btn-ghost self-start">
        {linkLabel}
        <ArrowRightIcon />
      </Link>
    </li>
  );
}
