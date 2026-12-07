/** The little of the Workers runtime module used here (no extra type package needed). */
declare module 'cloudflare:workers' {
  import type { QuotaStorage } from './quota';
  export abstract class DurableObject<Env = unknown> {
    protected ctx: { storage: QuotaStorage };
    protected env: Env;
    constructor(ctx: { storage: QuotaStorage }, env: Env);
  }
}
