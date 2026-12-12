import * as THREE from 'three';

export function random(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

/** Single instanced pass per spatial cluster, particles face the viewer in the vertex stage. */
export function dust(n: number, width: number, height: number, depth: number, seed = 4901) {
  const rand = random(seed);
  const mat = new THREE.ShaderMaterial({
    depthWrite: false,
    transparent: true,
    blending: THREE.AdditiveBlending,
    uniforms: { clock: { value: 0 }, stretch: { value: 0 } },
    vertexShader: `uniform float clock,stretch;varying float alpha;varying vec2 tex;
      void main(){
        tex=uv;
        vec3 p=instanceMatrix[3].xyz;
        p+=vec3(sin(clock*.13+p.y),cos(clock*.16+p.x),0.)*.24;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        float shimmer=.54+.46*sin(clock*(1.+fract(p.z+26.71))+p.x*10.);
        alpha=shimmer;
        float size=(.73+shimmer*.58)*instanceMatrix[0].x;
        vec2 s=position.xy*size;
        s+=normalize(mv.xy)*position.y*stretch*.08;
        mv.xy+=s;gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `varying float alpha;varying vec2 tex;
      void main(){float s=max(0.,1.-2.*length(tex-.5));gl_FragColor=vec4(.86,.94,1.,(s*s+.17*s)*alpha);}`,
  });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, n);
  const m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    const size = (0.021 + Math.pow(rand(), 3) * 0.095) * (depth > 2 ? 0.45 : 1);
    m.makeScale(size, size, size).setPosition(
      (rand() - 0.5) * width,
      (rand() - 0.5) * height,
      (rand() - 0.5) * depth,
    );
    mesh.setMatrixAt(i, m);
  }
  mesh.computeBoundingSphere();
  mesh.frustumCulled = true;
  return mesh;
}
