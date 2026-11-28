import type { Metadata } from "next";
import { AuthShell } from "../auth-shell";
import { SignUpForm } from "../auth-forms";

export const metadata: Metadata = {
  title: "Create an account — Atelier",
  robots: { index: false },
};

export default function SignUpPage({ searchParams }: PageProps<"/sign-up">) {
  return (
    <AuthShell
      eyebrow="Join Atelier"
      title="Create an account"
      searchParams={searchParams}
      form={(next) => <SignUpForm next={next} />}
    />
  );
}
