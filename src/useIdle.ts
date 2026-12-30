import { useEffect, useState } from "react";

const IDLE_MS = 7000;

/** True after a while without mouse, touch or keyboard, unless someone is part-way through typing or choosing. */
export function useIdle(enabled: boolean): boolean {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (!enabled) return setIdle(false);
    let timer = 0;
    const wake = () => {
      setIdle(false);
      clearTimeout(timer);
      timer = window.setTimeout(rest, IDLE_MS);
    };
    const rest = () => {
      const typing = document.activeElement instanceof HTMLInputElement && document.activeElement.value !== "" && document.activeElement.type === "text";
      if (typing || document.querySelector(":popover-open, dialog[open], .dock :focus-visible")) wake();
      else setIdle(true);
    };
    const events = ["pointermove", "pointerdown", "keydown", "focusin"] as const;
    wake();
    for (const e of events) window.addEventListener(e, wake, { passive: true });
    return () => {
      clearTimeout(timer);
      for (const e of events) window.removeEventListener(e, wake);
    };
  }, [enabled]);
  return idle;
}
