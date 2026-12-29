import { configureSync, resetSync } from "@logtape/logtape";
import { createLogRecorder } from "@logtape/testing/recorder";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { proxy } from "~/proxy";

const recorder = createLogRecorder();

describe("proxy", () => {
  beforeEach(() => {
    recorder.clear();
    configureSync({
      loggers: [
        { category: "app", sinks: ["recorder"] },
        { category: ["logtape", "meta"], sinks: [] }
      ],
      sinks: { recorder: recorder.sink }
    });
  });

  afterEach(() => {
    resetSync();
  });

  test("logs the incoming request with its id, method, path and userAgent", () => {
    const request = new NextRequest("https://example.com/api/health?token=s3cr3t", {
      headers: { "user-agent": "vitest" },
      method: "GET"
    });

    const response = proxy(request);

    const logged = recorder.find({
      category: ["app", "proxy"],
      level: "info",
      message: "Incoming request",
      properties: {
        method: "GET",
        path: "/api/health",
        requestId: response.headers.get("X-Request-ID"),
        userAgent: "vitest"
      }
    });
    expect(logged).toBeDefined();
    expect(JSON.stringify(recorder.records)).not.toContain("s3cr3t");
  });

  test("forwards its own request id to the handlers, whatever the client sent", () => {
    const request = new NextRequest("https://example.com/", { headers: { "x-request-id": "from-client" } });

    const response = proxy(request);
    const requestId = response.headers.get("X-Request-ID");

    expect(requestId).toMatch(/^[0-9a-f-]{36}$/);
    // How NextResponse.next({ request: { headers } }) hands a header to the route handler
    expect(response.headers.get("x-middleware-request-x-request-id")).toBe(requestId);
  });
});
