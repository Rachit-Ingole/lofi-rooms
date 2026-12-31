import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { playAt } from "../../shared/playback.ts";
import { PLAYLIST } from "../../shared/playlist.ts";
import { mp3Seconds } from "./mp3.ts";

const three = [10_000, 20_000, 30_000].map((durationMs) => ({ title: "", artist: "", file: "", durationMs, bpm: 80 }));

describe("playAt", () => {
  test("stays on the song until it ends", () => {
    expect(playAt({ track: 0, startedAt: 1000 }, 10_999, three)).toEqual({ track: 0, startedAt: 1000 });
  });
  test("moves to the next song exactly when one ends", () => {
    expect(playAt({ track: 0, startedAt: 1000 }, 11_000, three)).toEqual({ track: 1, startedAt: 11_000 });
  });
  test("loops back to the first song", () => {
    expect(playAt({ track: 2, startedAt: 0 }, 30_000, three)).toEqual({ track: 0, startedAt: 30_000 });
  });
  test("handles a room left alone for a year", () => {
    const now = 365 * 86_400_000 + 12_345;
    const play = playAt({ track: 1, startedAt: 0 }, now, three);
    expect(play.startedAt).toBeLessThanOrEqual(now);
    expect(now - play.startedAt).toBeLessThan(three[play.track]!.durationMs);
  });
  test("gives the same answer from an old or a rolled-forward starting point", () => {
    const first = playAt({ track: 0, startedAt: 0 }, 95_000, three);
    expect(playAt(first, 200_000, three)).toEqual(playAt({ track: 0, startedAt: 0 }, 200_000, three));
  });
  test("plays the same song again and again on repeat", () => {
    expect(playAt({ track: 1, startedAt: 0, repeat: true }, 19_999, three)).toEqual({ track: 1, startedAt: 0, repeat: true });
    expect(playAt({ track: 1, startedAt: 0, repeat: true }, 85_000, three)).toEqual({ track: 1, startedAt: 80_000, repeat: true });
  });
  test("copes with a clock slightly behind the start of a skipped song", () => {
    expect(playAt({ track: 1, startedAt: 1000 }, 990, three)).toEqual({ track: 1, startedAt: 1000 });
  });
});

test.each(PLAYLIST)("$title has the listed length", (track) => {
  const seconds = mp3Seconds(readFileSync(new URL(`../../public${track.file}`, import.meta.url)));
  expect(Math.abs(seconds * 1000 - track.durationMs)).toBeLessThan(100); // MP3 rounds up to whole frames and adds a little padding
});
