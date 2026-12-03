// random.js — the ONLY source of randomness in WORDROT.
// Every random draw in the game flows through one seeded mulberry32 RNG,
// so the same ?seed=N always produces the same run.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class RNG {
  constructor(seed) { this.next = mulberry32(seed); this.seed = seed >>> 0; }
  float() { return this.next(); }
  int(n) { return Math.floor(this.next() * n); } // 0..n-1
  range(min, max) { return min + this.int(max - min + 1); } // inclusive
  pick(arr) { return arr[this.int(arr.length)]; }
  shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = this.int(i + 1);
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  // weights: {letter: weight}. Returns one letter.
  weighted(weights) {
    let total = 0;
    for (const k in weights) total += weights[k];
    let r = this.next() * total;
    for (const k in weights) { r -= weights[k]; if (r <= 0) return k; }
    return Object.keys(weights)[0];
  }
}

// §2 pool weights.
export const POOL_WEIGHTS = {
  E: 12, A: 9, I: 9, O: 8, N: 6, R: 6, T: 6, L: 4, S: 4, U: 4,
  D: 4, G: 3, B: 2, C: 2, M: 2, P: 2, F: 2, H: 2, V: 2, W: 2, Y: 2,
  K: 1, J: 1, X: 1, Q: 1, Z: 1,
};
export const VOWELS = ['A', 'E', 'I', 'O', 'U'];
export const CONSONANTS = Object.keys(POOL_WEIGHTS).filter((c) => !VOWELS.includes(c));
export const ALL_LETTERS = Object.keys(POOL_WEIGHTS);
