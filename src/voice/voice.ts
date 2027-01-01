import type { Person } from "../../shared/protocol.ts";
import type { RoomConnection, RoomState, VoiceEvents } from "../connection.ts";
import { Call, Meter } from "./call.ts";
import { CAN_CHOOSE_SPEAKER, captureMicrophone, listDevices, saveChoice, savedChoice, type Choice, type Devices } from "./devices.ts";

/** How loud you want one person. Only you hear the difference. */
export interface Mix {
  volume: number;
  muted: boolean;
}

export interface VoiceView {
  status: "out" | "joining" | "in";
  muted: boolean;
  deafened: boolean;
  /** False when the browser has no microphone to use. You can still listen. */
  microphone: boolean;
  notice: string | null;
  /** Ids of the people talking right now. */
  speaking: ReadonlySet<number>;
  /** Ids of the people whose call isn't getting through. */
  trouble: ReadonlySet<number>;
  /** By speaker, not by person, because a room can give the same friend a new number. */
  mixes: Readonly<Record<string, Mix>>;
  devices: Devices;
  choice: Choice;
}

export const NORMAL: Mix = { volume: 1, muted: false };
const MIXES = "lofi-voices";
const NOBODY: ReadonlySet<number> = new Set();
/** A friend whose connection to the room drops is often back within seconds, and the call itself still works. */
const GRACE_MS = 12_000;
/** Someone who just came back is in the room a moment before they are in voice again. */
const RETURN_MS = 2000;

const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");

function ownSpeaker(): string {
  const saved = localStorage.getItem("lofi-speaker") ?? newId();
  localStorage.setItem("lofi-speaker", saved);
  return saved;
}

/** The room's voice chat. Voices go straight between browsers; the room only introduces them. */
export class VoiceChat implements VoiceEvents {
  private view: VoiceView;
  private room: RoomState | null = null;
  private session: string | null = null;
  private context: AudioContext | null = null;
  private output: GainNode | null = null;
  private microphone: MediaStream | null = null;
  private ownMeter: Meter | null = null;
  private calls = new Map<string, { person: number; speaker: string; call: Call; leaving?: number }>();
  private ticker?: number;
  private wasMuted = false;
  private lostAt = Infinity;
  /** Counts requests for a microphone, so only the latest one is used. */
  private asked = 0;

  constructor(
    private readonly connection: RoomConnection,
    private readonly onChange: (view: VoiceView) => void,
  ) {
    let mixes: Record<string, Mix> = {};
    try {
      mixes = JSON.parse(localStorage.getItem(MIXES) ?? "{}") as Record<string, Mix>;
    } catch {
      // A damaged setting isn't worth stopping for.
    }
    this.view = { status: "out", muted: false, deafened: false, microphone: true, notice: null, speaking: NOBODY, trouble: NOBODY, mixes, devices: { microphones: [], speakers: [] }, choice: savedChoice() };
    connection.voice = this;
    onChange(this.view);
  }

  /** Call from a click, so the browser allows sound and asks for the microphone. */
  async join(): Promise<void> {
    if (this.view.status !== "out") return;
    const session = (this.session = newId());
    this.context = new AudioContext({ latencyHint: "interactive" });
    this.output = new GainNode(this.context);
    this.output.connect(this.context.destination);
    this.update({ status: "joining", notice: null, muted: false, deafened: false });
    await this.openMicrophone(session);
    if (this.session !== session) return; // Left again while the browser was asking
    navigator.mediaDevices?.addEventListener("devicechange", this.refreshDevices);
    this.ticker = window.setInterval(() => this.listen(), 100);
    this.update({ status: "in" });
    this.announce();
    this.sync(this.room);
  }

  leave(notice: string | null = null): void {
    if (!this.session) return;
    this.session = null;
    clearInterval(this.ticker);
    navigator.mediaDevices?.removeEventListener("devicechange", this.refreshDevices);
    for (const session of [...this.calls.keys()]) this.hangUp(session);
    this.closeMicrophone();
    void this.context?.close();
    this.context = this.output = null;
    this.connection.send({ type: "voice", voice: null });
    this.update({ status: "out", speaking: NOBODY, trouble: NOBODY, notice });
    if (notice) setTimeout(() => this.view.notice === notice && this.update({ notice: null }), 8000);
  }

  close(): void {
    this.leave();
    this.connection.voice = null;
  }

