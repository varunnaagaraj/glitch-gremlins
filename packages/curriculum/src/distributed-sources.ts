import type { LessonSource } from './scaffold';

export const gossipTabsSource: LessonSource = {
  starter: String.raw`import { gg } from "./gg";
import { createStore } from "./store";

type Operation = { id: string; kind: "increment" | "add"; item?: string };
const state = createStore({ count: 0, cart: [] as { id: string; item: string }[], status: "Listening for peer messages.", error: "" });
const channel = new BroadcastChannel("gg-tabs");

function apply(operation: Operation) {
  if (operation.kind === "increment") state.update({ count: state.getSnapshot().count + 1 });
  if (operation.kind === "add") state.update({ cart: [...state.getSnapshot().cart, { id: operation.id + "-" + gg.uniqueId(), item: operation.item || "apple" }] });
}
channel.onmessage = event => {
  // TODO: a notification may be repeated, and some notifications never arrive.
  const operations: Operation[] = event.data.ops || [event.data];
  operations.forEach(apply);
};
function accept(kind: Operation["kind"]) {
  const operation: Operation = { id: gg.uniqueId(), kind, ...(kind === "add" ? { item: "apple" } : {}) };
  apply(operation); channel.postMessage(operation);
  void fetch("/api/shared", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ operation }) }).catch(() => state.update({ error: "This action did not reach the server." }));
}

export const model = { ...state, increment: () => accept("increment"), addApple: () => accept("add") };
`,
  solution: String.raw`import { gg } from "./gg";
import { createStore, readStored } from "./store";

type Operation = { id: string; kind: "increment" | "add"; item?: string };
const known = new Map(readStored<Operation[]>("shared-ops", []).map(operation => [operation.id, operation]));
const pending = new Map(readStored<Operation[]>("shared-outbox", []).map(operation => [operation.id, operation]));
pending.forEach(operation => known.set(operation.id, operation));
const state = createStore({ count: 0, cart: [] as { id: string; item: string }[], status: "Synchronizing peers…", error: "" });
const channel = new BroadcastChannel("gg-tabs");
let synchronizing = false;

function persistAndRender() {
  const operations = [...known.values()].sort((a, b) => a.id.localeCompare(b.id));
  gg.storage.setItem("shared-ops", JSON.stringify(operations));
  gg.storage.setItem("shared-outbox", JSON.stringify([...pending.values()]));
  state.update({
    count: operations.filter(operation => operation.kind === "increment").length,
    cart: operations.filter(operation => operation.kind === "add").map(operation => ({ id: operation.id, item: operation.item || "apple" })),
    status: pending.size ? pending.size + " action(s) saved here. Synchronizing…" : "Accepted actions reconciled.",
  });
}

function merge(operations: Operation[], authoritative = false) {
  for (const operation of operations) {
    if (!operation || typeof operation.id !== "string" || !["increment", "add"].includes(operation.kind)) continue;
    known.set(operation.id, operation);
    if (authoritative) pending.delete(operation.id);
  }
  persistAndRender();
}

async function synchronize() {
  if (synchronizing) return;
  synchronizing = true;
  try {
    // Stable operation IDs make an unknown POST outcome safe to retry.
    for (const operation of [...pending.values()]) {
      const response = await fetch("/api/shared", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ operation }) });
      if (!response.ok) throw new Error("Peer synchronization is temporarily unavailable.");
      const result: { ops: Operation[] } = await response.json();
      merge(result.ops, true);
    }
    const response = await fetch("/api/shared");
    if (!response.ok) throw new Error("Could not refresh peers.");
    const result: { ops: Operation[] } = await response.json();
    merge(result.ops, true);
    state.update({ error: "" });
  } catch {
    state.update({ status: "Saved here. Waiting for the connection…", error: "" });
  } finally {
    synchronizing = false;
  }
}

function accept(kind: Operation["kind"]) {
  const operation: Operation = { id: gg.uniqueId(), kind, ...(kind === "add" ? { item: "apple" } : {}) };
  pending.set(operation.id, operation); known.set(operation.id, operation);
  persistAndRender();
  channel.postMessage(operation);
  void synchronize();
}
channel.onmessage = event => {
  const payload = event.data as Operation | { ops?: Operation[] };
  merge("ops" in payload && Array.isArray(payload.ops) ? payload.ops : [payload as Operation]);
  void synchronize();
};
persistAndRender();
void synchronize();
setInterval(() => void synchronize(), 450);

export const model = { ...state, increment: () => accept("increment"), addApple: () => accept("add") };
`,
  react: String.raw`import { useSyncExternalStore } from "react";
import { model } from "./model";

export default function App() {
  const state = useSyncExternalStore(model.subscribe, model.getSnapshot);
  return <main>
    <p className="eyebrow">The shared pantry / 05</p><h1>Keep everyone in the loop.</h1>
    <p className="intro">You and a deterministic simulated peer share this counter and cart.</p>
    <div className="split"><section className="panel"><p className="caption">SHARED COUNTER</p><p className="counter" data-testid="counter">{state.count}</p><button onClick={model.increment}>Increment</button></section>
    <section className="panel"><p className="caption">SHARED CART</p><ul data-testid="cart" aria-label="Shared cart">{state.cart.map(item => <li key={item.id}>{item.item}</li>)}</ul><button onClick={model.addApple}>Add apple</button></section></div>
    <p className="status" role="status">{state.status}</p>
    {state.error && <p role="alert">{state.error}</p>}
  </main>;
}
`,
  vanilla: String.raw`import { model } from "./model";

document.getElementById("root")!.innerHTML = '<main><p class="eyebrow">The shared pantry / 05</p><h1>Keep everyone in the loop.</h1><p class="intro">You and a deterministic simulated peer share this counter and cart.</p><div class="split"><section class="panel"><p class="caption">SHARED COUNTER</p><p id="counter" class="counter" data-testid="counter">0</p><button id="increment">Increment</button></section><section class="panel"><p class="caption">SHARED CART</p><ul id="cart" data-testid="cart" aria-label="Shared cart"></ul><button id="add">Add apple</button></section></div><p id="status" class="status" role="status"></p><p id="error" role="alert" hidden></p></main>';
document.getElementById("increment")!.addEventListener("click", model.increment);
document.getElementById("add")!.addEventListener("click", model.addApple);
function render() {
  const state = model.getSnapshot();
  document.getElementById("counter")!.textContent = String(state.count);
  document.getElementById("cart")!.replaceChildren(...state.cart.map(item => { const li = document.createElement("li"); li.textContent = item.item; return li; }));
  document.getElementById("status")!.textContent = state.status;
  document.getElementById("error")!.textContent = state.error;
  document.getElementById("error")!.hidden = !state.error;
}
model.subscribe(render); render();
`,
};

