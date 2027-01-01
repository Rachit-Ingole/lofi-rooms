import { useEffect, useState, type ReactNode } from "react";
import { elapsed, isOver, LONGEST_TIMER, MINUTE, shownSeconds, switchPhase, type Clock, type Focus, type FocusChange, type Phase } from "../shared/focus.ts";
import { alertSetting, canAlert, later, setAlerts, showAlert } from "./alerts.ts";
import { prepareBell, ring } from "./bell.ts";

type Now = () => number | null;

const LENGTHS = "lofi-timer";
const PRESETS: Record<Phase, readonly number[]> = { working: [25, 50, 90], break: [5, 10, 15] };

function savedLengths(): Record<Phase, number> {
  const usual = { working: 25, break: 5 };
  try {
    return { ...usual, ...(JSON.parse(localStorage.getItem(LENGTHS) ?? "{}") as Partial<Record<Phase, number>>) };
  } catch {
    return usual;
  }
}

function format(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor(seconds / 60) % 60;
  const s = String(seconds % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

/** The seconds a clock shows. Null without a clock, or until the room's time is known. */
function useSeconds(clock: Clock | null, now: Now): number | null {
  const read = () => {
    const time = now();
    return clock && time !== null ? shownSeconds(clock, time) : null;
  };
  const [, setSeconds] = useState(read);
  const running = clock?.startedAt != null;
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setSeconds(read()), 200);
    return () => clearInterval(timer);
  });
  return read();
}

export function ClockText({ clock, now, before = "" }: { clock: Clock | null; now: Now; before?: string }) {
  const seconds = useSeconds(clock, now);
  if (!clock || seconds === null || (clock.length !== null && seconds === 0)) return null;
  const paused = clock.startedAt === null;
  return <span className="clock">{before}{paused && <i role="img" aria-label="Paused" title="Paused" />}{format(seconds)}</span>;
}

/** Rings when your own timer ends. Returns whether it has ended. */
export function useAlarm({ phase, clock }: Focus, now: Now): boolean {
  const [, refresh] = useState(0);
  const time = now();
  const over = time !== null && isOver(clock, time);
  const { length = null, startedAt = null, spent = 0 } = clock ?? {};
  const known = time !== null;
  useEffect(() => {
    const current = now();
    if (length === null || startedAt === null || current === null) return;
    const left = length - elapsed({ length, startedAt, spent }, current);
    if (left <= 0) return;
    return later(left + 20, () => {
      ring();
      showAlert("Time’s up", phase === "working" ? "Good work. Time for a break?" : "Break’s over. Ready to go again?");
      refresh((n) => n + 1);
    });
  }, [length, startedAt, spent, known, now, phase]);
  useEffect(() => {
    if (!over) return;
    const title = document.title;
    document.title = "Time’s up";
    return () => void (document.title = title);
  }, [over]);
  return over;
}

interface TimerProps {
  focus: Focus;
  over: boolean;
  now: Now;
  online: boolean;
  onChange: (change: FocusChange) => void;
}

