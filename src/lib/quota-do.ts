import { DurableObject } from 'cloudflare:workers';

/**
 * One counter per key (a consultation, a device, a hashed IP, a day's AI spend). A Durable Object runs one
 * request at a time, so a check-and-increment cannot race the way the per-isolate Map in guard.ts does.
 * SQLite-backed, which the Workers Free plan allows. Only src/worker.ts imports this file: `cloudflare:workers`
 * does not exist in `astro dev` or vitest, where src/lib/quota.ts uses its in-memory store instead.
 */
export class QuotaCounter extends DurableObject {
  /** Adds `amount` unless that would pass `limit`; the window starts with the first hit and is never extended. */
  async hit(limit: number, windowMs: number, amount = 1): Promise<{ ok: boolean; count: number; reset: number }> {
    const now = Date.now();
    let b = await this.ctx.storage.get<{ count: number; reset: number }>('b');
    if (!b || b.reset <= now) {
      b = { count: 0, reset: now + windowMs };
      // Nothing outlives its window: the alarm wipes the object once it is over.
      await this.ctx.storage.setAlarm(b.reset + 1000);
    }
    if (b.count + amount > limit) return { ok: false, count: b.count, reset: b.reset };
    b.count += amount;
    await this.ctx.storage.put('b', b);
    return { ok: true, count: b.count, reset: b.reset };
  }

  async peek(): Promise<{ count: number; reset: number }> {
    const b = await this.ctx.storage.get<{ count: number; reset: number }>('b');
    return b && b.reset > Date.now() ? b : { count: 0, reset: 0 };
  }

  async alarm() {
    await this.ctx.storage.deleteAll();
  }
}
