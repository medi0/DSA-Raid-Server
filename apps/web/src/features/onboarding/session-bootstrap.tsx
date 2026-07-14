import { useEffect } from "react";
import { useAuth } from "@clerk/clerk-react";
import { useMutation } from "@tanstack/react-query";
import { createSession } from "../../api-client/session";

/**
 * Guided first-problem onboarding itself is Phase 3 scope
 * (11_Implementation_Roadmap.md §6 — "Phase 3 (UI wraps Phase 3's
 * core loop)"). Phase 1's job is narrower: ensure a backend User
 * exists the moment someone is SignedIn, per the design note in
 * 08_API_Design.md §7.1 ("Signup is modeled as the identity-provider
 * exchange... triggering user creation server-side if no User exists
 * yet"). This component is the client-side trigger for that exchange.
 *
 * Renders nothing itself — mount once, high in the tree, only inside
 * <SignedIn> (07_UX_Principles.md §4.1: onboarding is a guided,
 * temporary layer over the same IA, not a separate app; children
 * render immediately underneath, not gated behind this).
 */
export function SessionBootstrap({ children }: { children: React.ReactNode }) {
  const { getToken } = useAuth();
  const mutation = useMutation({
    mutationFn: async () => {
      const token = await getToken();
      if (!token) throw new Error("No Clerk token available");
      return createSession(token);
    }
  });

  const { mutate } = mutation;
  useEffect(() => {
    mutate();
    // Runs once per mount (i.e. once per sign-in session), per
    // POST /auth/session's idempotent find-or-create semantics —
    // safe to call even if a User already exists.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <>{children}</>;
}
