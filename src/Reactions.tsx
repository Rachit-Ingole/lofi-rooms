import { useEffect, useRef, useState, type CSSProperties } from "react";
import { REACTIONS, type Person } from "../shared/protocol.ts";
import type { RoomConnection } from "./connection.ts";

/** More than this at once is just a blur. */
const MOST = 14;
/** Holding down Enter shouldn't use up what the room allows each person to send. */
const PAUSE_MS = 180;

interface Floating {
  key: number;
  person: number;
  emoji: number;
  /** Where it rises, from -1 on the left to 1 on the right. */
  side: number;
}

/** Everyone's emojis, floating up above the bar. */
export function Reactions({ connection, people, you }: { connection: RoomConnection; people: Person[]; you: number }) {
  const [floating, setFloating] = useState<Floating[]>([]);
  const count = useRef(0);
  useEffect(() => {
    connection.onReaction = (person, emoji) => {
      if (!REACTIONS[emoji]) return; // From a newer version of the site
      const key = count.current++;
      const next = { key, person, emoji, side: ((key * 0.618 + 0.5) % 1) * 2 - 1 }; // Steps that land far from the last few
      setFloating((old) => [...old, next].slice(-MOST));
    };
    return () => {
      connection.onReaction = null;
    };
  }, [connection]);

  return (
    <div className="reactions" role="log" aria-label="Reactions">
      {floating.map(({ key, person, emoji, side }) => (
        <p key={key} style={{ "--side": side } as CSSProperties} onAnimationEnd={() => setFloating((old) => old.filter((f) => f.key !== key))}>
          <span role="img" aria-label={REACTIONS[emoji]![1]}>{REACTIONS[emoji]![0]}</span>
          <small>{person === you ? "You" : people.find((p) => p.id === person)?.name}</small>
        </p>
      ))}
    </div>
  );
}

export function ReactionPanel({ online, onReact }: { online: boolean; onReact: (emoji: number) => void }) {
  const last = useRef(0);
  return (
    <div id="react" popover="auto" className="panel react" role="group" aria-label="Send a reaction">
      {REACTIONS.map(([emoji, name], i) => (
        <button
          key={name} aria-label={name} title={name} disabled={!online}
          onClick={() => {
            if (performance.now() - last.current < PAUSE_MS) return;
            last.current = performance.now();
            onReact(i);
          }}
        >
          {emoji}
        </button>
      ))}
    </div>
  );
}
