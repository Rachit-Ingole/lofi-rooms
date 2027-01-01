import { LONGEST_COUNT, LONGEST_TIMER, MINUTE, type Focus, type FocusChange } from "./focus.ts";
import type { Play } from "./playback.ts";
import { PLAYLIST } from "./playlist.ts";
import { isSceneId, type SceneId } from "./scenes.ts";
import { isSoundId, type Levels, type SoundId } from "./sounds.ts";

export const LIMITS = {
  name: 24,
  task: 140,
  note: 80,
  tasksPerPerson: 30,
  peopleHere: 25,
  peopleSaved: 200,
  /** People outside at once, asking to come in. */
  waiting: 10,
  messageBytes: 2048,
  /** Everyone in voice sends their voice to everyone else, so this keeps upload speeds reasonable. */
  voice: 8,
  /** Messages that set up a voice call are longer than the rest. */
  signalBytes: 16_384,
} as const;

export const ROOM_ID = /^[a-z0-9]{10}$/;

/** What people can send with one click. Messages carry the place in this list, so add new ones at the end. */
export const REACTIONS = [
  ["👋", "Wave"],
  ["👍", "Thumbs up"],
  ["❤️", "Heart"],
  ["😂", "Laughing"],
  ["🎉", "Celebrate"],
  ["💪", "You can do it"],
  ["☕", "Coffee"],
  ["😴", "Sleepy"],
] as const;

/** Sent on a timer to keep the connection alive. The room answers without waking up. */
export const HEARTBEAT = "hb";
export const HEARTBEAT_REPLY = "hb-ok";

/** WebSocket close codes the page treats as final, so it doesn't try to reconnect. */
export const CLOSE = { noSuchRoom: 4404, full: 4429, refused: 4401, removed: 4403 } as const;

export interface Voice {
  /** Picked by the browser each time it joins voice. Names one end of a call. */
  session: string;
  /** Stays the same for one browser in every room, so friends keep the volume they set for each other. */
  speaker: string;
  muted: boolean;
  deafened: boolean;
}

export interface Person {
  id: number;
  name: string;
  here: boolean;
  /** Null when they aren't in voice. */
  voice: Voice | null;
  focus: Focus;
}

/** Someone outside the room, asking to come in. */
export interface Visitor {
  id: string;
  name: string;
}

export interface Task {
  id: number;
  person: number;
  text: string;
  /** A short extra line from its owner, or empty. */
  note: string;
  done: boolean;
}

export type ClientMessage =
  /** `key` is a private random value that lets the same browser come back as the same person. */
  | { type: "join"; key: string; name: string }
  | { type: "clock"; sentAt: number }
  | { type: "add"; text: string }
  | { type: "tick"; id: number; done: boolean }
  | { type: "note"; id: number; note: string }
  | { type: "remove"; id: number }
  /** Turns a background sound up, down or off for everyone. */
  | { type: "sound"; id: SoundId; level: number }
  | ({ type: "focus" } & FocusChange)
  /** `from` is the startedAt of the song being skipped, so two people skipping at once skip one song. */
  | { type: "skip"; from: number }
  /** Starts a song from the beginning for everyone. `track` is its place in the playlist. */
  | { type: "pick"; track: number }
  /** Keeps playing the same song for everyone, or goes back to playing them all. */
  | { type: "repeat"; on: boolean }
  /** Changes the scene for everyone. */
  | { type: "scene"; id: SceneId }
  /** Floats an emoji up everyone's screen. Nothing is saved. */
  | { type: "react"; emoji: number }
  /** Lets someone in from the waiting room, or turns them away. */
  | { type: "answer"; id: string; yes: boolean }
  /** Takes someone out of the room. Only the host can. */
  | { type: "remove-person"; id: number }
  /** Joins voice, or updates mute and deafen. */
  | { type: "voice"; voice: Voice | null }
  /** Passed on unread to another browser in voice, to set up a direct call. */
  | { type: "signal"; to: string; data: string };

export type ServerMessage =
  /** `host` is null for a moment when the host has just left. */
  | { type: "state"; you: number; host: number | null; waiting: Visitor[]; play: Play; people: Person[]; tasks: Task[]; sounds: Levels; scene: SceneId }
  /** You're outside. `company` says whether anyone is inside to let you in. */
  | { type: "waiting"; company: boolean }
  /** The host took this person out, so end any call with them straight away. */
  | { type: "removed"; person: number }
  | { type: "reaction"; person: number; emoji: number }
  | { type: "clock"; sentAt: number; now: number }
  | { type: "signal"; from: string; data: string }
  /** The room took this browser out of voice. */
  | { type: "voice-end"; reason: "full" | "moved" }
  | { type: "error"; message: string };

