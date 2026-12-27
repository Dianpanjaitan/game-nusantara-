/**
 * terrain.js — Jejak Nusantara: Ekspedisi Gunung
 * Ridged Multifractal terrain helpers & surface classification.
 */
window.JN_Terrain = (function () {
  function hash2(ix, iz) {
    const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  }

  function valueNoise2D(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z);
    const fx = x - ix, fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx);
    const uz = fz * fz * (3 - 2 * fz);
    const a = hash2(ix, iz);
    const b = hash2(ix + 1, iz);
    const c = hash2(ix, iz + 1);
    const d = hash2(ix + 1, iz + 1);
    return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
  }

  function fbmRidged(x, z, octaves = 8) {
    let sum = 0, amp = 0.55, freq = 1, weight = 1.0;
    for (let i = 0; i < octaves; i++) {
      let n = valueNoise2D(x * freq, z * freq);
      n = 1.0 - Math.abs(n * 2.0 - 1.0);
      n = n * n * weight;
      weight = Math.max(0.15, Math.min(1.0, n * 1.85));
      sum += n * amp;
      freq *= 2.08;
      amp *= 0.48;
    }
    return sum;
  }

  function classifySurface(mapId, altitudeRatio, slope, isRaining) {
    if (isRaining && slope > 0.18) return { id: 'wet', label: 'Jalur Basah', slipFactor: 0.35 };
    if (altitudeRatio > 0.72 || mapId === 'ijen') return { id: 'sand', label: 'Pasir Vulkanik', slipFactor: 0.42 };
    if (slope > 0.55) return { id: 'rock', label: 'Batu Andesit', slipFactor: 0.12 };
    return { id: 'dirt', label: 'Tanah Hutan', slipFactor: 0.0 };
  }

  return { hash2, valueNoise2D, fbmRidged, classifySurface };
})();
