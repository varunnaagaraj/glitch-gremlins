import type { LessonSource } from './scaffold';

export const echoSource: LessonSource = {
  starter: String.raw`import "./gg";
import { createStore } from "./store";

// Start here: the happy path works, but the lifecycle is incomplete.
const state = createStore({ message: "", reply: "", status: "Ready to send.", error: "", pending: false });

async function submit() {
  try {
    const response = await fetch("/api/echo", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: state.getSnapshot().message }),
    });
    const data = await response.json();
    state.update({ reply: data.message || "", status: "Complete." });
  } catch {
    // TODO: make failures visible and make another attempt possible.
  }
}

export const model = { ...state, setMessage: (message: string) => state.update({ message }), submit };
`,
  solution: String.raw`import "./gg";
import { createStore } from "./store";

const state = createStore({ message: "", reply: "", status: "Ready to send.", error: "", pending: false });

async function submit() {
  const { message, pending } = state.getSnapshot();
  if (pending || !message.trim()) return;
  state.update({ pending: true, reply: "", error: "", status: "Sending message…" });
  try {
    const response = await fetch("/api/echo", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message }),
    });
    if (!response.ok) throw new Error("The echo server could not reply. Please try again.");
    const data: { message: string } = await response.json();
    state.update({ reply: data.message, status: "Message received." });
  } catch (error) {
    state.update({ error: error instanceof Error ? error.message : "Could not send. Please try again.", status: "Send failed. Your message is still here." });
  } finally {
    state.update({ pending: false });
  }
}

export const model = { ...state, setMessage: (message: string) => state.update({ message }), submit };
`,
  react: String.raw`import { useSyncExternalStore } from "react";
import { model } from "./model";

export default function App() {
  const state = useSyncExternalStore(model.subscribe, model.getSnapshot);
  return <main>
    <p className="eyebrow">Signal station / 01</p>
    <h1>Send a little signal.</h1>
    <p className="intro">A message out. A message back. What could go wrong?</p>
    <form aria-busy={state.pending} onSubmit={event => { event.preventDefault(); void model.submit(); }}>
      <label htmlFor="message">Message</label>
      <input id="message" value={state.message} onChange={event => model.setMessage(event.target.value)} placeholder="Hello, gremlins!" autoComplete="off" />
      <div className="actions"><button disabled={state.pending || !state.message.trim()}>Send message</button></div>
    </form>
    <p className="status" role="status" aria-busy={state.pending}>{state.status}</p>
    {state.error && <p role="alert">{state.error}</p>}
    <section className="panel" aria-label="Echo response"><p className="caption">INCOMING TRANSMISSION</p><p className="reply" data-testid="echo-reply">{state.reply || "Your reply will appear here."}</p></section>
  </main>;
}
`,
  vanilla: String.raw`import { model } from "./model";

document.getElementById("root")!.innerHTML = '<main><p class="eyebrow">Signal station / 01</p><h1>Send a little signal.</h1><p class="intro">A message out. A message back. What could go wrong?</p><form id="form"><label for="message">Message</label><input id="message" placeholder="Hello, gremlins!" autocomplete="off"><div class="actions"><button id="send">Send message</button></div></form><p id="status" class="status" role="status"></p><p id="error" role="alert" hidden></p><section class="panel" aria-label="Echo response"><p class="caption">INCOMING TRANSMISSION</p><p id="reply" class="reply" data-testid="echo-reply"></p></section></main>';
const input = document.getElementById("message") as HTMLInputElement;
const form = document.getElementById("form") as HTMLFormElement;
input.addEventListener("input", () => model.setMessage(input.value));
form.addEventListener("submit", event => { event.preventDefault(); void model.submit(); });
function render() {
  const state = model.getSnapshot();
  if (input.value !== state.message) input.value = state.message;
  form.setAttribute("aria-busy", String(state.pending));
  (document.getElementById("send") as HTMLButtonElement).disabled = state.pending || !state.message.trim();
  document.getElementById("status")!.textContent = state.status;
  document.getElementById("status")!.setAttribute("aria-busy", String(state.pending));
  document.getElementById("error")!.textContent = state.error;
  document.getElementById("error")!.hidden = !state.error;
  document.getElementById("reply")!.textContent = state.reply || "Your reply will appear here.";
}
model.subscribe(render); render();
`,
};

