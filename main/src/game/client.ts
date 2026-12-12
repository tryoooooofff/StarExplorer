import {
  Act,
  initialFrame,
  initialProfile,
  Op,
  packet,
  type Planet,
  type Star,
  readStars,
  readFrame,
  readProfile,
  readSystem,
} from './wire';
import { events } from './catalog';

export type Tab = 'hangar' | 'research' | 'map';
export type Sheet = 'account' | 'settings' | 'log' | 'parts' | 'pause' | 'help' | null;
export const defaults = {
  quality: 2,
  sensitivity: 1,
  invert: false,
  volume: 35,
  motion: true,
  markers: true,
};
export type Prefs = typeof defaults;
const clamp = (x: number) => Math.max(-1, Math.min(x, 1));
function get(key: string) {
  try {
    return localStorage.getItem('starwake.' + key) || '';
  } catch {
    return '';
  }
}
function put(key: string, v: string) {
  try {
    localStorage.setItem('starwake.' + key, v);
  } catch {
    /* Private browsing: keep the current session working. */
  }
}
const encode = (a: Uint8Array) => btoa(String.fromCharCode(...a));
function decode(k: string) {
  try {
    return Uint8Array.from(atob(get(k)), (ch) => ch.charCodeAt(0));
  } catch {
    return new Uint8Array(0);
  }
}

