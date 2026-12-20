"use server";

import { getAuth } from "@/lib/auth/server";
import { redirect } from "next/navigation";

export async function signIn(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    redirect("/auth/sign-in?error=missing-fields");
  }

  let failed = false;
  try {
    const result = await getAuth().signIn.email({ email, password });
    failed = Boolean(result.error);
  } catch {
    redirect("/auth/sign-in?error=auth-unavailable");
  }

  if (failed) {
    redirect("/auth/sign-in?error=sign-in-failed");
  }
  redirect("/");
}

export async function signUp(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!name || !email || password.length < 8) {
    redirect("/auth/sign-up?error=invalid-fields");
  }

  let failed = false;
  try {
    const result = await getAuth().signUp.email({ name, email, password });
    failed = Boolean(result.error);
  } catch {
    redirect("/auth/sign-up?error=auth-unavailable");
  }

  if (failed) {
    redirect("/auth/sign-up?error=sign-up-failed");
  }
  redirect("/");
}

export async function signOut() {
  try {
    await getAuth().signOut();
  } finally {
    redirect("/auth/sign-in");
  }
}
