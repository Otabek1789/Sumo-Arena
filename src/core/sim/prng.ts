// Seed asosidagi deterministik tasodifiy sonlar generatori (mulberry32).
// Faqat 32-bitli butun son amallari — hamma platformada bir xil ketma-ketlik.

export class Prng {
  private s: number;

  constructor(seed: number) {
    this.s = seed >>> 0;
  }

  /** [0, 1) oralig'idagi son */
  next(): number {
    this.s = (this.s + 0x6d2b79f5) | 0;
    let t = Math.imul(this.s ^ (this.s >>> 15), 1 | this.s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** [lo, hi) oralig'idagi son */
  range(lo: number, hi: number): number {
    return lo + (hi - lo) * this.next();
  }

  /** [0, n) oralig'idagi butun son */
  int(n: number): number {
    return Math.floor(this.next() * n);
  }

  /** Taxminan normal taqsimot (o'rtacha 0, og'ish ~1): uchta tekis sonning yig'indisi */
  gauss(): number {
    return (this.next() + this.next() + this.next() - 1.5) * 2;
  }
}

/** Bitta seed'dan mustaqil oqimlar uchun yangi seed hosil qiladi (splitmix32 aralashtirish). */
export function deriveSeed(seed: number, stream: number): number {
  let z = (seed + Math.imul(stream + 1, 0x9e3779b9)) | 0;
  z = Math.imul(z ^ (z >>> 16), 0x85ebca6b);
  z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35);
  return (z ^ (z >>> 16)) >>> 0;
}