export const onceOnlySource: LessonSource = {
  starter: String.raw`import { gg } from "./gg";
import { createStore } from "./store";

const state = createStore({ status: "Ready for one payment.", receipt: "", busy: false, paid: false, error: "" });

// TODO: a key belongs to an intent, not a particular transport attempt.
async function pay() {
  state.update({ status: "Sending payment…", error: "" });
  try {
    const response = await fetch("/api/charges", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: 10, key: gg.uniqueId() }),
    });
    if (!response.ok) throw new Error("Payment failed.");
    const charge = await response.json();
    state.update({ status: "Paid successfully.", receipt: charge.id, paid: true });
  } catch {
    state.update({ status: "Payment failed.", error: "Try clicking Pay again." });
  }
}

export const model = { ...state, pay };
`,
  solution: String.raw`import { gg } from "./gg";
import { createStore, readStored, wait } from "./store";

type Charge = { id: string; key: string; amount: number; status: "succeeded" };
const key = readStored<string>("payment-intent", "") || gg.uniqueId();
gg.storage.setItem("payment-intent", JSON.stringify(key));
const state = createStore({ status: "Ready for one payment.", receipt: "", busy: false, paid: false, error: "" });

function confirm(charge: Charge) {
  state.update({ status: "Paid successfully. One intent, one charge.", receipt: charge.id, paid: true, error: "" });
}

async function lookup(): Promise<Charge | undefined> {
  const response = await fetch("/api/charges?key=" + encodeURIComponent(key));
  if (!response.ok) throw new Error("Confirmation is temporarily unavailable.");
  const result: { charges: Charge[] } = await response.json();
  return result.charges.find(charge => charge.key === key);
}

async function pay() {
  if (state.getSnapshot().busy || state.getSnapshot().paid) return;
  state.update({ busy: true, status: "Confirming payment…", error: "" });
  try {
    for (let attempt = 0; attempt < 8; attempt++) {
      try {
        const response = await fetch("/api/charges", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ amount: 10, key }),
        });
        if (response.ok) { confirm(await response.json()); return; }
      } catch {
        // A missing acknowledgment does not establish that the charge failed.
      }
      try {
        const committed = await lookup();
        if (committed) { confirm(committed); return; }
      } catch {
        // Keep the same intent while transport is unavailable.
      }
      state.update({ status: "Still confirming. Retrying the same payment intent…" });
      await wait(180);
    }
    state.update({ status: "Outcome unconfirmed. Retry will check this same payment.", error: "The connection is unavailable; your payment identity has been retained." });
  } finally {
    state.update({ busy: false });
  }
}

export const model = { ...state, pay };
`,
  react: String.raw`import { useSyncExternalStore } from "react";
import { model } from "./model";

export default function App() {
  const state = useSyncExternalStore(model.subscribe, model.getSnapshot);
  return <main>
    <p className="eyebrow">Gremlin supply co. / 02</p>
    <h1>One tiny transaction.</h1>
    <p className="intro">A simulated $10 payment. The receipt matters more than the request count.</p>
    <section className="panel"><p className="caption">YOUR ORDER</p><p>One emergency gremlin snack <strong style={{ float: "right" }}>$10.00</strong></p></section>
    <div className="actions"><button onClick={() => void model.pay()} disabled={state.busy || state.paid}>Pay $10</button></div>
    <p className="status" role="status" data-testid="payment-status" aria-busy={state.busy}>{state.status}</p>
    {state.error && <p role="alert">{state.error}</p>}
    {state.receipt && <div className="panel"><p className="caption">CONFIRMED RECEIPT</p><p className="reply" data-testid="receipt">{state.receipt}</p></div>}
  </main>;
}
`,
  vanilla: String.raw`import { model } from "./model";

document.getElementById("root")!.innerHTML = '<main><p class="eyebrow">Gremlin supply co. / 02</p><h1>One tiny transaction.</h1><p class="intro">A simulated $10 payment. The receipt matters more than the request count.</p><section class="panel"><p class="caption">YOUR ORDER</p><p>One emergency gremlin snack <strong style="float:right">$10.00</strong></p></section><div class="actions"><button id="pay">Pay $10</button></div><p id="status" class="status" role="status" data-testid="payment-status"></p><p id="error" role="alert" hidden></p><section id="receipt-panel" class="panel" hidden><p class="caption">CONFIRMED RECEIPT</p><p id="receipt" class="reply" data-testid="receipt"></p></section></main>';
(document.getElementById("pay") as HTMLButtonElement).addEventListener("click", () => void model.pay());
function render() {
  const state = model.getSnapshot();
  (document.getElementById("pay") as HTMLButtonElement).disabled = state.busy || state.paid;
  document.getElementById("status")!.textContent = state.status;
  document.getElementById("status")!.setAttribute("aria-busy", String(state.busy));
  document.getElementById("error")!.textContent = state.error;
  document.getElementById("error")!.hidden = !state.error;
  document.getElementById("receipt")!.textContent = state.receipt;
  document.getElementById("receipt-panel")!.hidden = !state.receipt;
}
model.subscribe(render); render();
`,
};