function text(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const clean = value.replace(/\s+/g, " ").trim();
  return clean.length > 0 && clean.length <= max ? clean : null;
}

const within = (value: unknown, min: number, max: number): value is number => typeof value === "number" && value >= min && value <= max;

export const isKey = (value: unknown): value is string => typeof value === "string" && /^[a-zA-Z0-9-]{16,64}$/.test(value);

const shortId = (value: unknown): value is string => typeof value === "string" && /^[a-f0-9]{16}$/.test(value);

/** Checks a raw message from a browser. Returns null for anything malformed. */
export function parseClientMessage(raw: string): ClientMessage | null {
  if (raw.length > LIMITS.signalBytes) return null;
  let m: Record<string, unknown>;
  try {
    m = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof m !== "object" || m === null) return null;
  if (raw.length > LIMITS.messageBytes && m.type !== "signal") return null;
  switch (m.type) {
    case "join": {
      const name = text(m.name, LIMITS.name);
      return name && isKey(m.key) ? { type: "join", key: m.key, name } : null;
    }
    case "add": {
      const task = text(m.text, LIMITS.task);
      return task ? { type: "add", text: task } : null;
    }
    case "tick":
      return Number.isSafeInteger(m.id) && typeof m.done === "boolean"
        ? { type: "tick", id: m.id as number, done: m.done }
        : null;
    case "remove":
      return Number.isSafeInteger(m.id) ? { type: "remove", id: m.id as number } : null;
    case "note": {
      const note = m.note === "" ? "" : text(m.note, LIMITS.note);
      return Number.isSafeInteger(m.id) && note !== null ? { type: "note", id: m.id as number, note } : null;
    }
    case "sound":
      return isSoundId(m.id) && within(m.level, 0, 1) ? { type: "sound", id: m.id, level: Math.round(m.level * 100) / 100 } : null;
    case "focus": {
      const { phase, clock } = m;
      if (phase !== "working" && phase !== "break") return null;
      if (clock === null) return { type: "focus", phase, clock };
      const c = clock as Record<string, unknown> | undefined;
      if (typeof c !== "object" || typeof c.running !== "boolean" || !within(c.spent, 0, LONGEST_COUNT)) return null;
      if (c.length !== null && !within(c.length, MINUTE, LONGEST_TIMER)) return null;
      return { type: "focus", phase, clock: { length: c.length, spent: c.spent, running: c.running } };
    }
    case "skip":
      return Number.isFinite(m.from) ? { type: "skip", from: m.from as number } : null;
    case "pick":
      return Number.isInteger(m.track) && within(m.track, 0, PLAYLIST.length - 1) ? { type: "pick", track: m.track } : null;
    case "repeat":
      return typeof m.on === "boolean" ? { type: "repeat", on: m.on } : null;
    case "scene":
      return isSceneId(m.id) ? { type: "scene", id: m.id } : null;
    case "react":
      return Number.isInteger(m.emoji) && within(m.emoji, 0, REACTIONS.length - 1) ? { type: "react", emoji: m.emoji } : null;
    case "answer":
      return shortId(m.id) && typeof m.yes === "boolean" ? { type: "answer", id: m.id, yes: m.yes } : null;
    case "remove-person":
      return Number.isSafeInteger(m.id) ? { type: "remove-person", id: m.id as number } : null;
    case "clock":
      return Number.isFinite(m.sentAt) ? { type: "clock", sentAt: m.sentAt as number } : null;
    case "voice": {
      if (m.voice === null) return { type: "voice", voice: null };
      const v = m.voice as Record<string, unknown> | undefined;
      if (typeof v !== "object" || !shortId(v.session) || !shortId(v.speaker) || typeof v.muted !== "boolean" || typeof v.deafened !== "boolean") return null;
      return { type: "voice", voice: { session: v.session, speaker: v.speaker, muted: v.muted, deafened: v.deafened } };
    }
    case "signal":
      return shortId(m.to) && typeof m.data === "string" ? { type: "signal", to: m.to, data: m.data } : null;
    default:
      return null;
  }
}
