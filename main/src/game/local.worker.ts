// Compiled from the same Rust files as Axum. The worker owns its entire WASM heap.
type Core = {
  memory: WebAssembly.Memory;
  init(n: number, now: number): void;
  buffer(): number;
  process(n: number, now: number, dt: number): number;
};
const worker = self as unknown as {
  onmessage: (e: MessageEvent<ArrayBuffer>) => void;
  postMessage: (b: ArrayBuffer, transfer: Transferable[]) => void;
};
const binary = fetch('/space/core.wasm')
  .then((res) => res.arrayBuffer())
  .then((data) => WebAssembly.instantiate(data, {}))
  .then((res) => res.instance.exports as unknown as Core);
let started = false;
function run(w: Core, inbox: Uint8Array, dt: number) {
  const at = w.buffer();
  new Uint8Array(w.memory.buffer, at, inbox.length).set(inbox);
  const size = w.process(inbox.length, Date.now(), dt);
  const view = new DataView(w.memory.buffer, at, size);
  for (let i = 0; i < size; ) {
    const length = view.getUint16(i, true);
    i += 2;
    const data = w.memory.buffer.slice(at + i, at + i + length);
    worker.postMessage(data, [data]);
    i += length;
  }
}
worker.onmessage = async ({ data }) => {
  const w = await binary;
  if (!started) {
    started = true;
    new Uint8Array(w.memory.buffer, w.buffer(), data.byteLength).set(new Uint8Array(data));
    w.init(data.byteLength, Date.now());
    let last = performance.now();
    const empty = new Uint8Array(0);
    run(w, empty, 0);
    setInterval(() => {
      const t = performance.now();
      run(w, empty, (t - last) / 1000);
      last = t;
    }, 50);
  } else run(w, new Uint8Array(data), 0);
};
export {};
