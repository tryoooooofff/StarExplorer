// Node 22+: integration checks against a running Next + Rust + PostgreSQL stack.
const assert = require('node:assert/strict');
const url = process.env.ORBIT || 'ws://127.0.0.1:3000/orbit';
const token = crypto.getRandomValues(new Uint8Array(16));
function open() {
  const ws = new WebSocket(url);
  ws.binaryType = 'arraybuffer';
  const frames = [];
  ws.onopen = () => ws.send(new Uint8Array([1, 1, 0, 0, ...token]));
  ws.onmessage = ({ data }) => frames.push(new Uint8Array(data));
  const expect = async (code, len) => {
    const start = Date.now();
    for (;;) {
      const i = frames.findIndex((f) => f[0] === code);
      if (i >= 0) {
        const frame = frames.splice(i, 1)[0];
        assert.equal(frame[1], 1);
        assert.equal(frame.length, len);
        return frame;
      }
      assert(Date.now() - start < 5500, `Missing frame ${code}`);
      await new Promise((r) => setTimeout(r, 20));
    }
  };
  return { ws, expect };
}
(async () => {
  const a = open();
  const profile = await a.expect(130, 128);
  assert.equal(profile[37], 1);
  await a.expect(129, 72);
  await a.expect(132, 177);
  await a.expect(133, 89);
  a.ws.send(Uint8Array.from([3, 1, 1, 0, 4, 0, 2, 0, 0, 0, 0, 0]));
  assert.equal((await a.expect(130, 128))[37], 2);
  const transferred = new Promise((resolve) => {
    a.ws.onclose = (e) => resolve(e.code);
  });
  const b = open();
  const restored = await b.expect(130, 128);
  assert.equal(restored[37], 2);
  assert.equal(
    await Promise.race([transferred, new Promise((resolve) => setTimeout(() => resolve(0), 2000))]),
    4001,
  );
  b.ws.close();
  console.log('Binary sizes, frame upgrade, one-owner lease and database restoration passed.');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
