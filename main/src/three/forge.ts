import * as THREE from 'three';

export type P = [number, number, number];
export type XZ = [number, number];
// Stations: longitudinal axis, half width, crown, belly, lateral offset.
export type Station = [number, number, number, number, number?];
export const PAINT = 0,
  METAL = 1,
  GLASS = 2,
  LIGHT = 3,
  INK = 4;

/** A small flat-shaded modelling vocabulary. Append faces instead of a draw call per panel. */
export class Forge {
  positions: number[] = [];
  coatings: number[] = [];
  face(pts: P[], c: number, kind = PAINT) {
    const r = (c >> 16) / 255,
      g = ((c >> 8) & 255) / 255,
      b = (c & 255) / 255;
    for (let i = 2; i < pts.length; i++) {
      this.positions.push(...pts[0], ...pts[i - 1], ...pts[i]);
      for (let n = 0; n < 3; n++) this.coatings.push(r, g, b, kind);
    }
  }
  join(a: P[], b: P[], c: number, kind = PAINT) {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      this.face([a[i], a[j], b[j], b[i]], c, kind);
    }
  }
  extrusion(a: P[], b: P[], c: number, kind = PAINT) {
    this.face(a, c, kind);
    this.face(b, c, kind);
    this.join(a, b, c, kind);
  }
  box(x: number, y: number, z: number, l: number, h: number, w: number, c: number, kind = PAINT) {
    const section = (v: number): P[] => [
      [v, y - h / 2, z - w / 2],
      [v, y + h / 2, z - w / 2],
      [v, y + h / 2, z + w / 2],
      [v, y - h / 2, z + w / 2],
    ];
    this.extrusion(section(x - l / 2), section(x + l / 2), c, kind);
  }
  loft(stations: Station[], c: number, kind = PAINT, cut = 0.27, slope = 0.3) {
    const sections = stations.map(([x, w, t, b, offset = 0]): P[] => {
      const h = (t - b) * slope;
      const q = w * (1 - cut),
        r = w * (1 - cut * 0.72);
      return [
        [x, t, offset - q],
        [x, t, offset + q],
        [x, t - h, offset + w],
        [x, b + h * 0.62, offset + w],
        [x, b, offset + r],
        [x, b, offset - r],
        [x, b + h * 0.62, offset - w],
        [x, t - h, offset - w],
      ];
    });
    this.face(sections[0], c, kind);
    for (let i = 1; i < sections.length; i++) this.join(sections[i - 1], sections[i], c, kind);
    this.face(sections[sections.length - 1], c, kind);
  }
  // Inset cap and a thin chamfer catch a highlight even on untextured graybox parts.
  plate(
    pts: XZ[],
    top: number | ((x: number, z: number) => number),
    height: number,
    c: number,
    kind = PAINT,
    bevel = 0.032,
  ) {
    let cx = 0,
      cz = 0;
    for (const [x, z] of pts) {
      cx += x / pts.length;
      cz += z / pts.length;
    }
    const y = (x: number, z: number) => (typeof top === 'function' ? top(x, z) : top);
    const rim = pts.map(([x, z]): P => [x, y(x, z) - Math.min(height * 0.42, bevel), z]);
    const base = pts.map(([x, z]): P => [x, y(x, z) - height, z]);
    const cap = pts.map(([x, z]): P => {
      const b = Math.min(0.24, (bevel * 1.3) / Math.hypot(x - cx, z - cz));
      const xx = x + (cx - x) * b,
        zz = z + (cz - z) * b;
      return [xx, y(xx, zz), zz];
    });
    this.face(base, c, kind);
    this.join(base, rim, c, kind);
    this.join(rim, cap, c, kind);
    this.face(cap, c, kind);
  }
  barrel(
    x: number,
    y: number,
    z: number,
    len: number,
    r1: number,
    r2: number,
    c: number,
    kind = METAL,
    n = 12,
  ) {
    const section = (dx: number, r: number) =>
      Array.from(
        { length: n },
        (_, i): P => [
          dx,
          y + r * Math.cos(((i + 0.5) / n) * 2 * Math.PI),
          z + r * Math.sin(((i + 0.5) / n) * 2 * Math.PI),
        ],
      );
    this.extrusion(section(x - len * 0.5, r1), section(x + len * 0.5, r2), c, kind);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('coating', new THREE.Float32BufferAttribute(this.coatings, 4));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

// Flat faces with a small procedural studio reflection. No cube captures or screen-space passes.
import { bakeHull } from './bake';
export function hullShader(geometry: THREE.BufferGeometry) {
  return new THREE.ShaderMaterial({
    uniforms: { atlas: { value: bakeHull(geometry) } },
    side: THREE.DoubleSide,
    vertexShader: `
      attribute vec4 coating;
      varying vec4 coat;
      varying vec3 localP, worldP, normalW;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.0);
        localP=position;worldP=p.xyz;normalW=normalize(mat3(modelMatrix)*normal);
        coat=coating;gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader: `
      varying vec3 localP,worldP,normalW;
      varying vec4 coat;
      uniform sampler2D atlas;
      float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      void main(){
        vec3 n=normalize(normalW)*(gl_FrontFacing?1.:-1.);
        vec3 v=normalize(cameraPosition-worldP);
        float ndv=clamp(dot(v,n),0.,1.);
        vec3 refl=reflect(-v,n);
        vec3 k=normalize(vec3(.48,.93,-.41));
        vec3 f=normalize(vec3(-.82,.45,.38));
        float key=max(0.,dot(n,k));
        float fill=max(0.,dot(n,f));
        float f0=pow(1.-ndv,3.);
        float edge=pow(max(0.,dot(n,normalize(vec3(.52,.59,-.77)))),4.);
        vec3 cc=coat.xyz;
        float z=abs(localP.z);
        vec3 ao=texture2D(atlas,(localP.xz+vec2(6.,5.))*.1).xyz;
        float below=smoothstep(.04,.3,ao.x*3.643-1.-localP.y);
        float occlusion=(1.-ao.y*.75)*(1.-below*.18);
        float spec=pow(max(0.,dot(refl,k)),16.);
        vec3 sun=vec3(1.05,1.025,.995),ice=vec3(.50,.74,1.0);
        vec3 ls=vec3(.23,.275,.37)*(.72+.28*n.y)+sun*key*.68*(1.-ao.z*.77)+vec3(.52,.56,.64)*fill*.59;
        ls+=vec3(.12,.18,.26)*max(0.,n.z)*.7;
        vec3 color=cc*ls;
        float strip=smoothstep(.79,.84,refl.y)-smoothstep(.86,.94,refl.y);
        if(coat.w<.5){
          color+=.13*spec+.21*edge*ice+ice*f0*.36+strip*.043;
          color+=.02*pow(fill,5.);
        } else if(coat.w<1.5){
          color=cc*(ls+.11)+ice*(.064*max(0.,n.y)+.105*strip+.45*spec+.25*f0+.15*edge);
          color+=sun*.16*pow(max(0.,dot(refl,f)),64.);
        } else if(coat.w<2.5){
          vec3 rv=reflect(-v,normalize(n+vec3(localP.x*.035,.0,localP.z*.41)));
          float env=rv.y+.21*rv.x+.46*localP.y;
          float band=smoothstep(.73,1.07,env)-smoothstep(1.06,1.21,env);
          float shine=pow(clamp(dot(rv,normalize(vec3(.65,.69,-.23))),0.,1.),8.);
          color=vec3(.008,.023,.058)+cc*(.29+.39*max(0.,env))+.15*max(0.,n.y)*vec3(.04,.17,.36);
          color+=vec3(.34,.65,.97)*(.32*band+.51*shine+.085*strip+.73*f0);
          color+=.16*exp(-abs(env-1.08)*103.)+.62*pow(shine,7.);
          color*=.41+.66*smoothstep(.31,1.28,localP.y);
        } else if(coat.w<3.5){gl_FragColor=vec4(cc,1.);return;}
        color*=occlusion;
        vec2 glow=vec2(localP.y-.52, z-2.34-.134*localP.x);
        float side=exp(-length(glow)*10.)*step(-.3,localP.x)*step(localP.x,1.3);
        float nozzle=exp(-abs(localP.x-3.45)*6.)*(1.-smoothstep(.9,1.4,z));
        color+=vec3(.005,.23,.49)*(side+nozzle);
        color+=(hash(gl_FragCoord.xy)-.5)*.029;
        gl_FragColor=vec4(color,1.);
      }`,
  });
}

export function disposeTree(obj: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>(),
    materials = new Set<THREE.Material>(),
    maps = new Set<THREE.Texture>();
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) geometries.add(m.geometry);
    if (m.material)
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) materials.add(mat);
    if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
  });
  materials.forEach((m) => {
    const mat = m as THREE.MeshBasicMaterial;
    if (mat.map) maps.add(mat.map);
    if (m instanceof THREE.ShaderMaterial)
      for (const u of Object.values(m.uniforms)) if (u.value?.isTexture) maps.add(u.value);
    m.dispose();
  });
  maps.forEach((t) => t.dispose());
  geometries.forEach((g) => g.dispose());
  obj.removeFromParent();
  obj.clear();
}
