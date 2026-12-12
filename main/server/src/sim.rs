use crate::world::{hash, Planet, WORLDS};
use std::f32::consts::TAU;

#[derive(Default, Clone, Copy)]
pub struct Job {
    pub kind: u8,
    pub a: u8,
    pub b: u8,
    pub investment: u8,
    pub start: u32,
    pub end: u32,
}
#[derive(Clone, Copy)]
pub struct Engine {
    pub serial: u32,
    pub theory: u8,
    pub material: u8,
    pub quality: u8,
    pub ability: u8,
    pub top: u16,
    pub low: u16,
    pub accel: u16,
    pub investment: u8,
}
#[derive(Clone)]
pub struct Profile {
    pub name: String,
    pub credits: u32,
    pub ore: u32,
    pub gear: [u8; 9],
    pub owned: [u8; 9],
    pub mats: [u8; 6],
    pub theories: u32,
    pub dest: u8,
    pub scans: [u8; 12],
    pub job: Job,
    pub played: u32,
    pub engines: Vec<Engine>,
    pub sites: Vec<[u8; 4]>,
}
impl Default for Profile {
    fn default() -> Self {
        Self {
            name: "星际旅者".to_string(),
            credits: 12800,
            ore: 368,
            gear: [1, 1, 1, 1, 1, 0, 0, 0, 0],
            owned: [2, 2, 2, 2, 2, 0, 0, 0, 0],
            mats: [1, 1, 0, 0, 0, 0],
            theories: 0x41041,
            dest: 2,
            scans: [0; 12],
            job: Job::default(),
            played: 0,
            engines: vec![],
            sites: vec![],
        }
    }
}
// Density in tenths of g/cm³, tensile strength in MPa and heat limit in kelvin.
fn engineering_bonus(material: u8, quality: u8) -> u16 {
    let (density, strength, heat): (u16, u16, u16) = [
        (27, 310, 920),
        (45, 870, 1630),
        (18, 1200, 2540),
        (38, 1020, 3100),
        (126, 2250, 4840),
        (12, 1800, 6680),
    ][material as usize];
    let q = quality as u16;
    (strength + q * 120) / 18 + (heat + q * 160) / 62 + 500 / density + q * 70
}
impl Profile {
    pub fn scanned(&self) -> bool {
        self.scans[(self.dest / 8) as usize] & (1 << (self.dest % 8)) != 0
    }
    fn has(&self, id: u8) -> bool {
        [self.gear[1], self.gear[8]]
            .iter()
            .any(|&i| i >= 3 && self.engines[(i - 3) as usize].ability == id)
    }
    pub fn metrics(&self) -> [f32; 8] {
        let g = self.gear;
        let (mut top, mut low, mut accel) = (0., 0., 0.);
        for (i, v) in [(1, 1.), (8, 0.46)] {
            let id = g[i];
            let (t, m, a) = match id {
                0 => continue,
                1 => (1280, 12, 86),
                2 => (1540, 9, 108),
                _ => {
                    let e = self.engines[(id - 3) as usize];
                    (e.top, e.low, e.accel)
                }
            };
            top += t as f32 * v;
            accel += a as f32 * v;
            if i == 1 {
                low = m as f32;
            }
        }
        let frame = (g[0] - 1) as f32;
        let hull = (g[4] - 1) as f32;
        let ag = 1.2 + frame * 0.45 + g[7] as f32 * 0.25 + if self.has(1) { 0.9 } else { 0. };
        [
            top.round(),
            low,
            (accel + (g[3] - 1) as f32 * 12.).round(),
            ag,
            360. + frame * 160. + hull * 220.,
            1280. + hull * 640.,
            3.6 + hull * 2.4 + frame * 0.8,
            g[0] as f32,
        ]
    }
    fn pay(&mut self, c: u32, o: u32) -> bool {
        if self.credits < c || self.ore < o {
            return false;
        }
        self.credits -= c;
        self.ore -= o;
        true
    }
    fn equip(&mut self, k: usize, v: u8) -> u8 {
        if k >= 9 || (k < 5 && v == 0) || self.gear[k] == v {
            return 0;
        }
        let engine = k == 1 || k == 8;
        let free = engine && v >= 3;
        let max = if engine {
            2 + self.engines.len() as u8
        } else if k < 5 {
            3
        } else {
            2
        };
        if v > max {
            return 0;
        }
        let mut g = self.gear;
        g[k] = v;
        if free && g[1] == g[8] {
            return 22;
        }
        if (g[0] == 1 && g[8] != 0) || g[5..8].iter().filter(|&&x| x > 0).count() > g[0] as usize {
            return 3;
        }
        if !free && v > 0 && self.owned[k] & (1 << v) == 0 {
            let tier = if k >= 5 { v as u32 } else { (v - 1) as u32 };
            let c = [2400, 1800, 1100, 1300, 1500, 900, 780, 1150, 950][k];
            if !self.pay(c * tier, ((c / 50) + 8) * tier) {
                return 2;
            }
            self.owned[k] |= 1 << v;
        }
        self.gear = g;
        1
    }
    fn count(&self, kind: u8) -> u32 {
        self.sites.iter().filter(|s| s[1] == kind).count() as u32
    }
    fn research(&mut self, kind: u8, a: u8, b: u8, time: u32, now: u32) -> u8 {
        if self.job.kind != 0 {
            return 5;
        }
        let (c, o, d) = match kind {
            1 if a < 6 => {
                let q = self.mats[a as usize] as u32;
                if q >= 5 {
                    return 6;
                }
                (
                    400 + q * 250 + a as u32 * 100,
                    8 + q * 6 + a as u32 * 2,
                    5 + 2 * q,
                )
            }
            2 if a < 24 => {
                if self.theories & (1 << a) != 0
                    || (a % 6 != 0 && (self.theories & (1 << (a - 1)) == 0))
                {
                    return 6;
                }
                let n = (a % 6) as u32;
                (350 + n * 280, 6 + n * 4, 4 + n * 2)
            }
            3 if a < 24 && b < 6 && (5..=60).contains(&time) => {
                if self.engines.len() >= 32 {
                    return 23;
                }
                if self.theories & (1 << a) == 0 || self.mats[b as usize] == 0 {
                    return 6;
                }
                (800 + time * 20, 18 + time / 2, time)
            }
            _ => return 0,
        };
        if !self.pay(c, o) {
            return 2;
        }
        let duration = (d * (100 - self.count(1).min(5) * 10)).div_ceil(100);
        self.job = Job {
            kind,
            a,
            b,
            investment: time.min(60) as u8,
            start: now,
            end: now + duration,
        };
        4
    }
    fn finish(&mut self, ms: u64) -> u8 {
        let j = self.job;
        self.job = Job::default();
        match j.kind {
            1 => self.mats[j.a as usize] += 1,
            2 => self.theories |= 1 << j.a,
            3 => {
                let quality = self.mats[j.b as usize];
                let serial = hash(ms as u32 ^ (j.end << 12) ^ self.engines.len() as u32);
                let power = engineering_bonus(j.b, quality)
                    + j.investment as u16 * 5
                    + (j.a % 6) as u16 * 98;
                self.engines.push(Engine {
                    serial,
                    theory: j.a,
                    material: j.b,
                    quality,
                    ability: (j.a / 6 + j.b) % 6,
                    top: 1320 + power + (serial % 170) as u16,
                    low: 3 + ((serial >> 8) % 15) as u16,
                    accel: 93 + power / 13 + ((serial >> 16) % 27) as u16,
                    investment: j.investment,
                });
                return 8;
            }
            _ => return 0,
        }
        7
    }
    fn build(&mut self, k: u8, x: u8, z: u8) -> u8 {
        if k > 2
            || self.sites.len() >= 96
            || (x == 0 && z == 0)
            || (x as i8).unsigned_abs() > 5
            || (z as i8).unsigned_abs() > 5
        {
            return 14;
        }
        if self
            .sites
            .iter()
            .any(|s| s[0] == self.dest && s[2] == x && s[3] == z)
        {
            return 14;
        }
        if !self.pay([700, 1100, 540][k as usize], [16, 24, 10][k as usize]) {
            return 2;
        }
        self.sites.push([self.dest, k, x, z]);
        13
    }
}

