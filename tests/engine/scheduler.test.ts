import { describe, expect, it } from 'vitest';
import { SeededRandom, VirtualScheduler } from '../../packages/engine/src/index';

describe('seeded simulation', () => {
  it('reproduces a fault stream from a seed and differentiates other seeds', () => {
    const sample = (seed: string) => {
      const random = new SeededRandom(seed);
      return Array.from({ length: 30 }, () => random.int(10, 900));
    };
    expect(sample('gremlin-42')).toEqual(sample('gremlin-42'));
    expect(sample('gremlin-42')).not.toEqual(sample('gremlin-43'));
  });
  it('orders equal-time tasks by insertion, including tasks created while advancing', async () => {
    const clock = new VirtualScheduler();
    const events: string[] = [];
    clock.setTimeout(() => {
      events.push('a');
      clock.setTimeout(() => events.push('c'), 0);
    }, 100);
    clock.setTimeout(() => events.push('b'), 100);
    clock.setTimeout(() => events.push('d'), 120);
    await clock.advanceBy(110);
    expect(events).toEqual(['a', 'b', 'c']);
    expect(clock.now).toBe(110);
    await clock.advanceBy(10);
    expect(events).toEqual(['a', 'b', 'c', 'd']);
  });
  it('cancels an interval inside its callback', async () => {
    const clock = new VirtualScheduler();
    let count = 0;
    const id = clock.setInterval(() => {
      count++;
      if (count === 3) clock.clear(id);
    }, 100);
    await clock.advanceBy(1000);
    expect(count).toBe(3);
    expect(clock.pending).toBe(0);
  });
  it('stops an unbounded zero-delay retry schedule', async () => {
    const clock = new VirtualScheduler();
    const repeat = () => clock.setTimeout(repeat, 0);
    repeat();
    await expect(clock.advanceBy(10)).rejects.toThrow('timer budget');
  });
});
