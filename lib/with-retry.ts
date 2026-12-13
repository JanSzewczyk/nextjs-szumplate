import { createLogger } from "~/lib/logger";
import type { ServiceError } from "~/lib/service-error";

const log = createLogger({ module: "retry" });

type RetryOptions = {
  /** Total attempts, first call included. */
  maxAttempts: number;
  baseDelayMs: number;
  maxDelayMs: number;
  jitter: boolean;
};

const DEFAULTS: RetryOptions = { baseDelayMs: 500, jitter: true, maxAttempts: 3, maxDelayMs: 10_000 };

/**
 * Re-runs a tuple-returning call while it fails with an error flagged isRetryable.
 * Wrap only reads and writes that carry an idempotency key generated outside `fn`.
 */
export async function withRetry<T, E extends ServiceError<string> = ServiceError>(
  fn: () => Promise<[E, null] | [null, T]>,
  context: { operation: string } & Record<string, unknown>,
  options: Partial<RetryOptions> = {}
): Promise<[E, null] | [null, T]> {
  const { maxAttempts, baseDelayMs, maxDelayMs, jitter } = { ...DEFAULTS, ...options };

  for (let attempt = 1; ; attempt++) {
    const result = await fn();
    const [error] = result;
    if (!error?.isRetryable || attempt >= maxAttempts) return result;

    const backoff = Math.min(baseDelayMs * 2 ** (attempt - 1), maxDelayMs);
    const wait = error.retryAfterMs !== undefined ? Math.min(error.retryAfterMs, maxDelayMs) : backoff;
    const delayMs = Math.round(jitter ? wait * (0.5 + Math.random() * 0.5) : wait);

    log.withMetadata({ ...context, attempt, delayMs, errorCode: error.code, maxAttempts }).warn("Retrying");
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
}
