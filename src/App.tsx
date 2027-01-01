import { useCallback, useState, type CSSProperties } from "react";
import { ROOM_ID } from "../shared/protocol.ts";
import { useRaining } from "./ambience/mixer.ts";
import { personKey } from "./connection.ts";
import { resetTime } from "./limits.ts";
import { Room } from "./Room.tsx";
import { savedScene, type Scene } from "./scenes/scenes.ts";
import { Stage, type Beat } from "./scenes/Stage.tsx";

/** Where tips go, such as "https://justathanks.com/yourname". The link stays hidden while this is empty. */
const SUPPORT_URL: string = "https://justathanks.com/lofirooms";

export function App() {
  const id = location.pathname.match(/^\/r\/([^/]+)\/?$/)?.[1];
  const [scene, setScene] = useState(savedScene);
  const raining = useRaining();
  const [beat, setBeat] = useState<Beat | null>(null);
  const show = useCallback((next: Scene) => {
    localStorage.setItem("lofi-scene", next.id);
    setScene(next);
  }, []);
  return (
    <div style={{ "--accent": scene.accent, "--phone": (raining && scene.rain?.phone) || scene.phone } as CSSProperties}>
      <Stage scene={scene} beat={beat} />
      {id === undefined ? <Home /> : ROOM_ID.test(id) ? <Room id={id} scene={scene} onScene={show} onBeat={setBeat} /> : <MissingRoom />}
    </div>
  );
}

function Home() {
  return (
    <main className="cover">
      <div className="card">
        <h1>Lofi Rooms</h1>
        <p>Study with friends. Same song, same moment, and everyone’s tasks in view.</p>
        <CreateRoom />
        <p className="quiet">No account needed. If a friend sent you a link, just open it.</p>
        <nav className="links" aria-label="More">
          <a href="/about">About</a>
          <a href="/privacy">Privacy</a>
          {SUPPORT_URL && <a href={SUPPORT_URL} target="_blank" rel="noreferrer">Support this site</a>}
        </nav>
      </div>
    </main>
  );
}

export function MissingRoom() {
  return (
    <main className="cover">
      <div className="card">
        <h1>This room doesn’t exist</h1>
        <p>Check the link with whoever sent it, or start a room of your own. Rooms are deleted when nobody opens them for 30 days.</p>
        <CreateRoom />
      </div>
    </main>
  );
}

function CreateRoom() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/rooms", { method: "POST", body: JSON.stringify({ key: personKey() }) }); // Makes this browser the host
      if (response.status === 429) {
        setError("You’ve made a lot of rooms in a short time. Wait a minute, then try again.");
        setBusy(false);
        return;
      }
      if (!response.ok) throw new Error(String(response.status));
      const { id } = (await response.json()) as { id: string };
      location.assign(`/r/${id}`);
    } catch {
      setError(
        navigator.onLine
          ? `The room couldn’t be created. Try again, and if it keeps failing the site has probably hit its free daily limit, which resets at ${resetTime()}.`
          : "You’re offline. Reconnect and try again.",
      );
      setBusy(false);
    }
  }

  return (
    <>
      <button className="primary" onClick={create} disabled={busy}>
        {busy ? "Creating the room…" : "Create a room"}
      </button>
      {error && <p role="alert" className="alert">{error}</p>}
    </>
  );
}
