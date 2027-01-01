import { useState, type FormEvent } from "react";
import { ROOM_ID } from "../shared/protocol.ts";
import { personKey } from "./connection.ts";
import { resetTime } from "./limits.ts";

export function CreateRoom({ label = "Create a room" }: { label?: string }) {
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
        {busy ? "Creating the room…" : label}
      </button>
      {error && <p role="alert" className="alert">{error}</p>}
    </>
  );
}

/** Finds the room in a pasted link, or in just the end of one. */
export function roomIn(text: string): string | null {
  const id = text.trim().match(/(?:^|\/r\/)([a-z0-9]{10})(?=$|[/?#\s])/i)?.[1]?.toLowerCase();
  return id && ROOM_ID.test(id) ? id : null;
}

export function JoinRoom() {
  const [error, setError] = useState(false);

  function join(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const id = roomIn(String(new FormData(event.currentTarget).get("link")));
    if (id) location.assign(`/r/${id}`);
    else setError(true);
  }

  return (
    <form className="join" onSubmit={join} noValidate>
      <label htmlFor="link">Got a link from a friend?</label>
      <div>
        <input id="link" name="link" placeholder="Paste it here" autoComplete="off" autoCapitalize="none" spellCheck={false} aria-invalid={error} aria-describedby={error ? "link-error" : undefined} onChange={() => setError(false)} />
        <button>Join</button>
      </div>
      {error && <p id="link-error" role="alert" className="alert">That isn’t a room link. Ask your friend to press Invite and send it again.</p>}
    </form>
  );
}
