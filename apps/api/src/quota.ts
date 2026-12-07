/**
 * Daily quota: a few sheets per visitor and a ceiling for the whole site, so the OpenAI bill stays small.
 * Counts live in one Durable Object (a tiny server-side store), reset every day (UTC).
 */

/** The part of the Durable Object storage this needs (so tests can use a Map). */
export interface QuotaStorage {
  get<T>(key: string): Promise<T | undefined>;
  put(key: string, value: unknown): Promise<void>;
  deleteAll(): Promise<void>;
}

export interface QuotaLimits { perVisitor: number; total: number }

/** `remaining`: sheets this visitor can still make today, after this one (the smaller of the two limits). */
export type QuotaAnswer = { ok: true; remaining: number } | { ok: false; reason: 'visitor' | 'total' };

export class QuotaCounter {
  constructor(private storage: QuotaStorage) {}

  /** Takes one generation from today's quota, if any is left. `visitor` is a hash, never the address itself. */
  async take(day: string, visitor: string, limits: QuotaLimits): Promise<QuotaAnswer> {
    if ((await this.storage.get<string>('day')) !== day) {
      await this.storage.deleteAll(); // a new day: forget yesterday's visitors
      await this.storage.put('day', day);
    }
    const total = (await this.storage.get<number>('total')) ?? 0;
    if (total >= limits.total) return { ok: false, reason: 'total' };
    const mine = (await this.storage.get<number>(`v:${visitor}`)) ?? 0;
    if (mine >= limits.perVisitor) return { ok: false, reason: 'visitor' };
    await this.storage.put('total', total + 1);
    await this.storage.put(`v:${visitor}`, mine + 1);
    return { ok: true, remaining: Math.max(0, Math.min(limits.perVisitor - mine - 1, limits.total - total - 1)) };
  }

  /** Gives a generation back when OpenAI failed: the visitor did not get anything. */
  async giveBack(day: string, visitor: string): Promise<void> {
    if ((await this.storage.get<string>('day')) !== day) return;
    const total = (await this.storage.get<number>('total')) ?? 0;
    const mine = (await this.storage.get<number>(`v:${visitor}`)) ?? 0;
    if (total > 0) await this.storage.put('total', total - 1);
    if (mine > 0) await this.storage.put(`v:${visitor}`, mine - 1);
  }
}

/** Today in UTC, "2026-12-07". */
export const today = (now = new Date()): string => now.toISOString().slice(0, 10);

/** A visitor id that cannot be turned back into the address: SHA-256 of day + address. */
export async function visitorId(day: string, address: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${day}|${address}`));
  return [...new Uint8Array(bytes)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}
