let context: AudioContext | null = null;

/** Browsers only allow sound after someone has clicked or typed on the page. */
export function prepareBell(): void {
  if (navigator.userActivation?.hasBeenActive === false) return;
  context ??= new AudioContext();
  void context.resume();
}

function chime(pitches: number[], gap: number, length: number, volume: number): void {
  prepareBell();
  if (!context) return;
  for (const [i, pitch] of pitches.entries()) {
    const at = context.currentTime + 0.05 + i * gap;
    const tone = new OscillatorNode(context, { frequency: pitch });
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    tone.connect(gain).connect(context.destination);
    tone.start(at);
    tone.stop(at + length + 0.1);
  }
}

/** A timer has ended. */
export const ring = () => chime([659.3, 830.6, 987.8], 0.22, 1.6, 0.18);

/** Someone is at the door. */
export const knock = () => chime([587.3, 440], 0.18, 0.7, 0.12);
