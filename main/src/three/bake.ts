import * as THREE from 'three';

/** Rasterize a small orthographic cavity/shadow atlas once per ship configuration.
 * At render time the hull uses one texture lookup instead of a shadow-map pass. */
export function bakeHull(g: THREE.BufferGeometry) {
  const n = 384,
    k = n / 10,
    heights = new Float32Array(n * n).fill(-1);
  const a = g.getAttribute('position').array;
  for (let i = 0; i < a.length; i += 9) {
    const ax = (a[i] + 6) * k,
      az = (a[i + 2] + 5) * k;
    const bx = (a[i + 3] + 6) * k,
      bz = (a[i + 5] + 5) * k;
    const cx = (a[i + 6] + 6) * k,
      cz = (a[i + 8] + 5) * k;
    const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(det) < 0.0001) continue;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))),
      x1 = Math.min(n, Math.ceil(Math.max(ax, bx, cx)));
    const z0 = Math.max(0, Math.floor(Math.min(az, bz, cz))),
      z1 = Math.min(n, Math.ceil(Math.max(az, bz, cz)));
    for (let z = z0; z < z1; z++)
      for (let x = x0; x < x1; x++) {
        const u = ((bz - cz) * (x + 0.5 - cx) + (cx - bx) * (z + 0.5 - cz)) / det;
        const v = ((cz - az) * (x + 0.5 - cx) + (ax - cx) * (z + 0.5 - cz)) / det;
        if (u < 0 || v < 0 || u + v > 1) continue;
        heights[z * n + x] = Math.max(
          heights[z * n + x],
          u * a[i + 1] + v * a[i + 4] + (1 - u - v) * a[i + 7],
        );
      }
  }
  const out = new Uint8Array(n * n * 4),
    rays = [1, -1, n, -n, n + 1, n - 1, -n + 1, -n - 1];
  for (let i = 0; i < heights.length; i++) {
    const y = heights[i];
    if (y < -0.98) continue;
    let occ = 0,
      shadow = 0;
    for (const dir of rays) {
      for (let r = 2; r < 24; r *= 2) {
        const dh = heights[i + dir * r] - y;
        if (dh > r * 0.01) occ += Math.min(1, (dh * k) / r - 0.35);
      }
    }
    for (let j = 1; j < 38; j += 2) {
      const dh = heights[i + j - Math.round(j * 0.72) * n] - y;
      if (dh > 0) shadow = Math.max(shadow, Math.min(1, ((dh * k) / j - 1.22) * 2));
    }
    out[4 * i] = Math.round((y + 1) * 70);
    out[4 * i + 1] = Math.min(215, occ * 14);
    out[4 * i + 2] = Math.max(0, shadow * 255);
    out[4 * i + 3] = 255;
  }
  const tex = new THREE.DataTexture(out, n, n);
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
