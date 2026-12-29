import { getLogger, resetSync, withContext } from "@logtape/logtape";
import { configureLogging } from "~/lib/logging";

const log = getLogger(["app", "budgets", "db"]);

type LoggedError = { message: string; stack: string; cause: LoggedError };
type LogLine = { properties: Record<string, unknown> & { error: LoggedError } };

function parseLine(line: unknown) {
  return JSON.parse(line as string) as LogLine;
}

function captureLine(write: () => void, method: "info" | "warn" | "error" = "info") {
  const spy = vi.spyOn(console, method).mockImplementation(() => {});
  write();
  expect(spy).toHaveBeenCalledTimes(1);
  return parseLine(spy.mock.calls[0]?.[0]);
}

describe("configureLogging", () => {
  beforeEach(() => {
    configureLogging();
  });

  afterEach(() => {
    resetSync();
    vi.restoreAllMocks();
  });

  test("writes one JSON line with the category, level and properties", () => {
    const line = captureLine(() => log.info("Budget created", { budgetId: "b1" }));

    expect(line).toMatchObject({
      level: "INFO",
      logger: "app.budgets.db",
      message: "Budget created",
      properties: { budgetId: "b1" }
    });
  });

  test("keeps the stack and the cause of a logged error", () => {
    const error = new Error("Save failed", { cause: new Error("Connection refused") });

    const line = captureLine(() => log.error("Save budget failed", { error }), "error");

    expect(line.properties.error.stack).toContain("logging.test.ts");
    expect(line.properties.error.cause.message).toBe("Connection refused");
    expect(line.properties.error.cause.stack).toContain("logging.test.ts");
  });

  test("drops sensitive fields at any depth, also inside an error", () => {
    const error = Object.assign(new Error("Request failed"), {
      config: { headers: { authorization: "Bearer s3cr3t" } }
    });

    const line = captureLine(
      () =>
        log.error("Call failed", {
          accessToken: "s3cr3t",
          error,
          request: { body: { user: { password: "s3cr3t" } }, headers: { cookie: "session=s3cr3t" } }
        }),
      "error"
    );

    expect(JSON.stringify(line)).not.toContain("s3cr3t");
  });

  test("keeps fields whose name only resembles a secret", () => {
    const properties = { authMethod: "oauth", email: "j***@example.com", idempotencyKey: "k1", tokenCount: 12 };

    const line = captureLine(() => log.info("Request sent", properties));

    expect(line.properties).toEqual(properties);
  });

  test("adds the request context to loggers of other modules, across await", async () => {
    const spy = vi.spyOn(console, "info").mockImplementation(() => {});

    await withContext({ requestId: "r1" }, async () => {
      await Promise.resolve();
      log.info("Budget loaded");
    });

    expect(parseLine(spy.mock.calls[0]?.[0]).properties).toEqual({ requestId: "r1" });
  });

  test("does not write records below the configured level", () => {
    const spy = vi.spyOn(console, "debug").mockImplementation(() => {});

    log.debug("Budget loaded");

    expect(spy).not.toHaveBeenCalled();
  });
});
