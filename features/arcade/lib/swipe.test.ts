import { describe, expect, it } from "vitest";
import { SWIPE_THRESHOLD_PX, swipeDirection } from "@/features/arcade/lib/swipe";

describe("swipeDirection", () => {
  it("uses a 24 px threshold by default", () => {
    expect(SWIPE_THRESHOLD_PX).toBe(24);
  });

  it("is null below the threshold", () => {
    expect(swipeDirection(0, 0, 24)).toBeNull();
    expect(swipeDirection(23, 0, 24)).toBeNull();
    expect(swipeDirection(-10, 23.9, 24)).toBeNull();
  });

  it("gives the dominant axis and its sense once the threshold is reached", () => {
    expect(swipeDirection(24, 0, 24)).toBe("right");
    expect(swipeDirection(-30, 5, 24)).toBe("left");
    expect(swipeDirection(3, 24, 24)).toBe("down");
    expect(swipeDirection(-20, -40, 24)).toBe("up");
  });

  it("is null on a perfect diagonal (|dx| = |dy|)", () => {
    expect(swipeDirection(30, 30, 24)).toBeNull();
    expect(swipeDirection(-40, 40, 24)).toBeNull();
  });
});
