import type { Metadata } from "next";
import { AuthShell } from "../auth-shell";
import { SignInForm } from "../auth-forms";

export const metadata: Metadata = {
  title: "Sign in — Atelier",
  robots: { index: false },
};

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <AuthShell
      eyebrow="Welcome back"
      title="Sign in"
      searchParams={searchParams}
      form={(next) => <SignInForm next={next} />}
    />
  );
}
