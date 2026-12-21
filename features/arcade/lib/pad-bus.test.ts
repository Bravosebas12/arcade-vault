import { describe, expect, it } from "vitest";
import { createPadBus } from "@/features/arcade/lib/pad-bus";
import { EMPTY_PAD_HELD, EMPTY_PAD_PRESSES, padPressDelta } from "@/features/arcade/lib/pad-presses";

describe("pad bus", () => {
  it("starts with every button at 0", () => {
    expect(createPadBus().read()).toEqual(EMPTY_PAD_PRESSES);
  });

  it("counts each press once", () => {
    const bus = createPadBus();
    bus.press("left");
    bus.press("left");
    bus.press("a");
    expect(bus.read()).toEqual({ ...EMPTY_PAD_PRESSES, left: 2, a: 1 });
  });

  it("keeps the same object between presses, so reading every frame allocates nothing", () => {
    const bus = createPadBus();
    const before = bus.read();
    expect(bus.read()).toBe(before);
    bus.press("up");
    const after = bus.read();
    expect(after).not.toBe(before);
    expect(bus.read()).toBe(after);
  });

  it("never mutates counters already read, so no press is lost or counted twice", () => {
    const bus = createPadBus();
    bus.press("right");
    const seen = bus.read();
    bus.press("right");
    bus.press("down");
    // Two frames: the first consumes the new presses, the second sees nothing new.
    expect(padPressDelta(bus.read(), seen)).toEqual({ ...EMPTY_PAD_PRESSES, right: 1, down: 1 });
    const consumed = bus.read();
    expect(padPressDelta(bus.read(), consumed)).toEqual(EMPTY_PAD_PRESSES);
    expect(seen.right).toBe(1);
  });

  it("buses are independent", () => {
    const a = createPadBus();
    const b = createPadBus();
    a.press("b");
    expect(b.read()).toEqual(EMPTY_PAD_PRESSES);
  });

  it("starts with no button held (SPEC 11)", () => {
    expect(createPadBus().held()).toBe(EMPTY_PAD_HELD);
  });

  it("holds and releases buttons without counting presses", () => {
    const bus = createPadBus();
    bus.hold("left", true);
    bus.hold("b", true);
    expect(bus.held()).toEqual({ ...EMPTY_PAD_HELD, left: true, b: true });
    bus.hold("left", false);
    expect(bus.held()).toEqual({ ...EMPTY_PAD_HELD, b: true });
    expect(bus.read()).toBe(EMPTY_PAD_PRESSES);
  });

  it("keeps the same held object when nothing changes (pointerup + lostpointercapture)", () => {
    const bus = createPadBus();
    bus.hold("a", true);
    const held = bus.held();
    bus.hold("a", true);
    expect(bus.held()).toBe(held);
    bus.hold("a", false);
    const released = bus.held();
    bus.hold("a", false);
    expect(bus.held()).toBe(released);
  });

  it("releaseAll lets go of every button", () => {
    const bus = createPadBus();
    bus.hold("left", true);
    bus.hold("up", true);
    bus.releaseAll();
    expect(bus.held()).toBe(EMPTY_PAD_HELD);
  });
});
