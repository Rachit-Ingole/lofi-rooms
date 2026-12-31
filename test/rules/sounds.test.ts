import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { SOUND_IDS } from "../../shared/sounds.ts";
import { KEY_TIMES, LOOP_SECONDS, renderVinyl, SPARE_SECONDS, THUNDER_TIMES } from "../../src/ambience/sounds.ts";
import { mp3Seconds } from "./mp3.ts";

test.each(SOUND_IDS.filter((id) => id !== "vinyl"))("the %s recording holds its whole loop, with some to spare on both sides", (id) => {
  const seconds = mp3Seconds(readFileSync(new URL(`../../public/sounds/${id}.mp3`, import.meta.url)));
  const wanted = LOOP_SECONDS[id] + 2 * SPARE_SECONDS;
  expect(seconds).toBeGreaterThan(wanted - 0.001);
  expect(seconds).toBeLessThan(wanted + 0.15);
});

describe("vinyl crackle", () => {
  const rate = 22_050;
  const samples = renderVinyl(rate);
  test("is the listed length", () => expect(samples.length).toBe(rate * LOOP_SECONDS.vinyl));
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

test.each([["keyboard", KEY_TIMES], ["thunder", THUNDER_TIMES]] as const)("the picture's %s moments are in order and inside the loop", (id, times) => {
  expect(times.length).toBeGreaterThan(0);
  expect([...times].sort((a, b) => a - b)).toEqual(times);
  expect(times[0]).toBeGreaterThanOrEqual(0);
  expect(times.at(-1)).toBeLessThan(LOOP_SECONDS[id]);
});

test("typing is at a believable speed", () => {
  const perMinute = (KEY_TIMES.length / LOOP_SECONDS.keyboard) * 60;
  expect(perMinute).toBeGreaterThan(180);
  expect(perMinute).toBeLessThan(450);
});
