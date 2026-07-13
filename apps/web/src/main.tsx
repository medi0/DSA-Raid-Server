import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ClerkProvider, SignedIn, SignedOut, SignInButton, UserButton } from "@clerk/clerk-react";

/**
 * App entry point. Route composition is added per
 * 07_UX_Principles.md §3.1's four primary destinations
 * (Roadmap/Home, Profile, Social, Settings) as each is built
 * in its implementation phase — Phase 1 adds the shell,
 * Phase 3 makes Roadmap/Home functional, etc.
 *
 * ClerkProvider (ADR-016) wraps the whole app here and nowhere
 * else — feature code never imports Clerk components directly;
 * it consumes auth state via a future apps/web/src/api-client/session.ts
 * wrapper (added in Phase 1) so the provider stays swappable.
 */
const queryClient = new QueryClient();
const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

if (!clerkPublishableKey) {
  throw new Error("VITE_CLERK_PUBLISHABLE_KEY is not set — see apps/web/.env.example");
}

function App() {
  return (
    <div>
      <SignedOut>
        <SignInButton />
      </SignedOut>
      <SignedIn>
        <UserButton />
        <p>DSA Raid — signed in. No product routes registered yet (Phase 0).</p>
      </SignedIn>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ClerkProvider publishableKey={clerkPublishableKey}>
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </ClerkProvider>
  </React.StrictMode>
);
