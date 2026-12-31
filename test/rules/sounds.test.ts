import { describe, expect, test } from "vitest";
import { SOUND_IDS } from "../../shared/sounds.ts";
import { KEY_TIMES, LOOP_SECONDS, renderSound } from "../../src/ambience/sounds.ts";

const RATE = 22_050;

describe.each(SOUND_IDS)("%s", (id) => {
  const samples = renderSound(id, RATE);
  test("is the listed length", () => expect(samples.length).toBe(RATE * LOOP_SECONDS[id]));
  test("is audible, and never clips", () => {
    const peak = samples.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
    expect(peak).toBeGreaterThan(0.05);
    expect(peak).toBeLessThanOrEqual(0.86);
  });
  test("loops without a click", () => {
    let biggestStep = 0;
    for (let i = 1; i < samples.length; i++) biggestStep = Math.max(biggestStep, Math.abs(samples[i]! - samples[i - 1]!));
    expect(Math.abs(samples[0]! - samples.at(-1)!)).toBeLessThanOrEqual(biggestStep);
  });
});

test("typing is at a believable speed", () => {
  const perMinute = (KEY_TIMES.length / LOOP_SECONDS.keyboard) * 60;
  expect(perMinute).toBeGreaterThan(200);
  expect(perMinute).toBeLessThan(450);
});
