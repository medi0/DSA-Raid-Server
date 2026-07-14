import { describe, it, expect, vi, beforeEach } from "vitest";

const findUserByAuthProviderRef = vi.fn();
const createUser = vi.fn();
const createDefaultSettings = vi.fn();
const enrollUserInDefaultRoadmap = vi.fn();
const $transaction = vi.fn();

vi.mock("../repository/user.repository", () => ({
  findUserByAuthProviderRef: (...args: unknown[]) =>
    findUserByAuthProviderRef(...args),
  createUser: (...args: unknown[]) => createUser(...args)
}));

vi.mock("../repository/account-settings.repository", () => ({
  createDefaultSettings: (...args: unknown[]) => createDefaultSettings(...args)
}));

vi.mock("../../roadmap-content", () => ({
  enrollUserInDefaultRoadmap: (...args: unknown[]) =>
    enrollUserInDefaultRoadmap(...args)
}));

vi.mock("../../../db/prisma-client", () => ({
  prisma: {
    $transaction: (...args: unknown[]) => $transaction(...args)
  }
}));

// Imported after mocks are registered, per Vitest hoisting semantics.
import { findOrProvisionUser } from "./provision-user.service";

describe("findOrProvisionUser", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns the existing user without starting a transaction, per idempotent find-or-create semantics", async () => {
    const existing = { id: "user-1", displayName: "Ada" };
    findUserByAuthProviderRef.mockResolvedValue(existing);

    const result = await findOrProvisionUser("clerk_abc", "Ada");

    expect(result).toEqual({ user: existing, created: false });
    expect($transaction).not.toHaveBeenCalled();
  });

  it("creates User + AccountSettings + default enrollment in a single transaction on first sign-in", async () => {
    findUserByAuthProviderRef.mockResolvedValue(null);
    const created = { id: "user-2", displayName: "Ada" };

    // Simulate Prisma's $transaction by invoking the callback with a
    // stub tx client, mirroring 06_System_Architecture.md §7.3's
    // single-transaction guarantee.
    $transaction.mockImplementation(async (callback: (tx: unknown) => unknown) => {
      createUser.mockResolvedValue(created);
      return callback({} /* stub tx */);
    });

    const result = await findOrProvisionUser("clerk_new", "Ada");

    expect(result).toEqual({ user: created, created: true });
    expect(createUser).toHaveBeenCalledWith(
      { displayName: "Ada", authProviderRef: "clerk_new" },
      expect.anything()
    );
    expect(createDefaultSettings).toHaveBeenCalledWith(
      created.id,
      expect.anything()
    );
    expect(enrollUserInDefaultRoadmap).toHaveBeenCalledWith(
      expect.anything(),
      created.id
    );
  });
});
