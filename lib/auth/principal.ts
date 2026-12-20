import { auth } from "@/lib/auth/server";

export type AuthenticatedPrincipal = {
  userId: string;
  tenantId: string;
};

export async function getAuthenticatedPrincipal(): Promise<AuthenticatedPrincipal | null> {
  const { data: session, error } = await auth.getSession();

  if (error || !session?.user?.id) {
    return null;
  }

  // P7 baseline: isolate each user's data into a personal tenant.
  // Organization-level tenant selection is a separate, later authorization step.
  return {
    userId: session.user.id,
    tenantId: session.user.id,
  };
}
