import { categorizeServiceError, ServiceError, ServiceErrorCode } from "~/lib/service-error";

describe("ServiceError", () => {
  test("flags a not-found error and keeps it non-retryable", () => {
    const error = ServiceError.notFound("Order");

    expect(error.code).toBe(ServiceErrorCode.NOT_FOUND);
    expect(error.isNotFound).toBe(true);
    expect(error.isRetryable).toBe(false);
  });
});

describe("categorizeServiceError", () => {
  test("marks a timeout as retryable", () => {
    const error = categorizeServiceError(new DOMException("late", "TimeoutError"), "Order");

    expect(error.code).toBe(ServiceErrorCode.TIMEOUT);
    expect(error.isRetryable).toBe(true);
  });

  test("maps an HTTP 404 to not-found", () => {
    const error = categorizeServiceError({ status: 404 }, "Order");

    expect(error.code).toBe(ServiceErrorCode.NOT_FOUND);
  });

  test("hides an unknown failure behind an internal error that keeps the cause", () => {
    const raw = new Error("connection string leaked");

    const error = categorizeServiceError(raw, "Order");

    expect(error.code).toBe(ServiceErrorCode.INTERNAL);
    expect(error.message).toBe("Order operation failed");
    expect(error.cause).toBe(raw);
  });
});
