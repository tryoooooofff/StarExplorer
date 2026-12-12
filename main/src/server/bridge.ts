import { spawn, type ChildProcess } from 'node:child_process';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { pilots } from '@/db/schema';

const scope = globalThis as typeof globalThis & { starwake?: ChildProcess };

/** Private pipes only. Browser clients never have a generic database write endpoint. */
export function startSimulation() {
  if (scope.starwake || process.env.STARWAKE_EXTERNAL === '1') return;
  // The default executable is explicitly traced in next.config.ts. An operator-supplied
  // override refers to an external installation, never to arbitrary application files.
  const child = spawn(
    /* turbopackIgnore: true */ process.env.STARWAKE_BIN || './server/bin/starwake',
    [],
    {
      env: { NODE_ENV: process.env.NODE_ENV, STARWAKE_BRIDGE: '1' },
      stdio: ['pipe', 'pipe', 'inherit'],
    },
  );
  scope.starwake = child;
  child.on('error', (err) =>
    console.warn('Native simulation unavailable; clients can use WASM:', err.message),
  );
  child.on('close', () => {
    if (scope.starwake === child) scope.starwake = undefined;
  });
  child.stdin.on('error', () => {
    /* parent shutting down */
  });
  process.once('exit', () => child.kill());

  const queues = new Map<string, Promise<void>>();
  async function store(seq: number, token: string, bytes: Buffer) {
    let result = Buffer.from([255]);
    try {
      if (bytes.length) {
        const data = { snapshot: bytes, updated: new Date() };
        await db
          .insert(pilots)
          .values({ token, ...data })
          .onConflictDoUpdate({ target: pilots.token, set: data });
      } else {
        const [item] = await db
          .select({ data: pilots.snapshot })
          .from(pilots)
          .where(eq(pilots.token, token))
          .limit(1);
        result = Buffer.from(item?.data || []);
      }
    } catch (e) {
      console.error(
        'Pilot storage operation failed:',
        e instanceof Error ? e.message.split('\n')[0] : 'database error',
      );
    }
    if (!bytes.length && child.stdin.writable) {
      const header = Buffer.alloc(6);
      header.writeUInt32LE(seq);
      header.writeUInt16LE(result.length, 4);
      child.stdin.write(Buffer.concat([header, result]));
    }
  }

  let pending: Buffer = Buffer.alloc(0);
  child.stdout.on('data', (chunk: Buffer) => {
    pending = Buffer.concat([pending, chunk]);
    while (pending.length >= 22) {
      const length = pending.readUInt16LE(20);
      if (pending.length < 22 + length) return;
      const id = pending.subarray(4, 20).toString('hex');
      const seq = pending.readUInt32LE();
      const data = Buffer.from(pending.subarray(22, 22 + length));
      pending = pending.subarray(22 + length);
      // Serialize only requests for the same pilot (e.g. rapid reload after a purchase).
      const next = (queues.get(id) || Promise.resolve()).then(() => store(seq, id, data));
      queues.set(id, next);
      void next.finally(() => {
        if (queues.get(id) === next) queues.delete(id);
      });
    }
  });
}
