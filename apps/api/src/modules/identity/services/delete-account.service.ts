import { findUserById, hardDeleteUser } from "../repository/user.repository";
import { NotFoundError } from "../../../shared/errors/domain-error";

/**
 * Backs DELETE /users/me (08_API_Design.md §7.1), implementing
 * 03_Features.md §10.3 and 06_System_Architecture.md §7.3's
 * requirement that deletion be a single, backend-orchestrated,
 * cascading operation — never a client-driven multi-step deletion
 * that could leave partial state if a connection drops mid-flow.
 *
 * A single `DELETE FROM users WHERE id = ...` is sufficient here: every
 * user-owned table (AccountSettings, RoadmapEnrollment, and — once
 * later phases add data to them — ProblemProgress, XPLedgerEntry,
 * StreakState, DailyActivityRecord, UserAchievement, Follow) already
 * declares `onDelete: Cascade` on its User foreign key in
 * prisma/schema/schema.prisma, per 05_Database.md §6/§7 principle 7.
 * The database enforces the cascade atomically — no manual
 * per-table deletion loop is needed or safer than relying on this.
 */
export async function deleteUserAccount(userId: string): Promise<void> {
  const existing = await findUserById(userId);
  if (!existing) {
    throw new NotFoundError("User not found.");
  }
  await hardDeleteUser(userId);
}
