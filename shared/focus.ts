export type Phase = "working" | "break";

/** A timer counts down from its length. A stopwatch has no length and counts up. */
export interface Clock {
  length: number | null;
  /** On the room's clock, or null while paused. */
  startedAt: number | null;
  /** Milliseconds already counted before startedAt. */
  spent: number;
}

/** What someone is doing. Everyone in the room can see it. */
export interface Focus {
  phase: Phase;
  clock: Clock | null;
}

/** A change to it. The room fills in the start time, because computer clocks don't agree. */
export interface FocusChange {
  phase: Phase;
  clock: { length: number | null; spent: number; running: boolean } | null;
}

export const MINUTE = 60_000;
export const LONGEST_TIMER = 180 * MINUTE;
/** A stopwatch someone forgot about stops counting here. */
export const LONGEST_COUNT = 100 * 60 * MINUTE;

export function elapsed(clock: Clock, now: number): number {
  const total = clock.spent + (clock.startedAt === null ? 0 : Math.max(0, now - clock.startedAt));
  return Math.min(total, clock.length ?? LONGEST_COUNT);
}

export const isOver = (clock: Clock | null, now: number): boolean => clock?.length != null && elapsed(clock, now) >= clock.length;

/** The seconds to show. A timer rounds up, so it reads 0:00 only once it has ended. */
export function shownSeconds(clock: Clock, now: number): number {
  const passed = elapsed(clock, now);
  return clock.length === null ? Math.floor(passed / 1000) : Math.ceil((clock.length - passed) / 1000);
}

/**
 * Moves between working and a break. A timer that was going starts again with the other phase's length.
 * A stopwatch measures work, so it waits during breaks.
 */
export function switchPhase(focus: Focus, phase: Phase, length: number, now: number): FocusChange {
  const { clock } = focus;
  if (!clock) return { phase, clock: null };
  if (clock.length === null) return { phase, clock: { length: null, spent: elapsed(clock, now), running: phase === "working" } };
  return { phase, clock: clock.startedAt === null ? null : { length, spent: 0, running: true } };
}
