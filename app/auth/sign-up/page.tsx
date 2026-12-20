import Link from "next/link";
import { signUp } from "@/app/auth/actions";

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
      <h1 className="text-2xl font-semibold">Create your COSMOS account</h1>
      {error ? <p role="alert" className="mt-3 text-sm text-red-500">Account creation failed. Check the details and try again.</p> : null}
      <form action={signUp} className="mt-6 flex flex-col gap-4">
        <label className="flex flex-col gap-1">
          <span>Name</span>
          <input name="name" type="text" autoComplete="name" required className="rounded border px-3 py-2" />
        </label>
        <label className="flex flex-col gap-1">
          <span>Email</span>
          <input name="email" type="email" autoComplete="email" required className="rounded border px-3 py-2" />
        </label>
        <label className="flex flex-col gap-1">
          <span>Password (at least 8 characters)</span>
          <input name="password" type="password" minLength={8} autoComplete="new-password" required className="rounded border px-3 py-2" />
        </label>
        <button type="submit" className="rounded border px-4 py-2">Create account</button>
      </form>
      <p className="mt-5 text-sm">Already registered? <Link href="/auth/sign-in" className="underline">Sign in</Link></p>
    </main>
  );
}
