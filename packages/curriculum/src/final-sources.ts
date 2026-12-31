import type { LessonSource } from './scaffold';

export const firehoseSource: LessonSource = {
  starter: String.raw`import "./gg";
import { createStore } from "./store";

type FeedMessage = { id: string; seq: number; text: string };
const state = createStore({ draft: "", messages: [] as FeedMessage[], status: "Connecting to the stream…", error: "" });
const socket = new WebSocket("/stream");
socket.onopen = () => state.update({ status: "The stream is live." });
socket.onmessage = event => {
  // TODO: arrival order is not sequence order, and a socket is not durable history.
  const message: FeedMessage = JSON.parse(String(event.data));
  state.update({ messages: [...state.getSnapshot().messages, message] });
};
socket.onclose = () => state.update({ status: "The stream disconnected." });

export const model = { ...state, setDraft: (draft: string) => state.update({ draft }) };
`,
  solution: String.raw`import "./gg";
import { createStore } from "./store";

type FeedMessage = { id: string; seq: number; text: string };
const state = createStore({ draft: "", messages: [] as FeedMessage[], status: "Connecting to the stream…", error: "" });
const known = new Map<string, FeedMessage>();
let renderScheduled = false;
let refreshing = false;
let socket: WebSocket | undefined;
let reconnectTimer: ReturnType<typeof setTimeout> | undefined;

function merge(messages: FeedMessage[]) {
  for (const message of messages) {
    if (typeof message.id !== "string" || !Number.isInteger(message.seq)) continue;
    known.set(message.id, message);
  }
  if (renderScheduled) return;
  renderScheduled = true;
  // Ingest every event, but coalesce presentation work within a short batch.
  setTimeout(() => {
    renderScheduled = false;
    state.update({ messages: [...known.values()].sort((a, b) => a.seq - b.seq) });
  }, 16);
}

function contiguousCursor() {
  const sequences = new Set([...known.values()].map(message => message.seq));
  let cursor = 0;
  while (sequences.has(cursor + 1)) cursor++;
  return cursor;
}

async function refresh() {
  if (refreshing) return;
  refreshing = true;
  try {
    const response = await fetch("/api/feed?after=" + contiguousCursor());
    if (!response.ok) throw new Error("History is temporarily unavailable.");
    const result: { messages: FeedMessage[] } = await response.json();
    merge(result.messages);
    state.update({ status: "Live events and recovered history are reconciled.", error: "" });
  } catch {
    state.update({ status: "Waiting to reconnect. Received events are retained." });
  } finally {
    refreshing = false;
  }
}

function connect() {
  if (socket && (socket.readyState === 0 || socket.readyState === 1)) return;
  socket = new WebSocket("/stream");
  socket.onopen = () => { state.update({ status: "The stream is live. Checking history…" }); void refresh(); };
  socket.onmessage = event => {
    try { merge([JSON.parse(String(event.data)) as FeedMessage]); } catch { state.update({ error: "Ignored an unreadable stream event." }); }
  };
  socket.onclose = () => {
    socket = undefined;
    state.update({ status: "Stream disconnected. Reconnecting…" });
    if (reconnectTimer !== undefined) return;
    reconnectTimer = setTimeout(() => { reconnectTimer = undefined; connect(); void refresh(); }, 250);
  };
  socket.onerror = () => state.update({ status: "The stream is unavailable. History will repair missed events." });
}
connect();
void refresh();
setInterval(() => { void refresh(); connect(); }, 350);

export const model = { ...state, setDraft: (draft: string) => state.update({ draft }) };
`,
  react: String.raw`import { useSyncExternalStore } from "react";
import { model } from "./model";

export default function App() {
  const state = useSyncExternalStore(model.subscribe, model.getSnapshot);
  return <main>
    <p className="eyebrow">Listening post / 07</p><h1>Make sense of the stream.</h1>
    <p className="intro">A noisy live feed. A quiet place to keep typing.</p>
    <label htmlFor="draft">Draft</label>
    <input id="draft" value={state.draft} onChange={event => model.setDraft(event.target.value)} placeholder="Keep a thought here while events arrive…" autoComplete="off" />
    <p className="status" role="status">{state.status}</p>
    {state.error && <p role="alert">{state.error}</p>}
    <ol className="feed" data-testid="feed" aria-label="Live event feed">{state.messages.map((message, index) => <li key={message.id + ":" + index} data-seq={message.seq}><span className="seq">{String(message.seq).padStart(2, "0")}</span><span>{message.text}</span></li>)}</ol>
  </main>;
}
`,
  vanilla: String.raw`import { model } from "./model";

document.getElementById("root")!.innerHTML = '<main><p class="eyebrow">Listening post / 07</p><h1>Make sense of the stream.</h1><p class="intro">A noisy live feed. A quiet place to keep typing.</p><label for="draft">Draft</label><input id="draft" placeholder="Keep a thought here while events arrive…" autocomplete="off"><p id="status" class="status" role="status"></p><p id="error" role="alert" hidden></p><ol id="feed" class="feed" data-testid="feed" aria-label="Live event feed"></ol></main>';
const input = document.getElementById("draft") as HTMLInputElement;
input.addEventListener("input", () => model.setDraft(input.value));
function render() {
  const state = model.getSnapshot();
  if (input.value !== state.draft) input.value = state.draft;
  document.getElementById("status")!.textContent = state.status;
  document.getElementById("error")!.textContent = state.error;
  document.getElementById("error")!.hidden = !state.error;
  document.getElementById("feed")!.replaceChildren(...state.messages.map(message => {
    const li = document.createElement("li"); li.dataset.seq = String(message.seq);
    const seq = document.createElement("span"); seq.className = "seq"; seq.textContent = String(message.seq).padStart(2, "0");
    const text = document.createElement("span"); text.textContent = message.text;
    li.append(seq, text); return li;
  }));
}
model.subscribe(render); render();
`,
};

