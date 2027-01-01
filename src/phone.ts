import { useEffect, useRef } from "react";

/** Keeps a phone or tablet's screen on while `on`, so the room doesn't disappear mid-session. */
export function useAwake(on: boolean): void {
  useEffect(() => {
    if (!on || !("wakeLock" in navigator) || !matchMedia("(pointer: coarse)").matches) return;
    let lock: WakeLockSentinel | null = null;
    let stopped = false;
    // The browser lets go whenever the page is hidden, so ask again on the way back.
    const hold = async () => {
      if (document.visibilityState !== "visible") return;
      const next = await navigator.wakeLock.request("screen").catch(() => null); // Refused when the battery is low
      if (stopped) void next?.release();
      else lock = next;
    };
    void hold();
    document.addEventListener("visibilitychange", hold);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", hold);
      void lock?.release();
    };
  }, [on]);
}

interface Controls {
  onPlay: () => void;
  onPause: () => void;
  onSkip: () => void;
}

/** Shows the song on the lock screen and makes headphone and keyboard media buttons work. */
export function useMediaControls(title: string | null, picture: string, playing: boolean, controls: Controls): void {
  const latest = useRef(controls);
  latest.current = controls;
  useEffect(() => {
    if (!("mediaSession" in navigator) || !title) return;
    navigator.mediaSession.metadata = new MediaMetadata({ title, artist: "HoliznaCC0", album: "Lofi Rooms", artwork: [{ src: picture, sizes: "1600x900", type: "image/webp" }] });
  }, [title, picture]);
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    navigator.mediaSession.playbackState = playing ? "playing" : "paused";
  }, [playing]);
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const { mediaSession } = navigator;
    mediaSession.setActionHandler("play", () => latest.current.onPlay());
    mediaSession.setActionHandler("pause", () => latest.current.onPause());
    mediaSession.setActionHandler("nexttrack", () => latest.current.onSkip());
    return () => {
      for (const action of ["play", "pause", "nexttrack"] as const) mediaSession.setActionHandler(action, null);
      mediaSession.metadata = null;
      mediaSession.playbackState = "none";
    };
  }, []);
}
