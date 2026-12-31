import { useEffect, useRef, useState, type FormEvent } from "react";
import { PLAYLIST } from "../shared/playlist.ts";
import { LIMITS, type Person as RoomPerson, type Task } from "../shared/protocol.ts";
import { mixer } from "./ambience/mixer.ts";
import { MissingRoom } from "./App.tsx";
import { RoomConnection, type Snapshot } from "./connection.ts";
import { Dock } from "./Dock.tsx";
import { resetTime } from "./limits.ts";
import { RoomPlayer, type PlayerView } from "./player.ts";
import type { Scene } from "./scenes/scenes.ts";
import { Hotspots, type Beat } from "./scenes/Stage.tsx";
import { useIdle } from "./useIdle.ts";
import { VoiceButton, VoicePanel } from "./voice/VoicePanel.tsx";
import { VoiceChat, type VoiceView } from "./voice/voice.ts";

interface RoomProps {
  id: string;
  scene: Scene;
  onScene: (scene: Scene) => void;
  onBeat: (beat: Beat | null) => void;
}

export function Room(props: RoomProps) {
  const { id } = props;
  // Reloading the page goes straight back in; opening a new room asks for a name first.
  const joinedKey = `lofi-joined-${id}`;
  const [name, setName] = useState(() => sessionStorage.getItem(joinedKey));
  if (name) return <LiveRoom {...props} name={name} />;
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
    <main className="cover">
      <form
        className="card"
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

function LiveRoom({ id, name, scene, onScene, onBeat }: RoomProps & { name: string }) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [player, setPlayer] = useState<PlayerView | null>(null);
  const connection = useRef<RoomConnection | null>(null);
  const audio = useRef<RoomPlayer | null>(null);
  const chat = useRef<VoiceChat | null>(null);
  const [voice, setVoice] = useState<VoiceView | null>(null);
  const [voiceOpen, setVoiceOpen] = useState(true);
  const [tasksOpen, setTasksOpen] = useState(() => window.innerWidth > 760);

  useEffect(() => {
    const live = new RoomConnection(id, name, setSnapshot);
    const sound = new RoomPlayer(live.now, setPlayer);
    connection.current = live;
    audio.current = sound;
    chat.current = new VoiceChat(live, setVoice);
    if (import.meta.env.DEV) Object.assign(window, { lofiPlayer: sound, lofiVoice: chat.current });
    return () => {
      chat.current?.close();
      live.close();
      sound.close();
    };
  }, [id, name]);

  const idle = useIdle(player?.playing === true && snapshot?.status === "open");

  const play = snapshot?.room?.play;
  useEffect(() => {
    if (play) audio.current?.setPlay(play);
  }, [play]);

  const roomState = snapshot?.room ?? null;
  useEffect(() => chat.current?.sync(roomState), [roomState]);

  // Something needs saying, such as a microphone that was unplugged.
  useEffect(() => {
    if (voice?.notice) setVoiceOpen(true);
  }, [voice?.notice]);

  // Works out the beat from the room's clock, so everyone's capybara nods together.
  const playing = player?.playing === true && player.ready;
  const songStart = player?.startedAt ?? null;
  const bpm = player?.track == null ? null : PLAYLIST[player.track]!.bpm;
  useEffect(() => {
    const now = connection.current?.now();
    onBeat(playing && bpm && songStart !== null && now != null ? { seconds: 60 / bpm, from: (performance.now() - (now - songStart)) / 1000 } : null);
  }, [playing, bpm, songStart, onBeat]);
  useEffect(() => () => onBeat(null), [onBeat]);

  if (snapshot?.status === "missing") return <MissingRoom />;
  if (snapshot?.status === "full") {
    return (
      <main className="cover">
        <div className="card">
          <h1>This room is full</h1>
          <p>A room holds {LIMITS.peopleHere} people at once. Reload the page to try again when someone leaves.</p>
        </div>
      </main>
    );
  }

  const room = snapshot?.room;
  if (!room) {
    return (
      <main className="cover">
        <div className="card" role="status">
          <h1>Joining the room…</h1>
          {snapshot && snapshot.failures > 1 && <p>{unreachable()}</p>}
        </div>
      </main>
    );
  }

  const online = snapshot.status === "open";
  const me = room.people.find((p) => p.id === room.you);
  const others = room.people.filter((p) => p.id !== room.you).sort((a, b) => Number(b.here) - Number(a.here));
  const tasksOf = (person: RoomPerson) => room.tasks.filter((t) => t.person === person.id);
  const send = connection.current!;
  const problem = !online ? (snapshot.failures > 3 ? unreachable() : "Connection lost. Reconnecting…") : (snapshot.error ?? (voice?.status === "out" ? voice.notice : null));
  const voiceProps = { chat: chat.current, view: voice, people: room.people, open: voiceOpen };

  return (
    <main className="room" data-idle={idle || undefined}>
      <Hotspots scene={scene} />
      {problem && <p className="notice" role="alert">{problem}</p>}

      <div className="tops">
        <VoicePanel {...voiceProps} you={room.you} />
        {tasksOpen && <section className="people" aria-label="People and tasks">
          {me && (
            <Person person={me} tasks={tasksOf(me)} you>
              <Tasks
                tasks={tasksOf(me)}
                disabled={!online}
                onTick={(task) => send.send({ type: "tick", id: task.id, done: !task.done })}
                onRemove={(task) => send.send({ type: "remove", id: task.id })}
              />
              <AddTask disabled={!online} onAdd={(text) => send.send({ type: "add", text })} />
            </Person>
          )}
          {others.map((person) => (
            <Person key={person.id} person={person} tasks={tasksOf(person)}>
              <Tasks tasks={tasksOf(person)} />
            </Person>
          ))}
          {others.length === 0 && <p className="quiet">Just you so far. Press Invite and send the link to a friend.</p>}
        </section>}
      </div>

      <Dock
        view={player}
        online={online}
        tasksLeft={me ? tasksOf(me).filter((t) => !t.done).length : 0}
        tasksOpen={tasksOpen}
        onTasks={() => setTasksOpen(!tasksOpen)}
        scene={scene}
        onScene={onScene}
        onPlay={() => {
          audio.current?.start();
          mixer.start();
        }}
        onPause={() => audio.current?.stop()}
        onSkip={() => send.send({ type: "skip", from: room.play.startedAt })}
        onVolume={(v) => audio.current?.setVolume(v)}
        voice={<VoiceButton {...voiceProps} onOpen={setVoiceOpen} online={online} />}
      />
    </main>
  );
}

function unreachable(): string {
  return `The room can’t be reached. Still trying. If this lasts, the site has probably hit its free daily limit, which resets at ${resetTime()}.`;
}

function Person(props: { person: RoomPerson; tasks: Task[]; you?: boolean; children: React.ReactNode }) {
  const { person, tasks, you, children } = props;
  const done = tasks.filter((t) => t.done).length;
  return (
    <article className={person.here ? undefined : "away"}>
      <h2>
        <span>
          {person.name}
          {you && <small> you</small>}
          {!person.here && <small> away</small>}
        </span>
        {tasks.length > 0 && <small aria-label={`${done} of ${tasks.length} done`}>{done}/{tasks.length}</small>}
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
      <input value={text} onChange={(e) => setText(e.target.value)} maxLength={LIMITS.task} placeholder="Add a task" aria-label="New task" enterKeyHint="done" />
      {text.trim() && <button disabled={disabled}>Add</button>}
    </form>
  );
}
