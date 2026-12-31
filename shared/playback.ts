import type { Track } from "./playlist.ts";

/** A track in the playlist and the moment (room clock, ms) it began. */
export interface Play {
  track: number;
  startedAt: number;
  /** The same song plays again when it ends, instead of the next one. */
  repeat?: boolean;
}

/**
 * Rolls a stored play forward to whatever is on at `now`. The playlist loops, so the room never
 * needs a timer or a saved update when a song ends: everyone works out the same answer.
 */
export function playAt(play: Play, now: number, playlist: readonly Track[]): Play {
  let track = play.track % playlist.length;
  const total = play.repeat ? playlist[track]!.durationMs : playlist.reduce((sum, t) => sum + t.durationMs, 0);
  let startedAt = play.startedAt;
  if (now > startedAt) startedAt += Math.floor((now - startedAt) / total) * total;
  while (now >= startedAt + playlist[track]!.durationMs) {
    startedAt += playlist[track]!.durationMs;
    track = (track + 1) % playlist.length;
  }
  return { ...play, track, startedAt };
}
