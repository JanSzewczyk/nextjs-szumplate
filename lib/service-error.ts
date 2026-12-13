/** Codes every layer understands. A code only one layer needs goes in that layer's subclass instead. */
export const ServiceErrorCode = {
  ALREADY_EXISTS: "already-exists",
  DATA_CORRUPTION: "data-corruption",
  EXTERNAL_API: "external-api",
  INTERNAL: "internal",
  NOT_FOUND: "not-found",
  PERMISSION_DENIED: "permission-denied",
  RATE_LIMITED: "rate-limited",
  TIMEOUT: "timeout",
  UNAVAILABLE: "unavailable",
  VALIDATION: "validation"
} as const;
export type ServiceErrorCode = (typeof ServiceErrorCode)[keyof typeof ServiceErrorCode];

type ServiceErrorOptions = {
  /** The raw error this one wraps; log it with log.withError(raw), never return it to the client. */
  cause?: unknown;
  /** Wait requested by the upstream (Retry-After), in milliseconds. */
  retryAfterMs?: number;
};

/**
 * The template every error type starts from. A layer that needs more (an API client, a payment adapter)
 * subclasses it, adding its own codes through `Extra` and its own factories; `code`, `isRetryable`,
 * `retryAfterMs`, `cause` and the kind flags stay as they are, because callers and `withRetry` rely on them.
 */
export class ServiceError<Extra extends string = never> extends Error {
  readonly isNotFound: boolean;
  readonly isAlreadyExists: boolean;
  readonly isPermissionDenied: boolean;
  readonly retryAfterMs?: number;

  constructor(
    readonly code: ServiceErrorCode | NoInfer<Extra>,
    message: string,
    readonly isRetryable = false,
    options: ServiceErrorOptions = {}
  ) {
    super(message, { cause: options.cause });
    this.name = new.target.name;
    this.isNotFound = code === ServiceErrorCode.NOT_FOUND;
    this.isAlreadyExists = code === ServiceErrorCode.ALREADY_EXISTS;
    this.isPermissionDenied = code === ServiceErrorCode.PERMISSION_DENIED;
    this.retryAfterMs = options.retryAfterMs;
  }

  /** `message` reaches the user as is: write it for them. */
  static validation(message: string) {
    return new ServiceError(ServiceErrorCode.VALIDATION, message);
  }
  static notFound(resource: string) {
    return new ServiceError(ServiceErrorCode.NOT_FOUND, `${resource} not found`);
  }
  static alreadyExists(resource: string) {
    return new ServiceError(ServiceErrorCode.ALREADY_EXISTS, `${resource} already exists`);
  }
  static permissionDenied(resource?: string) {
    return new ServiceError(ServiceErrorCode.PERMISSION_DENIED, resource ? `No access to ${resource}` : "No access");
  }
  static dataCorruption(resource: string) {
    return new ServiceError(ServiceErrorCode.DATA_CORRUPTION, `${resource} data is invalid`);
  }
  static internal(resource: string, cause?: unknown) {
    return new ServiceError(ServiceErrorCode.INTERNAL, `${resource} operation failed`, false, { cause });
  }
}

/*
 * Extending the template, in the file of the layer that needs it:
 *
 * export const PaymentErrorCode = { CARD_DECLINED: "card-declined" } as const;
 * export type PaymentErrorCode = (typeof PaymentErrorCode)[keyof typeof PaymentErrorCode];
 *
 * export class PaymentError extends ServiceError<PaymentErrorCode> {
 *   static cardDeclined() {
 *     return new PaymentError(PaymentErrorCode.CARD_DECLINED, "Your card was declined");
 *   }
 * }
 *
 * export async function charge(input: ChargeInput): Promise<[PaymentError | ServiceError, null] | [null, Charge]> { … }
 */

/**
 * Maps a raw error from one source onto a ServiceError code. Call it in the catch of the function that
 * made the call. Fill the two marked checks with the codes and statuses of the source you wrap.
 */
export function categorizeServiceError(error: unknown, resource: string): ServiceError {
  // A subclass error passes through unchanged; its extra code stays readable at runtime
  if (error instanceof ServiceError) return error as ServiceError;

  const cause = { cause: error };

  // Deadline from AbortSignal.timeout(): retryable
  if (error instanceof DOMException && error.name === "TimeoutError") {
    return new ServiceError(ServiceErrorCode.TIMEOUT, `${resource} request timed out`, true, cause);
  }
  // The caller's own signal aborted the call: a cancellation, never retried
  if (error instanceof DOMException && error.name === "AbortError") {
    return new ServiceError(ServiceErrorCode.INTERNAL, `${resource} request was cancelled`, false, cause);
  }

  // 1. Sources that expose a string `code` (a database driver, Node system errors): map the source's own codes
  if (error && typeof error === "object" && "code" in error) {
    const { code } = error as { code: unknown };
    if (code === "ECONNREFUSED")
      return new ServiceError(ServiceErrorCode.UNAVAILABLE, `${resource} service unavailable`, true, cause);
    if (code === "ETIMEDOUT")
      return new ServiceError(ServiceErrorCode.TIMEOUT, `${resource} request timed out`, true, cause);
    // e.g. the driver's unique-violation code → ServiceError.alreadyExists(resource)
  }

  // 2. Sources that expose an HTTP `status` (fetch or REST client errors)
  if (error && typeof error === "object" && "status" in error) {
    const { status } = error as { status: number };
    if (status === 400 || status === 422) return ServiceError.validation(`${resource} request is invalid`);
    if (status === 404) return ServiceError.notFound(resource);
    if (status === 409) return ServiceError.alreadyExists(resource);
    if (status === 401 || status === 403) return ServiceError.permissionDenied(resource);
    if (status === 429) {
      // Retry-After in seconds, as a fetch Response carries it; a date or a missing header leaves it unset
      const seconds = error instanceof Response ? Number(error.headers.get("retry-after")) : Number.NaN;
      const retryAfterMs = Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : undefined;
      return new ServiceError(ServiceErrorCode.RATE_LIMITED, "Too many requests", true, { cause: error, retryAfterMs });
    }
    if (status === 502 || status === 503) {
      return new ServiceError(ServiceErrorCode.UNAVAILABLE, `${resource} service unavailable`, true, cause);
    }
    if (status === 504) return new ServiceError(ServiceErrorCode.TIMEOUT, `${resource} request timed out`, true, cause);
    if (status >= 500) return new ServiceError(ServiceErrorCode.EXTERNAL_API, `${resource} service error`, true, cause);
  }

  // 3. Anything else
  return ServiceError.internal(resource, error);
}
