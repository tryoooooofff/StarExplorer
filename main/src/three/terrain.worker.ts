// Independent of three.js. The three packed attribute buffers transfer without structured-clone copies.
const port = self as unknown as {
  onmessage: (e: MessageEvent<number>) => void;
  postMessage: (p: SurfaceData, t: Transferable[]) => void;
};
export type SurfaceData = {
  seed: number;
  field: Uint8Array<ArrayBuffer>;
  vertices: Float32Array<ArrayBuffer>;
  heights: Float32Array<ArrayBuffer>;
  size: number;
};
let seed = 0;
function hash(x: number, y: number, z: number) {
  let h = Math.imul(x, 78193) ^ Math.imul(y, 389173) ^ Math.imul(z, 2718383) ^ Math.imul(seed + 123, 587101);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function smooth(t: number) {
  return t * t * (3 - 2 * t);
}
function mix(a: number, b: number, k: number) {
  return a + (b - a) * k;
}
function noise(x: number, y: number, z: number) {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z);
  const a = smooth(x - i),
    b = smooth(y - j),
    c = smooth(z - k);
  const lo = mix(
    mix(hash(i, j, k), hash(i + 1, j, k), a),
    mix(hash(i, j + 1, k), hash(i + 1, j + 1, k), a),
    b,
  );
  const hi = mix(
    mix(hash(i, j, k + 1), hash(i + 1, j, k + 1), a),
    mix(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), a),
    b,
  );
  return mix(lo, hi, c);
}
function fbm(x: number, y: number, z: number, oct: number) {
  let h = 0,
    a = 0.49;
  for (let i = 0; i < oct; i++) {
    h += a * noise(x, y, z);
    const r = x;
    x = y * 1.996 + 17;
    y = z * 2.022 - 12;
    z = r * 2.005 + 31;
    a *= 0.514;
  }
  return h;
}
port.onmessage = ({ data }) => {
  seed = data;
  const w = 768,
    h = w / 2,
    field = new Uint8Array(w * h * 4);
  // Sample a 3D field on the sphere, rather than using planar noise with a meridian seam.
  for (let y = 0; y < h; y++) {
    const lat = Math.PI * (y / (h - 1) - 0.5),
      b = Math.sin(lat),
      r = Math.cos(lat);
    for (let x = 0; x < w; x++) {
      const lon = (x / (w - 1)) * 2 * Math.PI,
        p = 4 * (y * w + x);
      const a = r * Math.cos(lon),
        c = r * Math.sin(lon);
      const twist = noise(a * 3, b * 3, c * 3) * 0.53;
      field[p] = Math.min(255, fbm(3.3 * a + twist, b * 3.3, c * 3.3, 8) * 260);
      field[p + 1] = Math.min(255, fbm(a * 6 + twist + 24, 11 * b + twist, c * 6, 7) * 260);
      field[p + 2] = Math.min(255, fbm(a * 18, b * 18, c * 18, 5) * 250);
      field[p + 3] = hash(x, y, 0) * 255;
    }
  }
  const n = 100,
    size = 2 * n + 1,
    vertices = new Float32Array(size * size * 3),
    heights = new Float32Array(size * size);
  const space = (i: number) => i * 1.34 + Math.sign(i) * (i / n) ** 4 * 7900;
  for (let j = -n; j <= n; j++)
    for (let i = -n; i <= n; i++) {
      const x = space(i),
        z = space(j),
        d = Math.hypot(x, z),
        k = (j + n) * size + i + n;
      const ridges = 1 - Math.abs(2 * fbm(x * 0.00123, 18, z * 0.00123, 5) - 1);
      const plateau = smooth(Math.min(1, Math.max(0, (d - 59) / 175)));
      const mountain =
        (ridges * ridges * 1.08 - 0.37) * Math.min(563, d * 0.382) + fbm(x * 0.023, 35, z * 0.023, 6) * 12;
      vertices[k * 3] = x;
      vertices[k * 3 + 1] = plateau * mountain - ((d * d) / 51000) * plateau;
      vertices[k * 3 + 2] = z;
      heights[k] = fbm(x * 0.037, 21, z * 0.037, 5);
    }
  port.postMessage({ seed, field, vertices, heights, size }, [field.buffer, vertices.buffer, heights.buffer]);
};