export const allTogetherSource: LessonSource = {
  starter: String.raw`import { gg } from "./gg";
import { createStore } from "./store";

type Task = { id: string; title: string; done: boolean; version: number };
const state = createStore({ title: "", tasks: [] as Task[], pending: 0, status: "Loading the board…", error: "" });

async function refresh() {
  try {
    const response = await fetch("/api/board");
    const result = await response.json();
    state.update({ tasks: result.tasks, status: "Board loaded." });
  } catch { state.update({ error: "The board is offline." }); }
}
async function add() {
  const title = state.getSnapshot().title.trim();
  if (!title) return;
  const taskId = gg.uniqueId();
  state.update({ title: "", tasks: [...state.getSnapshot().tasks, { id: taskId, title, done: false, version: 0 }], status: "Adding task…" });
  try {
    // TODO: retain this intent when its acknowledgment is lost.
    const response = await fetch("/api/board/operations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: gg.uniqueId(), kind: "add", taskId, title }) });
    if (!response.ok) throw new Error("Task failed.");
    const result = await response.json(); state.update({ tasks: result.tasks, status: "Task added." });
  } catch { state.update({ error: "Could not confirm the task." }); }
}
async function toggle(taskId: string) {
  const task = state.getSnapshot().tasks.find(item => item.id === taskId);
  if (!task) return;
  state.update({ tasks: state.getSnapshot().tasks.map(item => item.id === taskId ? { ...item, done: !task.done } : item) });
  try {
    await fetch("/api/board/operations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: gg.uniqueId(), kind: "toggle", taskId, done: !task.done }) });
  } catch { state.update({ error: "Could not confirm completion." }); }
}
void refresh();

export const model = { ...state, setTitle: (title: string) => state.update({ title }), add, toggle };
`,
  solution: String.raw`import { gg } from "./gg";
import { createStore, readStored } from "./store";

type Task = { id: string; title: string; done: boolean; version: number };
type Snapshot = { tasks: Task[]; revision: number };
type Operation = { id: string; kind: "add" | "toggle"; taskId: string; title?: string; done?: boolean };
type Durable = { base: Snapshot; pending: Operation[] };
const durable = readStored<Durable>("collaborative-board", { base: { tasks: [], revision: 0 }, pending: [] });
const state = createStore({ title: "", tasks: [] as Task[], pending: durable.pending.length, status: "Loading the board…", error: "" });
let synchronizing = false;
const channel = new BroadcastChannel("gg-board");

function project() {
  const tasks = new Map(durable.base.tasks.map(task => [task.id, { ...task }]));
  for (const operation of durable.pending) {
    if (operation.kind === "add" && !tasks.has(operation.taskId)) {
      tasks.set(operation.taskId, { id: operation.taskId, title: operation.title || "Untitled task", done: false, version: 0 });
    }
    if (operation.kind === "toggle") {
      const task = tasks.get(operation.taskId);
      if (task) tasks.set(task.id, { ...task, done: operation.done ?? !task.done });
    }
  }
  return [...tasks.values()];
}

function persistAndRender() {
  // The outbox is durable before an accepted action is acknowledged in the UI.
  gg.storage.setItem("collaborative-board", JSON.stringify(durable));
  state.update({
    tasks: project(), pending: durable.pending.length,
    status: durable.pending.length ? durable.pending.length + " change(s) saved here. Synchronizing…" : "Board synced. Local and remote changes reconciled.",
  });
}

function acceptSnapshot(snapshot: Snapshot) {
  if (!Array.isArray(snapshot.tasks) || typeof snapshot.revision !== "number") return;
  if (snapshot.revision >= durable.base.revision) durable.base = snapshot;
  persistAndRender();
}

async function synchronize() {
  if (synchronizing) return;
  synchronizing = true;
  try {
    while (durable.pending.length) {
      const operation = durable.pending[0];
      const response = await fetch("/api/board/operations", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(operation),
      });
      if (!response.ok) throw new Error("The operation could not be confirmed.");
      const snapshot: Snapshot = await response.json();
      if (snapshot.revision >= durable.base.revision) durable.base = snapshot;
      // Only this acknowledged operation leaves the durable outbox.
      durable.pending = durable.pending.filter(item => item.id !== operation.id);
      persistAndRender();
      channel.postMessage({ type: "invalidate" });
    }
    const response = await fetch("/api/board");
    if (!response.ok) throw new Error("Could not refresh the board.");
    acceptSnapshot(await response.json());
    state.update({ error: "" });
  } catch {
    state.update({ status: "Changes saved locally. Waiting to reconcile…", error: "" });
  } finally {
    synchronizing = false;
  }
}

function add() {
  const title = state.getSnapshot().title.trim();
  if (!title) return;
  durable.pending.push({ id: gg.uniqueId(), kind: "add", taskId: gg.uniqueId(), title });
  persistAndRender();
  state.update({ title: "" });
  void synchronize();
}

function toggle(taskId: string) {
  const task = project().find(item => item.id === taskId);
  if (!task) return;
  durable.pending.push({ id: gg.uniqueId(), kind: "toggle", taskId, done: !task.done });
  persistAndRender();
  void synchronize();
}

channel.onmessage = event => {
  if (event.data && Array.isArray(event.data.tasks)) acceptSnapshot(event.data as Snapshot);
  void synchronize();
};
persistAndRender();
void synchronize();
setInterval(() => void synchronize(), 400);

export const model = { ...state, setTitle: (title: string) => state.update({ title }), add, toggle };
`,
  react: String.raw`import { useSyncExternalStore } from "react";
import { model } from "./model";

export default function App() {
  const state = useSyncExternalStore(model.subscribe, model.getSnapshot);
  return <main>
    <p className="eyebrow">Mission control / 08</p><h1>A board for all of us.</h1>
    <p className="intro">Local intent, a simulated collaborator, and a network with opinions.</p>
    <form onSubmit={event => { event.preventDefault(); void model.add(); }}><label htmlFor="title">Task title</label><input id="title" value={state.title} onChange={event => model.setTitle(event.target.value)} placeholder="What needs doing?" autoComplete="off" /><div className="actions"><button disabled={!state.title.trim()}>Add task</button></div></form>
    <p className="status" role="status">{state.status}</p>
    {state.error && <p role="alert">{state.error}</p>}
    <ul data-testid="board" aria-label="Shared task board">{state.tasks.map(task => <li key={task.id} data-testid={"task-" + task.id}><label className={"task-label" + (task.done ? " done" : "")}><input type="checkbox" checked={task.done} onChange={() => void model.toggle(task.id)} /><span>{task.title}</span></label></li>)}</ul>
  </main>;
}
`,
  vanilla: String.raw`import { model } from "./model";

document.getElementById("root")!.innerHTML = '<main><p class="eyebrow">Mission control / 08</p><h1>A board for all of us.</h1><p class="intro">Local intent, a simulated collaborator, and a network with opinions.</p><form id="form"><label for="title">Task title</label><input id="title" placeholder="What needs doing?" autocomplete="off"><div class="actions"><button id="add">Add task</button></div></form><p id="status" class="status" role="status"></p><p id="error" role="alert" hidden></p><ul id="board" data-testid="board" aria-label="Shared task board"></ul></main>';
const input = document.getElementById("title") as HTMLInputElement;
input.addEventListener("input", () => model.setTitle(input.value));
document.getElementById("form")!.addEventListener("submit", event => { event.preventDefault(); void model.add(); });
function render() {
  const state = model.getSnapshot();
  if (input.value !== state.title) input.value = state.title;
  (document.getElementById("add") as HTMLButtonElement).disabled = !state.title.trim();
  document.getElementById("status")!.textContent = state.status;
  document.getElementById("error")!.textContent = state.error;
  document.getElementById("error")!.hidden = !state.error;
  const list = document.getElementById("board")!;
  const active = document.activeElement as HTMLElement | null;
  const focusedTask = active?.closest("[data-testid^='task-']")?.getAttribute("data-testid");
  list.replaceChildren(...state.tasks.map(task => {
    const li = document.createElement("li"); li.dataset.testid = "task-" + task.id;
    const label = document.createElement("label"); label.className = "task-label" + (task.done ? " done" : "");
    const checkbox = document.createElement("input"); checkbox.type = "checkbox"; checkbox.checked = task.done;
    checkbox.addEventListener("change", () => void model.toggle(task.id));
    const title = document.createElement("span"); title.textContent = task.title;
    label.append(checkbox, title); li.append(label); return li;
  }));
  if (focusedTask) {
    const row = [...list.children].find(item => (item as HTMLElement).dataset.testid === focusedTask);
    (row?.querySelector("input") as HTMLInputElement | null)?.focus({ preventScroll: true });
  }
}
model.subscribe(render); render();
`,
};
