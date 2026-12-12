import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameClient } from '@/game/client';
import { structures } from '@/game/catalog';
import { Act, type Site } from '@/game/wire';
import { biome } from './globe';
import { buildSites, cell, structure } from './buildings';
import { disposeTree } from './forge';
import { random } from './dust';
import type { SurfaceData } from './terrain.worker';

function terrain(data: SurfaceData, map: T.Texture) {
  const b = biome(data.seed);
  const g = new T.BufferGeometry();
  const n = data.size;
  const indices = new Uint16Array(6 * (n - 1) * (n - 1));
  let k = 0;
  for (let j = 0; j < n - 1; j++)
    for (let i = 0; i < n - 1; i++) {
      const a = i + j * n;
      indices.set([a, a + n, a + 1, a + 1, a + n, a + n + 1], k);
      k += 6;
    }
  g.setIndex(new T.BufferAttribute(indices, 1));
  g.setAttribute('position', new T.BufferAttribute(data.vertices, 3));
  g.setAttribute('value', new T.BufferAttribute(data.heights, 1));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  const material = new T.ShaderMaterial({
    transparent: true,
    side: T.FrontSide,
    uniforms: {
      field: { value: map },
      base: { value: b.base },
      peak: { value: b.peak },
      horizon: { value: b.horizon },
      light: { value: b.sun },
      fade: { value: 0 },
    },
    vertexShader: `attribute float value;varying vec3 pos,n;varying float tone;
    void main(){pos=position;n=normal;tone=value;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 pos,n;varying float tone;uniform vec3 base,peak,horizon,light;uniform sampler2D field;uniform float fade;
    void main(){
      vec3 detail=texture2D(field,pos.xz*.007).rgb;
      vec3 fine=texture2D(field,pos.xz*.042).rgb;
      float d=length(pos-cameraPosition);
      float dust=texture2D(field,pos.xz*.0015).a;
      float mixV=clamp(.7*tone+.45*detail.b+.26*detail.r-.3+.0008*pos.y,0.,1.);
      vec3 color=mix(base,peak,mixV);
      color=mix(color,vec3(.86,.9,.91),smoothstep(310.,444.,pos.y+tone*126.+detail.r*78.));
      float ndl=max(0.,dot(normalize(n),light));
      color*=.51+.781*ndl+.27*(detail.r-.45)+.3*(fine.g-.5)+.16*(dust-.5);
      color+=vec3(.06,.044,-.012)*smoothstep(.43,.67,tone);
      float fog=smoothstep(320.,4100.,max(0.,d-cameraPosition.y*.84));
      color=mix(color,horizon,fog);
      gl_FragColor=vec4(color,fade);
    }`,
  });
  const result = new T.Mesh(g, material);
  result.renderOrder = -4;
  return result;
}

