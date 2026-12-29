import { useEffect, useRef, useState, type FormEvent } from "react";
import { PLAYLIST } from "../shared/playlist.ts";
import { LIMITS, type Person, type Task } from "../shared/protocol.ts";
import { MissingRoom } from "./App.tsx";
import { RoomConnection, type Snapshot } from "./connection.ts";
import { resetTime } from "./limits.ts";
import { RoomPlayer, type PlayerView } from "./player.ts";

export function Room({ id }: { id: string }) {
  // Reloading the page goes straight back in; opening a new room asks for a name first.
  const joinedKey = `lofi-joined-${id}`;
  const [name, setName] = useState(() => sessionStorage.getItem(joinedKey));
  if (name) return <LiveRoom id={id} name={name} />;
  return (
    <NameForm
      onJoin={(value) => {
        localStorage.setItem("lofi-name", value);
        sessionStorage.setItem(joinedKey, value);
        setName(value);
      }}
    />
  );
}

function NameForm({ onJoin }: { onJoin: (name: string) => void }) {
  const [name, setName] = useState(() => localStorage.getItem("lofi-name") ?? "");
  const clean = name.replace(/\s+/g, " ").trim();
  return (
    <main className="center">
      <form
        className="sheet"
        onSubmit={(event) => {
          event.preventDefault();
          if (clean) onJoin(clean);
        }}
      >
        <h1>Join the room</h1>
        <label htmlFor="name">Your name</label>
        <input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={LIMITS.name} autoComplete="nickname" autoFocus />
        <p className="quiet">Everyone in the room can see your name and your tasks.</p>
        <button className="primary" disabled={!clean}>Join</button>
      </form>
    </main>
  );
}

function LiveRoom({ id, name }: { id: string; name: string }) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [player, setPlayer] = useState<PlayerView | null>(null);
  const connection = useRef<RoomConnection | null>(null);
  const audio = useRef<RoomPlayer | null>(null);

  useEffect(() => {
    const live = new RoomConnection(id, name, setSnapshot);
    const sound = new RoomPlayer(live.now, setPlayer);
    connection.current = live;
    audio.current = sound;
    if (import.meta.env.DEV) Object.assign(window, { lofiPlayer: sound });
    return () => {
      live.close();
      sound.close();
    };
  }, [id, name]);

  const play = snapshot?.room?.play;
  useEffect(() => {
    if (play) audio.current?.setPlay(play);
  }, [play]);

  if (snapshot?.status === "missing") return <MissingRoom />;
  if (snapshot?.status === "full") {
    return (
      <main className="center">
        <div className="sheet">
          <h1>This room is full</h1>
          <p>A room holds {LIMITS.peopleHere} people at once. Reload the page to try again when someone leaves.</p>
        </div>
      </main>
    );
  }

  const room = snapshot?.room;
  if (!room) {
    return (
      <main className="center">
        <div className="sheet" role="status">
          <h1>Joining the room…</h1>
          {snapshot && snapshot.failures > 1 && <p>{unreachable()}</p>}
        </div>
      </main>
    );
  }

  const online = snapshot.status === "open";
  const me = room.people.find((p) => p.id === room.you);
  const others = room.people.filter((p) => p.id !== room.you).sort((a, b) => Number(b.here) - Number(a.here));
  const tasksOf = (person: Person) => room.tasks.filter((t) => t.person === person.id);
  const send = connection.current!;

  return (
    <main className="room">
      <header>
        <h1>Lofi Rooms</h1>
        <CopyLink />
      </header>

      {(snapshot.error || !online) && (
        <p className="notice" role="alert">
          {!online ? (snapshot.failures > 3 ? unreachable() : "Connection lost. Reconnecting…") : snapshot.error}
        </p>
      )}

      <section className="people" aria-label="People and tasks">
        {me && (
          <Card person={me} you>
            <Tasks
              tasks={tasksOf(me)}
              disabled={!online}
              onTick={(task) => send.send({ type: "tick", id: task.id, done: !task.done })}
              onRemove={(task) => send.send({ type: "remove", id: task.id })}
            />
            <AddTask disabled={!online} onAdd={(text) => send.send({ type: "add", text })} />
          </Card>
        )}
        {others.map((person) => (
          <Card key={person.id} person={person}>
            <Tasks tasks={tasksOf(person)} />
          </Card>
        ))}
        {others.length === 0 && <p className="alone">It’s just you so far. Copy the room link and send it to a friend.</p>}
      </section>

      <PlayerBar
        view={player}
        canSkip={online}
        onStart={() => audio.current?.start()}
        onStop={() => audio.current?.stop()}
        onVolume={(v) => audio.current?.setVolume(v)}
        onSkip={() => send.send({ type: "skip", from: room.play.startedAt })}
      />
    </main>
  );
}

