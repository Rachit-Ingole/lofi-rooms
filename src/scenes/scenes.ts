import type { SceneId } from "../../shared/scenes.ts";
import type { SoundId } from "../../shared/sounds.ts";

export interface Spot {
  sound: SoundId;
  x: number;
  y: number;
}

export interface Scene {
  id: SceneId;
  title: string;
  accent: string;
  /** The part to keep in view on a tall, narrow screen, from 0 (left) to 1 (right). */
  phone?: number;
  /** A robot vacuum that tidies the floor. */
  robot?: true;
  /** Where each sound lives in the picture, as fractions of its width and height. */
  spots: readonly Spot[];
  /** Out in the open, rain changes the picture. Some sounds move somewhere else, or stop if there is nowhere for them. */
  rain?: { phone: number; spots: Partial<Record<SoundId, { x: number; y: number } | null>> };
}

export const SCENES: readonly Scene[] = [
  {
    id: "study",
    title: "Rainy study",
    accent: "#ffb765",
    robot: true,
    spots: [
      { sound: "rain", x: 0.385, y: 0.235 },
      { sound: "thunder", x: 0.5, y: 0.175 },
      { sound: "train", x: 0.345, y: 0.405 },
      { sound: "keyboard", x: 0.515, y: 0.545 },
      { sound: "vinyl", x: 0.09, y: 0.64 },
      { sound: "vacuum", x: 0.235, y: 0.775 },
      { sound: "purr", x: 0.905, y: 0.575 },
    ],
  },
  {
    id: "campsite",
    title: "Sunset campsite",
    accent: "#ff9d6b",
    spots: [
      { sound: "fire", x: 0.409, y: 0.735 },
      { sound: "crickets", x: 0.075, y: 0.86 },
      { sound: "rain", x: 0.3, y: 0.13 },
      { sound: "thunder", x: 0.68, y: 0.1 },
      { sound: "train", x: 0.665, y: 0.395 },
      { sound: "keyboard", x: 0.54, y: 0.625 },
      { sound: "vinyl", x: 0.82, y: 0.62 },
      { sound: "purr", x: 0.245, y: 0.735 },
    ],
    rain: { phone: 0.06, spots: { fire: null, keyboard: { x: 0.138, y: 0.625 }, purr: { x: 0.212, y: 0.69 } } },
  },
  {
    id: "train",
    title: "Night train",
    accent: "#f0b45e",
    phone: 0.19,
    spots: [
      { sound: "train", x: 0.4, y: 0.4 },
      { sound: "rain", x: 0.385, y: 0.225 },
      { sound: "thunder", x: 0.565, y: 0.225 },
      { sound: "keyboard", x: 0.365, y: 0.625 },
      { sound: "vinyl", x: 0.6, y: 0.61 },
      { sound: "purr", x: 0.815, y: 0.7 },
    ],
  },
];

/** What can be heard in a scene, and where, in this weather. */
export function spotsIn(scene: Scene, raining: boolean): readonly Spot[] {
  const moved = raining ? scene.rain?.spots : undefined;
  if (!moved) return scene.spots;
  return scene.spots.flatMap((spot) => (moved[spot.sound] === null ? [] : [{ ...spot, ...moved[spot.sound] }]));
}

/** The scene of the last room you were in, shown until the next room says which one it has. */
export function savedScene(): Scene {
  const id = localStorage.getItem("lofi-scene");
  return SCENES.find((s) => s.id === id) ?? SCENES[0]!;
}
