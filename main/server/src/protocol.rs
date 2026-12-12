//! Version 1. Every number is little endian. No serde or text in the tick path.
use crate::{
    sim::*,
    world::{Planet, SYSTEMS, WORLDS},
};
const VERSION: u8 = 1;
struct Reader<'a>(&'a [u8]);
impl Reader<'_> {
    fn take<const N: usize>(&mut self) -> Option<[u8; N]> {
        let a = self.0.get(..N)?.try_into().ok()?;
        self.0 = &self.0[N..];
        Some(a)
    }
    fn u8(&mut self) -> Option<u8> {
        Some(self.take::<1>()?[0])
    }
    fn u16(&mut self) -> Option<u16> {
        Some(u16::from_le_bytes(self.take()?))
    }
    fn u32(&mut self) -> Option<u32> {
        Some(u32::from_le_bytes(self.take()?))
    }
}
impl Profile {
    pub fn read(data: &[u8]) -> Option<Self> {
        let mut r = Reader(data);
        if r.u8()? != VERSION {
            return None;
        }
        let name = String::from_utf8(r.take::<24>()?.to_vec())
            .ok()?
            .trim_end_matches('\0')
            .to_owned();
        let credits = r.u32()?;
        let ore = r.u32()?;
        let gear = r.take::<9>()?;
        let owned = r.take()?;
        let mats = r.take::<6>()?;
        let theories = r.u32()?;
        let dest = r.u8()?;
        let scans = r.take()?;
        let job = Job {
            kind: r.u8()?,
            a: r.u8()?,
            b: r.u8()?,
            investment: r.u8()?,
            start: r.u32()?,
            end: r.u32()?,
        };
        let played = r.u32()?;
        let count = r.u8()?;
        if dest >= WORLDS
            || count > 32
            || job.kind > 3
            || job.b >= 6
            || job.a >= 24
            || (job.kind == 1 && job.a >= 6)
            || mats.iter().any(|&q| q > 5)
            || gear[..5].contains(&0)
        {
            return None;
        }
        for (i, &id) in gear.iter().enumerate() {
            if id > if i == 1 || i == 8 { count + 2 } else { 3 } {
                return None;
            }
        }
        let mut engines = Vec::new();
        for _ in 0..count {
            let e = Engine {
                serial: r.u32()?,
                theory: r.u8()?,
                material: r.u8()?,
                quality: r.u8()?,
                ability: r.u8()?,
                top: r.u16()?,
                low: r.u16()?,
                accel: r.u16()?,
                investment: r.u8()?,
            };
            if e.theory >= 24 || e.material >= 6 || e.ability >= 6 {
                return None;
            }
            r.u8()?;
            engines.push(e);
        }
        let mut sites = Vec::new();
        for _ in 0..r.u8()? {
            sites.push(r.take()?);
        }
        Some(Self {
            name,
            credits,
            ore,
            gear,
            owned,
            mats,
            theories,
            dest,
            scans,
            job,
            played,
            engines,
            sites,
        })
    }
}
impl Game {
    pub fn save(&self) -> Vec<u8> {
        let p = &self.p;
        let mut v = Vec::with_capacity(92 + p.engines.len() * 16 + p.sites.len() * 4);
        v.push(VERSION);
        v.extend(p.name.as_bytes());
        v.resize(25, 0);
        v.extend(p.credits.to_le_bytes());
        v.extend(p.ore.to_le_bytes());
        v.extend(p.gear);
        v.extend(p.owned);
        v.extend(p.mats);
        v.extend(p.theories.to_le_bytes());
        v.push(p.dest);
        v.extend(p.scans);
        let j = p.job;
        v.extend([j.kind, j.a, j.b, j.investment]);
        v.extend(j.start.to_le_bytes());
        v.extend(j.end.to_le_bytes());
        v.extend(p.played.to_le_bytes());
        v.push(p.engines.len() as u8);
        for e in &p.engines {
            v.extend(e.serial.to_le_bytes());
            v.extend([e.theory, e.material, e.quality, e.ability]);
            v.extend(e.top.to_le_bytes());
            v.extend(e.low.to_le_bytes());
            v.extend(e.accel.to_le_bytes());
            v.extend([e.investment, 0]);
        }
        v.push(p.sites.len() as u8);
        for &s in &p.sites {
            v.extend(s)
        }
        v
    }
    pub fn input(&mut self, data: &[u8], ms: u64) {
        if data.len() < 4 || data[1] != VERSION {
            return;
        }
        self.seq = u16::from_le_bytes([data[2], data[3]]);
        let b = &data[4..];
        match data[0] {
            2 if b.len() == 8 && self.active() => {
                self.keys = u16::from_le_bytes([b[0], b[1]]) & 15;
                for (i, val) in b[2..].chunks_exact(2).enumerate() {
                    self.axes[i] = i16::from_le_bytes([val[0], val[1]]) as f32 / 32767.;
                }
                self.last_input = ms;
            }
            3 if b.len() == 8 => {
                self.act(
                    b[0],
                    b[1],
                    b[2],
                    b[3],
                    u32::from_le_bytes(b[4..8].try_into().unwrap()),
                    ms,
                );
            }
            4 if !b.is_empty() && b.len() <= 24 => {
                if let Ok(n) = std::str::from_utf8(b) {
                    if !n.trim().is_empty() && !n.chars().any(char::is_control) {
                        self.p.name = n.trim().to_owned();
                        self.dirty = true;
                        self.announce(25);
                    }
                }
            }
            5 if b.len() == 1 && b[0] < SYSTEMS => self.system = Some(b[0]),
            _ => {}
        }
    }
    fn packet(&self, code: u8, cap: usize) -> Vec<u8> {
        let mut p = Vec::with_capacity(cap);
        p.extend([code, VERSION]);
        p.extend(self.seq.to_le_bytes());
        p
    }
    pub fn drain(&mut self, update: bool, ms: u64) -> Vec<Vec<u8>> {
        let mut frames = Vec::new();
        let stamp = ((ms / 1000) as u32).to_le_bytes();
        if self.dirty {
            let mut v = self.packet(0x82, 160);
            v.extend(self.save());
            for value in self.p.metrics() {
                v.extend(value.to_le_bytes());
            }
            frames.push(v);
            self.dirty = false;
        }
        if update {
            let mut v = self.packet(0x81, 72);
            let flags = self.auto as u16
                | (self.pause as u16) << 1
                | (self.in_pod as u16) << 2
                | (self.damaged as u16) << 3
                | (self.flare as u16) << 4
                | ((self.keys & 4 != 0) as u16) << 5;
            v.extend([self.mode, self.p.dest]);
            v.extend(flags.to_le_bytes());
            for value in [
                self.hp,
                self.stamina,
                self.speed,
                self.altitude,
                self.yaw,
                self.pitch,
                self.roll,
                self.east,
                self.north,
                self.heat,
                self.probe,
                self.g,
                self.cryo,
                self.world.radius,
                self.world.spin,
            ] {
                v.extend(value.to_le_bytes());
            }
            v.extend(stamp);
            frames.push(v);
        }
        if let Some(s) = self.system.take() {
            let mut v = self.packet(0x84, 177);
            v.push(s);
            v.extend(stamp);
            for i in 0..6 {
                let p = Planet::new(s * 6 + i, ms);
                v.extend(p.temp.to_le_bytes());
                v.extend([p.air, p.weather]);
                for f in [p.gravity, p.radius, p.distance, p.anomaly, p.motion, p.spin] {
                    v.extend(f.to_le_bytes());
                }
            }
            frames.push(v);
            let mut stars = self.packet(0x85, 89);
            stars.push(s / 4);
            stars.extend(stamp);
            for i in 0..4 {
                for val in crate::world::star(s / 4 * 4 + i, ms) {
                    stars.extend(val.to_le_bytes());
                }
            }
            frames.push(stars);
        }
        for i in 0..self.events.len() {
            let mut v = self.packet(0x83, 5);
            v.push(self.events[i]);
            frames.push(v);
        }
        self.events.clear();
        frames
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn packets_and_engine() {
        let mut g = Game::new(&[], 0);
        assert_eq!(g.save().len(), 92);
        let f = g.drain(true, 0);
        assert_eq!(
            f.iter().map(|p| p.len()).collect::<Vec<_>>(),
            vec![128, 72, 177, 89]
        );
        g.input(&[3, 1, 1, 0, 5, 3, 6, 1, 5, 0, 0, 0], 1000);
        g.step(0.05, 6000);
        assert_eq!(g.p.engines.len(), 1);
        g.act(4, 1, 3, 0, 0, 6000);
        assert!(g.p.metrics()[0] > 1280.);
        assert_eq!(Game::new(&g.save(), 7000).save(), g.save());
    }
    #[test]
    fn survey_descent_and_build() {
        let mut g = Game::new(&[], 0);
        g.act(1, 0, 0, 0, 0, 0);
        g.act(8, 0, 0, 0, 0, 10);
        assert!(!g.auto);
        g.act(7, 0, 0, 0, 0, 40);
        for i in 1..=60 {
            g.step(0.05, i * 50);
        }
        assert!(g.p.scanned());
        g.act(8, 0, 0, 0, 0, 3100);
        assert!(g.auto);
        for i in 61..=860 {
            g.step(0.05, i * 50);
        }
        assert_eq!(g.mode, 2);
        for _ in 0..2 {
            g.act(10, 1, 1, 254, 0, 50000);
        }
        assert_eq!(g.p.sites.len(), 1);
        let mut q = Game::new(&g.save(), 60000);
        assert_eq!(q.p.sites[0], [2, 1, 1, 254]);
        q.act(6, 0, 0, 0, 0, 61000);
        q.act(1, 0, 0, 0, 0, 61000);
        q.p.scans[0] |= 1;
        q.act(8, 0, 0, 0, 0, 61000);
        assert!(!q.auto);
    }
    #[test]
    fn survival_and_pause() {
        let mut g = Game::new(&[], 0);
        g.act(4, 5, 1, 0, 0, 0);
        g.act(1, 0, 0, 0, 0, 0);
        g.input(&[2, 1, 0, 0, 5, 0, 0, 0, 0, 0, 0, 0], 50);
        g.step(0.05, 50);
        assert!(g.hp < 100. && g.stamina < 100. && g.speed > 0.);
        g.stamina = 0.001;
        let old = g.hp;
        g.step(0.05, 100);
        assert!(g.stamina == 0. && g.hp < old);
        g.act(9, 0, 0, 0, 0, 110);
        g.cryo = 20.;
        let old = g.hp;
        g.step(0.05, 150);
        assert!(g.stamina > 0. && g.hp < old);
        g.act(3, 1, 0, 0, 0, 155);
        let frozen = g.cryo;
        g.step(0.05, 200);
        assert_eq!(g.cryo, frozen);
    }
    #[test]
    fn bad_input_and_capacity() {
        let mut g = Game::new(&[], 0);
        g.act(4, 5, 1, 0, 0, 0);
        g.act(4, 6, 1, 0, 0, 0);
        assert_eq!(g.p.gear[6], 0);
        g.act(4, 8, 1, 0, 0, 0);
        assert_eq!(g.p.gear[8], 0);
        for l in 0..40 {
            g.input(&vec![255; l], 0);
            g.input(&vec![3; l], 0);
        }
        assert_eq!(g.mode, 0);
    }
}
