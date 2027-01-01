import { expect, test } from "vitest";
import { Pace } from "../../src/scenes/pace.ts";
import { hash } from "../../src/scenes/shader.ts";

const run = (gaps: number[]) => {
  const pace = new Pace();
  return gaps.filter((gap) => pace.add(gap)).length;
};

test("keeps the sharp picture on a computer that keeps up", () => {
  expect(run(Array(600).fill(33))).toBe(0);
});
test("asks for a lighter picture when drawing is slow", () => {
  expect(run(Array(60).fill(70))).toBe(1);
});
test("ignores hidden tabs and one-off hiccups", () => {
  expect(run(Array.from({ length: 600 }, (_, i) => (i % 50 === 0 ? 5000 : i % 20 === 0 ? 120 : 33)))).toBe(0);
});
test("gives fireflies steady, spread-out places", () => {
  const places = Array.from({ length: 26 }, (_, k) => hash(k, 2));
  expect(new Set(places).size).toBe(26);
  expect(Math.min(...places)).toBeGreaterThanOrEqual(0);
  expect(Math.max(...places)).toBeLessThan(1);
});
