import { describe, expect, it } from "vitest";
import { SCENES, spotsIn } from "../../src/scenes/scenes.ts";

const campsite = SCENES.find((s) => s.id === "campsite")!;
const where = (raining: boolean) => Object.fromEntries(spotsIn(campsite, raining).map(({ sound, x, y }) => [sound, { x, y }]));

describe("rain at the campsite", () => {
  it("puts the fire out, and lights it again afterwards", () => {
    expect(where(true)).not.toHaveProperty("fire");
    expect(where(false)).toHaveProperty("fire");
  });

  it("moves the typing and the cat into the tent, and nothing else", () => {
    const wet = where(true), dry = where(false);
    const moved = Object.keys(wet).filter((sound) => wet[sound]!.x !== dry[sound]!.x);
    expect(moved.sort()).toEqual(["keyboard", "purr"]);
    for (const sound of moved) expect(wet[sound]!.x).toBeLessThan(0.25);
  });

  it("changes nothing in the scenes that are indoors", () => {
    for (const scene of SCENES) if (scene !== campsite) expect(spotsIn(scene, true)).toEqual(scene.spots);
  });
});
