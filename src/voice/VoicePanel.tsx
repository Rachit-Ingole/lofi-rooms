import { useRef, useState } from "react";
import { LIMITS, type Person } from "../../shared/protocol.ts";
import { DockButton, Icon } from "../Icon.tsx";
import { CAN_CHOOSE_SPEAKER, type Device } from "./devices.ts";
import { NORMAL, type Mix, type VoiceChat, type VoiceView } from "./voice.ts";

const MIC = <path d="M12 3.5a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0v-5a3 3 0 0 0-3-3zM5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6" />;
const HEADPHONES = <path d="M4 17v-4a8 8 0 0 1 16 0v4M4 14.5h3v6H5.5A1.5 1.5 0 0 1 4 19zM20 14.5h-3v6h1.5A1.5 1.5 0 0 0 20 19z" />;
const SPEAKER = <path d="M4 9.5v5h3.5l4.5 4v-13l-4.5 4zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" />;
const SLASH = <path className="slash" d="M4 4l16 16" />;

const LEAVE = <path d="M3.5 14.5c5-4.7 12-4.7 17 0l-2.3 2.7-3.7-1.7v-2.7a11 11 0 0 0-5 0v2.7l-3.7 1.7z" />;

const GEAR = <path d="M9.8 5.7L10 2.6A9.6 9.6 0 0 1 14 2.6L14.2 5.7A6.7 6.7 0 0 1 16.4 6.9L19.1 5.6A9.6 9.6 0 0 1 21.1 9L18.6 10.7A6.7 6.7 0 0 1 18.6 13.3L21.1 15A9.6 9.6 0 0 1 19.1 18.4L16.4 17.1A6.7 6.7 0 0 1 14.2 18.3L14 21.4A9.6 9.6 0 0 1 10 21.4L9.8 18.3A6.7 6.7 0 0 1 7.6 17.1L4.9 18.4A9.6 9.6 0 0 1 2.9 15L5.4 13.3A6.7 6.7 0 0 1 5.4 10.7L2.9 9A9.6 9.6 0 0 1 4.9 5.6L7.6 6.9A6.7 6.7 0 0 1 9.8 5.7zM12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6z" />;

interface VoiceProps {
  chat: VoiceChat | null;
  view: VoiceView | null;
  people: Person[];
  /** Whether the list of people in voice is showing. */
  open: boolean;
  onOpen: (open: boolean) => void;
}

const WARNED = "lofi-voice-warned";

/** In the bar. Joins voice, and after that shows or hides the list. */
export function VoiceButton({ chat, view, people, open, onOpen, online }: VoiceProps & { online: boolean }) {
  const count = people.filter((p) => p.voice).length;
  const out = !view || view.status === "out";
  const full = out && count >= LIMITS.voice;
  const warning = useRef<HTMLDialogElement>(null);
  function join() {
    onOpen(true);
    void chat?.join();
  }
  function press() {
    if (!out) onOpen(!open);
    else if (localStorage.getItem(WARNED)) join();
    else {
      warning.current?.showModal();
      warning.current?.querySelector<HTMLButtonElement>(".primary")?.focus(); // Not the checkbox, which comes first
    }
  }
  return (
    <>
      <DockButton label={full ? "Voice is full" : out ? "Join voice" : "Voice"} onClick={press} disabled={out && (!online || full)} on={!out} pressed={out ? undefined : open} badge={count} badgeText={`${count} in voice`}>
        <path d="M4 5.5h16v11h-8.5L7 20.5v-4H4zM9 9.5v3M12 8.5v5M15 9.5v3" />
      </DockButton>
      <JoinWarning dialog={warning} onJoin={join} />
    </>
  );
}

/** Shown before joining, until someone ticks the box. */
function JoinWarning({ dialog, onJoin }: { dialog: React.RefObject<HTMLDialogElement | null>; onJoin: () => void }) {
  function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (new FormData(e.currentTarget).has("hide")) localStorage.setItem(WARNED, "yes");
    dialog.current?.close();
    onJoin();
  }
  return (
    <dialog ref={dialog} className="card warning" aria-labelledby="warning-title">
      <form onSubmit={submit}>
        <h2 id="warning-title">Join voice with people you know</h2>
        <p>Calls go straight between your browsers, so others in voice could look up your IP address. It can show your internet provider and rough area.</p>
        <label>
          <input type="checkbox" name="hide" />
          Don’t show this again
        </label>
        <div>
          <button type="button" className="secondary" onClick={() => dialog.current?.close()}>Cancel</button>
          <button className="primary">Join voice</button>
        </div>
      </form>
    </dialog>
  );
}

