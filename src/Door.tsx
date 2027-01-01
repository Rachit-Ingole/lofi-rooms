import { useEffect, useRef } from "react";
import type { Visitor } from "../shared/protocol.ts";
import { knock } from "./bell.ts";

interface DoorProps {
  waiting: Visitor[];
  online: boolean;
  onAnswer: (visitor: Visitor, yes: boolean) => void;
}

/** People asking to come in. Anyone inside can answer. */
export function Door({ waiting, online, onAnswer }: DoorProps) {
  const heard = useRef(new Set<string>());
  useEffect(() => {
    if (waiting.some((v) => !heard.current.has(v.id))) knock();
    heard.current = new Set(waiting.map((v) => v.id));
  }, [waiting]);

  // Shown on the tab, because people often study in another window.
  const first = waiting[0]?.name;
  useEffect(() => {
    if (!first) return;
    const title = document.title;
    document.title = `${first} wants to come in`;
    return () => void (document.title = title);
  }, [first]);

  return (
    <div className="door" role="status">
      {waiting.map((visitor) => (
        <div key={visitor.id} className="visitor">
          <p><strong>{visitor.name}</strong> wants to come in</p>
          <button className="no" disabled={!online} aria-label={`Don’t let ${visitor.name} in`} onClick={() => onAnswer(visitor, false)}>No</button>
          <button className="yes" disabled={!online} aria-label={`Let ${visitor.name} in`} onClick={() => onAnswer(visitor, true)}>Let in</button>
        </div>
      ))}
    </div>
  );
}

/** What someone sees while they are outside. */
export function Outside({ status, name, company }: { status: "waiting" | "refused" | "removed"; name: string; company: boolean }) {
  if (status === "waiting") {
    return (
      <main className="cover">
        <div className="card" role="status">
          <h1>Waiting to be let in</h1>
          <p>{company ? `Your friends can see that ${name} is waiting.` : "Nobody is in the room right now. You can come in once someone is there to let you in."}</p>
          <p className="quiet">Keep this page open. You only need to do this once on this browser.</p>
        </div>
      </main>
    );
  }
  return (
    <main className="cover">
      <div className="card">
        <h1>{status === "refused" ? "You weren’t let in" : "You were removed from this room"}</h1>
        <p>If that was a mistake, ask your friend, then try again.</p>
        <button className="primary" onClick={() => location.reload()}>Ask to come in</button>
      </div>
    </main>
  );
}
