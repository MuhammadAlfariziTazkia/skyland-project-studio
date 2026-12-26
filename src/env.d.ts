/// <reference types="astro/client" />

/**
 * The one piece of the Workers runtime this project imports (src/lib/quota-do.ts). A shim instead of
 * @cloudflare/workers-types, whose globals (Request, Response, caches) clash with the DOM types the islands use.
 */
declare module 'cloudflare:workers' {
  interface DurableObjectStorage {
    get<T>(key: string): Promise<T | undefined>;
    put<T>(key: string, value: T): Promise<void>;
    setAlarm(scheduledTime: number): Promise<void>;
    deleteAll(): Promise<void>;
  }
  interface DurableObjectState {
    storage: DurableObjectStorage;
  }
  export abstract class DurableObject<Env = unknown> {
    protected ctx: DurableObjectState;
    protected env: Env;
    constructor(ctx: DurableObjectState, env: Env);
  }
}
