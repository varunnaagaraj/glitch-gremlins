/** A small reproducible simulation PRNG. This is not a security primitive. */
export class SeededRandom {
  private value: number;
  constructor(seed: string) {
    let value = 2166136261;
    for (let index = 0; index < seed.length; index++)
      value = Math.imul(value ^ seed.charCodeAt(index), 16777619);
    this.value = value >>> 0;
  }
  next(): number {
    this.value += 0x6d2b79f5;
    let value = this.value;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  }
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }
  chance(probability: number): boolean {
    return this.next() < probability;
  }
}
