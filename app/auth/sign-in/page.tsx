import Link from "next/link";
import { signIn } from "@/app/auth/actions";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
      <h1 className="text-2xl font-semibold">Sign in to COSMOS</h1>
      {error ? <p role="alert" className="mt-3 text-sm text-red-500">Sign-in failed. Check your details and try again.</p> : null}
      <form action={signIn} className="mt-6 flex flex-col gap-4">
        <label className="flex flex-col gap-1">
          <span>Email</span>
          <input name="email" type="email" autoComplete="email" required className="rounded border px-3 py-2" />
        </label>
        <label className="flex flex-col gap-1">
          <span>Password</span>
          <input name="password" type="password" autoComplete="current-password" required className="rounded border px-3 py-2" />
        </label>
        <button type="submit" className="rounded border px-4 py-2">Sign in</button>
      </form>
      <p className="mt-5 text-sm">New here? <Link href="/auth/sign-up" className="underline">Create an account</Link></p>
    </main>
  );
}