pub struct Game {
    pub p: Profile,
    pub dirty: bool,
    pub events: Vec<u8>,
    pub system: Option<u8>,
    pub seq: u16,
    pub mode: u8,
    pub auto: bool,
    pub pause: bool,
    pub in_pod: bool,
    pub flare: bool,
    pub hp: f32,
    pub stamina: f32,
    pub speed: f32,
    pub altitude: f32,
    free_fall: f32,
    pub yaw: f32,
    pub pitch: f32,
    pub roll: f32,
    pub east: f32,
    pub north: f32,
    pub heat: f32,
    pub probe: f32,
    pub g: f32,
    pub cryo: f32,
    pub world: Planet,
    pub keys: u16,
    pub axes: [f32; 3],
    pub last_input: u64,
    tick: f32,
    barrier: bool,
    pub damaged: bool,
}
impl Game {
    pub fn new(bytes: &[u8], now: u64) -> Self {
        let p = Profile::read(bytes).unwrap_or_default();
        Self {
            system: Some(p.dest / 6),
            world: Planet::new(p.dest, now),
            p,
            dirty: true,
            events: vec![],
            seq: 0,
            mode: 0,
            auto: false,
            pause: false,
            in_pod: false,
            flare: false,
            hp: 100.,
            stamina: 100.,
            speed: 0.,
            altitude: 20000.,
            free_fall: 0.,
            yaw: 0.,
            pitch: -1.433,
            roll: 0.,
            east: 0.,
            north: 0.,
            heat: 0.,
            probe: 0.,
            g: 0.,
            cryo: 0.,
            keys: 0,
            axes: [0.; 3],
            last_input: now,
            tick: 0.,
            barrier: false,
            damaged: false,
        }
    }
    pub fn active(&self) -> bool {
        self.mode == 1 && !self.pause
    }
    pub fn announce(&mut self, n: u8) {
        if n != 0 {
            self.events.push(n)
        }
    }
    fn reset(&mut self) {
        self.keys = 0;
        self.axes = [0.; 3];
        self.auto = false;
        self.pause = false;
        self.flare = false;
        self.in_pod = false;
        self.cryo = 0.;
        self.barrier = false;
        self.damaged = false;
        self.heat = 0.;
        self.probe = 0.;
        self.yaw = 0.;
        self.pitch = -1.433;
        self.roll = 0.;
        self.speed = 0.;
        self.altitude = 20000.;
        self.free_fall = 0.;
        self.east = 0.;
        self.north = 0.;
    }
    pub fn act(&mut self, op: u8, a: u8, b: u8, c: u8, value: u32, now: u64) {
        let msg = match op {
            1 if self.mode == 0 => {
                self.reset();
                self.mode = 1;
                self.system = Some(self.p.dest / 6);
                0
            }
            2 => {
                self.mode = 0;
                self.reset();
                0
            }
            3 => {
                self.pause = a != 0;
                self.keys = 0;
                self.axes = [0.; 3];
                0
            }
            4 if self.mode == 0 => self.p.equip(a as usize, b),
            5 => self
                .p
                .research(a, b, if a == 3 { c } else { 0 }, value, (now / 1000) as u32),
            6 if a < WORLDS && self.mode != 2 => {
                if self.p.dest != a {
                    self.p.dest = a;
                    self.world = Planet::new(a, now);
                    self.reset();
                }
                self.system = Some(a / 6);
                9
            }
            7 if self.active() && self.probe == 0. && !self.in_pod => {
                if self.pitch > -0.88 {
                    16
                } else {
                    self.probe = 2.5;
                    self.stamina -= 1.;
                    10
                }
            }
            8 if self.active() && !self.in_pod => {
                if !self.p.scanned() {
                    17
                } else if !self.world.safe() {
                    12
                } else {
                    self.auto = !self.auto;
                    if self.auto {
                        self.pitch = -1.48;
                        18
                    } else {
                        19
                    }
                }
            }
            9 if self.active() => {
                if self.p.gear[5] == 0 {
                    20
                } else {
                    self.in_pod = !self.in_pod;
                    self.cryo = 0.;
                    self.auto = false;
                    0
                }
            }
            10 if self.mode == 2 && !self.pause && self.world.safe() => self.p.build(a, b, c),
            11 if self.mode == 2 => {
                self.mode = 1;
                self.reset();
                21
            }
            12 if self.active() => {
                self.pitch = -1.48;
                self.roll = 0.;
                self.yaw = 0.;
                0
            }
            _ => 0,
        };
        self.dirty |= matches!(msg, 1 | 4 | 9 | 13);
        self.announce(if op == 4 && b == 0 && msg == 1 {
            26
        } else {
            msg
        });
    }
    pub fn step(&mut self, dt: f32, ms: u64) {
        let sec = (ms / 1000) as u32;
        self.tick += dt;
        if self.tick >= 1. {
            self.tick -= 1.;
            self.p.played = self.p.played.saturating_add(1);
            self.world = Planet::new(self.p.dest, ms);
            if self.p.played % 10 == 0 {
                let mining = self.p.count(2);
                self.p.credits = self.p.credits.saturating_add(20 + self.p.count(0) * 90);
                self.p.ore = self
                    .p
                    .ore
                    .saturating_add(1 + mining * (4 + self.p.gear[6] as u32));
                self.dirty = true;
            }
        }
        if self.p.job.kind > 0 && sec >= self.p.job.end {
            let e = self.p.finish(ms);
            self.announce(e);
            self.dirty = true;
        }
        if self.pause {
            return;
        }
        if self.mode != 1 {
            self.stamina = (self.stamina + dt * 4.).min(100.);
            self.hp = (self.hp + dt * 1.2).min(100.);
            return;
        }
        if ms.saturating_sub(self.last_input) > 650 {
            self.keys = 0;
            self.axes = [0.; 3]
        }
        if self.probe > 0. {
            self.probe = (self.probe - dt * if self.p.has(2) { 2. } else { 1. }).max(0.);
            if self.probe == 0. {
                self.p.scans[(self.p.dest / 8) as usize] |= 1 << (self.p.dest % 8);
                self.dirty = true;
                self.announce(if self.world.safe() { 11 } else { 12 });
            }
        }
        let [top, min, accel, anti, armor, thermal, pressure, _] = self.p.metrics();
        let controls = if self.in_pod { 0 } else { self.keys };
        let brake = controls & 10 != 0 || self.in_pod;
        if brake {
            self.auto = false;
        }
        let boost = controls & 4 != 0 && !brake;
        let throttle = controls & 1 != 0 || boost || self.auto;
        let allowed = self.world.safe() && self.p.scanned();
        let h = self.altitude;
        let density = ((6200. - h) / 5600.).clamp(0., 1.);
        self.g = self.world.g(h);
        if !self.in_pod {
            self.yaw = (self.yaw + self.axes[0] * 1.48 * dt) % TAU;
            self.pitch = (self.pitch + self.axes[1] * 1.32 * dt).clamp(-1.57, 1.57);
            self.roll = (self.roll + self.axes[2] * 1.75 * dt) % TAU;
        }
        if self.auto && h > 600. {
            self.pitch += (-1.48 - self.pitch) * (dt * 2.).min(1.);
            self.roll *= 1. - dt * 1.8;
        }
        self.flare = allowed
            && !self.in_pod
            && h < 600.
            && (self.pitch < 0. || self.auto)
            && self.speed > 0.;
        if self.flare {
            self.pitch += (-1.48 * (h / 600.) - self.pitch) * (dt * 6.).min(1.);
            self.roll *= 1. - 3. * dt;
        }
        let mut v = self.speed;
        if brake {
            v = (v - dt * accel * 4.5).max(0.);
            if v < min {
                v = 0.
            }
        } else if throttle {
            v += dt
                * accel
                * if boost {
                    4.5
                } else if self.auto {
                    3.4
                } else {
                    1.
                };
            v = v.max(min);
        }
        let max = top
            * if boost {
                if self.p.has(0) {
                    1.65
                } else {
                    1.32
                }
            } else {
                1.
            };
        if v > max {
            v = (v - dt * accel * 2.).max(max);
        }
        // Dynamic pressure drag, terminal velocity and the last 600 m of landing flare.
        v *= 1. - density * density * dt * 0.24;
        if allowed && self.pitch <= 0. && h < 6200. {
            v = v.min(5. + h.sqrt() * 18.);
        }
        self.speed = v;
        self.heat = (density * (v / 780.).powi(2) * 1280. / thermal).clamp(0., 1.);
        let horizontal = v * self.pitch.cos() * dt;
        self.east += self.yaw.sin() * horizontal;
        self.north += self.yaw.cos() * horizontal;
        let down = if self.flare {
            0.88 * v
        } else {
            -self.pitch.sin() * v
        };
        // Integrate any gravity that the current compensator cannot sustain.
        self.free_fall = (self.free_fall + (self.g - anti) * 9.81 * dt).clamp(0., 300.);
        self.altitude = (h - (down + self.free_fall) * dt).min(180000.);
        if !allowed && self.altitude <= 6250. {
            self.altitude = 6250.;
            self.free_fall = 0.;
            self.speed = 0.;
            if !self.barrier {
                self.announce(if self.p.scanned() { 12 } else { 17 });
                self.barrier = true;
            }
        } else if self.altitude > 6400. {
            self.barrier = false;
        }
        if allowed && self.altitude <= 0. {
            self.mode = 2;
            self.speed = 0.;
            self.altitude = 0.;
            self.heat = 0.;
            self.pitch = 0.;
            self.auto = false;
            self.roll = 0.;
            self.announce(15);
            self.dirty = true;
        }
        let active = controls != 0 || self.axes.iter().any(|v| v.abs() > 0.01);
        let regen = self.p.gear[2] as f32 * 0.65 + if self.p.has(3) { 0.8 } else { 0. };
        if self.in_pod {
            self.cryo += dt;
            self.stamina += dt * (6. + self.p.gear[5] as f32 * 2.);
        } else if active || self.auto {
            self.stamina -=
                dt * (if boost {
                    4.6
                } else if self.auto {
                    0.55
                } else {
                    1.45
                }) / regen.max(0.9);
        } else {
            self.stamina += dt * regen;
        }
        self.stamina = self.stamina.clamp(0., 100.);
        let inertia = if self.p.has(4) { 0.35 } else { 1. };
        let mut damage = (self.g - anti).max(0.) * 2.6;
        if boost && v < max * 0.99 {
            damage += 3.2 * inertia;
        }
        if self.heat > 0.95 && !self.p.has(5) {
            damage += 0.8;
        }
        // Effective atmospheric ram load (game MPa, not a terrestrial CFD solver).
        let load = density * (v / 410.).powi(2);
        damage += (load - pressure).max(0.) * 0.55;
        damage *= 360. / armor;
        if self.stamina <= 0. {
            damage += 1.6;
        }
        if self.in_pod && self.cryo > 20. * self.p.gear[5] as f32 {
            damage += 2.;
        }
        self.damaged = damage > 0.;
        self.hp -= damage * dt;
        if self.hp <= 0. {
            self.mode = 0;
            self.reset();
            self.stamina = 60.;
            self.hp = 50.;
            self.announce(24);
        }
    }
}

#[cfg(test)]
mod research_tests {
    use super::*;
    #[test]
    fn material_upgrade_and_persisted_queue() {
        assert!(engineering_bonus(0, 1) < engineering_bonus(1, 1));
        assert!(engineering_bonus(1, 1) < engineering_bonus(1, 2));
        let mut g = Game::new(&[], 0);
        g.act(5, 1, 1, 0, 0, 1000);
        assert_eq!(g.p.job.kind, 1);
        let credits = g.p.credits;
        g.act(5, 2, 1, 0, 0, 1100);
        assert_eq!(g.p.credits, credits);
        let mut saved = Game::new(&g.save(), 1150);
        saved.step(0.05, 8900);
        assert_eq!(saved.p.mats[1], 2);
        assert_eq!(saved.p.job.kind, 0);
    }
}
