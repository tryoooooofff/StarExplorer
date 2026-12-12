import * as T from 'three';
import { Forge, type P } from './forge';

// Windshield struts in camera space. Only the extreme edges of the frustum are occupied.
export function cockpit() {
  const f = new Forge();
  for (const s of [-1, 1]) {
    const plate = (corners: number[][], c: number, d = 1) =>
      f.face(
        corners.map(([x, y, z = 0]): P => [s * x * (d + z), y * (d + z), -d - z]),
        c,
      );
    const line = (start: number[], end: number[], w: number, c: number) => {
      const [x, y] = start,
        [a, b] = end;
      plate(
        [
          [x, y],
          [a, b],
          [a + w, b],
          [x + w, y],
        ],
        c,
      );
    };
    line([0.65, 1.05], [1.025, 0.48], 0.113, 0x0b111b);
    line([0.66, 1.05], [1.025, 0.474], 0.02, 0x293441);
    line([0.7, 1.05], [1.025, 0.537], 0.0025, 0x4c6073);
    line([0.71, 1.05], [1.025, 0.555], 0.086, 0x040911);
    line([0.83, 0.774], [0.946, 0.593], 0.003, 0x6fa4b7);
    plate(
      [
        [0.53, -1],
        [0.763, -0.923],
        [1.06, -0.437],
        [1.1, -1.1],
      ],
      0x070b13,
    );
    line([0.773, -0.922], [1.1, -0.373], 0.021, 0x47515d);
    line([0.815, -0.952], [1.1, -0.467], 0.063, 0x1b2634);
    line([0.838, -0.952], [1.1, -0.509], 0.008, 0x384657);
    line([0.817, -0.876], [0.9, -0.742], 0.004, 0x648796);
    plate(
      [
        [-0.01, -0.965],
        [0.342, -0.912],
        [0.49, -0.925],
        [0.695, -1.035],
        [0, -1.01],
      ],
      0x060b12,
    );
    plate(
      [
        [0, -0.965],
        [0.342, -0.911],
        [0.488, -0.925],
        [0.51, -0.94],
        [0.34, -0.92],
        [0, -0.972],
      ],
      0x354456,
    );
    for (let i = 0; i < 11; i++) {
      const x = 0.235 + i * 0.016;
      plate(
        [
          [x, -0.956],
          [x + 0.01, -0.956],
          [x + 0.009, -0.965],
          [x - 0.002, -0.965],
        ],
        i > 7 ? 0xffb432 : 0x60c0de,
      );
    }
  }
  const m = new T.Mesh(
    f.geometry(),
    new T.ShaderMaterial({
      side: T.DoubleSide,
      depthWrite: false,
      depthTest: false,
      transparent: true,
      forceSinglePass: true,
      vertexShader: `attribute vec4 coating;varying vec3 col;
      void main(){col=coating.xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 col;void main(){gl_FragColor=vec4(col,1.);}`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 20;
  return m;
}
