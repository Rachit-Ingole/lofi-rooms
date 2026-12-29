/** The free plan's daily limits reset at 00:00 UTC. Says when that is for this person. */
export function resetTime(): string {
  const reset = new Date();
  reset.setUTCHours(24, 0, 0, 0);
  return reset.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}