export const lastWordSource: LessonSource = {
  starter: String.raw`import "./gg";
import { createStore } from "./store";

type Result = { id: string; title: string; description: string };
const state = createStore({ query: "", responseQuery: "", results: [] as Result[], status: "Find a field note.", error: "" });

async function search(query: string) {
  state.update({ query, status: "Searching…", error: "" });
  if (!query.trim()) { state.update({ results: [], responseQuery: "", status: "Find a field note." }); return; }
  try {
    const response = await fetch("/api/search?q=" + encodeURIComponent(query));
    if (!response.ok) throw new Error("Search is unavailable.");
    const data = await response.json();
    // TODO: can this response still speak for the current input?
    state.update({ results: data.results, responseQuery: data.query, status: "Results ready." });
  } catch (error) {
    state.update({ error: String(error), status: "Search failed." });
  }
}

export const model = { ...state, search };
`,
  solution: String.raw`import "./gg";
import { createStore } from "./store";

type Result = { id: string; title: string; description: string };
const state = createStore({ query: "", responseQuery: "", results: [] as Result[], status: "Find a field note.", error: "" });
let generation = 0;
let controller: AbortController | undefined;

async function search(query: string) {
  const request = ++generation;
  controller?.abort();
  controller = new AbortController();
  // Clearing is a query transition too: it invalidates every older request.
  state.update({ query, responseQuery: "", results: [], error: "", status: query.trim() ? "Searching…" : "Find a field note." });
  if (!query.trim()) return;
  try {
    const response = await fetch("/api/search?q=" + encodeURIComponent(query), { signal: controller.signal });
    if (!response.ok) throw new Error("Search is unavailable. Try another query.");
    const data: { query: string; results: Result[] } = await response.json();
    if (request !== generation) return;
    state.update({ results: data.results, responseQuery: data.query, status: data.results.length + " results for “" + query + "”." });
  } catch (error) {
    if (request !== generation) return;
    if (error instanceof DOMException && error.name === "AbortError") return;
    state.update({ error: error instanceof Error ? error.message : "Search failed.", status: "Search failed." });
  }
}

export const model = { ...state, search };
`,
  react: String.raw`import { useSyncExternalStore } from "react";
import { model } from "./model";

export default function App() {
  const state = useSyncExternalStore(model.subscribe, model.getSnapshot);
  return <main>
    <p className="eyebrow">Field notes / 03</p><h1>Find your next idea.</h1>
    <p className="intro">Type quickly. The replies have a different idea of order.</p>
    <label htmlFor="search">Search</label>
    <input id="search" type="search" value={state.query} onChange={event => void model.search(event.target.value)} placeholder="Try “react”, then “replay”…" autoComplete="off" />
    <p className="status" role="status">{state.status}</p>
    {state.error && <p role="alert">{state.error}</p>}
    <ul data-testid="results" data-query={state.responseQuery} aria-label="Search results">{state.results.map(result => <li key={result.id}><strong>{result.title}</strong><small>{result.description}</small></li>)}</ul>
  </main>;
}
`,
  vanilla: String.raw`import { model } from "./model";

document.getElementById("root")!.innerHTML = '<main><p class="eyebrow">Field notes / 03</p><h1>Find your next idea.</h1><p class="intro">Type quickly. The replies have a different idea of order.</p><label for="search">Search</label><input id="search" type="search" placeholder="Try react, then replay…" autocomplete="off"><p id="status" class="status" role="status"></p><p id="error" role="alert" hidden></p><ul id="results" data-testid="results" data-query="" aria-label="Search results"></ul></main>';
const input = document.getElementById("search") as HTMLInputElement;
input.addEventListener("input", () => void model.search(input.value));
function render() {
  const state = model.getSnapshot();
  if (input.value !== state.query) input.value = state.query;
  document.getElementById("status")!.textContent = state.status;
  document.getElementById("error")!.textContent = state.error;
  document.getElementById("error")!.hidden = !state.error;
  const list = document.getElementById("results")!;
  list.dataset.query = state.responseQuery;
  list.replaceChildren(...state.results.map(result => {
    const item = document.createElement("li");
    const title = document.createElement("strong"); title.textContent = result.title;
    const description = document.createElement("small"); description.textContent = result.description;
    item.append(title, description); return item;
  }));
}
model.subscribe(render); render();
`,
};

