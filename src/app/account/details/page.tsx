import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { requireUser } from "@/lib/auth/session";
import { AccountSkeleton } from "../account-skeleton";
import { DetailList } from "@/components/detail-list";

export const metadata: Metadata = {
  title: "Account details — Atelier",
  robots: { index: false },
};

const memberSince = new Intl.DateTimeFormat("en-US", { day: "numeric", month: "long", year: "numeric" });

// The heading is static; only the details wait on the session. The page needs its
// own boundary because client navigations between account pages re-render below
// the layout, where the layout's Suspense doesn't apply.
export default function AccountDetailsPage() {
  return (
    <div className="stack gap-10">
      <header className="stack gap-2">
        <h2 className="text-h2">Account details</h2>
        <p className="text-ink-muted">The information associated with your Atelier account.</p>
      </header>
      <Suspense fallback={<AccountSkeleton heading={false} />}>
        <Details />
      </Suspense>
    </div>
  );
}

async function Details() {
  const { user } = await requireUser("/account/details");

  return (
    <>
      <Group id="profile-title" title="Profile">
        <DetailList
          columns={2}
          items={[
            { term: "Name", value: user.name },
            { term: "Email", value: user.email },
          ]}
        />
      </Group>

      <Group id="sign-in-title" title="Sign-in">
        <DetailList
          columns={2}
          items={[
            { term: "Sign-in method", value: "Email and password" },
            { term: "Member since", value: memberSince.format(user.createdAt) },
          ]}
        />
      </Group>
    </>
  );
}

function Group({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="stack gap-6">
      <h3 id={id} className="label divider pt-6">
        {title}
      </h3>
      {children}
    </section>
  );
}
