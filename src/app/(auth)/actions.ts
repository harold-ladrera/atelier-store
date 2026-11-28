"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

// Sign-up/sign-in deliberately do NOT live here: auth.api.* calls skip Better
// Auth's rate limiter (it only runs on HTTP requests to /api/auth), so those
// forms post through authClient instead. Sign-out has nothing to brute-force.
export async function signOut() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/");
}
