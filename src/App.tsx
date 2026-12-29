import { useState } from "react";
import { ROOM_ID } from "../shared/protocol.ts";
import { resetTime } from "./limits.ts";
import { Room } from "./Room.tsx";
import { Scene } from "./Scene.tsx";

export function App() {
  const id = location.pathname.match(/^\/r\/([^/]+)\/?$/)?.[1];
  return (
    <>
      <Scene />
      {id === undefined ? <Home /> : ROOM_ID.test(id) ? <Room id={id} /> : <MissingRoom />}
    </>
  );
}

function Home() {
  const { create, busy, error } = useCreateRoom();
  return (
    <main className="center">
      <div className="sheet">
        <h1>Lofi Rooms</h1>
        <p>Study with friends. Everyone hears the same song at the same moment and sees each other’s tasks.</p>
        <button className="primary" onClick={create} disabled={busy}>
          {busy ? "Creating the room…" : "Create a room"}
        </button>
        {error && <p role="alert" className="alert">{error}</p>}
        <p className="quiet">No account needed. Joining a friend? Open the link they sent you.</p>
      </div>
    </main>
  );
}

export function MissingRoom() {
  const { create, busy, error } = useCreateRoom();
  return (
    <main className="center">
      <div className="sheet">
        <h1>This room doesn’t exist</h1>
        <p>Check the link with whoever sent it, or start a room of your own.</p>
        <button className="primary" onClick={create} disabled={busy}>
          {busy ? "Creating the room…" : "Create a room"}
        </button>
        {error && <p role="alert" className="alert">{error}</p>}
      </div>
    </main>
  );
}

function useCreateRoom() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/rooms", { method: "POST" });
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

  return { create, busy, error };
}
