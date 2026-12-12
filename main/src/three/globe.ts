import * as T from 'three';
import { colorOf, safe } from '@/game/catalog';
import type { Planet, Frame } from '@/game/wire';
import { random } from './dust';

const rgb = (hex: string) => new T.Vector3(...new T.Color(hex).convertLinearToSRGB().toArray());
export function biome(id: number) {
  const r = random(id * 31 + 53);
  const horizon = id === 2 ? '#c2dcec' : ['#f5dabf', '#e8c5eb', '#bae5df', '#dfdeff'][id % 4];
  const sky = id === 2 ? '#427bba' : ['#cc805c', '#785bad', '#429cba', '#5276ae'][id % 4];
  const base = id === 2 ? '#707847' : ['#b77651', '#754f75', '#36655d', '#6e6a88'][id % 4];
  const peak = id === 2 ? '#99a289' : ['#e0a971', '#e0a6a5', '#c4d1af', '#8facc7'][id % 4];
  return {
    horizon: rgb(horizon),
    sky: rgb(sky),
    base: rgb(base),
    peak: rgb(peak),
    sun: new T.Vector3(-0.9 + r() * 1.8, 0.37 + 0.57 * r(), -0.91).normalize(),
  };
}
export function globe(id: number, planet: Planet | undefined, map: T.Texture) {
  const palette = biome(id);
  const tint = rgb(colorOf(id, planet));
  const garden = safe(planet) || id === 2;
  const uniforms = {
    heightMap: { value: map },
    clock: { value: 0 },
    tint: { value: tint },
    garden: { value: garden ? 1 : 0 },
    rock: { value: palette.base },
    haze: { value: 0 },
    horizon: { value: palette.horizon },
    gas: { value: id === 4 || id === 5 ? 1 : 0 },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
    varying vec2 st;varying vec3 wn,wp;
    uniform sampler2D heightMap;
    void main(){st=uv;wn=normalize(mat3(modelMatrix)*normal);
      float peak=max(texture2D(heightMap,uv).r-.55,0.);
      vec4 p=modelMatrix*vec4(position+normal*peak*.014,1.);wp=p.xyz;
      gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader: `
    varying vec2 st;varying vec3 wn,wp;
    uniform sampler2D heightMap;
    uniform float clock,garden,gas,haze;
    uniform vec3 tint,rock,horizon;
    void main(){
      vec3 n=normalize(wn),v=normalize(cameraPosition-wp);
      vec3 light=normalize(vec3(.84,.47,-.56));
      float ndl=dot(n,light);
      float fresnel=1.-max(0.,dot(n,v));
      vec4 field=texture2D(heightMap,st);
      vec4 high=texture2D(heightMap,st*6.7);
      vec3 details=texture2D(heightMap,st*21.).rgb;
      float noise=high.r*.62+details.g*.38-.5;
      float d=field.r+noise*.107;
      float terrain=smoothstep(.49,.534,d);
      vec3 land=mix(rock,vec3(.81,.71,.58),smoothstep(.54,.82,d));
      float snow=smoothstep(.735,.91,d+.21*pow(abs(st.y-.5)*2.,3.));
      land=mix(land,vec3(.87,.9,.98),snow)*(.61+field.b*.69+noise*.6);
      vec3 water=mix(vec3(.026,.12,.263),vec3(.058,.45,.515),smoothstep(.36,.53,d));
      float glint=pow(max(0.,dot(reflect(-light,n),v)),45.);
      water+=glint*vec3(.51,.71,.78);
      vec3 surface=mix(tint*(.38+.63*field.r+noise*.47),mix(water,land,terrain),garden);
      surface*=1.+.133*sin(st.y*103.+field.g*6.)*gas;
      float clouds=texture2D(heightMap,st+vec2(clock*.00057,0.)).g+high.b*.21+noise*.105;
      float opacity=smoothstep(.568,.826,clouds)*(.67+details.r*.34);
      surface=mix(surface,vec3(.88,.925,1.),opacity*mix(.37,.92,garden));
      float daylight=smoothstep(-.16,.55,ndl);
      vec3 lit=surface*(.055+daylight*(.62+max(ndl,0.)*.4));
      lit+=vec3(1.,.68,.25)*pow(high.a,29.)*terrain*(1.-daylight)*garden;
      vec3 rim=mix(tint,vec3(.18,.56,1.),garden);
      lit+=rim*(.07+.14*daylight)*(.48+max(ndl,0.));
      lit+=rim*pow(fresnel,3.6)*1.22*(.21+daylight);
      lit+=vec3(.7,.93,1.)*pow(fresnel,15.)*daylight;
      float horizonFade=smoothstep(.24,.91,fresnel)*smoothstep(.12,.55,haze);
      float cloudDeck=smoothstep(.18,.96,haze)*.94;
      gl_FragColor=vec4(mix(lit,horizon,max(horizonFade,cloudDeck)),1.);
    }`,
  });
  const root = new T.Group();
  const lod = new T.LOD();
  for (const [resolution, threshold] of [
    [160, 0],
    [96, 15000],
    [64, 24000],
    [36, 52000],
  ]) {
    lod.addLevel(new T.Mesh(new T.SphereGeometry(1, resolution, resolution / 2), material), threshold, 0.05);
  }
  root.add(lod);
  // A narrow back-face shell only shades the visible annulus after the depth test.
  const atmo = new T.Mesh(
    new T.SphereGeometry(1.045, 96, 48),
    new T.ShaderMaterial({
      uniforms,
      side: T.BackSide,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader: `varying vec3 n,w;
    void main(){vec4 p=modelMatrix*vec4(position,1.);n=normalize(mat3(modelMatrix)*normal);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
      fragmentShader: `varying vec3 n,w;uniform vec3 tint;uniform float haze,garden;
    void main(){vec3 norm=normalize(n);float t=abs(dot(norm,normalize(cameraPosition-w)));
    float glow=pow(clamp(t/.3,0.,1.),4.);float d=dot(norm,normalize(vec3(.84,.47,-.56)));
    gl_FragColor=vec4(mix(tint,vec3(.21,.62,1.),garden),glow*(.45+.46*d)*(1.-haze));}`,
    }),
  );
  root.add(atmo);
  return {
    root,
    update(f: Frame, t: number, haze: number) {
      const r = f.radius;
      root.scale.setScalar(r);
      root.position.y = -r - 760 * haze;
      lod.rotation.set(1.12 + f.north / r, f.spin + f.east / r, 0.24, 'ZXY');
      uniforms.clock.value = t;
      uniforms.haze.value = haze;
      atmo.visible = haze < 0.92;
      root.visible = haze < 0.994;
    },
  };
}

export function makeSky() {
  const stars = new T.TextureLoader().load('/space/stellar.jpg');
  stars.wrapS = T.RepeatWrapping;
  const p = biome(2);
  const u = {
    stars: { value: stars },
    horizon: { value: p.horizon },
    zenith: { value: p.sky },
    sun: { value: p.sun },
    air: { value: 0 },
  };
  const mesh = new T.Mesh(
    new T.SphereGeometry(120, 64, 36),
    new T.ShaderMaterial({
      uniforms: u,
      side: T.BackSide,
      depthWrite: false,
      depthTest: false,
      vertexShader: `varying vec3 ray;varying vec2 vUv;
    void main(){ray=mat3(modelMatrix)*position;vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 ray;varying vec2 vUv;uniform sampler2D stars;uniform vec3 horizon,zenith,sun;uniform float air;
    void main(){
      vec3 direction=normalize(ray);
      vec3 space=texture2D(stars,vUv).rgb*1.07+vec3(.007,.011,.025);
      vec3 light=normalize(vec3(.54,-.86,-.429));
      float d=max(0.,dot(light,direction));
      space+=vec3(1.,.93,.819)*(.28*pow(d,75.)+.76*pow(d,890.)+1.81*pow(d,5300.));
      vec3 sky=mix(horizon,zenith,smoothstep(0.,.84,direction.y));
      float s=max(0.,dot(sun,direction));sky+=vec3(1.,.94,.72)*(.29*pow(s,7.)+.5*pow(s,210.)+.94*smoothstep(.999,.9996,s));
      gl_FragColor=vec4(mix(space,sky,air),1.);
    }`,
    }),
  );
  mesh.rotation.set(1.625, 0.62, 0.389, 'YXZ');
  mesh.renderOrder = -30;
  mesh.frustumCulled = false;
  return {
    mesh,
    air: u.air,
    palette(id: number) {
      const v = biome(id);
      u.sun.value = v.sun;
      u.horizon.value = v.horizon;
      u.zenith.value = v.sky;
    },
  };
}