  async toggleMute(): Promise<void> {
    if (!this.session) return;
    if (!this.microphone) {
      const session = this.session;
      await this.openMicrophone(session); // Perhaps they allow it this time
      if (this.session !== session) return;
      if (this.microphone && this.view.deafened) this.setDeafened(false);
      return this.announce();
    }
    // Talking while deafened would be odd, so unmuting also undeafens, as in Discord.
    if (this.view.muted && this.view.deafened) this.setDeafened(false);
    this.setMuted(!this.view.muted);
    this.announce();
  }

  toggleDeafen(): void {
    if (!this.session) return;
    if (this.view.deafened) {
      this.setDeafened(false);
      this.setMuted(this.wasMuted);
    } else {
      this.wasMuted = this.view.muted;
      this.setDeafened(true);
      this.setMuted(true);
    }
    this.announce();
  }

  setMix(speaker: string, change: Partial<Mix>): void {
    const mixes = { ...this.view.mixes, [speaker]: { ...(this.view.mixes[speaker] ?? NORMAL), ...change } };
    localStorage.setItem(MIXES, JSON.stringify(mixes));
    this.update({ mixes });
    for (const entry of this.calls.values()) entry.call.setVolume(this.volumeOf(entry.speaker));
  }

  /** Switches during a call too, and stays muted if you were. */
  async chooseMicrophone(id: string): Promise<void> {
    const before = this.view.choice.microphone;
    this.choose({ microphone: id });
    if (!this.session) return;
    if (await this.openMicrophone(this.session, this.view.muted)) this.announce();
    else if (this.microphone && this.view.choice.microphone === id) this.choose({ microphone: before }); // Still on the old one
  }

  async chooseSpeaker(id: string): Promise<void> {
    this.choose({ speaker: id });
    await this.useSpeaker();
  }

  /** Starts and ends calls to match who is in voice. */
  sync(room: RoomState | null): void {
    this.room = room;
    if (!room || this.view.status !== "in" || !this.context || !this.output) return;
    const others = new Map(room.people.flatMap((p) => (p.voice && p.id !== room.you ? [[p.voice.session, p] as const] : [])));
    for (const [session, person] of others) this.callFor(session, person);
    for (const [session, entry] of this.calls) {
      if (others.has(session)) continue;
      const person = room.people.find((p) => p.id === entry.person);
      entry.leaving ??= window.setTimeout(() => this.hangUp(session), person?.here ? RETURN_MS : GRACE_MS);
    }
  }

  removed(person: number): void {
    for (const [session, entry] of this.calls) if (entry.person === person) this.hangUp(session);
  }

  opened(): void {
    if (this.view.status !== "in") return;
    if (performance.now() - this.lostAt > GRACE_MS - RETURN_MS) {
      // Away long enough that the others have hung up, so start afresh.
      for (const session of [...this.calls.keys()]) this.hangUp(session);
      this.session = newId();
    }
    this.lostAt = Infinity;
    this.announce();
  }

  lost(): void {
    this.lostAt = Math.min(this.lostAt, performance.now());
  }

  signal(from: string, data: string): void {
    this.calls.get(from)?.call.receive(data);
  }

  ended(reason: "full" | "moved"): void {
    this.leave(reason === "full" ? "Voice is full right now. Try again when someone leaves." : "You joined voice in another tab.");
  }

  private callFor(session: string, person: Person): void {
    const known = this.calls.get(session);
    if (known) {
      clearTimeout(known.leaving);
      known.leaving = undefined;
      known.person = person.id; // It can change when they reconnect
      return;
    }
    const track = this.microphone?.getAudioTracks()[0] ?? null;
    const send = (data: string) => this.connection.send({ type: "signal", to: session, data });
    const call = new Call(this.context!, this.output!, track, this.session! > session, send, () => this.listen());
    const { speaker } = person.voice!;
    call.setVolume(this.volumeOf(speaker));
    this.calls.set(session, { person: person.id, speaker, call });
  }

  private hangUp(session: string): void {
    const entry = this.calls.get(session);
    if (!entry) return;
    clearTimeout(entry.leaving);
    entry.call.close();
    this.calls.delete(session);
  }

  private volumeOf(speaker: string): number {
    const mix = this.view.mixes[speaker] ?? NORMAL;
    return mix.muted ? 0 : mix.volume;
  }

