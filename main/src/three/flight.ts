import * as T from 'three';
import type { GameClient } from '@/game/client';
import { colorOf } from '@/game/catalog';
import { disposeTree } from './forge';
import { makeShip, type Ship } from './ship';
import { globe, makeSky, biome } from './globe';
import { dust, random } from './dust';
import { cockpit } from './cockpit';
import type { SurfaceData } from './terrain.worker';
import { Surface } from './surface';

const { clamp, smoothstep, lerp } = T.MathUtils;
function rocks() {
  const all = new T.Group();
  const g = new T.DodecahedronGeometry(1);
  const mat = new T.MeshLambertMaterial({ flatShading: true });
  const rand = random(691),
    dummy = new T.Object3D();
  for (let j = 0; j < 8; j++) {
    const batch = new T.InstancedMesh(g, mat, 103);
    for (let i = 0; i < batch.count; i++) {
      const theta = ((j + rand()) * Math.PI) / 4;
      const r = (1.8 + rand() * 0.94) * 10000;
      dummy.position.set(Math.cos(theta) * r, (rand() - 0.5) * 2050, Math.sin(theta) * r);
      const s = 23 + rand() ** 5 * 215;
      dummy.scale.set(s * 1.43, s * 0.77, s);
      dummy.rotation.set(rand() * 4, rand() * 4, 0);
      dummy.updateMatrix();
      batch.setMatrixAt(i, dummy.matrix);
      batch.setColorAt(i, new T.Color(0x79716b).multiplyScalar(0.52 + rand()));
    }
    batch.computeBoundingSphere();
    batch.frustumCulled = true;
    all.add(batch);
  }
  all.rotation.x = 0.53;
  all.rotation.z = -0.28;
  return all;
}
export class Flight {
  scene = new T.Scene();
  camera = new T.PerspectiveCamera(68, 1, 0.24, 265000);
  private worker = new Worker(new URL('./terrain.worker.ts', import.meta.url), { type: 'module' });
  private id = -1;
  private tick = 0;
  private previous = 0;
  private sky = makeSky();
  private windshield = cockpit();
  private particles = dust(480, 43, 27, 18, 292);
  private belt = rocks();
  private star = new T.DirectionalLight(0xfff0d6, 2.18);
  private probe = new T.Mesh(
    new T.IcosahedronGeometry(0.247, 1),
    new T.MeshBasicMaterial({ color: 0x87fbff }),
  );
  private planet?: ReturnType<typeof globe>;
  private surface?: Surface;
  private landedShip?: Ship;
  private stamp = '';
  private orbiters = new T.InstancedMesh(new T.SphereGeometry(1, 18, 12), new T.MeshLambertMaterial(), 5);
  private yaw = 0;
  private el = 0.785;
  private zoom = 52;
  private reset = -1;
  private look = new T.Quaternion();
  private euler = new T.Euler(0, 0, 0, 'YXZ');
  private point = new T.Vector3();
  private target = new T.Matrix4();
  private east = 0;
  private north = 0;
  constructor(private game: GameClient) {
    this.camera.add(this.windshield, this.particles, this.probe);
    this.particles.position.z = -15;
    this.scene.add(
      this.camera,
      this.belt,
      this.sky.mesh,
      this.orbiters,
      this.star,
      new T.HemisphereLight(0xe1edff, 0x796654, 1.47),
    );
    this.worker.onmessage = ({ data }: { data: SurfaceData }) => {
      if (data.seed !== this.id) return;
      this.planet && disposeTree(this.planet.root);
      this.surface?.dispose();
      const map = new T.DataTexture(data.field, 768, 384);
      map.wrapS = map.wrapT = T.RepeatWrapping;
      map.generateMipmaps = true;
      map.minFilter = T.LinearMipmapLinearFilter;
      map.magFilter = T.LinearFilter;
      map.needsUpdate = true;
      this.planet = globe(this.id, this.game.planet, map);
      this.surface = new Surface(this.game, data, map);
      this.scene.add(this.planet.root, this.surface.root);
    };
    this.prepare();
  }
  prepare() {
    const id = this.game.profile.dest;
    if (this.id === id) return;
    this.id = id;
    this.previous = 0;
    this.sky.palette(id);
    this.star.position.copy(biome(id).sun);
    this.worker.postMessage(id);
    if (!this.planet) {
      const map = new T.DataTexture(new Uint8Array([106, 119, 127, 0]), 1, 1);
      map.needsUpdate = true;
      this.planet = globe(id, this.game.planet, map);
      this.scene.add(this.planet.root);
    }
  }
  rotate(dx: number, dy: number) {
    if (this.game.frame.mode === 1) {
      const s = 0.0041 * this.game.prefs.sensitivity;
      this.game.lookX = clamp(this.game.lookX + dx * s, -0.41, 0.41);
      this.game.lookY = clamp(this.game.lookY - dy * s, -0.41, 0.41);
    } else {
      this.yaw -= dx * 0.007;
      this.el = clamp(this.el + dy * 0.006, 0.13, 1.52);
    }
  }
  dolly(d: number) {
    if (this.game.frame.mode === 2) this.zoom = clamp(this.zoom * Math.exp(d * 0.0012), 15, 108);
  }
  pick(x: number, y: number, confirm: boolean) {
    this.surface?.pick(x, y, this.camera, confirm);
  }
  private updateOrbits(time: number) {
    const list = this.game.systems.get(Math.floor(this.id / 6));
    if (!list) return;
    const local = list[this.id % 6];
    const targetPhase = local.anomaly + (local.motion * (time - local.at)) / 1000;
    const tx = local.distance * Math.cos(targetPhase),
      tz = local.distance * Math.sin(targetPhase);
    let i = 0;
    for (const b of list) {
      if (b.id === this.id) continue;
      const a = b.anomaly + (b.motion * (time - b.at)) / 1000;
      const x = b.distance * Math.cos(a) - tx,
        z = b.distance * Math.sin(a) - tz;
      this.point
        .set(x, z * 0.67, z * 0.74)
        .normalize()
        .multiplyScalar(139000);
      const size = b.radius * 0.063;
      this.target.makeScale(size, size, size).setPosition(this.point);
      this.orbiters.setColorAt(i, new T.Color(colorOf(b.id, b)));
      this.orbiters.setMatrixAt(i++, this.target);
    }
    this.orbiters.instanceMatrix.needsUpdate = true;
    if (this.orbiters.instanceColor) this.orbiters.instanceColor.needsUpdate = true;
    this.orbiters.computeBoundingSphere();
  }
  update(dt: number, width: number, height: number) {
    this.prepare();
    const g = this.game,
      f = g.frame,
      cam = this.camera;
    const landed = f.mode === 2;
    const h = f.altitude;
    const snap = this.previous === 0 || (this.previous === 2 && !landed);
    this.tick += f.paused ? 0 : dt;
    const damping = 1 - Math.exp(-dt * (landed ? 4.1 : 18));
    if (this.reset !== g.resetId || this.previous !== f.mode) {
      this.yaw = 0.62;
      this.el = 0.78;
      this.zoom = width < height ? 65 : 50;
      this.reset = g.resetId;
    }
    cam.aspect = width / height;
    cam.fov = lerp(
      cam.fov,
      landed ? 57 : (cam.aspect < 0.87 ? 85 : 68) + (g.prefs.motion ? Math.min(f.speed / 195, 8) : 0),
      snap ? 1 : damping,
    );
    cam.updateProjectionMatrix();
    if (landed) {
      this.point.setFromSphericalCoords(this.zoom, Math.PI / 2 - this.el, this.yaw);
      cam.position.lerp(this.point, damping);
      this.euler.set(-this.el, this.yaw, 0, 'YXZ');
      const gear = g.profile.gear.join();
      if (!this.landedShip || gear !== this.stamp) {
        if (this.landedShip) disposeTree(this.landedShip.root);
        this.stamp = gear;
        this.landedShip = makeShip(g.profile);
        this.landedShip.root.children.slice(1).forEach((o) => (o.visible = false));
        this.landedShip.root.position.y = 0.714;
        this.scene.add(this.landedShip.root);
      }
      this.landedShip.root.scale.setScalar(0.52 * smoothstep(cam.position.length(), 3, 15));
    } else {
      const j = f.heat * (g.prefs.motion ? 1 : 0);
      const jiggle = j * 0.003 * Math.sin(this.tick * 75);
      this.point.set(0, h + 1.88, 0);
      cam.position.lerp(this.point, snap ? 1 : damping);
      this.euler.set(f.pitch + jiggle, -f.yaw, f.roll + jiggle, 'YXZ');
    }
    if (this.landedShip) this.landedShip.root.visible = landed;
    this.look.setFromEuler(this.euler);
    cam.quaternion.slerp(this.look, snap ? 1 : damping);
    cam.updateMatrixWorld();
    const air = 1 - smoothstep(h, 1380, 6900);
    this.sky.mesh.position.copy(cam.position);
    this.sky.air.value = smoothstep(air, 0, 0.72);
    this.planet?.update(f, this.tick, air);
    // Near patch enters gradually in the same coordinates as the curved sphere.
    if (this.surface) {
      this.surface.update(h, 1 - smoothstep(h, 1700, 5470), landed);
      const d = clamp(h / 1550, 0, 1);
      if (h > 5000 || snap) {
        this.east = f.east;
        this.north = f.north;
      }
      const x = clamp(this.east - f.east, -1000, 1000),
        z = clamp(f.north - this.north, -1000, 1000);
      this.surface.root.position.set(x * d, 0, z * d);
    }
    this.orbiters.visible = h > 5700;
    if (this.orbiters.visible) this.updateOrbits(performance.now());
    this.belt.visible = h > 6100 && g.prefs.quality > 0;
    this.belt.position.y = -f.radius;
    this.belt.rotation.y = this.tick * 0.0036;
    this.particles.visible = h > 320 && g.prefs.motion && f.speed > 14;
    this.particles.material.uniforms.clock.value = this.tick * (1 + f.speed * 0.002);
    this.particles.material.uniforms.stretch.value = f.speed / 270;
    this.windshield.visible = !landed;
    const k = Math.tan((cam.fov * Math.PI) / 360);
    this.windshield.scale.set(k * cam.aspect, k, 1);
    this.probe.visible = f.probe > 0;
    if (this.probe.visible) {
      const t = 1 - f.probe / 2.5;
      this.probe.position.set(1.38 - t * 1.6, -0.73, -2.5 - t * 22 - t * t * t * 106);
      this.probe.rotation.x = this.tick * 7;
    }
    this.previous = f.mode;
  }
  suspend() {
    this.previous = 0;
  }
  dispose() {
    this.worker.terminate();
    disposeTree(this.scene);
  }
}
