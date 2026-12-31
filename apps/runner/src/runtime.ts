import { MockBackend, VirtualScheduler } from '../../../packages/engine/src/index';
import type {
  EventLane,
  InitMessage,
  RunnerMessage,
  TimelineEvent,
} from '../../../packages/engine/src/types';

const nativeSetTimeout = window.setTimeout.bind(window);
const nativeSetInterval = window.setInterval.bind(window);
const nativeClearInterval = window.clearInterval.bind(window);
const nativePerformanceNow = performance.now.bind(performance);
const nativeAddEventListener = window.addEventListener.bind(window);
const nativeRemoveEventListener = window.removeEventListener.bind(window);

export const nativeDelay = (milliseconds = 0): Promise<void> =>
  new Promise((resolve) => nativeSetTimeout(resolve, milliseconds));
// Yield a real browser task without adding the nested-timer minimum delay to
// every virtual event. Two turns also give React's scheduled commits a chance to
// finish. The simulation clock and fault ordering are unchanged by this yield.
const taskChannel = new MessageChannel();
const taskWaiters: (() => void)[] = [];
taskChannel.port1.onmessage = () => {
  taskWaiters.shift()?.();
};
const yieldBrowserTask = (): Promise<void> =>
  new Promise((resolve) => {
    taskWaiters.push(resolve);
    taskChannel.port2.postMessage(null);
  });

interface GgApi {
  clientId: string;
  uniqueId(): string;
  now(): number;
  storage: Storage;
  log(message: string): void;
}
declare global {
  interface Window {
    gg: GgApi;
    __ggGuard: () => void;
    __ggReactRoots?: Set<{ unmount(): void }>;
  }
}

class DurableStorage implements Storage {
  constructor(private readonly values: Map<string, string>) {}
  get length(): number {
    return this.values.size;
  }
  clear(): void {
    this.values.clear();
  }
  getItem(key: string): string | null {
    return this.values.get(String(key)) ?? null;
  }
  key(index: number): string | null {
    return [...this.values.keys()][index] ?? null;
  }
  removeItem(key: string): void {
    this.values.delete(String(key));
  }
  setItem(key: string, value: string): void {
    this.values.set(String(key), String(value));
  }
}

export class SandboxRuntime {
  readonly options: InitMessage;
  readonly scheduler = new VirtualScheduler();
  readonly backend: MockBackend;
  readonly events: TimelineEvent[] = [];
  readonly runtimeErrors: string[] = [];
  readonly observers = new Set<() => void>();
  private sequence = 0;
  private unique = 0;
  private learnerTimers = new Set<number>();
  private learnerListeners: {
    type: string;
    listener: EventListenerOrEventListenerObject;
    options?: boolean | AddEventListenerOptions;
  }[] = [];
  generation = 0;
  private channels = new Set<SimulatedBroadcastChannel>();
  private sockets = new Set<SimulatedWebSocket>();
  private previewInterval = 0;
  private disposed = false;
  private advancing = false;
  private startedFeed = false;
  private codeScript: HTMLScriptElement | null = null;
  private styleElement: HTMLStyleElement | null = null;
  readonly startedAt = nativePerformanceNow();

  constructor(options: InitMessage) {
    this.options = options;
    this.backend = new MockBackend({
      ...options,
      scheduler: this.scheduler,
      record: this.record.bind(this),
    });
    this.backend.onBroadcast = (channel, data) => this.broadcast(channel, data);
    this.backend.onStream = (stream, data) => this.deliverStream(stream, data);
  }

  get root(): HTMLElement {
    return document.getElementById('root')!;
  }
  get realDuration(): number {
    return Math.round(nativePerformanceNow() - this.startedAt);
  }

  send(message: RunnerMessage): void {
    window.parent.postMessage(message, '*');
  }

  record(
    lane: EventLane,
    label: string,
    detail?: string,
    status: TimelineEvent['status'] = 'info',
  ): TimelineEvent {
    const event: TimelineEvent = {
      id: `event-${++this.sequence}`,
      time: Math.round(this.scheduler.now),
      lane,
      label,
      detail,
      status,
    };
    if (lane === 'ui' || lane === 'user' || status === 'error') event.snapshot = this.snapshot();
    if (this.events.length < 3000) {
      this.events.push(event);
      this.send({ type: 'gg:event', sessionId: this.options.sessionId, event });
    }
    return event;
  }

