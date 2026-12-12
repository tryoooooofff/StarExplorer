//! Same simulation core, packaged for a browser with no websocket transport.
mod protocol;
mod sim;
mod world;
use sim::Game;
use std::cell::RefCell;
thread_local! {
    static SIM:RefCell<Option<Game>> = const { RefCell::new(None) };
    static BUF:RefCell<[u8;4096]> = const { RefCell::new([0;4096]) };
}
#[no_mangle]
pub extern "C" fn buffer() -> *mut u8 {
    BUF.with(|b| b.as_ptr().cast::<u8>())
}
#[no_mangle]
pub extern "C" fn init(n: usize, ms: f64) {
    SIM.with(|s| {
        BUF.with(|b| *s.borrow_mut() = Some(Game::new(&b.borrow()[..n.min(2048)], ms as u64)))
    });
}
#[no_mangle]
pub extern "C" fn process(n: usize, ms: f64, dt: f32) -> usize {
    SIM.with(|s| {
        BUF.with(|b| {
            let mut buf = b.borrow_mut();
            let mut game = s.borrow_mut();
            let Some(g) = game.as_mut() else { return 0 };
            if n > 0 {
                g.input(&buf[..n.min(128)], ms as u64);
            }
            if dt > 0. {
                g.step(dt.min(0.25), ms as u64);
            }
            let mut pos = 0;
            for f in g.drain(n == 0 || buf[0] != 2, ms as u64) {
                if pos + 2 + f.len() > buf.len() {
                    break;
                }
                buf[pos..pos + 2].copy_from_slice(&(f.len() as u16).to_le_bytes());
                pos += 2;
                buf[pos..pos + f.len()].copy_from_slice(&f);
                pos += f.len();
            }
            pos
        })
    })
}