// Small analytic grounding shadows: no additional shadow maps or light passes.
function shadows(count: number) {
  const plane = new T.PlaneGeometry(1, 1);
  plane.rotateX(-Math.PI / 2);
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 st;void main(){float d=length(st-.5);gl_FragColor=vec4(.016,.028,.06,(1.-smoothstep(.034,.5,d))*.65);}`,
  });
  const mesh = new T.InstancedMesh(plane, mat, count);
  mesh.renderOrder = 1;
  return mesh;
}
function siteShadows(sites: Site[]) {
  const mesh = shadows(sites.length + 1);
  const m = new T.Matrix4();
  mesh.setMatrixAt(0, m.makeScale(8, 1, 5.5).setPosition(0.37, 0.019, 0.31));
  sites.forEach((s, i) =>
    mesh.setMatrixAt(i + 1, m.makeScale(11, 1, 11).setPosition(s.x * cell + 0.48, 0.021, s.z * cell + 0.79)),
  );
  mesh.computeBoundingSphere();
  return mesh;
}
// One culling volume per sector and material, not one unbounded vegetation cloud.
function scenery(data: SurfaceData) {
  const all = new T.Group(),
    randomize = random(data.seed * 19 + 2),
    m = new T.Object3D();
  const layers = [
    new T.ConeGeometry(1.14, 2.45, 6).translate(0, -0.18, 0),
    new T.ConeGeometry(0.957, 2.64, 6).translate(0, 0.755, 0),
    new T.ConeGeometry(0.72, 2.36, 6).translate(0, 1.58, 0),
  ];
  const tree =
    data.seed % 2 === 0 ? mergeGeometries(layers) : new T.OctahedronGeometry(1).scale(0.766, 3, 0.76);
  for (const part of layers) part.dispose();
  const stone = new T.DodecahedronGeometry(1, 0);
  const n = data.size;
  for (let sector = 0; sector < 4; sector++)
    for (let type = 0; type < 2; type++) {
      const mesh = new T.InstancedMesh(type ? tree : stone, new T.MeshLambertMaterial(), 215);
      const ground = shadows(mesh.count),
        stamp = new T.Matrix4();
      const wood = data.seed === 2 ? 0x386649 : data.seed % 2 === 0 ? 0x526587 : 0x8873c4;
      for (let j = 0; j < mesh.count; j++) {
        const angle = ((sector + randomize()) * Math.PI) / 2,
          r = 23 + Math.pow(randomize(), 1.33) * 33;
        const ix = Math.round(r * Math.cos(angle)) + (n - 1) / 2,
          iz = Math.round(r * Math.sin(angle)) + (n - 1) / 2;
        const at = (ix + iz * n) * 3;
        const x = data.vertices[at],
          z = data.vertices[at + 2];
        const size = (0.4 + randomize() * 1.54) * (1 + r * 0.008);
        if (Math.max(Math.abs(x), Math.abs(z)) < 40) {
          j--;
          continue;
        }
        m.scale.set(size, size * (0.61 + randomize() * 0.72), size);
        m.rotation.set(type ? 0.03 : randomize(), randomize() * Math.PI, 0);
        m.position.set(
          x + randomize() - 0.5,
          data.vertices[at + 1] + (type ? 1.18 * size : -0.29 * size),
          z + randomize() - 0.5,
        );
        m.updateMatrix();
        const spread = size * (type ? 4.31 : 3.54);
        ground.setMatrixAt(
          j,
          stamp
            .makeScale(spread, 1, spread)
            .setPosition(m.position.x + 0.12, data.vertices[at + 1] + 0.05, m.position.z + 0.32),
        );
        mesh.setMatrixAt(j, m.matrix);
        mesh.setColorAt(j, new T.Color(type ? wood : 0x7a7771).multiplyScalar(0.6 + randomize()));
      }
      mesh.computeBoundingSphere();
      mesh.frustumCulled = true;
      ground.computeBoundingSphere();
      all.add(mesh, ground);
    }
  return all;
}
function grid() {
  const g = new T.PlaneGeometry(cell * 11, cell * 11);
  g.rotateX(-Math.PI / 2);
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 st;void main(){st=uv*11.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 st;void main(){vec2 d=abs(fract(st-.5)-.5)/max(fwidth(st),vec2(.0001));
      float edge=1.-smoothstep(0.,1.1,min(d.x,d.y));float dotGrid=1.-smoothstep(.0,3.,length(d));
      gl_FragColor=vec4(.66,.92,.99,.08+edge*.5+dotGrid*.42);}`,
  });
  const m = new T.Mesh(g, material);
  m.position.y = 0.054;
  m.renderOrder = 2;
  return m;
}
export class Surface {
  root = new T.Group();
  ground: ReturnType<typeof terrain>;
  deco: T.Group;
  facilities = new T.Group();
  tile = grid();
  ghost = new T.Group();
  selection = -1;
  sites: Site[] = [];
  count = -1;
  private ray = new T.Raycaster();
  private plane = new T.Plane(new T.Vector3(0, 1, 0), 0);
  private hit = new T.Vector3();
  constructor(
    private game: GameClient,
    public data: SurfaceData,
    map: T.Texture,
  ) {
    this.ground = terrain(data, map);
    this.deco = scenery(data);
    this.root.add(this.ground, this.tile, this.deco, this.facilities, this.ghost);
  }
  update(h: number, opacity: number, touchdown: boolean) {
    this.root.visible = opacity > 0.002;
    if (!this.root.visible) return;
    this.ground.material.uniforms.fade.value = opacity;
    this.deco.visible = h < 1900 && this.game.prefs.quality !== 0;
    this.facilities.visible = h < 2000;
    if (this.count !== this.game.profile.sites.length) {
      this.count = this.game.profile.sites.length;
      this.sites = this.game.profile.sites.filter((s) => s.planet === this.data.seed);
      disposeTree(this.facilities);
      this.facilities = buildSites(this.sites);
      this.facilities.add(siteShadows(this.sites));
      this.root.add(this.facilities);
    }
    this.tile.visible = touchdown && this.game.build !== -1;
    if (this.selection !== this.game.build) {
      this.selection = this.game.build;
      disposeTree(this.ghost);
      this.ghost = new T.Group();
      this.root.add(this.ghost);
      if (this.selection !== -1) {
        const material = new T.MeshBasicMaterial({
          transparent: true,
          opacity: 0.52,
          depthWrite: false,
          color: 0x5affdd,
        });
        const cellGhost = new T.Mesh(new T.BoxGeometry(6.91, 0.11, 6.91), material);
        cellGhost.renderOrder = 3;
        const preview = new T.Mesh(structure(this.selection), material);
        preview.renderOrder = 4;
        this.ghost.add(cellGhost, preview);
        this.ghost.position.set(cell, 0.14, 0);
      }
    }
    this.ghost.visible =
      this.tile.visible &&
      !this.sites.some((s) => s.x * cell === this.ghost.position.x && s.z * cell === this.ghost.position.z);
  }
  pick(x: number, y: number, cam: T.Camera, confirm: boolean) {
    if (this.game.frame.mode !== 2 || this.game.blocked) return;
    this.ray.setFromCamera(new T.Vector2(x, y), cam);
    if (!this.ray.ray.intersectPlane(this.plane, this.hit)) return;
    const i = Math.round(this.hit.x / cell),
      j = Math.round(this.hit.z / cell);
    const match = this.sites.find((s) => s.x === i && s.z === j);
    if (this.game.build === -1) {
      if (match && confirm) {
        const s = structures[match.kind];
        this.game.toast(`${s.name} · ${s.effect}`);
      }
      return;
    }
    const valid = !(i === 0 && j === 0) && !match && Math.max(Math.abs(i), Math.abs(j)) <= 5;
    this.ghost.position.set(i * cell, 0.14, j * cell);
    for (const obj of this.ghost.children) {
      ((obj as T.Mesh).material as T.MeshBasicMaterial).color.set(valid ? 0x66ffe1 : 0xff5a32);
    }
    if (confirm) {
      if (valid) this.game.act(Act.Build, this.game.build, i, j);
      else this.game.toast('请选择网格内的空闲位置', true);
    }
  }
  dispose() {
    disposeTree(this.root);
  }
}
