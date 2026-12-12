//! One task per pilot. stdout/stdin are a private low-rate, length-delimited
//! storage transport to the parent (Node + Drizzle), never the public socket.
mod protocol;
mod sim;
mod world;

use axum::{
    extract::{
        ws::{Message, WebSocket, WebSocketUpgrade},
        State,
    },
    routing::get,
    Router,
};
use sim::Game;
use std::{
    collections::HashMap,
    time::{SystemTime, UNIX_EPOCH},
};
use tokio::{
    io::{AsyncReadExt, AsyncWriteExt},
    sync::{mpsc, oneshot},
    time::{self, Duration, Instant},
};

type Key = [u8; 16];
type Reply = oneshot::Sender<Vec<u8>>;
struct Request {
    key: Key,
    data: Vec<u8>,
    reply: Option<Reply>,
}
type Store = mpsc::Sender<Request>;
fn now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}

// Independent read/write pumps: never block a simulation tick on a SQL round-trip.
fn storage() -> Store {
    let (tx, mut ops) = mpsc::channel::<Request>(1024);
    tokio::spawn(async move {
        let mut pending = HashMap::<u32, Reply>::new();
        let mut seq = 0u32;
        let (out, mut inbound) = mpsc::channel(128);
        if std::env::var_os("STARWAKE_BRIDGE").is_some() {
            tokio::spawn(async move {
                let mut stdin = tokio::io::stdin();
                while let Ok(id) = stdin.read_u32_le().await {
                    let Ok(len) = stdin.read_u16_le().await else {
                        break;
                    };
                    let mut bytes = vec![0; len as usize];
                    if stdin.read_exact(&mut bytes).await.is_err()
                        || out.send((id, bytes)).await.is_err()
                    {
                        break;
                    }
                }
                // Our parent exited. Do not leave a listener around across restarts.
                std::process::exit(0);
            });
        } else {
            // Standalone cargo run without a DB bridge: volatile development sessions.
            let mut local = HashMap::new();
            while let Some(op) = ops.recv().await {
                if let Some(resp) = op.reply {
                    let _ = resp.send(local.entry(op.key).or_insert_with(Vec::new).clone());
                } else {
                    local.insert(op.key, op.data);
                }
            }
            return;
        }
        let mut stdout = tokio::io::stdout();
        loop {
            tokio::select! {
                Some(req) = ops.recv() => {
                    seq=seq.wrapping_add(1);
                    if let Some(reply)=req.reply {pending.insert(seq,reply);}
                    let mut buf=Vec::with_capacity(22+req.data.len());
                    buf.extend(seq.to_le_bytes()); buf.extend(req.key);
                    buf.extend((req.data.len() as u16).to_le_bytes());buf.extend(req.data);
                    if stdout.write_all(&buf).await.is_err() || stdout.flush().await.is_err(){break}
                },
                Some((id,bytes)) = inbound.recv() => if let Some(reply)=pending.remove(&id){let _=reply.send(bytes);},
                else=>break
            }
        }
    });
    tx
}

use std::sync::{Arc, Mutex};
use tokio::sync::Notify;

type PilotGate = Arc<tokio::sync::Mutex<()>>;
type Active = Arc<Mutex<HashMap<Key, (Arc<Notify>, PilotGate)>>>;
#[derive(Clone)]
struct Hub {
    store: Store,
    active: Active,
}

async fn session(mut socket: WebSocket, hub: Hub) {
    let Ok(Some(Ok(Message::Binary(first)))) =
        time::timeout(Duration::from_secs(5), socket.recv()).await
    else {
        return;
    };
    if first.len() != 20 || first[0..2] != [1, 1] {
        return;
    }
    let key: Key = first[4..].try_into().unwrap();
    // A reload can arrive before the old websocket closes. Signal the old writer,
    // then wait for its last save to enter the FIFO before loading the new pilot.
    let cancel = Arc::new(Notify::new());
    let gate = {
        let mut pilots = hub.active.lock().unwrap();
        let gate = pilots
            .get(&key)
            .map(|(old, gate)| {
                old.notify_one();
                gate.clone()
            })
            .unwrap_or_default();
        pilots.insert(key, (cancel.clone(), gate.clone()));
        gate
    };
    let _lease = gate.lock().await;
    run(socket, hub.store, key, &cancel).await;
    let mut pilots = hub.active.lock().unwrap();
    if pilots
        .get(&key)
        .is_some_and(|(n, _)| Arc::ptr_eq(n, &cancel))
    {
        pilots.remove(&key);
    }
}

async fn run(mut socket: WebSocket, store: Store, key: Key, cancel: &Notify) {
    let (tx, rx) = oneshot::channel();
    if store
        .send(Request {
            key,
            data: vec![],
            reply: Some(tx),
        })
        .await
        .is_err()
    {
        return;
    }
    let Ok(Ok(save)) = time::timeout(Duration::from_secs(4), rx).await else {
        return;
    };
    if save == [255] {
        return;
    } // never replace a save after a failed read
    let mut g = Game::new(&save, now());
    let mut interval = time::interval(Duration::from_millis(50));
    interval.set_missed_tick_behavior(time::MissedTickBehavior::Skip);
    let mut last = Instant::now();
    let mut pulse = 0u8;
    let mut budget = 40u8;
    'socket: loop {
        let frame = tokio::select! {
            _=cancel.notified()=>{
                let close=axum::extract::ws::CloseFrame{code:4001,reason:"session moved".into()};
                let _ = time::timeout(Duration::from_millis(200),socket.send(Message::Close(Some(close)))).await;
                break;
            },
            _=interval.tick()=>{
                let dt=last.elapsed().as_secs_f32().min(0.25);
                last=Instant::now();
                let was_flying=g.active();
                g.step(dt,now());
                pulse=(pulse+1)%40;
                budget=budget.saturating_add(3).min(40);
                was_flying || g.dirty || pulse==0
            },
            msg=socket.recv()=>match msg {
                Some(Ok(Message::Binary(raw))) if budget>0=>{
                    budget-=1;
                    g.input(&raw,now());
                    raw.first()!=Some(&2)
                },
                Some(Ok(Message::Ping(_)|Message::Pong(_)))=>continue,
                _=>break
            }
        };
        if g.dirty {
            let _ = store.try_send(Request {
                key,
                data: g.save(),
                reply: None,
            });
        }
        for bytes in g.drain(frame, now()) {
            if !matches!(
                time::timeout(
                    Duration::from_secs(3),
                    socket.send(Message::Binary(bytes.into()))
                )
                .await,
                Ok(Ok(()))
            ) {
                break 'socket;
            }
        }
    }
    let _ = store
        .send(Request {
            key,
            data: g.save(),
            reply: None,
        })
        .await;
}

#[tokio::main]
async fn main() {
    let listener = tokio::net::TcpListener::bind("127.0.0.1:47852")
        .await
        .expect("Starwake socket");
    let app = Router::new()
        .route(
            "/orbit",
            get(|s: State<Hub>, ws: WebSocketUpgrade| async move {
                ws.max_message_size(128)
                    .max_frame_size(128)
                    .on_upgrade(move |w| session(w, s.0))
            }),
        )
        .with_state(Hub {
            store: storage(),
            active: Default::default(),
        });
    axum::serve(listener, app).await.unwrap();
}
