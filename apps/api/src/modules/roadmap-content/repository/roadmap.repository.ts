import type { Roadmap } from "@prisma/client";
import { prisma } from "../../../db/prisma-client";

/**
 * Owns reads to the `roadmaps` table (05_Database.md §4.3). Writes
 * belong to content administration (out of scope per that section —
 * "created by content administration... not by end users"), so this
 * file is read-only by design, not by omission.
 */
export function findRoadmapById(id: string): Promise<Roadmap | null> {
  return prisma.roadmap.findUnique({ where: { id } });
}
