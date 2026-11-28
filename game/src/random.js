// A small seeded random number generator (mulberry32): the same seed gives the same game,
// which is what makes the screenshot scenes repeatable.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A tiny deterministic hash of an integer, for scenery that depends on position only. */
export function hash01(n) {
  let t = Math.imul(n | 0, 2654435761);
  t ^= t >>> 15;
  t = Math.imul(t, 2246822519);
  t ^= t >>> 13;
  return ((t >>> 0) % 10000) / 10000;
}
