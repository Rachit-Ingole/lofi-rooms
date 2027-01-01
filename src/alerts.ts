const SETTING = "lofi-alerts";

/** Phones either don't have these or only allow them for installed apps, so the choice is hidden there. */
export const canAlert = "Notification" in window && !/Android/i.test(navigator.userAgent);

export type AlertSetting = "on" | "off" | "blocked";

export function alertSetting(): AlertSetting {
  if (Notification.permission === "denied") return "blocked";
  return Notification.permission === "granted" && localStorage.getItem(SETTING) === "on" ? "on" : "off";
}

/** Must be called from a click, because the browser asks the person first. */
export async function setAlerts(on: boolean): Promise<AlertSetting> {
  if (on && Notification.permission === "default") await Notification.requestPermission();
  localStorage.setItem(SETTING, on && Notification.permission === "granted" ? "on" : "off");
  return alertSetting();
}

/** Shows a desktop alert, unless the person is already looking at the page. */
export function showAlert(title: string, body: string): void {
  if (!canAlert || alertSetting() !== "on" || document.hasFocus()) return;
  try {
    const alert = new Notification(title, { body, icon: "/icon-180.png", tag: "lofi-timer" });
    alert.onclick = () => {
      window.focus();
      alert.close();
    };
  } catch {
    // Some browsers have the feature but don't allow it here. The bell still rings.
  }
}

/** Like setTimeout, but on time in a background tab, where browsers can hold ordinary timers back by a minute. Returns a way to cancel. */
export function later(ms: number, run: () => void): () => void {
  let done = false;
  const once = () => {
    if (done) return;
    stop();
    run();
  };
  const url = URL.createObjectURL(new Blob([`setTimeout(() => postMessage(0), ${Math.max(0, Math.round(ms))})`], { type: "text/javascript" }));
  const worker = new Worker(url);
  worker.onmessage = once;
  const backup = setTimeout(once, ms + 1000);
  const stop = () => {
    done = true;
    clearTimeout(backup);
    worker.terminate();
    URL.revokeObjectURL(url);
  };
  return stop;
}
