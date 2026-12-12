//! Hierarchical, deterministic two-body ephemerides. AU and surface g are
//! distinct from the deliberately compressed approach/graphics scale.
use std::f64::consts::TAU;
pub const SYSTEMS: u8 = 16;
pub const WORLDS: u8 = SYSTEMS * 6;
#[derive(Clone, Copy)]
pub struct Planet {
    pub temp: i16,
    pub air: u8,
    pub weather: u8,
    pub gravity: f32,
    pub radius: f32,
    pub distance: f32,
    pub anomaly: f32,
    pub motion: f32,
    pub spin: f32,
}

pub fn hash(mut n: u32) -> u32 {
    n = (n ^ (n >> 16)).wrapping_mul(0x7feb352d);
    n = (n ^ (n >> 15)).wrapping_mul(0x846ca68b);
    n ^ (n >> 16)
}

/// Newton iteration for M=E-e*sin(E); return distance, true anomaly and dν/dt.
fn orbit(t: f64, a: f64, ecc: f64, mu: f64, phase: f64) -> [f32; 3] {
    let omega = (mu / a.powi(3)).sqrt();
    let m = (t * omega + phase) % TAU;
    let mut e = m;
    for _ in 0..4 {
        e -= (e - ecc * e.sin() - m) / (1. - ecc * e.cos());
    }
    let b = (1. - ecc * ecc).sqrt();
    let r = 1. - ecc * e.cos();
    [
        (a * r) as f32,
        (b * e.sin()).atan2(e.cos() - ecc) as f32,
        (omega * b / (r * r)) as f32,
    ]
}
fn mass(id: u8) -> f64 {
    if id == 0 {
        1.
    } else {
        0.72 + (hash(id as u32 + 79) % 151) as f64 * 0.01
    }
}

// Stellar motion about the host galaxy. Use one well separated orbital band per group.
pub fn star(id: u8, ms: u64) -> [f32; 5] {
    let t = ms as f64 / 1000.;
    let group = (id / 4) as f64;
    let [radius, angle, rate] = orbit(
        t,
        1.,
        0.06,
        0.000016 + group * 0.000003,
        (id % 4) as f64 * TAU / 4. + group,
    );
    let m = mass(id);
    [
        radius,
        angle,
        rate,
        ((t * 0.003 / m) % TAU) as f32,
        m as f32,
    ]
}
impl Planet {
    pub fn new(id: u8, ms: u64) -> Self {
        let system = id / 6;
        let index = (id % 6) as usize;
        let s = hash(id as u32 + 13);
        let garden = (1..=3).contains(&index) && s % 13 == 0;
        let (temp, air, weather, gravity) = if system == 0 {
            // Solar-system reference values; the weather and probe are game models.
            [
                (167, 0, 0, 0.38),
                (464, 2, 3, 0.90),
                (18, 1, 0, 1.),
                (-63, 2, 5, 0.38),
                (-110, 5, 3, 2.53),
                (-139, 5, 4, 1.07),
            ][index]
        } else if garden {
            (
                (s % 47) as i16 - 12,
                1,
                ((s >> 10) % 3) as u8,
                0.68 + (s % 57) as f32 / 100.,
            )
        } else {
            let c = [380, 137, 22, -48, -109, -184][index] + (s % 87) as i16 - 40;
            (
                c,
                [0, 2, 3, 4][(s % 4) as usize],
                if (-40..=63).contains(&c) {
                    3 + (s % 3) as u8
                } else {
                    (s % 6) as u8
                },
                0.35 + (s % 420) as f32 / 100.,
            )
        };
        let (a, ecc, rotation) = if system == 0 {
            [
                (0.3871, 0.2056, 1407.6),
                (0.7233, 0.0068, -5832.5),
                (1., 0.0167, 23.934),
                (1.5237, 0.0934, 24.62),
                (5.2026, 0.0484, 9.925),
                (9.5549, 0.0555, 10.66),
            ][index]
        } else {
            (
                0.44 + index as f64 * 0.757,
                (s % 106) as f64 * 0.001,
                10. + (s % 27) as f64,
            )
        };
        let time = ms as f64 / 1000.;
        let mu = (TAU / (365.256 * 86400.)).powi(2) * mass(system);
        let [distance, anomaly, motion] = orbit(
            time,
            a,
            ecc,
            mu * 40_000f64.powi(2),
            (s % 628) as f64 / 100.,
        );
        Self {
            temp,
            air,
            weather,
            gravity,
            distance,
            anomaly,
            motion,
            radius: if system == 0 {
                [7450., 9630., 10000., 8120., 13500., 12800.][index]
            } else {
                8700. + (s % 1000) as f32 * 3.
            },
            spin: ((time * TAU * 80. / (rotation * 3600.)) % TAU) as f32,
        }
    }
    pub fn safe(self) -> bool {
        self.air == 1 && self.weather < 3 && (-40..=63).contains(&self.temp) && self.gravity < 1.6
    }
    pub fn g(self, h: f32) -> f32 {
        self.gravity * (self.radius / (self.radius + h)).powi(2)
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn rare_habitable_planets() {
        let n = (0..WORLDS).filter(|&i| Planet::new(i, 1).safe()).count();
        assert!(Planet::new(2, 1).safe() && n == 5, "{n} habitable worlds");
    }
    #[test]
    fn kepler_and_inverse_square() {
        let earth = Planet::new(2, 43256);
        assert!((0.983..1.017).contains(&earth.distance));
        assert_eq!(earth.g(earth.radius), 0.25);
        assert!(Planet::new(0, 43256).motion > earth.motion);
        assert!(Planet::new(4, 43256).motion < earth.motion);
    }
}