  snapshot(): string {
    const root = document.getElementById('root');
    if (!root) return '';
    const copy = root.cloneNode(true) as HTMLElement;
    const originals = root.querySelectorAll<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >('input,textarea,select');
    copy
      .querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
        'input,textarea,select',
      )
      .forEach((input, index) => {
        const original = originals[index];
        if (!original) return;
        if (input instanceof HTMLTextAreaElement) input.textContent = original.value;
        else input.setAttribute('value', original.value);
        if (
          input instanceof HTMLInputElement &&
          original instanceof HTMLInputElement &&
          original.checked
        )
          input.setAttribute('checked', '');
      });
    copy
      .querySelectorAll('script,iframe,object,embed,link,meta,style')
      .forEach((element) => element.remove());
    copy.querySelectorAll('*').forEach((element) => {
      [...element.attributes].forEach((attribute) => {
        if (
          /^on/i.test(attribute.name) ||
          ['src', 'srcset', 'href', 'action', 'formaction', 'style'].includes(attribute.name)
        )
          element.removeAttribute(attribute.name);
      });
    });
    return copy.outerHTML.slice(0, 40000);
  }

  private reportError(error: unknown): void {
    const message = error instanceof Error ? error.message : String(error);
    this.runtimeErrors.push(message);
    this.record('system', 'Learner code raised an error', message, 'error');
  }

  install(): void {
    const runtime = this;
    let budgetOpen = false;
    let deadline = 0;
    let calls = 0;
    window.__ggGuard = () => {
      if (!budgetOpen) {
        budgetOpen = true;
        deadline = nativePerformanceNow() + 500;
        calls = 0;
        nativeSetTimeout(() => {
          budgetOpen = false;
        }, 0);
      }
      if (++calls > 250000 || nativePerformanceNow() > deadline)
        throw new Error(
          'Execution paused: a loop or recursion exceeded the sandbox budget. Fix the code and run again.',
        );
    };
    const schedule = (
      callback: TimerHandler,
      delay: number | undefined,
      args: unknown[],
      interval: boolean,
    ): number => {
      if (typeof callback !== 'function')
        throw new TypeError(
          'String timers are disabled. Pass a function to setTimeout or setInterval.',
        );
      const invoke = () => {
        try {
          callback(...args);
        } catch (error) {
          runtime.reportError(error);
        }
      };
      const id = interval
        ? runtime.scheduler.setInterval(invoke, delay)
        : runtime.scheduler.setTimeout(invoke, delay);
      runtime.learnerTimers.add(id);
      return id;
    };
    window.setTimeout = ((callback: TimerHandler, delay?: number, ...args: unknown[]) =>
      schedule(callback, delay, args, false)) as typeof window.setTimeout;
    window.setInterval = ((callback: TimerHandler, delay?: number, ...args: unknown[]) =>
      schedule(callback, delay, args, true)) as typeof window.setInterval;
    window.clearTimeout = ((id?: number) => {
      if (id !== undefined) {
        runtime.scheduler.clear(id);
        runtime.learnerTimers.delete(id);
      }
    }) as typeof window.clearTimeout;
    window.clearInterval = window.clearTimeout;
    window.requestAnimationFrame = (callback) =>
      schedule(() => callback(runtime.scheduler.now), 16, [], false);
    window.cancelAnimationFrame = (id) => {
      runtime.scheduler.clear(id);
      runtime.learnerTimers.delete(id);
    };
    window.fetch = (input, init) => {
      const generation = runtime.generation;
      return new Promise<Response>((resolve, reject) => {
        runtime.backend.fetch(input, init).then(
          (response) => {
            if (runtime.generation === generation) resolve(response);
          },
          (error) => {
            if (runtime.generation === generation) reject(error);
          },
        );
      });
    };
    const storage = new DurableStorage(this.backend.storage);
    window.gg = {
      clientId: 'learner',
      uniqueId: () => `learner-${++runtime.unique}`,
      now: () => runtime.scheduler.now,
      storage,
      log: (message) => {
        runtime.record('ui', 'Application log', String(message));
      },
    };
    try {
      Object.defineProperty(window, 'localStorage', { configurable: true, value: storage });
    } catch {
      /* gg.storage is always available. */
    }
    try {
      Object.defineProperty(window, 'sessionStorage', {
        configurable: true,
        value: new DurableStorage(new Map()),
      });
    } catch {
      /* opaque origin */
    }
    window.BroadcastChannel = class extends SimulatedBroadcastChannel {
      constructor(name: string) {
        super(name, runtime);
        runtime.channels.add(this);
      }
    } as typeof BroadcastChannel;
    window.WebSocket = class extends SimulatedWebSocket {
      constructor(url: string | URL, protocols?: string | string[]) {
        super(String(url), runtime, protocols);
        runtime.sockets.add(this);
      }
    } as unknown as typeof WebSocket;
    window.addEventListener('error', (event) => {
      this.reportError(event.error ?? event.message);
      event.preventDefault();
    });
    window.addEventListener('unhandledrejection', (event) => {
      this.reportError(event.reason);
      event.preventDefault();
    });
    window.addEventListener = ((
      type: string,
      listener: EventListenerOrEventListenerObject | null,
      options?: boolean | AddEventListenerOptions,
    ) => {
      if (listener) runtime.learnerListeners.push({ type, listener, options });
      nativeAddEventListener(type, listener as EventListener, options);
    }) as typeof window.addEventListener;
    window.removeEventListener = ((
      type: string,
      listener: EventListenerOrEventListenerObject | null,
      options?: boolean | EventListenerOptions,
    ) => {
      runtime.learnerListeners = runtime.learnerListeners.filter(
        (item) => !(item.type === type && item.listener === listener),
      );
      nativeRemoveEventListener(type, listener as EventListener, options);
    }) as typeof window.removeEventListener;
    const context = document.getElementById('gg-context')!;
    context.textContent = ['gossip-tabs', 'all-together-now'].includes(this.options.challengeId)
      ? 'Simulated peers · shared mock server · virtual time'
      : this.options.challengeId === 'tunnel-mode'
        ? 'Modeled durable storage · reloads remount the app · virtual time'
        : '';
  }

  async mount(): Promise<void> {
    const previous = document.getElementById('root')!;
    const fresh = document.createElement('main');
    fresh.id = 'root';
    previous.replaceWith(fresh);
    this.codeScript?.remove();
    this.styleElement?.remove();
    this.styleElement = document.createElement('style');
    this.styleElement.textContent = this.options.css ?? '';
    document.head.append(this.styleElement);
    const script = document.createElement('script');
    script.crossOrigin = 'anonymous';
    this.codeScript = script;
    const url = URL.createObjectURL(new Blob([this.options.code], { type: 'text/javascript' }));
    await new Promise<void>((resolve, reject) => {
      script.onload = () => {
        URL.revokeObjectURL(url);
        resolve();
      };
      script.onerror = () => {
        URL.revokeObjectURL(url);
        reject(
          new Error(
            'The compiled program could not be loaded. Check the runner CSP and compilation output.',
          ),
        );
      };
      script.src = url;
      document.body.append(script);
    });
    await this.flush();
    this.record(
      'ui',
      'Preview mounted',
      'Learner code is running inside the isolated preview.',
      'success',
    );
  }

  async reload(): Promise<void> {
    this.record(
      'system',
      'Reload the simulated page',
      'The app is remounted. Only durable modeled storage and server state survive.',
    );
    this.generation++;
    window.__ggReactRoots?.forEach((root) => {
      try {
        root.unmount();
      } catch {
        /* A failed component must not prevent a reload. */
      }
    });
    window.__ggReactRoots?.clear();
    this.learnerListeners.forEach(({ type, listener, options }) =>
      nativeRemoveEventListener(type, listener, options),
    );
    this.learnerListeners = [];
    window.ononline = null;
    window.onoffline = null;
    window.onmessage = null;
    this.learnerTimers.forEach((id) => this.scheduler.clear(id));
    this.learnerTimers.clear();
    this.channels.forEach((channel) => channel.close());
    this.channels.clear();
    this.sockets.forEach((socket) => socket.close());
    this.sockets.clear();
    await this.mount();
  }

  async flush(): Promise<void> {
    await Promise.resolve();
    await yieldBrowserTask();
    await yieldBrowserTask();
    this.observers.forEach((observer) => observer());
  }
  async advance(milliseconds: number): Promise<void> {
    await this.scheduler.advanceBy(milliseconds, () => this.flush());
  }

  startFeed(): void {
    if (this.startedFeed) return;
    this.startedFeed = true;
    for (let sequence = 1; sequence <= 12; sequence++) {
      const due = 100 + sequence * 95 + this.backend.random.int(0, 40);
      this.scheduler.setTimeout(() => this.backend.publishFeed(sequence), due);
    }
    if (this.backend.gremlins.offline) {
      this.scheduler.setTimeout(() => {
        this.backend.setOnline(false);
        this.sockets.forEach((socket) => socket.serverClose());
      }, 550);
      this.scheduler.setTimeout(() => {
        this.backend.setOnline(true);
        window.dispatchEvent(new Event('online'));
      }, 1050);
    } else if (this.backend.gremlins.errors) {
      this.scheduler.setTimeout(() => this.sockets.forEach((socket) => socket.serverClose()), 650);
    }
  }

  startPreview(): void {
    if (this.options.challengeId === 'the-firehose') this.startFeed();
    if (this.options.challengeId === 'gossip-tabs') {
      this.scheduler.setTimeout(
        () => this.backend.remoteShared({ id: 'peer-1', kind: 'increment' }),
        1600,
      );
      this.scheduler.setTimeout(
        () => this.backend.remoteShared({ id: 'peer-2', kind: 'add', item: 'pear' }),
        2400,
      );
    }
    if (this.options.challengeId === 'all-together-now')
      this.scheduler.setTimeout(
        () =>
          this.backend.remoteBoard({
            id: 'peer-1',
            kind: 'add',
            taskId: 'peer-task',
            title: 'Review the failure timeline',
          }),
        3000,
      );
    this.previewInterval = nativeSetInterval(() => {
      if (this.disposed || this.advancing) return;
      this.advancing = true;
      this.advance(50)
        .catch((error) => this.reportError(error))
        .finally(() => {
          this.advancing = false;
        });
    }, 50);
  }

  broadcast(name: string, data: unknown): void {
    if (!this.backend.online) {
      this.record('network', 'Cross-tab message dropped', name, 'error');
      return;
    }
    if (this.backend.gremlins.errors && name === 'gg-tabs' && this.backend.random.chance(0.45)) {
      this.record('network', 'Cross-tab message dropped', name, 'error');
      return;
    }
    const delay = this.backend.gremlins.latency ? this.backend.random.int(20, 280) : 5;
    this.scheduler.setTimeout(() => {
      if (this.backend.online)
        this.channels.forEach((channel) => {
          if (channel.name === name) channel.deliver(data);
        });
    }, delay);
    if (this.backend.gremlins.duplicates && this.backend.random.chance(0.5)) {
      this.backend.duplicateMessages++;
      this.scheduler.setTimeout(() => {
        if (this.backend.online)
          this.channels.forEach((channel) => {
            if (channel.name === name) channel.deliver(data);
          });
      }, delay + 35);
    }
  }

  deliverStream(stream: string, data: unknown): void {
    if (!this.backend.online) {
      this.record('network', 'Socket message missed offline', JSON.stringify(data), 'error');
      return;
    }
    const seq = typeof data === 'object' && data && 'seq' in data ? Number(data.seq) : 0;
    if (stream === '/stream' && this.backend.gremlins.reorder && seq === 4) {
      this.record(
        'network',
        'Socket gap injected',
        'Sequence 4 is available through backfill but omitted from the live connection.',
        'error',
      );
      return;
    }
    const delay = this.backend.gremlins.reorder && seq % 3 === 0 ? 160 : 8;
    this.scheduler.setTimeout(() => {
      if (this.backend.online)
        this.sockets.forEach((socket) => {
          if (socket.path === stream) socket.deliver(data);
        });
    }, delay);
    if (this.backend.gremlins.duplicates && seq && seq % 3 === 0) {
      this.backend.duplicateMessages++;
      this.scheduler.setTimeout(() => {
        if (this.backend.online)
          this.sockets.forEach((socket) => {
            if (socket.path === stream) socket.deliver(data);
          });
      }, delay + 25);
    }
  }

  dispose(): void {
    this.disposed = true;
    nativeClearInterval(this.previewInterval);
    this.scheduler.dispose();
    this.channels.clear();
    this.sockets.clear();
  }
}