/** Your timer or stopwatch, and whether you are working or on a break. */
export function TimerPanel({ focus, over, now, online, onChange }: TimerProps) {
  const { phase, clock } = focus;
  const [lengths, setLengths] = useState(savedLengths);
  const [countsUp, setCountsUp] = useState(false);
  const stopwatch = clock ? clock.length === null : countsUp;
  const seconds = useSeconds(clock, now);
  const minutes = lengths[phase];
  const running = clock?.startedAt != null && !over;
  const other: Phase = phase === "working" ? "break" : "working";

  function setMinutes(value: number) {
    const next = { ...lengths, [phase]: Math.min(LONGEST_TIMER / MINUTE, Math.max(1, value)) };
    localStorage.setItem(LENGTHS, JSON.stringify(next));
    setLengths(next);
  }
  function goTo(next: Phase) {
    const time = now();
    if (next === phase || time === null) return;
    prepareBell();
    onChange(switchPhase(focus, next, lengths[next] * MINUTE, time));
  }
  function startOrPause() {
    const time = now();
    if (time === null) return;
    prepareBell(); // From a click, so the browser lets it ring later
    if (!clock) onChange({ phase, clock: { length: stopwatch ? null : minutes * MINUTE, spent: 0, running: true } });
    else onChange({ phase, clock: { length: clock.length, spent: elapsed(clock, time), running: !running } });
  }
  const reset = () => onChange({ phase, clock: null });

  const step = minutes < 10 ? 1 : 5;
  return (
    <div id="timer" popover="auto" className="panel timer">
      <h2>Timer</h2>
      <Pick label="What you’re doing" name="phase" value={phase} disabled={!online} onPick={goTo} options={[["working", "Working"], ["break", "On break"]]} />
      <p className="quiet">Everyone sees this and your time next to your name.</p>

      <div className="face-row">
        {!clock && !stopwatch && <button className="step" aria-label={`${step} minutes less`} disabled={minutes <= 1} onClick={() => setMinutes(minutes <= 10 ? minutes - 1 : minutes - 5)}>−</button>}
        <Digits text={format(clock ? (seconds ?? 0) : stopwatch ? 0 : minutes * 60)} />
        {!clock && !stopwatch && <button className="step" aria-label={`${step} minutes more`} disabled={minutes * MINUTE >= LONGEST_TIMER} onClick={() => setMinutes(minutes + step)}>+</button>}
      </div>

      {over ? (
        <>
          <p className="over" role="alert">Time’s up</p>
          <div className="pair">
            <button className="secondary" disabled={!online} onClick={reset}>Done</button>
            <button className="primary" disabled={!online} onClick={() => goTo(other)}>{other === "break" ? "Take a break" : "Back to work"}</button>
          </div>
        </>
      ) : (
        <>
          {!clock && (
            <div className="setup">
              <Pick label="Kind of clock" name="kind" value={stopwatch ? "up" : "down"} onPick={(kind) => setCountsUp(kind === "up")} options={[["down", "Timer"], ["up", "Stopwatch"]]} />
              {!stopwatch && (
                <div className="presets">
                  {PRESETS[phase].map((m) => <button key={m} aria-pressed={m === minutes} onClick={() => setMinutes(m)}>{m} min</button>)}
                </div>
              )}
            </div>
          )}
          <div className={clock ? "pair" : "single"}>
            {clock && <button className="secondary" disabled={!online} onClick={reset}>Reset</button>}
            <button className="primary" disabled={!online} onClick={startOrPause}>{running ? "Pause" : clock ? "Resume" : "Start"}</button>
          </div>
        </>
      )}
      {canAlert && <AlertChoice />}
    </div>
  );
}

function AlertChoice() {
  const [setting, setSetting] = useState(alertSetting);
  return (
    <>
      <label className="alerts">
        <input type="checkbox" checked={setting === "on"} disabled={setting === "blocked"} onChange={(e) => void setAlerts(e.target.checked).then(setSetting)} />
        Show an alert when time’s up
      </label>
      {setting === "blocked" && <p className="quiet">Your browser is blocking alerts from this site. You can allow them from the icon beside the address.</p>}
    </>
  );
}

/** Each figure keeps its own width, so the time doesn't wobble as it changes. */
function Digits({ text }: { text: string }) {
  return (
    <div className="digits" role="timer" aria-label={text}>
      {[...text].map((c, i) => <span key={text.length - i} aria-hidden="true" data-colon={c === ":" || undefined}>{c}</span>)}
    </div>
  );
}

function Pick<T extends string>(props: { label: string; name: string; value: T; options: readonly (readonly [T, ReactNode])[]; onPick: (value: T) => void; disabled?: boolean }) {
  const { label, name, value, options, onPick, disabled } = props;
  return (
    <div className="pick" role="radiogroup" aria-label={label}>
      {options.map(([id, text]) => (
        <label key={id}>
          <input type="radio" name={name} checked={id === value} disabled={disabled} onChange={() => onPick(id)} />
          <span>{text}</span>
        </label>
      ))}
    </div>
  );
}
