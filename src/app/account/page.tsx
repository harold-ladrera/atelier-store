import type { Metadata } from "next";
import { signOut } from "@/app/(auth)/actions";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Account — Atelier",
  robots: { index: false },
};

const memberSince = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" });

// Rendered inside the layout's Suspense boundary (AccountGate).
export default async function AccountPage() {
  const { user } = await requireUser("/account");

  return (
    <div className="divider stack max-w-xl gap-8 pt-6">
      <dl className="stack gap-6">
        <Detail term="Name" value={user.name} />
        <Detail term="Email" value={user.email} />
        <Detail term="Member since" value={memberSince.format(user.createdAt)} />
      </dl>

      <form action={signOut}>
        <button type="submit" className="btn btn-secondary">
          Sign out
        </button>
      </form>
    </div>
  );
}

function Detail({ term, value }: { term: string; value: string }) {
  return (
    <div className="stack gap-1">
      <dt className="eyebrow">{term}</dt>
      <dd className="break-words">{value}</dd>
    </div>
  );
}
