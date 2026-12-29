import { getLogger } from "@logtape/logtape";
import { NextResponse } from "next/server";
import { withRequestContext } from "~/lib/request-context";

const log = getLogger(["app", "api", "health"]);

export function GET() {
  return withRequestContext(() => {
    log.info("Health check endpoint called");

    try {
      const response = { status: "ok", timestamp: new Date().toISOString() };
      log.debug("Health check successful", { response });
      return NextResponse.json(response);
    } catch (error) {
      log.error("Health check failed", { error });
      return NextResponse.json({ status: "error" }, { status: 500 });
    }
  });
}