/** Who is in voice, at the top left while you are in it. Your own mute and deafen sit next to your name. */
export function VoicePanel({ chat, view, people, you, open }: Omit<VoiceProps, "onOpen"> & { you: number }) {
  const [settings, setSettings] = useState(false);
  if (!view || view.status === "out" || !open) return null;
  const inVoice = people.filter((p) => p.voice);
  const me = people.find((p) => p.id === you);
  return (
    <section className="voice" aria-label="Voice">
      <header>
        <h2>Voice</h2>
        <button className="tool" title="Microphone and speaker" aria-label="Microphone and speaker" aria-expanded={settings} onClick={() => setSettings(!settings)}>
          <Icon>{GEAR}</Icon>
        </button>
        <button className="tool leave" title="Leave voice" aria-label="Leave voice" onClick={() => chat?.leave()}>
          <Icon>{LEAVE}</Icon>
        </button>
      </header>
      {settings && <DeviceSettings chat={chat} view={view} />}
      {view.status === "joining" && <p className="quiet" role="status">Allow your microphone to talk…</p>}
      {view.notice && <p className="alert" role="alert">{view.notice}</p>}
      <ul>
        {me && view.status === "in" && (
          <li className="row">
            <Face person={me} view={view} />
            <span className="who">{me.name}</span>
            <Toggle off={view.muted} name={view.muted ? "Unmute" : "Mute"} onClick={() => void chat?.toggleMute()}>{MIC}</Toggle>
            <Toggle off={view.deafened} name={view.deafened ? "Undeafen" : "Deafen"} onClick={() => chat?.toggleDeafen()}>{HEADPHONES}</Toggle>
          </li>
        )}
        {inVoice.filter((p) => p.id !== you).map((p) => (
          <Other key={p.id} person={p} view={view} onMix={(change) => chat?.setMix(p.voice!.speaker, change)} />
        ))}
      </ul>
    </section>
  );
}

function DeviceSettings({ chat, view }: { chat: VoiceChat | null; view: VoiceView }) {
  const { devices, choice } = view;
  return (
    <div className="devices">
      <DeviceMenu label="Microphone" devices={devices.microphones} chosen={choice.microphone} onChoose={(id) => void chat?.chooseMicrophone(id)} />
      {CAN_CHOOSE_SPEAKER && <DeviceMenu label="Speaker for voices" devices={devices.speakers} chosen={choice.speaker} onChoose={(id) => void chat?.chooseSpeaker(id)} />}
      <p className="quiet">
        {!view.microphone && devices.microphones.length === 0
          ? "Allow the microphone to see your devices here."
          : CAN_CHOOSE_SPEAKER
            ? "Your ring turns green when your microphone hears you."
            : "Your ring turns green when your microphone hears you. To change the speaker, use your computer’s sound settings."}
      </p>
    </div>
  );
}

function DeviceMenu({ label, devices, chosen, onChoose }: { label: string; devices: Device[]; chosen: string; onChoose: (id: string) => void }) {
  return (
    <label>
      {label}
      <select value={devices.some((d) => d.id === chosen) ? chosen : ""} onChange={(e) => onChoose(e.target.value)}>
        <option value="">Same as my computer</option>
        {devices.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
      </select>
    </label>
  );
}

/** Someone else in voice. Click their name, or right-click as in Discord, to change how loud they are for you. */
function Other({ person, view, onMix }: { person: Person; view: VoiceView; onMix: (change: Partial<Mix>) => void }) {
  const [open, setOpen] = useState(false);
  const { muted, deafened, speaker } = person.voice!;
  const mix = view.mixes[speaker] ?? NORMAL;
  return (
    <li>
      <button
        className="row" title={`Change ${person.name}’s volume`} aria-expanded={open} onClick={() => setOpen(!open)}
        onContextMenu={(e) => {
          e.preventDefault();
          setOpen(!open);
        }}
      >
        <Face person={person} view={view} />
        <span className="who">
          {person.name}
          {view.trouble.has(person.id) && <small>Can’t connect. Still trying.</small>}
        </span>
        <span className="states">
          {mix.muted && <Icon label="Muted by you">{SPEAKER}{SLASH}</Icon>}
          {muted && <Icon label="Muted">{MIC}{SLASH}</Icon>}
          {deafened && <Icon label="Deafened">{HEADPHONES}{SLASH}</Icon>}
        </span>
      </button>
      {open && <PersonLevel name={person.name} mix={mix} onChange={onMix} />}
    </li>
  );
}

function Toggle({ off, name, onClick, children }: { off: boolean; name: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button className="tool" data-off={off || undefined} title={name} aria-label={name} onClick={onClick}>
      <Icon>{children}{off && SLASH}</Icon>
    </button>
  );
}

function PersonLevel({ name, mix, onChange }: { name: string; mix: Mix; onChange: (change: Partial<Mix>) => void }) {
  const percent = Math.round(mix.volume * 100);
  return (
    <div className="level">
      <button aria-label={`${mix.muted ? "Unmute" : "Mute"} ${name} for you`} aria-pressed={mix.muted} onClick={() => onChange({ muted: !mix.muted })}>
        <Icon>{SPEAKER}{mix.muted && SLASH}</Icon>
      </button>
      <input
        type="range" min="0" max="200" step="1" value={percent} disabled={mix.muted} aria-label={`${name}’s volume`} aria-valuetext={`${percent}%`}
        onChange={(e) => onChange({ volume: e.target.valueAsNumber / 100 })}
      />
      <output>{mix.muted ? "Muted" : `${percent}%`}</output>
    </div>
  );
}

function Face({ person, view }: { person: Person; view: VoiceView }) {
  return <span className="face" data-speaking={view.speaking.has(person.id) || undefined} aria-hidden="true">{[...person.name][0]!.toUpperCase()}</span>;
}
