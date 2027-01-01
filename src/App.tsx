import { lazy, Suspense, useEffect } from "react";

// Each page downloads only its own code.
const openRoom = () => import("./RoomPage.tsx");
const RoomPage = lazy(openRoom);
const Landing = lazy(() => import("./landing/Landing.tsx"));

export function App() {
  const id = location.pathname.match(/^\/r\/([^/]+)\/?$/)?.[1];
  useEffect(() => {
    if (id !== undefined) return;
    const timer = setTimeout(() => void openRoom().catch(() => {}), 4000); // So a new room opens quickly
    return () => clearTimeout(timer);
  }, [id]);
  return <Suspense>{id === undefined ? <Landing /> : <RoomPage id={id} />}</Suspense>;
}
