import { useEffect, useRef, useState, type CSSProperties } from "react";
import { REACTIONS } from "../../shared/protocol.ts";
import { CreateRoom, JoinRoom } from "../CreateRoom.tsx";
import { Dust, puff } from "./Dust.tsx";
import "./landing.css";
import { Shelf, Spot, Steam, Strip } from "./Shelf.tsx";

/** Where tips go. */
const SUPPORT_URL = "https://justathanks.com/lofirooms";

/** The front page: one tall shelf, from dusk at the top to dawn at the bottom. */
export default function Landing() {
  useEffect(() => () => sounds.forEach((player) => player.pause()), []);
  return (
    <div className="land">
      <Dust />
      <Top />
      <main>
        <Hero />
        <SameSong />
        <Tasks />
        <Breaks />
        <Talking />
        <Waiting />
        <Weather />
        <Support />
      </main>
      <footer>
        <p>Got something to finish?</p>
        <CreateRoom />
        <nav aria-label="More pages">
          <a href="/about">About</a>
          <a href="/privacy">Privacy</a>
        </nav>
      </footer>
    </div>
  );
}

/** The bar at the top. It gains a Create button once the big one has scrolled away. */
function Top() {
  const [below, setBelow] = useState(false);
  useEffect(() => {
    const show = () => setBelow(scrollY > innerHeight * 0.7);
    show();
    addEventListener("scroll", show, { passive: true });
    return () => removeEventListener("scroll", show);
  }, []);
  return (
    <header className="top" data-below={below || undefined}>
      <a className="brand" href="/"><img src="/icon.svg" alt="" width="36" height="36" /><span>Lofi Rooms</span></a>
      <a className="chunky tip" href="#support"><Bowl />Support the dev</a>
      {below && <CreateRoom />}
    </header>
  );
}

function Bowl() {
  return (
    <svg viewBox="0 0 28 24" width="26" height="22" aria-hidden="true">
      <path d="M14 9.4C9.8 6.6 9 4.7 10.2 3.1 11.3 1.7 13.2 2 14 3.6c.8-1.6 2.7-1.9 3.8-.5 1.2 1.6.4 3.5-3.8 6.3Z" fill="#c4532f" />
      <path d="M4.5 12h19L26 21.5H2Z" fill="#3f7d72" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

function Hero() {
  return (
    <Shelf art="hero" focus={70} first about="A giant orange cat in headphones asleep on a windowsill at dusk, with a tiny lit village on its back and a town glowing in the valley behind"
      words={
        <>
          <h1>Study with friends, all night if you have to.</h1>
          <p>Make a room and send the link. You’ll all hear the same lofi song at the same moment, and see what everyone is working on.</p>
          <div className="start">
            <CreateRoom />
            <JoinRoom />
          </div>
          <p className="quiet">Free, and there’s no account to make.</p>
        </>
      }>
      <span className="stars" aria-hidden="true" />
      <Steam art="hero" />
      <Spot art="hero" at="smoke" className="smoke"><i /><i /><i /></Spot>
      <Spot art="hero" at="smoke2" className="smoke late"><i /><i /><i /></Spot>
      <Spot art="hero" at="nose" className="snore"><i>z</i><i>z</i><i>z</i></Spot>
    </Shelf>
  );
}

function SameSong() {
  const [playing, setPlaying] = useState(false);
  const song = useRef<HTMLAudioElement>(null);
  const record = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => puff("note", record.current!, 1), 650);
    return () => clearInterval(timer);
  }, [playing]);
  function toggle() {
    if (playing) song.current!.pause();
    else void song.current!.play().catch(() => {});
  }
  return (
    <Shelf art="record" focus={74} about="A cat, a fox, a bunny, a bear and a frog in headphones, all riding round on a record player on a shelf, under a paper lantern"
      words={
        <>
          <h2>Everyone hears the same second of the same song.</h2>
          <p>Press play and the song starts for the whole room, right on the beat. Skip it, and it skips for everybody. There are 16 lofi songs to pick from.</p>
          <button className="chunky" onClick={toggle} aria-pressed={playing}>{playing ? "Stop the record" : "Play the record"}</button>
          <audio ref={song} src="/audio/orchid.mp3" preload="none" loop onPlaying={() => setPlaying(true)} onPause={() => setPlaying(false)} />
        </>
      }>
      <Strip art="record" name="spin" {...(playing ? { seconds: 3.6 } : { at: 0 })} />
      <Steam art="record" />
      <span ref={record} className="notes-from" aria-hidden="true" />
    </Shelf>
  );
}

const TODO = ["Finish the lab report", "Read chapter 7", "Reply to Dad"];

