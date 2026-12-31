export const SCENE_IDS = ["study", "campsite", "train"] as const;

export type SceneId = (typeof SCENE_IDS)[number];

export function isSceneId(value: unknown): value is SceneId {
  return SCENE_IDS.includes(value as SceneId);
}
