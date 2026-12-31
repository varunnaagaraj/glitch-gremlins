interface Task {
  id: number;
  due: number;
  order: number;
  callback: () => void;
  interval?: number;
}
/** Virtual timers. Equal-time events run in insertion order, independently of frame timing. */
export class VirtualScheduler {
  now = 0;
  private nextId = 1;
  private sequence = 0;
  private tasks = new Map<number, Task>();
  private disposed = false;
  executed = 0;
  setTimeout(callback: () => void, delay = 0): number {
    if (this.disposed) return 0;
    const id = this.nextId++;
    this.tasks.set(id, {
      id,
      due: this.now + Math.max(0, Number(delay) || 0),
      order: this.sequence++,
      callback,
    });
    return id;
  }
  setInterval(callback: () => void, interval = 0): number {
    const id = this.setTimeout(callback, Math.max(16, interval));
    const task = this.tasks.get(id);
    if (task) task.interval = Math.max(16, interval);
    return id;
  }
  clear(id: number): void {
    this.tasks.delete(Number(id));
  }
  get pending(): number {
    return this.tasks.size;
  }
  async advanceBy(
    milliseconds: number,
    flush: () => Promise<void> = async () => {
      await Promise.resolve();
    },
  ): Promise<void> {
    const until = this.now + Math.max(0, milliseconds);
    let iterations = 0;
    while (!this.disposed) {
      const next = [...this.tasks.values()]
        .filter((task) => task.due <= until)
        .sort((a, b) => a.due - b.due || a.order - b.order)[0];
      if (!next) break;
      if (++iterations > 10000)
        throw new Error(
          'The simulation exceeded its timer budget. Check for an unbounded retry or timer loop.',
        );
      this.now = next.due;
      this.tasks.delete(next.id);
      if (next.interval !== undefined)
        this.tasks.set(next.id, { ...next, due: next.due + next.interval, order: this.sequence++ });
      this.executed++;
      next.callback();
      await flush();
    }
    this.now = until;
    await flush();
  }
  clearAll(): void {
    this.tasks.clear();
  }
  dispose(): void {
    this.disposed = true;
    this.tasks.clear();
  }
}
