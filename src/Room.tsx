import { useCallback, useEffect, useRef, useState } from "react";
import { PLAYLIST } from "../shared/playlist.ts";
import { LIMITS } from "../shared/protocol.ts";
import { mixer, useRaining } from "./ambience/mixer.ts";
import { MissingRoom } from "./RoomPage.tsx";
import { RoomConnection, type Snapshot } from "./connection.ts";
import { Dock } from "./Dock.tsx";
import { Door, Outside } from "./Door.tsx";
import { resetTime } from "./limits.ts";
import { People } from "./People.tsx";
import { useAwake, useMediaControls } from "./phone.ts";
import { RoomPlayer, type PlayerView } from "./player.ts";
import { ReactionPanel, Reactions } from "./Reactions.tsx";
import { SCENES, spotsIn, type Scene } from "./scenes/scenes.ts";
import { Hotspots, type Beat } from "./scenes/Stage.tsx";
import type { Focus } from "../shared/focus.ts";
import { ClockText, TimerPanel, useAlarm } from "./Timer.tsx";
import { useIdle } from "./useIdle.ts";
import { VoiceButton, VoicePanel } from "./voice/VoicePanel.tsx";
import { VoiceChat, type VoiceView } from "./voice/voice.ts";

const NO_FOCUS: Focus = { phase: "working", clock: null };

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

  const readClock = useCallback(() => connection.current?.now() ?? null, []);

  useEffect(() => {
    const live = new RoomConnection(id, name, setSnapshot);
    const sound = new RoomPlayer(live.now, setPlayer);
    connection.current = live;
    audio.current = sound;
    chat.current = new VoiceChat(live, setVoice);
    const disconnect = mixer.connect((sound, level) => live.send({ type: "sound", id: sound, level }));
    if (import.meta.env.DEV) Object.assign(window, { lofiPlayer: sound, lofiVoice: chat.current, lofiMixer: mixer });
    return () => {
      disconnect();
      chat.current?.close();
      live.close();
      sound.close();
    };
  }, [id, name]);

  const me = snapshot?.room?.people.find((p) => p.id === snapshot.room!.you);
  const timeUp = useAlarm(me?.focus ?? NO_FOCUS, readClock);
  const idle = useIdle(player?.playing === true && snapshot?.status === "open" && !timeUp);

  const play = snapshot?.room?.play;
  useEffect(() => {
    if (play) audio.current?.setPlay(play);
  }, [play]);

  function startMusic() {
    audio.current?.start();
    mixer.start();
  }
  const skip = () => play && connection.current?.send({ type: "skip", from: play.startedAt });
  const listening = player?.playing === true;
  useMediaControls(listening && player.track !== null ? PLAYLIST[player.track]!.title : null, `/scenes/${scene.id}/still.webp`, listening, { onPlay: startMusic, onPause: () => audio.current?.stop(), onSkip: skip });
  useAwake(snapshot?.room != null && (listening || me?.focus.clock?.startedAt != null || (voice?.status ?? "out") !== "out"));

  const roomState = snapshot?.room ?? null;
  useEffect(() => {
    chat.current?.sync(roomState);
    if (roomState) mixer.sync(roomState.sounds);
  }, [roomState]);

  const inside = roomState !== null;
  useEffect(() => {
    if (inside) return () => { // Removed, so go quiet
      audio.current?.stop();
      chat.current?.leave();
    };
  }, [inside]);

  const sceneId = roomState?.scene;
  useEffect(() => {
    const shared = SCENES.find((s) => s.id === sceneId);
    if (shared) onScene(shared);
  }, [sceneId, onScene]);

  const raining = useRaining();
  useEffect(() => mixer.hearOnly(inside ? spotsIn(scene, raining).map((s) => s.sound) : []), [scene, inside, raining]);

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

  if (snapshot?.status === "waiting" || snapshot?.status === "refused" || snapshot?.status === "removed") {
    return <Outside status={snapshot.status} name={name} company={snapshot.company} />;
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
  const focus = me?.focus ?? NO_FOCUS;
  const send = connection.current!;
  const problem = !online ? (snapshot.failures > 3 ? unreachable() : "Connection lost. Reconnecting…") : (snapshot.error ?? (voice?.status === "out" ? voice.notice : null));
  const voiceProps = { chat: chat.current, view: voice, people: room.people, open: voiceOpen };

  return (
    <main className="room" data-idle={idle || undefined}>
      <Hotspots scene={scene} disabled={!online} />
      <div className="middle">
        <Door waiting={room.waiting} online={online} onAnswer={(visitor, yes) => send.send({ type: "answer", id: visitor.id, yes })} />
        {problem && <p className="notice" role="alert">{problem}</p>}
      </div>

      <div className="tops">
        <VoicePanel {...voiceProps} you={room.you} />
        {tasksOpen && (
          <People
            people={room.people} tasks={room.tasks} you={room.you} host={room.host} online={online} now={readClock}
            onAdd={(text) => send.send({ type: "add", text })}
            onTick={(task) => send.send({ type: "tick", id: task.id, done: !task.done })}
            onNote={(task, note) => send.send({ type: "note", id: task.id, note })}
            onRemove={(task) => send.send({ type: "remove", id: task.id })}
            onRemovePerson={(person) => send.send({ type: "remove-person", id: person.id })}
          />
        )}
      </div>

      <Reactions connection={send} people={room.people} you={room.you} />
      <Dock
        view={player}
        online={online}
        tasksLeft={room.tasks.filter((t) => t.person === room.you && !t.done).length}
        tasksOpen={tasksOpen}
        onTasks={() => setTasksOpen(!tasksOpen)}
        scene={scene}
        onScene={(next) => send.send({ type: "scene", id: next.id })}
        onPlay={startMusic}
        onPause={() => audio.current?.stop()}
        onPick={(track) => {
          send.send({ type: "pick", track });
          const now = readClock();
          if (now !== null) audio.current?.setPlay({ ...room.play, track, startedAt: now }); // Without waiting for the room to answer
          startMusic(); // Whoever picks a song wants to hear it
        }}
        repeat={room.play.repeat ?? false}
        onRepeat={() => send.send({ type: "repeat", on: !room.play.repeat })}
        onSkip={skip}
        onVolume={(v) => audio.current?.setVolume(v)}
        voice={<VoiceButton {...voiceProps} onOpen={setVoiceOpen} online={online} />}
        clock={timeUp ? "Time’s up" : focus.clock && <ClockText clock={focus.clock} now={readClock} />}
      />
      <ReactionPanel online={online} onReact={(emoji) => send.send({ type: "react", emoji })} />
      <TimerPanel focus={focus} over={timeUp} now={readClock} online={online} onChange={(change) => send.send({ type: "focus", ...change })} />
    </main>
  );
}

function unreachable(): string {
  return `The room can’t be reached. Still trying. If this lasts, the site has probably hit its free daily limit, which resets at ${resetTime()}.`;
}