class SimulatedBroadcastChannel extends EventTarget {
  readonly name: string;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onmessageerror: ((event: MessageEvent) => void) | null = null;
  private closed = false;
  constructor(
    name: string,
    private runtime: SandboxRuntime,
  ) {
    super();
    this.name = name;
  }
  postMessage(data: unknown): void {
    if (this.closed) throw new DOMException('The channel is closed.', 'InvalidStateError');
    this.runtime.record(
      'network',
      'Broadcast to simulated peers',
      `${this.name} · ${JSON.stringify(data)}`,
    );
    // Like a browser BroadcastChannel, the sender never receives its own message.
  }
  deliver(data: unknown): void {
    if (this.closed) return;
    this.runtime.record(
      'network',
      'Message from a simulated peer',
      `${this.name} · ${JSON.stringify(data)}`,
      'success',
    );
    const event = new MessageEvent('message', { data: structuredClone(data) });
    this.onmessage?.(event);
    this.dispatchEvent(event);
  }
  close(): void {
    this.closed = true;
  }
}

class SimulatedWebSocket extends EventTarget {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;
  readonly CONNECTING = 0;
  readonly OPEN = 1;
  readonly CLOSING = 2;
  readonly CLOSED = 3;
  readyState = 0;
  readonly bufferedAmount = 0;
  readonly extensions = '';
  readonly protocol = '';
  binaryType: BinaryType = 'blob';
  readonly url: string;
  readonly path: string;
  private generation: number;
  onopen: ((event: Event) => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onclose: ((event: CloseEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  constructor(
    url: string,
    private runtime: SandboxRuntime,
    _protocols?: string | string[],
  ) {
    super();
    this.generation = runtime.generation;
    this.url = url;
    this.path = new URL(url, 'https://glitch-gremlins.invalid').pathname;
    if (!['/stream', '/board'].includes(this.path))
      throw new TypeError('Use the documented /stream or /board mock socket.');
    runtime.scheduler.setTimeout(() => {
      if (this.readyState !== 0 || this.generation !== runtime.generation) return;
      if (!runtime.backend.online) {
        this.serverClose();
        return;
      }
      this.readyState = 1;
      runtime.record('network', 'Socket connected', this.path, 'success');
      const event = new Event('open');
      this.onopen?.(event);
      this.dispatchEvent(event);
    }, 20);
  }
  send(data: string | ArrayBufferLike | Blob | ArrayBufferView): void {
    if (this.readyState !== 1)
      throw new DOMException('The socket is not open.', 'InvalidStateError');
    this.runtime.record('network', 'Socket client message', String(data));
  }
  deliver(data: unknown): void {
    if (this.readyState !== 1 || this.generation !== this.runtime.generation) return;
    this.runtime.record('network', 'Socket event delivered', JSON.stringify(data), 'success');
    const event = new MessageEvent('message', { data: JSON.stringify(data) });
    this.onmessage?.(event);
    this.dispatchEvent(event);
  }
  serverClose(): void {
    this.close(1006, 'The gremlins interrupted the connection.');
  }
  close(code = 1000, reason = ''): void {
    if (this.readyState === 3) return;
    this.readyState = 3;
    this.runtime.record(
      'network',
      'Socket closed',
      `${this.path} · ${reason || 'Client closed the connection.'}`,
      code === 1000 ? 'info' : 'error',
    );
    if (this.generation !== this.runtime.generation) return;
    const event = new CloseEvent('close', { code, reason, wasClean: code === 1000 });
    this.onclose?.(event);
    this.dispatchEvent(event);
  }
}
