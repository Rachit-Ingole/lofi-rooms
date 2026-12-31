import type { SoundId } from "../../shared/sounds.ts";

export interface Scene {
  id: string;
  title: string;
  accent: string;
  /** Where each sound lives in the picture, as fractions of its width and height. */
  spots: readonly { sound: SoundId; x: number; y: number }[];
}

export const SCENES: readonly Scene[] = [
  {
    id: "study",
    title: "Rainy study",
    accent: "#ffb765",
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
];

export function savedScene(): Scene {
  const id = localStorage.getItem("lofi-scene");
  return SCENES.find((s) => s.id === id) ?? SCENES[0]!;
}