/** One external store. Camera and HUD read the latest frame independently of React commits. */
export class GameClient {
  profile = initialProfile();
  frame = initialFrame();
  systems = new Map<number, Planet[]>();
  stars = new Map<number, Star[]>();
  tab: Tab = 'hangar';
  sheet: Sheet = null;
  slot = 0;
  build = -1;
  resetId = 0;
  newLog = true;
  id = '';
  prefs = { ...defaults };
  status: 'boot' | 'live' | 'local' = 'boot';
  notice = '';
  warning = false;
  networkTime = 0;
  markers: (HTMLButtonElement | null)[] = [];
  keys = new Set<string>();
  lookX = 0;
  lookY = 0;
  private version = 0;
  private seq = 0;
  private subscribers = new Set<() => void>();
  private ws?: WebSocket;
  private worker?: Worker;
  private pending: ArrayBuffer[] = [];
  private alarm?: ReturnType<typeof setTimeout>;
  private ctx?: AudioContext;
  private lastSignal = 0;
  private transmitted = false;
  get planet() {
    const i = this.profile.dest;
    return this.systems.get(Math.floor(i / 6))?.[i % 6];
  }
  get blocked() {
    return !!this.sheet || this.tab !== 'hangar';
  }
  get time() {
    return this.networkTime ? Date.now() / 1000 + this.networkTime : Date.now() / 1000;
  }
  snapshot = () => this.version;
  subscribe = (f: () => void) => {
    this.subscribers.add(f);
    return () => {
      this.subscribers.delete(f);
    };
  };
  emit = () => {
    this.version++;
    for (const listener of this.subscribers) listener();
  };
  toast(text: string, warn = false) {
    this.notice = text;
    this.warning = warn;
    this.emit();
    clearTimeout(this.alarm);
    this.alarm = setTimeout(() => {
      this.notice = '';
      this.emit();
    }, 3100);
  }
  tone(hz = 530, seconds = 0.075) {
    if (!this.prefs.volume || !window.AudioContext || !navigator.userActivation?.hasBeenActive) return;
    try {
      const ctx = (this.ctx ??= new AudioContext());
      if (ctx.state === 'suspended') void ctx.resume();
      const o = ctx.createOscillator(),
        g = ctx.createGain(),
        t = ctx.currentTime;
      o.type = 'sine';
      o.frequency.setValueAtTime(hz, t);
      o.frequency.exponentialRampToValueAtTime(hz * 1.4, t + seconds);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(this.prefs.volume * 0.00085, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(t);
      o.stop(t + seconds);
    } catch {
      /* audio is optional on embedded browsers */
    }
  }
  configure(values: Partial<Prefs>) {
    this.prefs = { ...this.prefs, ...values };
    put('prefs', JSON.stringify(this.prefs));
    this.emit();
  }
  private menuChanged(wasBlocked: boolean) {
    this.clearKeys();
    if (wasBlocked !== this.blocked && this.frame.mode) this.act(Act.Pause, +this.blocked);
    this.tone(415);
    this.emit();
  }
  page(tab: Tab) {
    const b = this.blocked;
    this.tab = tab;
    this.sheet = null;
    this.menuChanged(b);
  }
  open(sheet: Sheet, slot = 0) {
    const b = this.blocked;
    this.sheet = sheet;
    this.slot = slot;
    if (sheet === 'log') {
      put('read', '1.0');
      this.newLog = false;
    }
    this.menuChanged(b);
  }
  choose(i: number) {
    this.build = i;
    this.tone();
    this.emit();
  }
  reset() {
    this.resetId++;
    this.tone();
    if (this.frame.mode === 1) this.act(Act.Align);
  }
  key = (code: string, on: boolean) => {
    if (on) this.keys.add(code);
    else this.keys.delete(code);
  };
  clearKeys = () => {
    this.keys.clear();
    this.lookX = 0;
    this.lookY = 0;
  };
  private sendControls = () => {
    if (this.frame.mode !== 1 || this.blocked || this.frame.pod) return;
    const k = (s: string) => Number(this.keys.has(s));
    const bits = k('KeyW') + k('KeyS') * 2 + Math.max(k('ShiftLeft'), k('ShiftRight')) * 4 + k('Space') * 8;
    const x = clamp(this.lookX / 0.074),
      y = clamp(this.lookY / 0.066);
    this.lookX -= x * 0.074;
    this.lookY -= y * 0.066;
    const yaw = clamp(k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft') + x);
    const pitch = clamp(k('ArrowUp') - k('ArrowDown') + y) * (this.prefs.invert ? -1 : 1);
    const roll = k('KeyQ') - k('KeyE');
    const active = !!(bits || Math.abs(yaw) + Math.abs(pitch) + Math.abs(roll) > 0.00001);
    if (!active && !this.transmitted) return;
    this.transmitted = active;
    const p = packet(Op.Input, ++this.seq, 8);
    p.setUint16(4, bits, true);
    p.setInt16(6, yaw * 32767, true);
    p.setInt16(8, pitch * 32767, true);
    p.setInt16(10, roll * 32767, true);
    this.send(p.buffer);
  };
  private send(b: ArrayBuffer) {
    if (this.worker) {
      this.worker.postMessage(b, [b]);
      return;
    }
    if (this.status === 'live' && this.ws?.readyState === 1) {
      this.ws.send(b);
      return;
    }
    if (this.pending.length < 20) this.pending.push(b);
  }
  act(op: Act, a = 0, b = 0, c = 0, value = 0) {
    const p = packet(Op.Action, ++this.seq, 8);
    p.setUint8(4, op);
    p.setUint8(5, a);
    p.setUint8(6, b);
    p.setUint8(7, c);
    p.setUint32(8, value, true);
    this.send(p.buffer);
    if (op !== Act.Pause) this.tone(op === Act.Launch ? 245 : 580, op === Act.Launch ? 0.42 : 0.09);
  }
  rename(name: string) {
    const bytes = new TextEncoder().encode(name.trim());
    if (!bytes.length || bytes.length > 24) {
      this.toast('呼号需要 1 至 24 字节（最多 8 个汉字）', true);
      return;
    }
    const v = packet(Op.Rename, ++this.seq, bytes.length);
    new Uint8Array(v.buffer, 4).set(bytes);
    this.send(v.buffer);
  }
  query(system: number) {
    const p = packet(Op.System, ++this.seq, 1);
    p.setUint8(4, system);
    this.send(p.buffer);
  }
  private receive = (data: ArrayBuffer) => {
    const v = new DataView(data);
    if (data.byteLength < 4 || v.getUint8(1) !== 1) return;
    switch (v.getUint8(0)) {
      case Op.Profile:
        this.profile = readProfile(v);
        put('local', encode(new Uint8Array(data, 4, data.byteLength - 36)));
        break;
      case Op.Orbit: {
        const planets = readSystem(v);
        this.systems.set(planets[0].id / 6, planets);
        break;
      }
      case Op.Stars: {
        const { group, stars } = readStars(v);
        this.stars.set(group, stars);
        break;
      }
      case Op.Frame: {
        const prev = this.frame;
        this.frame = readFrame(v);
        if (!this.networkTime || Math.abs(this.time - this.frame.now) > 2)
          this.networkTime = this.frame.now - Date.now() / 1000;
        if (prev.mode !== this.frame.mode) {
          this.tab = 'hangar';
          this.sheet = null;
          this.build = -1;
          this.clearKeys();
          this.notice = '';
        } else if (
          prev.paused === this.frame.paused &&
          prev.pod === this.frame.pod &&
          performance.now() - this.lastSignal < (this.frame.mode === 1 ? 86 : 500)
        )
          return;
        this.lastSignal = performance.now();
        break;
      }
      case Op.Event: {
        const id = v.getUint8(4);
        if (id === 7 || id === 8 || id === 15) this.tone(810, 0.23);
        this.toast(events[id] || '', [2, 3, 5, 6, 12, 14, 16, 17, 20, 22, 23, 24].includes(id));
        return;
      }
      default:
        return;
    }
    this.emit();
  };
  connect() {
    let stopped = false;
    try {
      this.prefs = { ...defaults, ...JSON.parse(get('prefs') || '{}') };
    } catch {}
    this.newLog = get('read') !== '1.0';
    let token = decode('token');
    if (token.byteLength !== 16) {
      token = crypto.getRandomValues(new Uint8Array(16));
      put('token', encode(token));
    }
    this.id = Array.from(token.slice(0, 3), (n) => n.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
    const flush = () => {
      for (const buf of this.pending.splice(0)) this.send(buf);
    };
    const offline = () => {
      if (stopped || this.worker) return;
      const w = (this.worker = new Worker(new URL('./local.worker.ts', import.meta.url), { type: 'module' }));
      this.status = 'local';
      w.onmessage = ({ data }) => {
        if (!stopped) this.receive(data);
      };
      w.onerror = () => this.toast('本地核心不可用，请刷新后重新连接', true);
      const save = decode('local');
      w.postMessage(save.buffer);
      this.ws?.close();
      flush();
      this.emit();
    };
    const timeout = setTimeout(offline, 3800);
    try {
      const sock = (this.ws = new WebSocket(
        `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/orbit`,
      ));
      sock.binaryType = 'arraybuffer';
      sock.onopen = () => {
        if (stopped || this.worker) return;
        const p = packet(Op.Hello, 0, 16);
        new Uint8Array(p.buffer, 4).set(token);
        sock.send(p.buffer);
      };
      sock.onmessage = ({ data }) => {
        if (stopped || this.worker || !(data instanceof ArrayBuffer)) return;
        if (this.status !== 'live') {
          clearTimeout(timeout);
          this.status = 'live';
          flush();
        }
        this.receive(data);
      };
      sock.onclose = (e) => {
        if (stopped) return;
        if (e.code === 4001) this.toast('另一窗口已接管在线进度，本页切换为本地模拟', true);
        else if (this.status === 'live') this.toast('连接已断开，已切换为本地模拟', true);
        offline();
      };
    } catch {
      offline();
    }
    const controls = setInterval(this.sendControls, 50);
    window.addEventListener('blur', this.clearKeys);
    this.emit();
    return () => {
      stopped = true;
      window.removeEventListener('blur', this.clearKeys);
      clearInterval(controls);
      clearTimeout(timeout);
      clearTimeout(this.alarm);
      this.worker?.terminate();
      this.worker = undefined;
      this.ws?.close();
      this.status = 'boot';
      if (this.ctx) void this.ctx.close();
      this.ctx = undefined;
    };
  }
}
