import { useCallback, useState, type CSSProperties } from "react";
import { ROOM_ID } from "../shared/protocol.ts";
import { useRaining } from "./ambience/mixer.ts";
import { CreateRoom } from "./CreateRoom.tsx";
import { Room } from "./Room.tsx";
import { savedScene, type Scene } from "./scenes/scenes.ts";
import { Stage, type Beat } from "./scenes/Stage.tsx";

/** A room, over its scene. */
export default function RoomPage({ id }: { id: string }) {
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
      {ROOM_ID.test(id) ? <Room id={id} scene={scene} onScene={show} onBeat={setBeat} /> : <MissingRoom />}
    </div>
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