function unreachable(): string {
  return `The room can’t be reached. Still trying. If this lasts, the site has probably hit its free daily limit, which resets at ${resetTime()}.`;
}

function CopyLink() {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setFailed(true);
    }
  }
  if (failed) return <input className="link" readOnly value={location.href} onFocus={(e) => e.target.select()} aria-label="Room link" autoFocus />;
  return <button onClick={copy} aria-live="polite">{copied ? "Link copied" : "Copy room link"}</button>;
}

function Card({ person, you, children }: { person: Person; you?: boolean; children: React.ReactNode }) {
  return (
    <article className={person.here ? "card" : "card away"}>
      <h2>
        {person.name}
        {you && <span> (you)</span>}
        {!person.here && <span> (away)</span>}
      </h2>
      {children}
    </article>
  );
}

function Tasks(props: { tasks: Task[]; disabled?: boolean; onTick?: (task: Task) => void; onRemove?: (task: Task) => void }) {
  const { tasks, disabled, onTick, onRemove } = props;
  if (tasks.length === 0) return onTick ? null : <p className="quiet">No tasks yet</p>;
  return (
    <ul>
      {tasks.map((task) => (
        <li key={task.id} className={task.done ? "done" : undefined}>
          <label>
            <input type="checkbox" checked={task.done} disabled={disabled || !onTick} onChange={() => onTick?.(task)} />
            <span>{task.text}</span>
          </label>
          {onRemove && (
            <button className="remove" disabled={disabled} onClick={() => onRemove(task)} aria-label={`Remove ${task.text}`}>
              ×
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

function AddTask({ disabled, onAdd }: { disabled: boolean; onAdd: (text: string) => void }) {
  const [text, setText] = useState("");
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!text.trim()) return;
    onAdd(text.trim());
    setText("");
  }
  return (
    <form className="add" onSubmit={submit}>
      <input value={text} onChange={(e) => setText(e.target.value)} maxLength={LIMITS.task} placeholder="What are you working on?" aria-label="New task" />
      <button disabled={disabled || !text.trim()}>Add</button>
    </form>
  );
}

function PlayerBar(props: {
  view: PlayerView | null;
  canSkip: boolean;
  onStart: () => void;
  onStop: () => void;
  onSkip: () => void;
  onVolume: (volume: number) => void;
}) {
  const { view, canSkip, onStart, onStop, onSkip, onVolume } = props;
  const [volume, setVolume] = useState(1);
  const track = view?.track == null ? null : PLAYLIST[view.track]!;
  const waiting = !view?.ready;
  return (
    <footer className="player" aria-label="Music">
      <button className="primary" onClick={view?.playing ? onStop : onStart} disabled={waiting && !view?.playing}>
        {view?.playing ? "Pause" : waiting ? "Loading…" : "Play"}
      </button>
      <div className="song">
        <strong>{track?.title ?? "Finding the song"}</strong>
        <span>{view?.failed ? "The song didn’t download. Trying again." : track?.artist}</span>
      </div>
      <button onClick={onSkip} disabled={!canSkip}>Skip for everyone</button>
      <label className="volume">
        Volume
        <input
          type="range" min="0" max="1" step="0.01" value={volume}
          onChange={(e) => {
            setVolume(e.target.valueAsNumber);
            onVolume(e.target.valueAsNumber);
          }}
        />
      </label>
    </footer>
  );
}
