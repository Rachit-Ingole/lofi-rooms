export interface Device {
  id: string;
  name: string;
}

export interface Devices {
  microphones: Device[];
  speakers: Device[];
}

/** The ids someone picked. Empty means whatever the computer uses. */
export interface Choice {
  microphone: string;
  speaker: string;
}

declare global {
  // Missing from TypeScript's own list, because Safari and Firefox don't have it.
  interface AudioContext {
    readonly sinkId: string;
    setSinkId(id: string): Promise<void>;
  }
}

const SAVED = "lofi-devices";

/** Safari and Firefox leave the speaker to the computer's own settings. */
export const CAN_CHOOSE_SPEAKER = "setSinkId" in AudioContext.prototype;

export function savedChoice(): Choice {
  const choice: Choice = { microphone: "", speaker: "" };
  try {
    return { ...choice, ...(JSON.parse(localStorage.getItem(SAVED) ?? "{}") as Partial<Choice>) };
  } catch {
    return choice;
  }
}

export function saveChoice(choice: Choice): void {
  localStorage.setItem(SAVED, JSON.stringify(choice));
}

/** What is plugged in. Browsers only give the names once the microphone is allowed. */
export async function listDevices(): Promise<Devices> {
  const all = (await navigator.mediaDevices?.enumerateDevices().catch(() => [])) ?? [];
  const named = (kind: MediaDeviceKind) =>
    all
      // Chrome also lists these two, which only point at one of the others.
      .filter((d) => d.kind === kind && d.label && d.deviceId !== "default" && d.deviceId !== "communications")
      .map((d) => ({ id: d.deviceId, name: d.label.replace(/ \([0-9a-f]{4}:[0-9a-f]{4}\)$/, "") }));
  return { microphones: named("audioinput"), speakers: named("audiooutput") };
}

/** Opens the chosen microphone, or the computer's own choice when that one isn't plugged in. */
export async function captureMicrophone(id: string): Promise<MediaStream> {
  // Echo cancellation keeps the music and other voices from your speakers out of your microphone.
  const audio: MediaTrackConstraints = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
  if (id) {
    try {
      // Without "exact", Chrome treats the id as a hint and opens the default one.
      return await navigator.mediaDevices.getUserMedia({ audio: { ...audio, deviceId: { exact: id } } });
    } catch (error) {
      if (!(error instanceof DOMException) || !["OverconstrainedError", "NotFoundError"].includes(error.name)) throw error;
    }
  }
  return navigator.mediaDevices.getUserMedia({ audio });
}
