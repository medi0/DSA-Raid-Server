import { verifyToken as clerkVerifyToken } from "@clerk/backend";

/**
 * The ONLY file in the entire backend that imports a Clerk-specific
 * type or function (ADR-016, 12_Decisions.md). Everything outside
 * gateway/auth deals exclusively with the provider-agnostic
 * VerifiedIdentity shape below — a future provider swap is contained
 * to this file plus provider.ts, per 06_System_Architecture.md §7.1
 * and 09_Tech_Stack.md §6.5.
 */
export interface VerifiedIdentity {
  /** Provider-issued subject id — stored as User.authProviderRef (05_Database.md §4.1). */
  externalId: string;
}

export class InvalidTokenError extends Error {
  statusCode = 401;
  code = "UNAUTHENTICATED";
}

export async function verifyToken(bearerToken: string): Promise<VerifiedIdentity> {
  const secretKey = process.env.CLERK_SECRET_KEY;
  if (!secretKey) {
    throw new Error("CLERK_SECRET_KEY is not configured");
  }

  try {
    const payload = await clerkVerifyToken(bearerToken, { secretKey });
    if (!payload.sub) {
      throw new InvalidTokenError("Token missing subject claim");
    }
    return { externalId: payload.sub };
  } catch (err){
    // Expired tokens are rejected, not silently extended
    // (06_System_Architecture.md §7.2 diagram note).
    console.error("=== CLERK VERIFY TOKEN ERROR ===");
    console.error(err);
    throw new InvalidTokenError("Invalid or expired token");
  }
}
