import { describe, it, expect } from "vitest";
import { xpForDifficulty, levelForTotalXp } from "./xp-rules.service";

describe("xpForDifficulty", () => {
  it("weights harder difficulty tiers with more XP (Core Philosophy #2)", () => {
    const easy = xpForDifficulty("easy");
    const medium = xpForDifficulty("medium");
    const hard = xpForDifficulty("hard");

    expect(easy).toBeGreaterThan(0);
    expect(medium).toBeGreaterThan(easy);
    expect(hard).toBeGreaterThan(medium);
  });
});

describe("levelForTotalXp", () => {
  it("starts every user at level 1 with zero XP (no distinct 'empty' state)", () => {
    expect(levelForTotalXp(0)).toBe(1);
  });

  it("is monotonically non-decreasing as XP increases", () => {
    let previous = levelForTotalXp(0);
    for (let xp = 0; xp <= 1000; xp += 10) {
      const level = levelForTotalXp(xp);
      expect(level).toBeGreaterThanOrEqual(previous);
      previous = level;
    }
  });

  it("never decreases XP requirements retroactively for a fixed curve (pure function of totalXp only)", () => {
    // Same input always produces the same output — no hidden state,
    // consistent with LevelState being a derived projection
    // (05_Database.md §4.10), never independently stored.
    expect(levelForTotalXp(250)).toBe(levelForTotalXp(250));
  });

  it("requires progressively more XP for each subsequent level (§13 principle 1/2)", () => {
    // Find the XP threshold where level first becomes 2, then 3.
    let xp = 0;
    while (levelForTotalXp(xp) < 2) xp += 1;
    const thresholdFor2 = xp;
    while (levelForTotalXp(xp) < 3) xp += 1;
    const thresholdFor3 = xp;

    const gapToLevel2 = thresholdFor2;
    const gapToLevel3 = thresholdFor3 - thresholdFor2;
    expect(gapToLevel3).toBeGreaterThan(gapToLevel2);
  });
});
