// Byte offsets are local to the payload. Websocket message boundaries delimit frames.
export enum Op {
  Hello = 1,
  Input,
  Action,
  Rename,
  System,
  Frame = 129,
  Profile,
  Event,
  Orbit,
  Stars,
}
export type Star = {
  radius: number;
  anomaly: number;
  motion: number;
  spin: number;
  mass: number;
  at: number;
};
export function readStars(raw: DataView) {
  const r = new Reader(raw),
    group = r.u8(),
    at = performance.now();
  r.u32();
  const stars: Star[] = Array.from({ length: 4 }, () => ({
    radius: r.f(),
    anomaly: r.f(),
    motion: r.f(),
    spin: r.f(),
    mass: r.f(),
    at,
  }));
  return { group, stars };
}
export enum Act {
  Launch = 1,
  Dock,
  Pause,
  Equip,
  Research,
  Navigate,
  Probe,
  Land,
  Cryo,
  Build,
  Takeoff,
  Align,
}
export type Site = { planet: number; kind: number; x: number; z: number };
export type Engine = {
  serial: number;
  theory: number;
  mat: number;
  quality: number;
  ability: number;
  top: number;
  low: number;
  accel: number;
  time: number;
};
export type Job = { kind: number; a: number; b: number; time: number; start: number; end: number };
export type Profile = {
  name: string;
  credits: number;
  ore: number;
  gear: number[];
  owned: number[];
  mats: number[];
  theories: number;
  dest: number;
  scans: number[];
  job: Job;
  played: number;
  engines: Engine[];
  sites: Site[];
  stats: number[];
};
export type Planet = {
  id: number;
  temp: number;
  air: number;
  weather: number;
  gravity: number;
  radius: number;
  distance: number;
  anomaly: number;
  motion: number;
  spin: number;
  at: number;
};
export const initialProfile = (): Profile => ({
  name: '星际旅者',
  credits: 12800,
  ore: 368,
  gear: [1, 1, 1, 1, 1, 0, 0, 0, 0],
  owned: [2, 2, 2, 2, 2, 0, 0, 0, 0],
  mats: [1, 1, 0, 0, 0, 0],
  theories: 0x41041,
  dest: 2,
  scans: Array(12).fill(0),
  job: { kind: 0, a: 0, b: 0, time: 0, start: 0, end: 0 },
  played: 0,
  engines: [],
  sites: [],
  stats: [1280, 12, 86, 1.2, 360, 1280, 3.6, 1],
});
export const initialFrame = () => ({
  mode: 0,
  dest: 2,
  auto: false,
  paused: false,
  pod: false,
  damaged: false,
  flare: false,
  boost: false,
  hp: 100,
  stamina: 100,
  speed: 0,
  altitude: 20000,
  yaw: 0,
  pitch: -1.433,
  roll: 0,
  east: 0,
  north: 0,
  heat: 0,
  probe: 0,
  g: 0,
  cryo: 0,
  radius: 9900,
  spin: 0,
  now: 0,
});
export type Frame = ReturnType<typeof initialFrame>;
export function packet(code: Op, seq: number, size: number) {
  const p = new DataView(new ArrayBuffer(4 + size));
  p.setUint8(0, code);
  p.setUint8(1, 1);
  p.setUint16(2, seq, true);
  return p;
}
class Reader {
  constructor(
    readonly v: DataView,
    public i = 4,
  ) {}
  u8() {
    return this.v.getUint8(this.i++);
  }
  i8() {
    return this.v.getInt8(this.i++);
  }
  u16() {
    this.i += 2;
    return this.v.getUint16(this.i - 2, true);
  }
  i16() {
    this.i += 2;
    return this.v.getInt16(this.i - 2, true);
  }
  u32() {
    this.i += 4;
    return this.v.getUint32(this.i - 4, true);
  }
  f() {
    this.i += 4;
    return this.v.getFloat32(this.i - 4, true);
  }
  list(n: number) {
    return Array.from({ length: n }, () => this.u8());
  }
}
export function readProfile(raw: DataView): Profile {
  const r = new Reader(raw);
  if (r.u8() !== 1) throw new Error('Unsupported save version');
  const name = new TextDecoder().decode(new Uint8Array(r.list(24))).replace(/\0/g, '');
  const credits = r.u32(),
    ore = r.u32(),
    gear = r.list(9),
    owned = r.list(9),
    mats = r.list(6),
    theories = r.u32(),
    dest = r.u8(),
    scans = r.list(12);
  const job = { kind: r.u8(), a: r.u8(), b: r.u8(), time: r.u8(), start: r.u32(), end: r.u32() },
    played = r.u32();
  const engines = Array.from({ length: r.u8() }, () => {
    const e = {
      serial: r.u32(),
      theory: r.u8(),
      mat: r.u8(),
      quality: r.u8(),
      ability: r.u8(),
      top: r.u16(),
      low: r.u16(),
      accel: r.u16(),
      time: r.u8(),
    };
    r.u8();
    return e;
  });
  const sites = Array.from({ length: r.u8() }, () => ({
    planet: r.u8(),
    kind: r.u8(),
    x: r.i8(),
    z: r.i8(),
  }));
  const stats = Array.from({ length: 8 }, () => r.f());
  return { name, credits, ore, gear, owned, mats, theories, dest, scans, job, played, engines, sites, stats };
}
export function readFrame(raw: DataView): Frame {
  const r = new Reader(raw),
    mode = r.u8(),
    dest = r.u8(),
    flags = r.u16();
  return {
    mode,
    dest,
    auto: !!(flags & 1),
    paused: !!(flags & 2),
    pod: !!(flags & 4),
    damaged: !!(flags & 8),
    flare: !!(flags & 16),
    boost: !!(flags & 32),
    hp: r.f(),
    stamina: r.f(),
    speed: r.f(),
    altitude: r.f(),
    yaw: r.f(),
    pitch: r.f(),
    roll: r.f(),
    east: r.f(),
    north: r.f(),
    heat: r.f(),
    probe: r.f(),
    g: r.f(),
    cryo: r.f(),
    radius: r.f(),
    spin: r.f(),
    now: r.u32(),
  };
}
export function readSystem(raw: DataView): Planet[] {
  const r = new Reader(raw),
    s = r.u8(),
    at = performance.now();
  r.u32();
  return Array.from({ length: 6 }, (_, i) => ({
    id: s * 6 + i,
    temp: r.i16(),
    air: r.u8(),
    weather: r.u8(),
    gravity: r.f(),
    radius: r.f(),
    distance: r.f(),
    anomaly: r.f(),
    motion: r.f(),
    spin: r.f(),
    at,
  }));
}