export const tunnelModeSource: LessonSource = {
  starter: String.raw`import { gg } from "./gg";
import { createStore } from "./store";

type Conflict = { local: string; remote: string };
const state = createStore({ text: "A small thought.", status: "Ready to write.", conflicts: [] as Conflict[], error: "" });
let version = 1;
async function edit(text: string) {
  state.update({ text, status: "Saved.", error: "" });
  // TODO: memory is not durable, and a network write can conflict or fail.
  try {
    const response = await fetch("/api/note", {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, baseVersion: version, operationId: gg.uniqueId() }),
    });
    const result = await response.json();
    version = result.version || version;
    if (response.ok) state.update({ status: "Synced." });
  } catch { state.update({ status: "Offline. Try again later." }); }
}
void fetch("/api/note").then(response => response.json()).then(note => { version = note.version; state.update({ text: note.text }); }).catch(() => {});

export const model = { ...state, edit };
`,
  solution: String.raw`import { gg } from "./gg";
import { createStore, readStored } from "./store";

type Pending = { text: string; baseVersion: number; operationId: string };
type Conflict = { local: string; remote: string };
type Durable = { text: string; version: number; pending: Pending | null; conflicts: Conflict[] };
const restored = readStored<Durable | null>("offline-note", null);
let durable: Durable = restored || { text: "A small thought.", version: 1, pending: null, conflicts: [] };
const state = createStore({ text: durable.text, status: durable.pending ? "Saved locally. Waiting to sync…" : "Loading the note…", conflicts: durable.conflicts, error: "" });
let synchronizing = false;
let editGeneration = 0;

function persist() { gg.storage.setItem("offline-note", JSON.stringify(durable)); }

function edit(text: string) {
  editGeneration++;
  durable = {
    ...durable, text,
    pending: { text, baseVersion: durable.version, operationId: gg.uniqueId() },
  };
  // Persist text and outbox together before acknowledging this keystroke.
  persist();
  state.update({ text, status: "Saved locally. Syncing…", error: "" });
  void synchronize();
}

async function synchronize() {
  if (synchronizing) return;
  synchronizing = true;
  try {
    if (!durable.pending) {
      const generation = editGeneration;
      const response = await fetch("/api/note");
      if (!response.ok) throw new Error("Could not read the server note.");
      const remote: { text: string; version: number } = await response.json();
      // A clean replica can adopt remote edits. A new local edit owns its text.
      if (!durable.pending && generation === editGeneration && remote.version >= durable.version) {
        durable = { ...durable, text: remote.text, version: remote.version };
        persist();
        state.update({ text: durable.text, status: "Synced. Ready to write.", error: "" });
      }
    }
    for (let round = 0; round < 12 && durable.pending; round++) {
      const operation = { ...durable.pending };
      const response = await fetch("/api/note", {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(operation),
      });
      const result: { text: string; version: number; error?: string } = await response.json();
      if (response.status === 409) {
        const conflict = { local: durable.text, remote: result.text };
        const exists = durable.conflicts.some(item => item.local === conflict.local && item.remote === conflict.remote);
        durable = {
          ...durable, version: result.version,
          conflicts: exists ? durable.conflicts : [...durable.conflicts, conflict],
          // This operation was explicitly rejected, so a rebased write is a new intent.
          pending: { text: durable.text, baseVersion: result.version, operationId: gg.uniqueId() },
        };
        persist();
        state.update({ conflicts: durable.conflicts, status: "Conflict preserved. Syncing the local branch…" });
        continue;
      }
      if (!response.ok) throw new Error("Synchronization is temporarily unavailable.");
      durable.version = Math.max(durable.version, result.version);
      if (durable.pending?.operationId === operation.operationId) {
        durable.pending = null;
      } else if (durable.pending) {
        // A newer local edit arrived while this write was in flight.
        durable.pending = { ...durable.pending, baseVersion: durable.version };
      }
      persist();
      state.update({ text: durable.text, conflicts: durable.conflicts, status: durable.pending ? "Saved locally. Syncing the newest edit…" : "Synced. Your note is saved locally and on the server.", error: "" });
    }
  } catch {
    state.update({ status: "Saved locally. Offline — will retry when connected.", error: "" });
  } finally {
    synchronizing = false;
  }
}

persist();
void synchronize();
setInterval(() => void synchronize(), 400);

export const model = { ...state, edit };
`,
  react: String.raw`import { useSyncExternalStore } from "react";
import { model } from "./model";

export default function App() {
  const state = useSyncExternalStore(model.subscribe, model.getSnapshot);
  return <main>
    <p className="eyebrow">Pocket notebook / 06</p><h1>Keep the thought.</h1>
    <p className="intro">Your note should outlast a lost connection and a simulated reload.</p>
    <label htmlFor="note">Note</label>
    <textarea id="note" value={state.text} onChange={event => void model.edit(event.target.value)} spellCheck={false} />
    <p className="status" role="status" data-testid="sync-status">{state.status}</p>
    {state.error && <p role="alert">{state.error}</p>}
    <section data-testid="conflicts" className="conflicts" aria-label="Preserved conflict versions">{state.conflicts.map((conflict, index) => <div className="panel" key={index}><p className="caption">BOTH VERSIONS PRESERVED</p><p><strong>Local edit</strong><br />{conflict.local}</p><p><strong>Remote edit</strong><br />{conflict.remote}</p></div>)}</section>
  </main>;
}
`,
  vanilla: String.raw`import { model } from "./model";

document.getElementById("root")!.innerHTML = '<main><p class="eyebrow">Pocket notebook / 06</p><h1>Keep the thought.</h1><p class="intro">Your note should outlast a lost connection and a simulated reload.</p><label for="note">Note</label><textarea id="note" spellcheck="false"></textarea><p id="status" class="status" role="status" data-testid="sync-status"></p><p id="error" role="alert" hidden></p><section id="conflicts" data-testid="conflicts" class="conflicts" aria-label="Preserved conflict versions"></section></main>';
const input = document.getElementById("note") as HTMLTextAreaElement;
input.addEventListener("input", () => void model.edit(input.value));
function render() {
  const state = model.getSnapshot();
  if (input.value !== state.text) input.value = state.text;
  document.getElementById("status")!.textContent = state.status;
  document.getElementById("error")!.textContent = state.error;
  document.getElementById("error")!.hidden = !state.error;
  document.getElementById("conflicts")!.replaceChildren(...state.conflicts.map(conflict => {
    const panel = document.createElement("div"); panel.className = "panel";
    const caption = document.createElement("p"); caption.className = "caption"; caption.textContent = "BOTH VERSIONS PRESERVED";
    const local = document.createElement("p"); local.textContent = "Local edit: " + conflict.local;
    const remote = document.createElement("p"); remote.textContent = "Remote edit: " + conflict.remote;
    panel.append(caption, local, remote); return panel;
  }));
}
model.subscribe(render); render();
`,
};
