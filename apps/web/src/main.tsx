import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ClerkProvider, SignedIn, SignedOut, SignInButton, UserButton } from "@clerk/clerk-react";
import { BrowserRouter, Routes, Route, Navigate, Link } from "react-router-dom";
import { SessionBootstrap } from "./features/onboarding/session-bootstrap";
import { RoadmapRoute } from "./routes/roadmap";
import { ProfileRoute } from "./routes/profile";
import { SocialRoute } from "./routes/social";
import { SettingsRoute } from "./routes/settings";

/**
 * App entry point. Route composition per 07_UX_Principles.md §3.1's
 * four primary destinations (Roadmap/Home, Profile, Social,
 * Settings) — Phase 1 adds the real shell for all four (Roadmap is
 * the default landing surface, per NAV1/NAV4); Roadmap/Home becomes
 * functional in Phase 2+, Social in Phase 7, etc.
 *
 * ClerkProvider (ADR-016) wraps the whole app here and nowhere else
 * — feature code never imports Clerk components directly except this
 * file and session-bootstrap.tsx's useAuth() hook (an intentional,
 * narrow exception noted there), consuming auth via
 * apps/web/src/api-client/session.ts otherwise, so the provider stays
 * swappable.
 */
const queryClient = new QueryClient();
const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

if (!clerkPublishableKey) {
  throw new Error("VITE_CLERK_PUBLISHABLE_KEY is not set — see apps/web/.env.example");
}

function AppNav() {
  // Flat navigation (NAV1) across the four primary destinations.
  // Component library / real navigation chrome is a future visual
  // design pass — this is structural only, per 07_UX_Principles.md's
  // explicit "no wireframes/visual design" scope for this phase.
  return (
    <nav>
      <Link to="/roadmap">Roadmap</Link>
      <Link to="/profile">Profile</Link>
      <Link to="/social">Social</Link>
      <Link to="/settings">Settings</Link>
      <UserButton />
    </nav>
  );
}

function App() {
  return (
    <div>
      <SignedOut>
        <SignInButton />
      </SignedOut>
      <SignedIn>
        <SessionBootstrap>
          <BrowserRouter>
            <AppNav />
            <Routes>
              <Route path="/" element={<Navigate to="/roadmap" replace />} />
              <Route path="/roadmap" element={<RoadmapRoute />} />
              <Route path="/profile" element={<ProfileRoute />} />
              <Route path="/social" element={<SocialRoute />} />
              <Route path="/settings" element={<SettingsRoute />} />
            </Routes>
          </BrowserRouter>
        </SessionBootstrap>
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