function Tasks() {
  const [done, setDone] = useState([true, false, false]);
  const [foxDone, setFoxDone] = useState(false);
  function tick(i: number) {
    if (!done[i] && !foxDone) setTimeout(() => setFoxDone(true), 900); // Friends keep up
    setDone(done.map((d, j) => (i === j ? !d : d)));
  }
  return (
    <Shelf art="notes" focus={30} about="A fox on a ladder ticking off a giant to-do list, while a bear and a bunny carry the pencil"
      words={
        <>
          <h2>See what everyone’s working on.</h2>
          <p>Write down what you want to get done, and your friends see it next to theirs. Your list is kept in your browser for next time.</p>
          <div className="paper list">
            <h3>You</h3>
            <ul>
              {TODO.map((task, i) => (
                <li key={task}><label><input type="checkbox" checked={done[i]} onChange={() => tick(i)} /><span>{task}</span></label></li>
              ))}
            </ul>
            <h3>Fox</h3>
            <ul>
              <li><label><input type="checkbox" checked={foxDone} disabled /><span>Beat you to it</span></label></li>
            </ul>
          </div>
        </>
      }>
      <Strip art="notes" name="tick" at={foxDone ? 5 : 0} />
      <Steam art="notes" />
    </Shelf>
  );
}

function Breaks() {
  const [resting, setResting] = useState(true);
  return (
    <Shelf art="mug" focus={72} about="A capybara with an orange on its head, soaking in a giant mug of coffee beside an alarm clock"
      words={
        <>
          <h2>Take a break, and let the room know.</h2>
          <p>Set a timer or run a stopwatch. When you stop for a snack, your name says you’re on a break, so nobody wonders where you went.</p>
          <div className="paper line">
            <strong>Capybara</strong>
            <span className="state" data-resting={resting || undefined}>{resting ? "On a break" : "Working"}</span>
            <button className="chunky small" onClick={() => setResting(!resting)}>{resting ? "Back to work" : "Take a break"}</button>
          </div>
        </>
      }>
      <Strip art="mug" name="bather" at={resting ? 0 : 7} />
      <Strip art="mug" name="hand" {...(resting ? { at: 0 } : { seconds: 6 })} />
      <Steam art="mug" big />
      <Steam art="mug" at="steam2" big />
    </Shelf>
  );
}

function Talking() {
  const [thrown, setThrown] = useState<{ id: number; emoji: string; way: number }[]>([]);
  const count = useRef(0);
  function send(emoji: string) {
    const id = ++count.current;
    setThrown((all) => [...all.slice(-11), { id, emoji, way: Math.random() }]);
    setTimeout(() => setThrown((all) => all.filter((t) => t.id !== id)), 2600);
  }
  return (
    <Shelf art="phone" focus={28} about="A cat and a panda sitting on stacks of books, talking through a tin-can phone, while a frog fishes for a star in a little boat"
      words={
        <>
          <h2>Talk to each other, or just throw a heart.</h2>
          <p>Up to 8 people can be in voice at once, and you can turn each of them up or down. If you’d rather stay quiet, send a reaction that floats up everyone’s screen.</p>
          <div className="emojis">
            {REACTIONS.map(([emoji, name]) => <button key={name} aria-label={`Send ${name}`} onClick={() => send(emoji)}>{emoji}</button>)}
          </div>
        </>
      }>
      <Strip art="phone" name="left" seconds={2.8} />
      <Strip art="phone" name="right" seconds={3.4} />
      {thrown.map((t) => <b key={t.id} className="thrown" style={{ "--way": t.way } as CSSProperties} aria-hidden="true">{t.emoji}</b>)}
    </Shelf>
  );
}

const GUESTS = ["Bunny", "Frog"];

function Waiting() {
  const [inside, setInside] = useState(0);
  const next = GUESTS[inside];
  return (
    <Shelf art="door" focus={74} about="A little red door in the wall behind a shelf, with light behind it. A bunny with a suitcase and a frog wait outside, and a goose holds the guest list"
      words={
        <>
          <h2>Nobody walks in without knocking.</h2>
          <p>Anyone with the link still waits at the door until someone inside lets them in. If you made the room, you can also send people home.</p>
          <div className="paper line" aria-live="polite">
            <span>{next ? <><strong>{next}</strong> wants to come in</> : "Everyone’s inside."}</span>
            <button className="chunky small" onClick={() => setInside(next ? inside + 1 : 0)}>{next ? "Let in" : "Send them home"}</button>
          </div>
        </>
      }>
      <Strip art="door" name="door" at={[0, 6, 11][inside]!} />
    </Shelf>
  );
}

const sounds = new Map<string, HTMLAudioElement>();

function sound(name: string, on: boolean, volume = 0.6) {
  let player = sounds.get(name);
  if (!player && !on) return;
  if (!player) sounds.set(name, (player = Object.assign(new Audio(`/sounds/${name}.mp3`), { loop: true })));
  player.volume = volume;
  if (on) void player.play().catch(() => {});
  else player.pause();
}

const SWITCHES = [["rain", "Rain"], ["thunder", "Thunder"], ["fire", "Campfire"], ["purr", "Cat purr"]] as const;

