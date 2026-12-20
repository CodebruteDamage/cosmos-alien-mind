"use server";

import { auth } from "@/lib/auth/server";
import { redirect } from "next/navigation";

export async function signIn(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    redirect("/auth/sign-in?error=missing-fields");
  }

  const { error } = await auth.signIn.email({ email, password });
  if (error) {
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

  const { error } = await auth.signUp.email({ name, email, password });
  if (error) {
    redirect("/auth/sign-up?error=sign-up-failed");
  }

  redirect("/");
}

export async function signOut() {
  await auth.signOut();
  redirect("/auth/sign-in");
}
