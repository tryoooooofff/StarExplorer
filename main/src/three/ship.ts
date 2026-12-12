import * as THREE from 'three';
import { Forge, GLASS, INK, LIGHT, METAL, hullShader, type P, type Station, type XZ } from './forge';
import type { Profile } from '@/game/wire';

const iron = 0x333d4e,
  black = 0x101520,
  rubber = 0x080c13,
  edge = 0x808793,
  steel = 0x5a6270;
const gold = 0xff8a0d,
  amber = 0xffb519,
  light = 0x8cf8ff,
  blue = 0x11baff;

export type Ship = { root: THREE.Group; slots: THREE.Vector3[]; tick: (seconds: number) => void };

// Local +X is aft. Replacement assets only need a root, projected slot anchors and an update hook.
export function makeShip(p: Profile): Ship {
  const root = new THREE.Group();
  const a = new Forge();
  const gear = p.gear;
  const white = [0, 0xe2e5e8, 0xb4c0d3, 0x6f8199][gear[4]],
    pearl = gear[4] === 3 ? 0x919bab : 0xf9fbff;
  const stripe = gear[0] === 3 ? 0xff5831 : gold;
  const hull = (st: Station[], c: number, k = 0, cut?: number, h?: number) => a.loft(st, c, k, cut, h);
  // Load-bearing keel and the exposed seam below the nose armor.
  hull(
    [
      [-5.89, 0.18, 0.065, -0.14],
      [-4.68, 0.6, 0.24, -0.33],
      [-2.25, 1.01, 0.4, -0.52],
      [0.22, 1.29, 0.61, -0.67],
      [2.6, 1.2, 0.68, -0.62],
      [3.34, 0.87, 0.4, -0.51],
    ],
    black,
    METAL,
  );
  hull(
    [
      [-5.75, 0.16, -0.105, -0.195],
      [-4.7, 0.59, -0.14, -0.38],
      [-2.05, 0.9, -0.25, -0.62],
      [-0.5, 0.98, -0.41, -0.7],
    ],
    edge,
    METAL,
  );
  hull(
    [
      [-5.92, 0.15, 0.128, -0.094],
      [-5.27, 0.4, 0.24, -0.105],
    ],
    iron,
    METAL,
  );
  hull(
    [
      [-5.38, 0.36, 0.254, -0.066],
      [-4.42, 0.65, 0.392, -0.092],
      [-3.54, 0.813, 0.483, -0.042],
    ],
    pearl,
    0,
    0.36,
  );
  hull(
    [
      [-3.515, 0.807, 0.486, -0.042],
      [-2.68, 0.933, 0.553, -0.047],
      [-1.49, 1.03, 0.58, 0.066],
    ],
    white,
    0,
    0.36,
  );
  // Dark forward sensor channel, two narrow safety bands and a delta insignia.
  hull(
    [
      [-5.87, 0.095, 0.141, 0.102],
      [-5.29, 0.155, 0.258, 0.211],
      [-4.4, 0.17, 0.398, 0.34],
    ],
    black,
    METAL,
    0.11,
  );
  hull(
    [
      [-5.68, 0.04, 0.188, 0.11],
      [-5.32, 0.047, 0.265, 0.18],
    ],
    light,
    LIGHT,
  );
  hull(
    [
      [-5.36, 0.392, 0.26, -0.074],
      [-5.25, 0.422, 0.276, -0.075],
    ],
    stripe,
  );
  hull(
    [
      [-5.225, 0.424, 0.28, -0.075],
      [-5.18, 0.441, 0.286, -0.08],
    ],
    black,
    INK,
  );
  const hood = (x: number) => 0.401 + (x + 4.42) * 0.104;
  for (const s of [-1, 1]) {
    a.plate(
      [
        [-4.32, 0],
        [-3.75, 0.226 * s],
        [-3.78, 0.142 * s],
        [-4.04, 0],
      ],
      hood,
      0.012,
      iron,
      INK,
      0,
    );
    a.plate(
      [
        [-3.945, 0.015 * s],
        [-3.716, 0.113 * s],
        [-3.74, 0.015 * s],
      ],
      hood,
      0.01,
      stripe,
      INK,
      0,
    );
  }
  // Cockpit: black mounting gasket, electrochromic glass, rear canopy and framing.
  hull(
    [
      [-3.68, 0.33, 0.486, 0.31],
      [-2.41, 0.701, 1.028, 0.377],
      [-1.21, 0.77, 1.202, 0.372],
      [-0.426, 0.71, 1.126, 0.39],
    ],
    rubber,
    METAL,
    0.43,
    0.48,
  );
  const glass = gear[3] === 1 ? 0x14304e : gear[3] === 2 ? 0x146397 : 0x562c20;
  hull(
    [
      [-3.56, 0.287, 0.51, 0.456],
      [-2.414, 0.641, 1.074, 0.491],
      [-2.147, 0.682, 1.129, 0.504],
    ],
    glass,
    GLASS,
    0.45,
    0.59,
  );
  hull(
    [
      [-2.12, 0.687, 1.134, 0.513],
      [-1.304, 0.71, 1.235, 0.576],
      [-0.88, 0.68, 1.195, 0.571],
    ],
    glass,
    GLASS,
    0.43,
    0.61,
  );
  hull(
    [
      [-2.164, 0.699, 1.136, 0.492],
      [-2.119, 0.707, 1.147, 0.473],
    ],
    iron,
    METAL,
    0.44,
    0.6,
  );
  hull(
    [
      [-0.908, 0.708, 1.211, 0.44],
      [-0.78, 0.758, 1.21, 0.32],
    ],
    iron,
    METAL,
    0.39,
    0.5,
  );
  hull(
    [
      [-0.76, 0.782, 1.216, 0.36],
      [-0.328, 0.89, 1.18, 0.38],
      [0.16, 0.96, 1.036, 0.3],
    ],
    white,
    0,
    0.42,
    0.48,
  );
  hull(
    [
      [-0.753, 0.194, 1.223, 1.19],
      [-0.323, 0.208, 1.188, 1.117],
      [0.165, 0.252, 1.04, 0.96],
    ],
    stripe,
    0,
    0.1,
  );
  // Upper bay and spine.
  hull(
    [
      [-0.38, 1.016, 0.924, -0.06],
      [0.87, 1.052, 0.963, -0.16],
      [2.19, 1.076, 0.807, -0.14],
    ],
    black,
    METAL,
  );
  hull(
    [
      [0.177, 0.831, 1.031, 0.75],
      [0.58, 0.886, 1.036, 0.68],
      [1.13, 0.923, 0.931, 0.65],
    ],
    white,
    0,
    0.33,
  );
  hull(
    [
      [0.2, 0.268, 1.046, 0.946],
      [0.614, 0.281, 1.042, 0.936],
      [1.105, 0.26, 0.944, 0.713],
    ],
    gear[7] ? blue : stripe,
  );
  hull(
    [
      [1.161, 0.93, 0.95, 0.61],
      [1.91, 0.986, 0.871, 0.64],
      [2.283, 0.853, 0.705, 0.56],
    ],
    iron,
    METAL,
  );
  for (let i = 0; i < 6; i++)
    a.box(1.227 + 0.12 * i, 0.969 - i * 0.012, 0, 0.058, 0.035, 0.67, i % 3 === 0 ? edge : steel, METAL);
  for (const s of [-1, 1]) {
    const signed = (arr: Station[], c: number, k = 0, cut?: number, slope?: number) =>
      hull(
        arr.map(([x, w, t, b, z = 0]) => [x, w, t, b, z * s]),
        c,
        k,
        cut,
        slope,
      );
    // Side rails and staggered emissive strips below the glass.
    signed(
      [
        [-5.1, 0.032, 0.214, 0.09, 0.457],
        [-4.4, 0.064, 0.327, 0.103, 0.612],
        [-2.496, 0.103, 0.53, 0.12, 0.867],
        [-0.42, 0.09, 0.672, 0.19, 0.953],
      ],
      iron,
      METAL,
    );
    signed(
      [
        [-5.061, 0.03, 0.237, 0.162, 0.458],
        [-4.4, 0.052, 0.353, 0.227, 0.62],
        [-3.52, 0.076, 0.458, 0.272, 0.742],
      ],
      stripe,
    );
    signed(
      [
        [-3.49, 0.079, 0.464, 0.274, 0.747],
        [-2.55, 0.134, 0.594, 0.26, 0.855],
        [-1.41, 0.158, 0.664, 0.28, 0.944],
        [-0.32, 0.132, 0.734, 0.28, 1.008],
      ],
      stripe,
    );
    signed(
      [
        [-2.293, 0.093, 0.563, 0.423, 0.679],
        [-0.46, 0.107, 0.791, 0.524, 0.752],
      ],
      pearl,
    );
    signed(
      [
        [-5.45, 0.028, 0.06, -0.068, 0.359],
        [-4.6, 0.061, 0.12, -0.15, 0.614],
        [-3.062, 0.054, 0.168, -0.25, 0.937],
      ],
      rubber,
      METAL,
    );
    signed(
      [
        [-5.338, 0.018, 0.017, -0.023, 0.455],
        [-4.636, 0.018, 0.066, 0.001, 0.673],
      ],
      blue,
      LIGHT,
    );
    signed(
      [
        [-4.57, 0.015, 0.072, 0.001, 0.688],
        [-3.89, 0.02, 0.089, 0.021, 0.84],
      ],
      light,
      LIGHT,
    );
    signed(
      [
        [-5.26, 0.044, -0.069, -0.155, 0.45],
        [-4.59, 0.071, -0.05, -0.202, 0.62],
        [-3.15, 0.126, -0.021, -0.244, 0.949],
      ],
      white,
    );
    signed(
      [
        [-4.05, 0.046, 0.272, 0.143, 0.809],
        [-3.21, 0.196, 0.385, 0.034, 1.027],
        [-1.82, 0.326, 0.436, -0.082, 1.514],
      ],
      white,
    );
    for (let j = 0; j < 3; j++)
      signed(
        [
          [-2.871 + j * 0.135, 0.025, 0.468 + j * 0.023, 0.396, 0.922 + j * 0.014],
          [-2.811 + j * 0.135, 0.025, 0.469 + j * 0.023, 0.398, 0.93 + j * 0.014],
        ],
        black,
      );
    // Wing panels are individually bevelled, with a dark spars layer visible in the gaps.
    const H = (x: number, z: number) => 0.425 - Math.abs(z) * 0.079;
    const plate = (pts: XZ[], dy: number, depth: number, c: number, k = 0, b = 0.025) =>
      a.plate(
        pts.map(([x, z]) => [x, z * s]),
        (x, z) => H(x, z) + dy,
        depth,
        c,
        k,
        b,
      );
    const lead = (z: number) => -4.885 + 1.61 * z;
    const band = (l: number, h: number, u: number, v: number, dy: number, c: number, k = 0) =>
      plate(
        [
          [lead(l) + u, l],
          [lead(h) + u, h],
          [lead(h) + v, h],
          [lead(l) + v, l],
        ],
        dy,
        0.038,
        c,
        k,
        0.004,
      );
    plate(
      [
        [-4.38, 0.56],
        [-2.67, 1.66],
        [1.9, 4.431],
        [3.33, 4.404],
        [2.977, 3.83],
        [2.94, 2.75],
        [3.34, 1.18],
        [2.1, 0.42],
      ],
      -0.135,
      0.266,
      black,
      METAL,
      0.067,
    );
    plate(
      [
        [-3.66, 0.884],
        [-2.6, 1.549],
        [1.935, 4.398],
        [3.29, 4.373],
        [2.86, 3.91],
        [2.633, 2.61],
        [2.473, 0.936],
      ],
      -0.063,
      0.164,
      steel,
      METAL,
    );
    // Leading titanium spar and its painted fairings.
    for (const [l, h] of [
      [1.42, 2.396],
      [2.413, 3.459],
      [3.48, 4.259],
    ]) {
      band(l, h, -0.117, 0.1, -0.005, white);
      band(l, h, 0.11, 0.213, -0.004, iron, METAL);
      band(l, h, -0.164, -0.119, -0.078, edge, METAL);
    }
    band(1.98, 2.363, -0.176, -0.151, -0.063, blue, LIGHT);
    band(3.125, 3.38, -0.175, -0.145, -0.063, light, LIGHT);
    plate(
      [
        [lead(1.7) + 0.243, 1.7],
        [lead(2.4) + 0.244, 2.4],
        [1.1, 2.4],
        [1.33, 1.68],
      ],
      0,
      0.164,
      white,
    );
    plate(
      [
        [lead(2.428) + 0.249, 2.428],
        [lead(3.224) + 0.249, 3.224],
        [2.47, 3.224],
        [2.325, 2.68],
        [1.97, 2.426],
      ],
      0,
      0.139,
      pearl,
    );
    plate(
      [
        [lead(3.246) + 0.245, 3.246],
        [lead(3.91) + 0.245, 3.91],
        [2.689, 3.91],
        [2.494, 3.246],
      ],
      0,
      0.145,
      white,
    );
    plate(
      [
        [lead(3.935) + 0.239, 3.935],
        [lead(4.287) + 0.239, 4.287],
        [2.913, 4.287],
        [2.723, 3.935],
      ],
      0.002,
      0.119,
      iron,
      METAL,
    );
    band(2.409, 3.963, 0.206, 0.498, 0.012, stripe);
    band(2.426, 3.987, 0.512, 0.555, 0.014, iron, INK);
    // A vivid recognition band crossing the wing.
    plate(
      [
        [0.552, 3.297],
        [1.169, 3.681],
        [2.652, 3.681],
        [2.512, 3.297],
      ],
      0.016,
      0.038,
      stripe,
      0,
      0.006,
    );
    plate(
      [
        [0.46, 3.229],
        [0.53, 3.271],
        [2.51, 3.271],
        [2.492, 3.229],
      ],
      0.016,
      0.02,
      iron,
      INK,
      0,
    );
    plate(
      [
        [2.06, 2.469],
        [2.385, 2.721],
        [2.62, 3.63],
        [2.886, 3.66],
        [2.676, 2.376],
      ],
      -0.017,
      0.08,
      iron,
      METAL,
    );
    for (let i = 0; i < 7; i++) {
      const z = 2.461 + i * 0.148,
        x = 2.74 + (z - 2.45) * 0.21;
      plate(
        [
          [x - 0.21, z],
          [x + 0.13, z],
          [x + 0.15, z + 0.079],
          [x - 0.19, z + 0.079],
        ],
        0.01,
        0.185,
        i % 2 ? steel : edge,
        METAL,
        0.019,
      );
    }
    // Blueprint-like black 01 registration stencil on the white panel.
    const stamp = (x: number, z: number, l: number, w: number, c = iron) =>
      plate(
        [
          [x, z],
          [x + l, z],
          [x + l + w * 0.17, z + w],
          [x + w * 0.17, z + w],
        ],
        0.029,
        0.013,
        c,
        INK,
        0,
      );
    for (const x of [1.02, 1.372]) stamp(x, 2.53, 0.112, 0.559);
    for (const z of [2.53, 2.985]) stamp(1.04, z, 0.41, 0.103);
    stamp(1.69, 2.53, 0.123, 0.559);
    stamp(1.58, 2.53, 0.18, 0.097);
    stamp(1.907, 2.53, 0.029, 0.56, steel);
    for (let i = 0; i < 4; i++) stamp(1.985, 2.642 + i * 0.086, 0.117 + (i % 3) * 0.053, 0.036, iron);
    stamp(1.98, 2.537, 0.207, 0.057, stripe);
    for (let i = 0; i < 3; i++) stamp(1.231 + i * 0.125, 3.48, 0.067, 0.174, black);
    // Wing tip skids.
    signed(
      [
        [1.309, 0.068, 0.11, -0.127, 4.027],
        [2.083, 0.18, 0.196, -0.193, 4.25],
        [3.361, 0.206, 0.219, -0.208, 4.31],
      ],
      black,
      METAL,
    );
    signed(
      [
        [1.47, 0.035, 0.159, 0.018, 4.122],
        [2.084, 0.141, 0.243, 0.019, 4.248],
        [2.86, 0.195, 0.29, 0.037, 4.309],
      ],
      white,
    );
    signed(
      [
        [2.352, 0.177, 0.278, 0.019, 4.273],
        [2.644, 0.206, 0.3, 0.001, 4.295],
      ],
      stripe,
    );
    signed(
      [
        [2.919, 0.187, 0.301, 0.038, 4.315],
        [3.45, 0.12, 0.202, -0.059, 4.34],
      ],
      iron,
      METAL,
    );
    signed(
      [
        [2.211, 0.032, 0.04, -0.025, 4.455],
        [3.116, 0.024, 0.061, -0.02, 4.519],
      ],
      light,
      LIGHT,
    );
    if (gear[0] > 1)
      signed(
        [
          [0.51, 0.054, 0.093, -0.1, 3.95],
          [2.65, 0.321, 0.366, -0.231, 4.79],
          [3.52, 0.261, 0.253, -0.19, 4.86],
        ],
        iron,
        METAL,
      );
    // Structural ribs, dark intake and white raised shoulder pod on each side.
    signed(
      [
        [-2.658, 0.147, 0.279, -0.164, 1.22],
        [-0.712, 0.473, 0.623, -0.362, 1.508],
        [2.96, 0.567, 0.49, -0.504, 1.68],
      ],
      black,
      METAL,
    );
    signed(
      [
        [-2.612, 0.065, 0.327, 0.102, 1.328],
        [-1.123, 0.315, 0.51, 0.063, 1.974],
        [0.832, 0.355, 0.482, 0.025, 2.177],
      ],
      white,
    );
    signed(
      [
        [-1.75, 0.18, 0.445, 0.26, 1.743],
        [-1.056, 0.296, 0.56, 0.281, 2.047],
        [-0.455, 0.305, 0.562, 0.212, 2.216],
      ],
      pearl,
    );
    signed(
      [
        [-1.96, 0.121, 0.481, 0.232, 1.519],
        [-1.325, 0.373, 0.675, 0.121, 1.559],
        [-0.366, 0.457, 0.752, 0.174, 1.622],
      ],
      iron,
      METAL,
    );
    for (let j = 0; j < 6; j++) {
      const y = 0.575 + j * 0.026;
      a.box(
        -1.554 + j * 0.128,
        y,
        s * 1.588,
        0.073,
        0.091,
        0.559,
        j === 1 || j === 2 ? steel : rubber,
        METAL,
      );
    }
    signed(
      [
        [-0.978, 0.166, 0.751, 0.49, 1.426],
        [-0.242, 0.473, 0.859, 0.274, 1.594],
        [0.889, 0.536, 0.874, 0.232, 1.689],
      ],
      white,
      0,
      0.366,
      0.42,
    );
    signed(
      [
        [0.924, 0.528, 0.862, 0.23, 1.689],
        [1.832, 0.552, 0.763, 0.153, 1.755],
        [2.318, 0.531, 0.674, 0.073, 1.769],
      ],
      white,
      0,
      0.396,
      0.42,
    );
    signed(
      [
        [0.434, 0.49, 0.897, 0.354, 1.648],
        [0.792, 0.535, 0.894, 0.326, 1.686],
      ],
      stripe,
      0,
      0.377,
      0.44,
    );
    signed(
      [
        [-0.566, 0.115, 0.598, 0.305, 2.005],
        [0.26, 0.154, 0.695, 0.28, 2.178],
        [1.598, 0.142, 0.605, 0.218, 2.275],
      ],
      iron,
      METAL,
    );
    signed(
      [
        [-0.413, 0.028, 0.528, 0.417, 2.141],
        [0.265, 0.058, 0.57, 0.448, 2.304],
        [1.612, 0.051, 0.471, 0.338, 2.394],
      ],
      black,
    );
    signed(
      [
        [-0.32, 0.021, 0.506, 0.467, 2.212],
        [0.272, 0.028, 0.531, 0.489, 2.37],
        [1.296, 0.033, 0.456, 0.396, 2.459],
      ],
      light,
      LIGHT,
    );
    for (let j = 0; j < 3; j++) a.box(0.015 + j * 0.113, 0.864, s * 1.613, 0.051, 0.021, 0.281, iron, INK);
    if ((s > 0 && gear[5]) || (s < 0 && gear[6])) {
      signed(
        [
          [-0.62, 0.051, 0.819, 0.687, 1.503],
          [-0.02, 0.291, 1.016, 0.727, 1.576],
          [0.462, 0.258, 0.972, 0.726, 1.644],
        ],
        s > 0 ? 0x5babb9 : stripe,
      );
    }
    // Segmented control surfaces and maneuvering thruster cowls (distinct from main drive).
    signed(
      [
        [1.754, 0.546, 0.674, -0.257, 1.779],
        [2.551, 0.491, 0.675, -0.268, 1.819],
        [3.16, 0.437, 0.536, -0.274, 1.885],
      ],
      iron,
      METAL,
    );
    signed(
      [
        [2.238, 0.382, 0.716, 0.451, 1.79],
        [2.832, 0.317, 0.613, 0.416, 1.87],
      ],
      white,
    );
    for (let j = 0; j < 4; j++) a.box(2.426 + j * 0.17, 0.333, s * 2.287, 0.1, 0.3, 0.145, steel, METAL);
    a.barrel(3.195, 0.128, s * 1.875, 0.214, 0.404, 0.435, steel);
    a.barrel(3.303, 0.128, s * 1.875, 0.061, 0.412, 0.417, blue, LIGHT);
    a.barrel(3.416, 0.128, s * 1.875, 0.159, 0.391, 0.321, black);
    // Twin angled stabilizers with an orange cap, split panels and a narrow formation light.
    const fin = (points: [number, number][], c: number, t = 0.055, dz = 0) => {
      const list = (d: number) => points.map(([x, y]): P => [x, y, (1.12 + y * 0.47 + d + dz) * s]);
      a.extrusion(list(-t), list(t), c);
    };
    const lift = gear[0] === 3 ? 0.32 : 0;
    fin(
      [
        [0.79, 0.723],
        [2.529, 1.938 + lift],
        [3.435, 1.938 + lift],
        [3.188, 0.588],
      ],
      iron,
      0.093,
    );
    fin(
      [
        [0.982, 0.792],
        [2.536, 1.9 + lift],
        [3.036, 1.9 + lift],
        [2.83, 0.704],
      ],
      white,
      0.101,
    );
    fin(
      [
        [2.234, 1.675 + lift],
        [2.588, 1.937 + lift],
        [3.44, 1.937 + lift],
        [3.38, 1.675 + lift],
      ],
      stripe,
      0.109,
    );
    fin(
      [
        [2.14, 1.616 + lift],
        [2.179, 1.643 + lift],
        [3.22, 1.643 + lift],
        [3.21, 1.616 + lift],
      ],
      black,
      0.112,
    );
    fin(
      [
        [2.1, 1.172],
        [2.374, 1.365],
        [2.552, 1.365],
        [2.279, 1.172],
      ],
      iron,
      0.116,
    );
    fin(
      [
        [2.336, 1.172],
        [2.606, 1.365],
        [2.763, 1.365],
        [2.499, 1.172],
      ],
      iron,
      0.116,
    );
    for (let j = 0; j < 7; j++)
      a.box(1.32 + 0.083 * j, 0.908 - j * 0.008, s * 0.643, 0.051, 0.065, 0.367, steel, METAL);
    signed(
      [
        [0.192, 0.083, 1.034, 0.922, 0.609],
        [0.957, 0.142, 0.983, 0.791, 0.743],
        [1.924, 0.099, 0.899, 0.641, 0.956],
      ],
      white,
    );
  }
  const drive = (z: number, r: number, variant: number) => {
    const color = variant === 1 ? blue : variant === 2 ? 0x719eff : 0x66ffe3;
    const ring = (x: number, length: number, y1: number, y2: number, c: number, m = METAL) =>
      a.barrel(x, 0.058, z, length, y1 * r, y2 * r, c, m, 16);
    ring(2.431, 1.166, 0.869, 1.029, black);
    ring(2.23, 0.12, 0.926, 0.949, edge);
    ring(2.349, 0.069, 0.949, 0.961, color, LIGHT);
    for (let i = 0; i < 5; i++)
      ring(2.46 + i * 0.12, 0.063, 0.963 + i * 0.02, 0.966 + i * 0.02, i === 2 ? iron : steel);
    ring(3.006, 0.09, 1.046, 1.061, color, LIGHT);
    ring(3.231, 0.37, 1.036, 0.981, iron);
    ring(3.451, 0.084, 0.976, 0.966, light, LIGHT);
    ring(3.635, 0.253, 1.03, 0.88, black);
    ring(3.804, 0.125, 0.898, 0.923, steel);
    ring(3.873, 0.025, 0.83, 0.83, color, LIGHT);
    ring(3.896, 0.04, 0.714, 0.697, 0xcaffff, LIGHT);
    for (let j = 0; j < 12; j++) {
      const at = (x: number, q: number, b: number): P => [
        x,
        0.058 + Math.cos(q) * b * r,
        z + Math.sin(q) * b * r,
      ];
      const q = (j * Math.PI) / 6;
      const fin = (x: number, b: number) => [
        at(x, q - 0.172, b),
        at(x, q + 0.172, b),
        at(x, q + 0.145, b + 0.069),
        at(x, q - 0.145, b + 0.069),
      ];
      a.extrusion(fin(3.086, 1.005), fin(3.365, 1.014), j % 3 === 0 ? white : steel, METAL);
      a.extrusion(fin(3.581, 0.932), fin(3.902, 0.854), iron, METAL);
    }
  };
  if (gear[8]) {
    drive(0.655, 0.676, gear[1]);
    drive(-0.655, 0.676, gear[8]);
  } else drive(0, 1, gear[1]);
  const body = a.geometry();
  root.add(new THREE.Mesh(body, hullShader(body)));
  // Only the plume pixels are blended. No full-frame bloom pass.
  const time = { value: 0 };
  const flame = (x: number, y: number, z: number, len: number, r: number, tint: number) => {
    const g = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      forceSinglePass: true,
      uniforms: { time, r: { value: r }, len: { value: len }, tint: { value: new THREE.Color(tint) } },
      vertexShader: `varying vec2 tex; uniform float len,r;
        void main(){vec3 base=modelMatrix[3].xyz;vec3 dir=mat3(modelMatrix)[0];vec3 side=normalize(cross(dir,cameraPosition-base));
        vec3 p=base+dir*(uv.x*len-.14)+side*position.y*r*length(dir);tex=uv;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `varying vec2 tex; uniform vec3 tint;uniform float time;
        void main(){float x=tex.x;float y=abs(tex.y-.5)*2.;float f=1.-x;
        float core=exp(-y*y*73./(f+.12));
        float plasma=.36*exp(-y*y*5.)+core*1.03+exp(-y*y*420.)*.3;
        float strength=plasma*f*f*(1.25+.08*sin(time*7.));
        gl_FragColor=vec4(tint*vec3(1.,1.37,2.12)+vec3(.68,.85,.89)*core*f,strength);}`,
    });
    const flare = new THREE.Mesh(g, mat);
    flare.position.set(x, y, z);
    flare.frustumCulled = false;
    root.add(flare);
  };
  flame(3.71, 0.058, 0, 6.17, 4.15, gear[1] >= 3 ? 0x19ffd0 : 0x0b8cff);
  for (const z of [-1.875, 1.875]) flame(3.421, 0.12, z, 3.444, 2.027, 0x0e9bff);
  const points: P[] = [
    [-0.029, 1.196, 0],
    [3.13, 1.116, gear[8] ? 0.655 : 0],
    [-0.219, 0.877, -1.7],
    [-2.24, 1.176, 0],
    [-4.52, 0.411, 0.058],
    [0.196, 0.945, 1.633],
    [2.066, 0.188, 3.621],
    [2.325, 0.242, -4.174],
  ];
  if (gear[0] > 1) points.push([3.04, 0.601, -0.966]);
  const bounds = [new THREE.Vector3(-5.94, -0.15, 0), new THREE.Vector3(3.96, 0, 0)];
  for (const s of [1, -1])
    bounds.push(
      new THREE.Vector3(3.43, 0.18, s * (gear[0] > 1 ? 5.03 : 4.526)),
      new THREE.Vector3(3.415, gear[0] === 3 ? 2.25 : 1.94, 2.101 * s),
    );
  root.userData.framePoints = bounds;
  return {
    root,
    slots: points.map((v) => new THREE.Vector3(...v)),
    tick(t) {
      time.value = t;
    },
  };
}