function Weather() {
  const [on, setOn] = useState<readonly string[]>([]);
  function flip(name: string) {
    const next = on.includes(name) ? on.filter((n) => n !== name) : [...on, name];
    sound(name, next.includes(name));
    setOn(next);
  }
  return (
    <>
      {on.includes("rain") && <div className="downpour" aria-hidden="true" />}
      <Shelf art="weather" focus={29} about="A sleepy cloud hanging over a wooden machine covered in sliders, next to a small fire and a napping cat"
        words={
          <>
            <h2>You control the weather.</h2>
            <p>Pick one of three animated places for your room, then layer sounds over the music. The whole room hears the same mix, and your own volume stays yours.</p>
            <div className="switches">
              {SWITCHES.map(([name, label]) => <button key={name} role="switch" aria-checked={on.includes(name)} onClick={() => flip(name)}><i />{label}</button>)}
            </div>
          </>
        }>
        <Strip art="weather" name="rain" seconds={0.6} hidden={!on.includes("rain")} />
        <Strip art="weather" name="bolt" className="flash" hidden={!on.includes("thunder")} />
        <Strip art="weather" name="fire" seconds={0.8} hidden={!on.includes("fire")} />
        <Strip art="weather" name="cat" seconds={on.includes("purr") ? 2 : 4} />
      </Shelf>
    </>
  );
}

/** The cat's eyes, which drift after your cursor and settle when it leaves. Each eye aims on its own. */
function Eyes() {
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let frame = 0, at: PointerEvent | null = null;
    const aim = () => {
      frame = 0;
      for (const eye of box.current!.children as HTMLCollectionOf<HTMLElement>) {
        let x = 0, y = 0;
        if (at) {
          const spot = eye.getBoundingClientRect();
          const dx = at.clientX - spot.left, dy = at.clientY - spot.top, far = Math.hypot(dx, dy) || 1;
          const pull = far / (far + 220) / far; // Close by it looks a little, far away nearly all the way
          x = dx * pull;
          y = dy * pull;
        }
        eye.style.setProperty("--x", x.toFixed(3));
        eye.style.setProperty("--y", y.toFixed(3));
      }
    };
    const look = (event: PointerEvent) => { at = event; frame ||= requestAnimationFrame(aim); };
    const settle = () => { at = null; frame ||= requestAnimationFrame(aim); };
    addEventListener("pointermove", look, { passive: true });
    document.documentElement.addEventListener("pointerleave", settle);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("pointermove", look);
      document.documentElement.removeEventListener("pointerleave", settle);
    };
  }, []);
  return (
    <span ref={box} aria-hidden="true">
      <Spot art="awake" at="eye0" className="eye"><i /></Spot>
      <Spot art="awake" at="eye1" className="eye"><i /></Spot>
    </span>
  );
}

function Support() {
  const [petted, setPetted] = useState(false);
  const [full, setFull] = useState(false);
  const calm = useRef(0);
  const cat = useRef<HTMLSpanElement>(null), bowl = useRef<HTMLSpanElement>(null);
  useEffect(() => () => clearTimeout(calm.current), []);
  function pet() {
    puff("heart", cat.current!, 9);
    sound("purr", true, 0.9);
    setPetted(true);
    clearTimeout(calm.current);
    calm.current = window.setTimeout(() => {
      setPetted(false);
      sound("purr", false);
    }, 4000);
  }
  function feed() {
    if (!full) puff("crumb", bowl.current!, 12);
    setFull(true);
  }
  const wait = () => setFull(false);
  return (
    <div id="support">
      <Shelf art="awake" focus={27} about="The giant cat, now awake on the windowsill at dawn, sitting behind an empty food bowl and staring at you"
        words={
          <>
            <h2>Good morning. The bowl is empty.</h2>
            <p>Lofi Rooms is free, and a tip doesn’t unlock anything. But if it got you through a deadline, you could buy the cat some breakfast.</p>
            <div className="pair">
              <a className="primary" href={SUPPORT_URL} target="_blank" rel="noreferrer" onPointerEnter={feed} onPointerLeave={wait} onFocus={feed} onBlur={wait}>Feed the cat</a>
              <button className="chunky" onClick={pet}>Pet the cat</button>
            </div>
            <p className="quiet">Feeding opens JustAThanks, where you can leave a tip for the person who makes this site. Petting is free.</p>
          </>
        }>
        <Strip art="awake" name="tail" seconds={2.6} />
        <Strip art="awake" name="full" hidden={!full} />
        <Eyes />
        <Strip art="awake" name="smile" className="lids" hidden={!petted} />
        <Steam art="awake" />
        <span ref={cat} className="hearts-from" aria-hidden="true" />
        <span ref={bowl} className="crumbs-from" aria-hidden="true" />
      </Shelf>
    </div>
  );
}
