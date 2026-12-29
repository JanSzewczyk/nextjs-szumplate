import { withContext } from "@logtape/logtape";
import { headers } from "next/headers";

/**
 * Runs a route handler or server action so that every log line written inside it, in any module,
 * carries the `requestId` that `proxy.ts` created.
 *
 * @example
 * export function GET() {
 *   return withRequestContext(async () => { ... });
 * }
 */
export async function withRequestContext<T>(callback: () => T): Promise<Awaited<T>> {
  const requestId = (await headers()).get("x-request-id") ?? undefined;
  return await withContext({ requestId }, callback);
}
