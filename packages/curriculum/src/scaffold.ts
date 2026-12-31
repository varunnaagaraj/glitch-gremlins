import type { SourceProject, Template } from './types';

const store = String.raw`/** A tiny observable store shared by the two UI templates. */
export function createStore<T extends object>(initial: T) {
  let state = initial;
  const listeners = new Set<() => void>();
  return {
    getSnapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    update(patch: Partial<T>) {
      state = { ...state, ...patch };
      listeners.forEach(listener => listener());
    },
  };
}

export const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

export function readStored<T>(key: string, fallback: T): T {
  try {
    const value = window.gg.storage.getItem(key);
    return value === null ? fallback : JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}
`;

const globals = String.raw`/** The lab supplies these adapters before your entry file runs.
 * Timers, fetch, WebSocket, and BroadcastChannel use the seeded simulator.
 * storage survives a simulated client reload; it is not the workbench's storage.
 */
declare global {
  interface Window {
    gg: {
      readonly clientId: string;
      now(): number;
      uniqueId(): string;
      storage: Pick<Storage, "getItem" | "setItem" | "removeItem">;
      log(message: string): void;
    };
  }
}

export const gg = window.gg;
`;

const styles = String.raw`* { box-sizing: border-box; }
:root { font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #233029; background: #fcfcf8; font-synthesis: none; }
body { margin: 0; padding: 28px 24px; }
main { max-width: 600px; margin: 0 auto; }
h1 { margin: 0 0 8px; font-size: 23px; font-weight: 650; letter-spacing: -0.04em; }
p { line-height: 1.6; }
.eyebrow { margin: 0 0 12px; color: #637166; font-family: ui-monospace, monospace; font-size: 10px; letter-spacing: 0.16em; text-transform: uppercase; }
.intro { margin: 0 0 24px; color: #69766e; font-size: 13px; }
label { display: block; margin-bottom: 7px; font-size: 12px; font-weight: 650; }
input, textarea { width: 100%; border: 1px solid #ced6cc; border-radius: 7px; padding: 11px 12px; background: #fff; color: #233029; font: inherit; font-size: 13px; }
textarea { min-height: 138px; resize: vertical; line-height: 1.6; }
input[type="checkbox"] { width: 16px; height: 16px; accent-color: #3f652f; }
input:focus-visible, textarea:focus-visible, button:focus-visible { outline: 3px solid #97b96d; outline-offset: 3px; }
button { cursor: pointer; min-height: 40px; border: 1px solid #30472b; border-radius: 7px; padding: 10px 15px; color: #fff; background: #30472b; font: inherit; font-size: 12px; font-weight: 600; }
button:hover { background: #415c37; }
button:disabled { cursor: wait; opacity: 0.55; }
button[aria-pressed="true"] { color: #263921; background: #d9ecb4; }
.actions { display: flex; align-items: center; gap: 10px; margin-top: 12px; flex-wrap: wrap; }
.status { color: #637166; min-height: 20px; margin: 15px 0; font-size: 12px; }
[role="alert"] { color: #a4312e; background: #fff0ed; padding: 11px 13px; border-radius: 7px; font-size: 12px; }
[hidden] { display: none !important; }
.panel { border: 1px solid #dce2d7; background: #f3f6ee; border-radius: 9px; margin-top: 18px; padding: 15px; }
.reply { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
.caption { color: #6b786c; font-size: 11px; margin: 0 0 8px; }
ul, ol { padding: 0; list-style: none; }
li { border: 1px solid #dce2d7; border-radius: 7px; background: #fff; padding: 11px 13px; margin: 7px 0; font-size: 13px; line-height: 1.5; }
.muted, small { color: #6b786c; }
small { display: block; font-size: 11px; margin-top: 3px; }
.counter { font-size: 48px; letter-spacing: -0.06em; margin: 14px 0; font-variant-numeric: tabular-nums; }
.task-label { display: flex; align-items: center; gap: 10px; margin: 0; font-size: 13px; font-weight: 400; }
.task-label.done span { text-decoration: line-through; color: #7b857b; }
.split { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.conflicts { font-size: 12px; white-space: pre-wrap; overflow-wrap: anywhere; }
.feed { max-height: 330px; overflow: auto; }
.feed li { display: flex; gap: 12px; }
.seq { font-family: ui-monospace, monospace; color: #87917e; }
@media (max-width: 420px) { body { padding: 20px 15px; } .split { grid-template-columns: 1fr; } }
`;

const reactEntry = String.raw`import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("The runner did not provide #root.");
createRoot(root).render(<App />);
`;

export interface LessonSource {
  starter: string;
  solution: string;
  react: string;
  vanilla: string;
}

export function makeProject(
  source: LessonSource,
  template: Template,
  solution: boolean,
): SourceProject {
  const files: Record<string, string> = {
    'src/model.ts': solution ? source.solution : source.starter,
    'src/store.ts': store,
    'src/gg.ts': globals,
    'src/styles.css': styles,
  };
  if (template === 'react') {
    files['src/App.tsx'] = source.react;
    files['src/main.tsx'] = reactEntry;
    return { entry: 'src/main.tsx', files };
  }
  files['src/main.ts'] = `import "./styles.css";\n${source.vanilla}`;
  return { entry: 'src/main.ts', files };
}
