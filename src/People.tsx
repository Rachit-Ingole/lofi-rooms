import { useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { LIMITS, type Person, type Task } from "../shared/protocol.ts";
import { Icon } from "./Icon.tsx";
import { ClockText } from "./Timer.tsx";

/** More tasks than this scroll. */
const TASKS_SHOWN = 4;

interface TaskActions {
  onAdd: (text: string) => void;
  onTick: (task: Task) => void;
  onNote: (task: Task, note: string) => void;
  onRemove: (task: Task) => void;
}

interface PeopleProps extends TaskActions {
  people: Person[];
  tasks: Task[];
  you: number;
  online: boolean;
  now: () => number | null;
}

/** Everyone in the room. Only one person's tasks are open at a time, so the list stays short. */
export function People({ people, tasks, you, online, now, ...actions }: PeopleProps) {
  const [open, setOpen] = useState<number | null>(you);
  const order = (p: Person) => (p.id === you ? 0 : p.here ? 1 : 2);
  const sorted = [...people].sort((a, b) => order(a) - order(b));
  return (
    <section className="people" aria-label="People and tasks">
      {sorted.map((person) => (
        <PersonTasks
          key={person.id} person={person} tasks={tasks.filter((t) => t.person === person.id)} now={now}
          open={open === person.id} onOpen={(wanted) => setOpen(wanted ? person.id : null)}
          online={online} mine={person.id === you ? actions : null}
        />
      ))}
      {people.length === 1 && <p className="quiet">Just you so far. Press Invite and send the link to a friend.</p>}
    </section>
  );
}

function PersonTasks(props: { person: Person; tasks: Task[]; open: boolean; onOpen: (open: boolean) => void; online: boolean; mine: TaskActions | null; now: () => number | null }) {
  const { person, tasks, open, onOpen, online, mine, now } = props;
  const done = tasks.filter((t) => t.done).length;
  const opens = mine !== null || tasks.length > 0;
  const status = (
    <>
      {person.here ? (person.focus.phase === "break" ? "On break" : "Working") : "Away"}
      {person.here && <ClockText clock={person.focus.clock} now={now} before=" · " />}
    </>
  );
  return (
    <article data-open={(open && opens) || undefined} data-phase={person.here ? person.focus.phase : "away"}>
      <div className="head" data-opens={opens || undefined}>
        <div className="name">
          <h2>
            <button onClick={() => onOpen(!open)} disabled={!opens} aria-expanded={opens ? open : undefined}>{person.name}{mine && <small> you</small>}</button>
          </h2>
          {mine ? <button className="status" popoverTarget="timer" title="Timer and status">{status}</button> : <p className="status">{status}</p>}
        </div>
        {tasks.length > 0 && <small aria-label={`${done} of ${tasks.length} tasks done`}>{done}/{tasks.length}</small>}
        {opens && <Icon><path d="M7 10l5 5 5-5" /></Icon>}
      </div>
      {open && opens && (
        <>
          <TaskList tasks={tasks} disabled={!online} actions={mine} />
          {mine && <AddTask disabled={!online} onAdd={mine.onAdd} />}
        </>
      )}
    </article>
  );
}

function TaskList({ tasks, disabled, actions }: { tasks: Task[]; disabled: boolean; actions: TaskActions | null }) {
  const list = useRef<HTMLUListElement>(null);
  const before = useRef(tasks.length);
  const [height, setHeight] = useState<number>();
  useLayoutEffect(() => {
    const ul = list.current;
    if (!ul) return;
    // Half of the next task peeks out, which shows that there is more.
    const next = ul.children[TASKS_SHOWN] as HTMLElement | undefined;
    setHeight(next && next.offsetTop + 18);
  }, [tasks]);
  useLayoutEffect(() => {
    if (tasks.length > before.current) list.current?.scrollTo({ top: list.current.scrollHeight });
    before.current = tasks.length;
  }, [tasks.length, height]);
  if (tasks.length === 0) return null;
  return (
    <ul ref={list} style={{ "--rows": height && `${height}px` } as CSSProperties} tabIndex={height ? 0 : undefined} aria-label="Tasks">
      {tasks.map((task) => <TaskRow key={task.id} task={task} disabled={disabled} actions={actions} />)}
    </ul>
  );
}

function TaskRow({ task, disabled, actions }: { task: Task; disabled: boolean; actions: TaskActions | null }) {
  const [editing, setEditing] = useState(false);
  const id = `task-${task.id}`;
  return (
    <li data-done={task.done || undefined}>
      <input id={id} type="checkbox" checked={task.done} disabled={disabled || !actions} onChange={() => actions?.onTick(task)} />
      <div>
        <label htmlFor={id}>{task.text}</label>{" "}
        {editing && actions ? (
          <NoteForm
            note={task.note} label={`Note for ${task.text}`}
            onDone={(note) => {
              setEditing(false);
              if (note !== null && note !== task.note) actions.onNote(task, note);
            }}
          />
        ) : actions && task.note ? (
          <button className="aside" title="Change the note" disabled={disabled} onClick={() => setEditing(true)}>{task.note}</button>
        ) : (
          task.note && <small className="aside">{task.note}</small>
        )}
      </div>
      {actions && !editing && (
        <span className="tools">
          {!task.note && (
            <button title="Add a note" aria-label={`Add a note to ${task.text}`} disabled={disabled} onClick={() => setEditing(true)}>
              <Icon><path d="M5 19l1-4L16 5l3 3L9 18zM13.5 7.5l3 3" /></Icon>
            </button>
          )}
          <button title="Remove" aria-label={`Remove ${task.text}`} disabled={disabled} onClick={() => actions.onRemove(task)}>
            <Icon><path d="M7 7l10 10M17 7L7 17" /></Icon>
          </button>
        </span>
      )}
    </li>
  );
}

/** Enter or clicking away saves, and Escape leaves the note as it was. */
function NoteForm({ note, label, onDone }: { note: string; label: string; onDone: (note: string | null) => void }) {
  const [text, setText] = useState(note);
  const clean = text.replace(/\s+/g, " ").trim();
  return (
    <form className="note-form" onSubmit={(e) => { e.preventDefault(); onDone(clean); }}>
      <input
        value={text} maxLength={LIMITS.note} aria-label={label} placeholder="Add a note" enterKeyHint="done" autoFocus
        onChange={(e) => setText(e.target.value)} onBlur={() => onDone(clean)} onKeyDown={(e) => e.key === "Escape" && onDone(null)}
      />
    </form>
  );
}

function AddTask({ disabled, onAdd }: { disabled: boolean; onAdd: (text: string) => void }) {
  const [text, setText] = useState("");
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!text.trim()) return;
    onAdd(text.trim());
    setText("");
  }
  return (
    <form className="add" onSubmit={submit}>
      <input value={text} onChange={(e) => setText(e.target.value)} maxLength={LIMITS.task} placeholder="Add a task" aria-label="New task" enterKeyHint="done" />
      {text.trim() && <button disabled={disabled}>Add</button>}
    </form>
  );
}
