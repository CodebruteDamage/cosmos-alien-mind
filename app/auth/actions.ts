"use server";

import { getAuth } from "@/lib/auth/server";
import { redirect } from "next/navigation";

export async function signIn(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    redirect("/auth/sign-in?error=missing-fields");
  }

  try {
    const { error } = await getAuth().signIn.email({ email, password });
    if (error) {
      redirect("/auth/sign-in?error=sign-in-failed");
    }
  } catch {
    redirect("/auth/sign-in?error=auth-unavailable");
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

  try {
    const { error } = await getAuth().signUp.email({ name, email, password });
    if (error) {
      redirect("/auth/sign-up?error=sign-up-failed");
    }
  } catch {
    redirect("/auth/sign-up?error=auth-unavailable");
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
