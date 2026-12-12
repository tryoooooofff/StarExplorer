import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Site } from '@/game/wire';

export const cell = 7;
const dark = 0x283649,
  steel = 0x8796a7,
  white = 0xe0e6e7,
  orange = 0xffa422,
  blue = 0x56e8ff;
// Variant meshes are merged once. A hundred copies of a facility still cost a single draw.
export function structure(kind: number) {
  const parts: T.BufferGeometry[] = [];
  const piece = (g: T.BufferGeometry, x: number, y: number, z: number, c: number, rz = 0) => {
    const t = g.index ? g.toNonIndexed() : g;
    t.deleteAttribute('uv');
    t.rotateZ(rz);
    t.translate(x, y, z);
    const data = new Float32Array(t.getAttribute('position').count * 3);
    const color = new T.Color(c);
    for (let i = 0; i < data.length; i += 3) color.toArray(data, i);
    t.setAttribute('color', new T.BufferAttribute(data, 3));
    parts.push(t);
  };
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, c: number, rz = 0) =>
    piece(new T.BoxGeometry(w, h, d), x, y, z, c, rz);
  const drum = (x: number, y: number, z: number, r: number, h: number, c: number, r2 = r) =>
    piece(new T.CylinderGeometry(r2, r, h, 12), x, y, z, c);
  box(0, 0.126, 0, 5.5, 0.25, 5.5, dark);
  box(0, 0.324, 0, 5.2, 0.162, 5.2, steel);
  if (kind === 0) {
    box(-0.62, 1.37, 0, 3.35, 2.04, 4.3, white);
    box(-0.62, 2.39, 0, 3.58, 0.26, 4.46, orange);
    box(-0.62, 1.37, 2.18, 1.82, 1.94, 0.15, dark);
    for (let i = -1; i <= 1; i++) {
      box(-0.61, 1.35 + i * 0.47, 2.26, 1.56, 0.04, 0.02, steel);
      box(-2.33, 1.71, i * 1.37, 0.1, 0.7, 1.06, 0x114464);
      box(-0.65, 2.7, i * 1.31, 2.615, 0.43, 1.14, steel, 0.125);
    }
    for (const z of [-1.19, 1.19]) {
      drum(1.68, 1.2, z, 0.75, 1.75, orange);
      drum(1.68, 3.46, z, 0.56, 3.27, dark, 0.42);
      for (let i = 0; i < 3; i++) drum(1.68, 3.43 + i * 0.59, z, 0.528 - i * 0.023, 0.2, orange);
      drum(1.68, 5.17, z, 0.52, 0.26, steel);
      drum(1.68, 5.29, z, 0.406, 0.12, dark);
    }
  } else if (kind === 1) {
    drum(0, 1.19, 0, 2.42, 1.7, white);
    drum(0, 1.42, 0, 2.46, 0.71, dark);
    drum(0, 1.51, 0, 2.475, 0.172, blue);
    drum(0, 2.21, 0, 2.24, 0.45, steel, 2.03);
    piece(new T.IcosahedronGeometry(2.06, 1), 0, 2.29, 0, 0x408ccc);
    drum(0, 2.73, 0, 2.082, 0.087, white);
    drum(0, 3.79, 0, 1.28, 0.11, white);
    box(0, 1.19, 2.16, 1.4, 1.85, 1.26, white);
    box(0, 1.12, 2.795, 0.879, 1.44, 0.065, dark);
    drum(1.86, 3.36, -1.53, 0.084, 5.96, white);
    drum(1.86, 6.354, -1.53, 0.156, 0.24, blue);
  } else {
    drum(0, 0.53, 0, 2.32, 0.47, orange);
    drum(0, 0.77, 0, 2.02, 0.06, dark);
    for (const x of [-1, 1])
      for (const z of [-1.28, 1.28]) box(1.18 * x, 2.7, z, 0.326, 4.9, 0.32, orange, x * 0.29);
    for (let i = 0; i < 3; i++) box(0, 1.497 + i * 1.195, 0, 3.87 - 0.51 * i, 0.21, 2.92, steel);
    drum(0, 3.23, 0, 0.33, 5.05, dark);
    for (let i = 0; i < 5; i++) drum(0, 1 + i * 0.52, 0, 0.53, 0.36, orange, 0.76);
    box(0, 5.053, 0, 2.2, 0.666, 3.5, dark);
    box(0, 5.494, 0, 2.1, 0.32, 3.44, orange);
    box(1.511, 1.19, -1.05, 1.818, 1.86, 2.544, white);
    box(1.54, 1.53, 0.24, 1.47, 0.53, 0.07, 0x1b557a);
  }
  const merged = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  return merged;
}
export function buildSites(sites: Site[]) {
  const result = new T.Group();
  for (let i = 0; i < 3; i++) {
    const list = sites.filter((s) => s.kind === i);
    if (!list.length) continue;
    const mesh = new T.InstancedMesh(
      structure(i),
      new T.MeshLambertMaterial({ vertexColors: true }),
      list.length,
    );
    const m = new T.Matrix4();
    list.forEach((s, n) => mesh.setMatrixAt(n, m.makeTranslation(s.x * cell, 0, s.z * cell)));
    mesh.computeBoundingSphere();
    mesh.frustumCulled = true;
    result.add(mesh);
  }
  return result;
}
