import * as THREE from 'three';
import type { GameClient } from '@/game/client';
import { makeShip, type Ship } from './ship';
import { disposeTree } from './forge';
import { dust } from './dust';

const yaw0 = -0.711,
  elevation0 = 0.548;
const clamp = THREE.MathUtils.clamp;
const tau = Math.PI * 2;
export class Hangar {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(35, 1, 0.1, 80);
  ship: Ship;
  stars = dust(390, 36, 24, 1);
  private gear = '';
  private yaw = yaw0;
  private elevation = elevation0;
  private zoom = 1;
  private smoothYaw = yaw0;
  private smoothElevation = elevation0;
  private smoothZoom = 1;
  private drawer = 0;
  private tmp = new THREE.Vector3();
  private reset = 0;
  private idle = 0;
  private coords = Array.from({ length: 9 }, () => new THREE.Vector3());
  constructor(private game: GameClient) {
    this.ship = makeShip(game.profile);
    this.gear = game.profile.gear.join(',');
    this.scene.add(this.ship.root, this.camera);
    this.camera.add(this.stars);
    this.stars.position.z = -36;
  }
  rotate(dx: number, dy: number) {
    const sensitivity = this.game.prefs.sensitivity;
    this.yaw -= dx * 0.008 * sensitivity;
    this.elevation = clamp(this.elevation + dy * 0.007 * sensitivity, -1.54, 1.54);
  }
  dolly(delta: number) {
    this.zoom = clamp(this.zoom * Math.exp(-delta * 0.0011), 0.48, 1.73);
  }
  update(dt: number, w: number, h: number) {
    const g = this.game;
    const id = g.profile.gear.join(',');
    if (this.gear !== id) {
      disposeTree(this.ship.root);
      this.ship = makeShip(g.profile);
      this.gear = id;
      this.scene.add(this.ship.root);
    }
    if (this.reset !== g.resetId) {
      this.reset = g.resetId;
      this.zoom = 1;
      this.elevation = elevation0;
      this.yaw = yaw0 + Math.round((this.yaw - yaw0) / tau) * tau;
    }
    const motion = g.prefs.motion;
    const damp = motion ? 1 - Math.exp(-dt * 16) : 1;
    this.smoothYaw += (this.yaw - this.smoothYaw) * damp;
    this.smoothElevation += (this.elevation - this.smoothElevation) * damp;
    this.smoothZoom += (this.zoom - this.smoothZoom) * damp;
    this.drawer += ((g.sheet === 'parts' ? 1 : 0) - this.drawer) * damp;
    this.idle += motion ? dt : 0;
    const t = this.idle;
    const cam = this.camera;
    const angle = this.smoothYaw + Math.sin(t * 0.38) * 0.021;
    const el = this.smoothElevation + Math.sin(t * 0.59) * 0.012;
    const wide = w >= 850;
    const distance = 20;
    cam.position.setFromSphericalCoords(distance, Math.PI / 2 - el, angle);
    cam.lookAt(0, 0, 0);
    cam.updateMatrixWorld();
    // Frame the extreme points (nose, skids and stabilizers) even in a top-down orbit.
    // Manual zoom is applied last, so the pilot can still inspect individual panels.
    let fit = Math.min(w / (w < 680 ? 12.5 : w < 1050 ? 14.7 : 18.22), h / 11.04);
    const profile = this.ship.root.userData.framePoints as THREE.Vector3[] | undefined;
    if (profile)
      for (const point of profile) {
        const v = this.tmp.copy(point).applyMatrix4(cam.matrixWorldInverse);
        const depth = -v.z / distance;
        fit = Math.min(
          fit,
          (h * 0.367 * depth) / Math.max(0.01, Math.abs(v.y)),
          (w * 0.47 * depth) / Math.max(0.01, Math.abs(v.x)),
        );
      }
    const scale = fit * this.smoothZoom * (1 - this.drawer * (wide ? 0.12 : 0.25));
    cam.fov = (360 / Math.PI) * Math.atan(h / (2 * scale * distance));
    cam.setViewOffset(
      w,
      h,
      this.drawer * (wide ? Math.min(240, w * 0.208) : 0),
      h * ((w < 680 ? 0.068 : 0.009) + this.drawer * (wide ? 0 : 0.188)),
      w,
      h,
    );
    this.ship.root.position.y = Math.sin(t * 0.89) * 0.052;
    this.ship.tick(t);
    this.stars.material.uniforms.clock.value = t;
    this.stars.visible = motion && g.prefs.quality > 0;
    cam.updateMatrixWorld();
    this.ship.root.updateMatrixWorld();
    for (let i = 0; i < this.ship.slots.length; i++) {
      const marker = g.markers[i];
      if (!marker) continue;
      const v = this.tmp.copy(this.ship.slots[i]).applyMatrix4(this.ship.root.matrixWorld).project(cam);
      let x = (v.x + 1) * w * 0.5,
        y = (1 - v.y) * h * 0.5;
      // Keep anchors usable for edge-on views and small screens.
      const size = w < 600 ? 27 : 33;
      for (let j = 0; j < i; j++) {
        const prev = this.coords[j],
          dx = x - prev.x,
          dy = y - prev.y;
        if (dx * dx + dy * dy < size * size) y = prev.y + (dy < 0 ? -size : size);
      }
      this.coords[i].set(x, y, v.z);
      x = clamp(x, 18, w - 18);
      y = clamp(y, 55, h - 20);
      marker.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)`;
      marker.dataset.side = x > w - 0.5 * Math.min(w, 345) ? 'left' : 'right';
    }
  }
  dispose() {
    disposeTree(this.scene);
  }
}
