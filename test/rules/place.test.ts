import { describe, expect, test } from "vitest";
import { place, type View } from "../../src/scenes/place.ts";

const wide: View = { left: 0, top: -161, width: 1920, height: 1080, windowWidth: 1920, windowHeight: 850 };

describe("place", () => {
  test("puts a ring on its thing, with its label towards the middle", () => {
    expect(place(0.5, 0.5, wide)).toEqual({ left: 960, top: 379, above: false, slide: 0 });
    expect(place(0.5, 0.7, wide)).toMatchObject({ above: true });
  });
  test("pulls a ring back when its thing is just off the top", () => {
    expect(place(0.68, 0.1, wide)).toMatchObject({ top: 34, above: false });
  });
  test("keeps rings above the bar", () => {
    expect(place(0.075, 0.86, wide)).toMatchObject({ top: 720, above: true });
  });
  test("leaves out things far outside a phone's view", () => {
    const phone: View = { left: -211, top: 0, width: 1500, height: 844, windowWidth: 390, windowHeight: 844 };
    expect(place(0.565, 0.225, phone)).toBeNull();
    expect(place(0.4, 0.4, phone)).toMatchObject({ left: 356, slide: -50 });
  });
});
