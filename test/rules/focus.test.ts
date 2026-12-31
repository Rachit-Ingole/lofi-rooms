import { describe, expect, test } from "vitest";
import { elapsed, isOver, LONGEST_COUNT, MINUTE, shownSeconds, switchPhase, type Clock } from "../../shared/focus.ts";

const timer: Clock = { length: 25 * MINUTE, startedAt: 1000, spent: 0 };
const stopwatch: Clock = { length: null, startedAt: 1000, spent: 5000 };

test("a timer counts down, stops at its end, and reads 0:00 only then", () => {
  expect(shownSeconds(timer, 1000)).toBe(1500);
  expect(shownSeconds(timer, 1000 + 25 * MINUTE - 1)).toBe(1);
  expect(isOver(timer, 1000 + 25 * MINUTE - 1)).toBe(false);
  expect(isOver(timer, 1000 + 25 * MINUTE)).toBe(true);
  expect(shownSeconds(timer, 1000 + 99 * MINUTE)).toBe(0);
});

test("a stopwatch counts up from what it had, and never ends", () => {
  expect(shownSeconds(stopwatch, 3500)).toBe(7);
  expect(elapsed(stopwatch, Number.MAX_SAFE_INTEGER)).toBe(LONGEST_COUNT);
  expect(isOver(stopwatch, Number.MAX_SAFE_INTEGER)).toBe(false);
});

test("a paused clock stands still, and a start time slightly ahead doesn't count backwards", () => {
  expect(elapsed({ ...stopwatch, startedAt: null }, 999_999)).toBe(5000);
  expect(elapsed(timer, 0)).toBe(0);
});

describe("switching between working and a break", () => {
  test("starts a running or finished timer again with the other length", () => {
    const next = { phase: "break", clock: { length: 5 * MINUTE, spent: 0, running: true } };
    expect(switchPhase({ phase: "working", clock: timer }, "break", 5 * MINUTE, 2000)).toEqual(next);
    expect(switchPhase({ phase: "working", clock: timer }, "break", 5 * MINUTE, 99 * MINUTE)).toEqual(next);
  });
  test("clears a paused timer, and leaves no clock when there was none", () => {
    expect(switchPhase({ phase: "working", clock: { ...timer, startedAt: null } }, "break", MINUTE, 0).clock).toBeNull();
    expect(switchPhase({ phase: "working", clock: null }, "break", MINUTE, 0)).toEqual({ phase: "break", clock: null });
  });
  test("pauses a stopwatch for the break and goes on afterwards", () => {
    expect(switchPhase({ phase: "working", clock: stopwatch }, "break", MINUTE, 2000).clock).toEqual({ length: null, spent: 6000, running: false });
    expect(switchPhase({ phase: "break", clock: { ...stopwatch, startedAt: null } }, "working", MINUTE, 2000).clock).toEqual({ length: null, spent: 5000, running: true });
  });
});
