/** Stand-in for 'cloudflare:workers' in the tests (Vitest runs on Node, not in the Workers runtime). */
import type { QuotaStorage } from './quota';

export abstract class DurableObject<Env = unknown> {
  constructor(
    protected ctx: { storage: QuotaStorage },
    protected env: Env,
  ) {}
}
