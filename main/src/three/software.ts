import { Matrix4, Mesh, Vector3, type Camera } from 'three';
import type { GameClient } from '@/game/client';
import type { Hangar } from './hangar';
import type { Flight } from './flight';
import { colorOf, structures } from '@/game/catalog';

// Compact compatibility path for embedded browsers with GPU access disabled.
// Uses the same camera, mesh attributes, sim and picking as the normal WebGL path.
export class Software {
  private c: CanvasRenderingContext2D;
  private w = 0;
  private h = 0;
  private changed = false;
  private reset = 0;
  constructor(
    private canvas: HTMLCanvasElement,
    private game: GameClient,
  ) {
    this.c = canvas.getContext('2d')!;
  }
  size(w: number, h: number) {
    this.canvas.width = this.w = w;
    this.canvas.height = this.h = h;
  }
  moved() {
    this.changed = true;
  }
  private project(cam: Camera, x: number, y: number, z: number) {
    const p = new Vector3(x, y, z).project(cam);
    return [((1 + p.x) * this.w) / 2, ((1 - p.y) * this.h) / 2] as const;
  }
  renderShip(hangar: Hangar) {
    if (this.reset !== this.game.resetId) {
      this.changed = false;
      this.reset = this.game.resetId;
    }
    const c = this.c,
      w = this.w,
      h = this.h;
    c.clearRect(0, 0, w, h);
    if (!this.changed && !this.game.sheet && this.game.profile.gear.join('') === '111110000') {
      this.canvas.classList.remove('ready');
      return;
    }
    this.canvas.classList.add('ready');
    const m = hangar.ship.root.children[0] as Mesh;
    const g = m.geometry.getAttribute('position'),
      col = m.geometry.getAttribute('coating'),
      n = m.geometry.getAttribute('normal');
    const mat = new Matrix4()
      .multiplyMatrices(hangar.camera.projectionMatrix, hangar.camera.matrixWorldInverse)
      .multiply(m.matrixWorld);
    const points = Array.from({ length: g.count }, (_, i) =>
      new Vector3(g.getX(i), g.getY(i), g.getZ(i)).applyMatrix4(mat),
    );
    const faces = Array.from({ length: g.count / 3 }, (_, i) => ({
      i: i * 3,
      d: points[i * 3].z + points[i * 3 + 1].z + points[i * 3 + 2].z,
    })).sort((a, b) => b.d - a.d);
    const key = new Vector3(0.48, 0.93, -0.41).normalize(),
      fill = new Vector3(-0.82, 0.45, 0.38).normalize();
    for (const { i } of faces) {
      const dir = new Vector3(n.getX(i), n.getY(i), n.getZ(i));
      if (dir.dot(hangar.camera.position) < 0) dir.negate();
      const f =
        col.getW(i) === 3 ? 1 : 0.27 + Math.max(0, dir.dot(key)) * 0.68 + Math.max(0, dir.dot(fill)) * 0.34;
      const r = col.getX(i) * 255 * f,
        b = col.getZ(i) * 255 * f + 8;
      c.fillStyle = c.strokeStyle = `rgb(${r},${col.getY(i) * 255 * f},${b})`;
      c.lineWidth = 0.47;
      c.beginPath();
      for (let a = 0; a < 3; a++) c.lineTo(((1 + points[i + a].x) * w) / 2, ((1 - points[i + a].y) * h) / 2);
      c.closePath();
      c.fill();
      c.stroke();
    }
  }
  fly(flight: Flight) {
    this.canvas.classList.add('ready');
    const c = this.c,
      w = this.w,
      h = this.h,
      f = this.game.frame,
      cam = flight.camera;
    c.clearRect(0, 0, w, h);
    if (f.altitude > 2400) {
      const [x, y] = this.project(cam, 0, -f.radius, 0);
      const r = (h * 0.81 * f.radius) / (f.altitude + f.radius);
      const col = colorOf(f.dest, this.game.planet);
      const v = c.createRadialGradient(x + r * 0.56, y - r * 0.6, r * 0.025, x, y, r);
      v.addColorStop(0, '#e7faff');
      v.addColorStop(0.55, col);
      v.addColorStop(1, '#030b18');
      c.fillStyle = v;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.shadowBlur = 36;
      c.shadowColor = col;
      c.fill();
      c.shadowBlur = 0;
    } else {
      const s = c.createLinearGradient(0, 0, 0, h);
      s.addColorStop(0, '#529ddb');
      s.addColorStop(0.4, '#dcebf3');
      s.addColorStop(0.43, '#798c7d');
      s.addColorStop(1, '#2e4d3a');
      c.fillStyle = s;
      c.fillRect(0, 0, w, h);
      if (f.mode !== 2) return;
      for (let x = -5; x <= 5; x++)
        for (let z = -5; z <= 5; z++) {
          const site = this.game.profile.sites.find((i) => i.planet === f.dest && i.x === x && i.z === z);
          c.beginPath();
          for (const [u, v] of [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ])
            c.lineTo(...this.project(cam, (x + u * 0.5) * 7, 0.1, (z + v * 0.5) * 7));
          c.closePath();
          c.fillStyle = site ? structures[site.kind].color : '#193832a6';
          c.fill();
          c.strokeStyle = '#baffdc77';
          c.stroke();
          if (site || (!x && !z)) {
            c.fillStyle = 'white';
            c.textAlign = 'center';
            c.fillText(site ? structures[site.kind].name : '▲', ...this.project(cam, x * 7, 0, z * 7));
          }
        }
    }
  }
}
