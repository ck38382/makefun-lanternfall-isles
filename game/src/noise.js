// Deterministic value noise: a hash of each lattice corner keeps one seed's terrain
// identical run to run, and smooth interpolation keeps the islands from looking jagged.

function hash2(ix, iy, salt) {
  let h = (ix * 374761393 + iy * 668265263 + salt * 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smooth(t) {
  return t * t * (3 - 2 * t);
}

/** Value noise at fractional (x, y) for one octave. */
export function valueNoise(x, y, salt) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const a = hash2(ix, iy, salt);
  const b = hash2(ix + 1, iy, salt);
  const c = hash2(ix, iy + 1, salt);
  const d = hash2(ix + 1, iy + 1, salt);
  const ux = smooth(fx);
  const uy = smooth(fy);
  const top = a + (b - a) * ux;
  const bottom = c + (d - c) * ux;
  return top + (bottom - top) * uy;
}

/** Fractal brownian motion: several octaves of value noise, coarsest first. */
export function fbm(x, y, salt, octaves = 4) {
  let total = 0;
  let weight = 0.5;
  let frequency = 1;
  for (let o = 0; o < octaves; o += 1) {
    total += valueNoise(x * frequency, y * frequency, salt + o * 101) * weight;
    weight *= 0.5;
    frequency *= 2;
  }
  return total;
}
