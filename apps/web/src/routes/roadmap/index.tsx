/**
 * Roadmap/Home destination (07_UX_Principles.md §3.1 item 1). This is
 * the default landing surface after onboarding and on every return
 * visit — the core loop must never be more than one destination away
 * from app open (NAV1).
 *
 * Phase 1 placeholder: no roadmap content exists to browse yet
 * (Roadmap Content's topic/problem views are Phase 2 —
 * 11_Implementation_Roadmap.md §4). This route exists now so the IA
 * (07_UX_Principles.md §3.1) and navigation are real from Phase 1
 * onward, per NAV4 — onboarding routes through the real destinations,
 * not a disposable onboarding-only UI.
 */
export function RoadmapRoute() {
  return (
    <div>
      <h1>Your Roadmap</h1>
      <p>Your roadmap content will appear here soon.</p>
    </div>
  );
}
