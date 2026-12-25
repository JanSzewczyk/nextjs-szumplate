import { ServiceError, ServiceErrorCode } from "~/lib/service-error";
import { withRetry } from "~/lib/with-retry";

const unavailable = new ServiceError(ServiceErrorCode.UNAVAILABLE, "Service unavailable", true);

describe("withRetry", () => {
  test("repeats a retryable failure until it succeeds", async () => {
    const operation = vi
      .fn<() => Promise<[ServiceError, null] | [null, string]>>()
      .mockResolvedValueOnce([unavailable, null])
      .mockResolvedValueOnce([null, "done"]);

    const result = await withRetry(operation, { operation: "test" }, { baseDelayMs: 0 });

    expect(result).toEqual([null, "done"]);
    expect(operation).toHaveBeenCalledTimes(2);
  });

  test("returns a non-retryable failure at once", async () => {
    const notFound = ServiceError.notFound("Order");
    const operation = vi.fn<() => Promise<[ServiceError, null] | [null, string]>>().mockResolvedValue([notFound, null]);

    const result = await withRetry(operation, { operation: "test" }, { baseDelayMs: 0 });

    expect(result).toEqual([notFound, null]);
    expect(operation).toHaveBeenCalledTimes(1);
  });
});