export const leapOfFaithSource: LessonSource = {
  starter: String.raw`import "./gg";
import { createStore } from "./store";

const state = createStore({ liked: false, order: ["alpha", "beta", "gamma"], pending: false, status: "A collection worth arranging.", error: "" });

async function like() {
  const liked = !state.getSnapshot().liked;
  state.update({ liked, status: "Liked instantly." });
  // TODO: an optimistic view needs a repair path when this write is rejected.
  try { await fetch("/api/like", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ liked }) }); } catch {}
}
async function move() {
  const order = ["gamma", ...state.getSnapshot().order.filter(id => id !== "gamma")];
  state.update({ order, status: "Moved instantly." });
  try { await fetch("/api/order", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: order }) }); } catch {}
}

export const model = { ...state, like, move };
`,
  solution: String.raw`import "./gg";
import { createStore } from "./store";

const state = createStore({ liked: false, order: ["alpha", "beta", "gamma"], pending: false, status: "Loading the confirmed collection…", error: "" });
let confirmed = { liked: false, order: ["alpha", "beta", "gamma"] };

async function load() {
  try {
    const response = await fetch("/api/state");
    if (!response.ok) throw new Error("Could not load the collection.");
    const initial: typeof confirmed = await response.json();
    if (!state.getSnapshot().pending) { confirmed = initial; state.update({ ...initial, status: "A collection worth arranging." }); }
  } catch { state.update({ error: "Could not refresh the collection. You can still try an action." }); }
}

async function mutate(kind: "like" | "order") {
  if (state.getSnapshot().pending) return;
  const before = { ...confirmed, order: [...confirmed.order] };
  const optimistic = kind === "like"
    ? { liked: !before.liked, order: before.order }
    : { liked: before.liked, order: ["gamma", ...before.order.filter(id => id !== "gamma")] };
  state.update({ ...optimistic, pending: true, error: "", status: "Updated here. Confirming with the server…" });
  try {
    const response = await fetch(kind === "like" ? "/api/like" : "/api/order", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(kind === "like" ? { liked: optimistic.liked } : { ids: optimistic.order }),
    });
    if (!response.ok) throw new Error("The server rejected that change. Your confirmed collection is restored.");
    const result = await response.json();
    confirmed = { liked: result.liked ?? optimistic.liked, order: result.order ?? optimistic.order };
    state.update({ ...confirmed, status: "Change confirmed." });
  } catch (error) {
    confirmed = before;
    state.update({ ...before, status: "Change rolled back.", error: error instanceof Error ? error.message : "Change rejected. Please try again." });
  } finally {
    state.update({ pending: false });
  }
}
void load();

export const model = { ...state, like: () => mutate("like"), move: () => mutate("order") };
`,
  react: String.raw`import { useSyncExternalStore } from "react";
import { model } from "./model";

const names: Record<string, string> = { alpha: "Alpha", beta: "Beta", gamma: "Gamma" };
export default function App() {
  const state = useSyncExternalStore(model.subscribe, model.getSnapshot);
  return <main>
    <p className="eyebrow">The idea shelf / 04</p><h1>A little leap of faith.</h1>
    <p className="intro">Like an idea. Rearrange the shelf. Make the feedback feel instant.</p>
    <div className="actions"><button aria-pressed={state.liked} disabled={state.pending} onClick={() => void model.like()}>Like idea</button><span className="muted">{state.liked ? "Liked ♥" : "Not liked yet"}</span></div>
    <ol data-testid="items" data-order={state.order.join(",")} aria-label="Ideas">{state.order.map(id => <li key={id}>{names[id]}</li>)}</ol>
    <button disabled={state.pending} onClick={() => void model.move()}>Move Gamma first</button>
    <p className="status" role="status" aria-busy={state.pending}>{state.status}</p>
    {state.error && <p role="alert">{state.error}</p>}
  </main>;
}
`,
  vanilla: String.raw`import { model } from "./model";

const names: Record<string, string> = { alpha: "Alpha", beta: "Beta", gamma: "Gamma" };
document.getElementById("root")!.innerHTML = '<main><p class="eyebrow">The idea shelf / 04</p><h1>A little leap of faith.</h1><p class="intro">Like an idea. Rearrange the shelf. Make the feedback feel instant.</p><div class="actions"><button id="like" aria-pressed="false">Like idea</button><span id="like-label" class="muted"></span></div><ol id="items" data-testid="items" data-order="alpha,beta,gamma" aria-label="Ideas"></ol><button id="move">Move Gamma first</button><p id="status" class="status" role="status"></p><p id="error" role="alert" hidden></p></main>';
document.getElementById("like")!.addEventListener("click", () => void model.like());
document.getElementById("move")!.addEventListener("click", () => void model.move());
function render() {
  const state = model.getSnapshot();
  const like = document.getElementById("like") as HTMLButtonElement;
  like.setAttribute("aria-pressed", String(state.liked)); like.disabled = state.pending;
  (document.getElementById("move") as HTMLButtonElement).disabled = state.pending;
  document.getElementById("like-label")!.textContent = state.liked ? "Liked ♥" : "Not liked yet";
  const list = document.getElementById("items")!; list.dataset.order = state.order.join(",");
  list.replaceChildren(...state.order.map(id => { const li = document.createElement("li"); li.textContent = names[id]; return li; }));
  document.getElementById("status")!.textContent = state.status;
  document.getElementById("status")!.setAttribute("aria-busy", String(state.pending));
  document.getElementById("error")!.textContent = state.error;
  document.getElementById("error")!.hidden = !state.error;
}
model.subscribe(render); render();
`,
};
