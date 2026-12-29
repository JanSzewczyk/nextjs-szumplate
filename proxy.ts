import { getLogger } from "@logtape/logtape";
import { type NextRequest, NextResponse } from "next/server";

const log = getLogger(["app", "proxy"]);

export function proxy(request: NextRequest) {
  const requestId = crypto.randomUUID();

  // The path without the query string, which may hold personal data or a token. There is no "completed" line:
  // the proxy returns before the route runs, so it knows neither the status nor the duration.
  log.info("Incoming request", {
    method: request.method,
    path: request.nextUrl.pathname,
    requestId,
    userAgent: request.headers.get("user-agent")
  });

  // Forward the request ID to the handlers; withRequestContext reads it there
  const headers = new Headers(request.headers);
  headers.set("X-Request-ID", requestId);
  const response = NextResponse.next({ request: { headers } });

  // Add request ID to response headers
  response.headers.set("X-Request-ID", requestId);

  return response;
}

// Configure which routes to run proxy on
export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)"
  ]
};
