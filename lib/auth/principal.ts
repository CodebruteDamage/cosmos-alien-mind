import { getAuth } from "@/lib/auth/server";

export type AuthenticatedPrincipal = {
  userId: string;
  tenantId: string;
};

export async function getAuthenticatedPrincipal(): Promise<AuthenticatedPrincipal | null> {
  try {
    const { data: session, error } = await getAuth().getSession();

    if (error || !session?.user?.id) {
      return null;
    }

    // P7 baseline: isolate each user's data into a personal tenant.
    // Organization-level tenant selection is a separate authorization step.
    return {
      userId: session.user.id,
      tenantId: session.user.id,
    };
  } catch {
    // Fail closed if auth is unavailable or session validation fails.
    return null;
  }
}