  private announce(): void {
    if (!this.session) return;
    const { muted, deafened, microphone } = this.view;
    this.connection.send({ type: "voice", voice: { session: this.session, speaker: ownSpeaker(), muted: muted || !microphone, deafened } });
  }

  private setMuted(muted: boolean): void {
    for (const track of this.microphone?.getAudioTracks() ?? []) track.enabled = !muted;
    this.update({ muted });
  }

  private setDeafened(deafened: boolean): void {
    if (this.output) this.output.gain.value = deafened ? 0 : 1;
    this.update({ deafened });
  }

  private choose(change: Partial<Choice>): void {
    const choice = { ...this.view.choice, ...change };
    saveChoice(choice);
    this.update({ choice });
  }

  private refreshDevices = async (): Promise<void> => {
    this.update({ devices: await listDevices() });
    await this.useSpeaker();
  };

  /** Plays voices on the chosen speaker, or the computer's own choice while that one is unplugged. */
  private async useSpeaker(): Promise<void> {
    const { context } = this;
    if (!CAN_CHOOSE_SPEAKER || !context) return;
    const { speaker } = this.view.choice;
    const id = this.view.devices.speakers.some((d) => d.id === speaker) ? speaker : "";
    if (context.sinkId === id) return;
    try {
      await context.setSinkId(id);
    } catch {
      if (this.context !== context) return;
      this.choose({ speaker: "" });
      this.update({ notice: "Couldn’t use that speaker, so voices play on your computer’s usual one." });
      await context.setSinkId("").catch(() => {});
    }
  }

  /** Returns whether it worked. When it doesn't, a microphone that was already open stays in use. */
  private async openMicrophone(session: string, muted = false): Promise<boolean> {
    const request = ++this.asked;
    const current = () => this.session === session && this.asked === request && this.context !== null;
    let stream: MediaStream;
    try {
      stream = await captureMicrophone(this.view.choice.microphone);
    } catch (error) {
      if (!current()) return false;
      if (this.microphone) {
        this.update({ notice: "Couldn’t use that microphone. Another app may be using it." });
        return false;
      }
      const reason = error instanceof DOMException ? error.name : "";
      this.update({
        microphone: false,
        muted: true,
        notice:
          reason === "NotAllowedError"
            ? "Your browser is blocking the microphone. You can listen, but to talk, allow it next to the address and press Unmute."
            : reason === "NotReadableError"
              ? "Couldn’t use your microphone. Another app may be using it. You can listen, and press Unmute to try again."
              : "No microphone found. You can listen, and press Unmute once one is plugged in.",
      });
      void this.refreshDevices();
      return false;
    }
    if (!current()) {
      for (const track of stream.getTracks()) track.stop();
      return false;
    }
    this.stopMicrophone();
    this.microphone = stream;
    const track = stream.getAudioTracks()[0]!;
    track.enabled = !muted;
    track.onended = () => {
      this.closeMicrophone();
      this.update({ microphone: false, muted: true, notice: "Your microphone was disconnected. Press Unmute to try again." });
      this.announce();
    };
    this.ownMeter = new Meter(this.context!, this.context!.createMediaStreamSource(stream));
    for (const { call } of this.calls.values()) call.setMicrophone(track);
    this.update({ microphone: true, muted, notice: null });
    void this.refreshDevices();
    return true;
  }

  private closeMicrophone(): void {
    this.stopMicrophone();
    for (const { call } of this.calls.values()) call.setMicrophone(null);
  }

  private stopMicrophone(): void {
    for (const track of this.microphone?.getTracks() ?? []) {
      track.onended = null;
      track.stop();
    }
    this.microphone = this.ownMeter = null;
  }

  private listen(): void {
    const calls = [...this.calls.values()];
    const speaking = new Set(calls.filter((c) => c.call.speaking()).map((c) => c.person));
    if (this.room && !this.view.muted && this.ownMeter?.speaking()) speaking.add(this.room.you);
    const trouble = new Set(calls.filter((c) => c.call.trouble).map((c) => c.person));
    const same = (a: ReadonlySet<number>, b: ReadonlySet<number>) => a.size === b.size && [...a].every((id) => b.has(id));
    if (!same(speaking, this.view.speaking) || !same(trouble, this.view.trouble)) this.update({ speaking, trouble });
  }

  private update(change: Partial<VoiceView>): void {
    this.view = { ...this.view, ...change };
    this.onChange(this.view);
  }
}
