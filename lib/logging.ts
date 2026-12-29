import { AsyncLocalStorage } from "node:async_hooks";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { getRotatingFileSink } from "@logtape/file";
import { configureSync, getConsoleSink, getJsonLinesFormatter, type LogRecord, type Sink } from "@logtape/logtape";
import { getPrettyFormatter } from "@logtape/pretty";
import { redactByField } from "@logtape/redaction";
import { serializeError } from "serialize-error";
import { env } from "~/data/env/server";

/**
 * Own list on purpose: the package defaults also match /key/, /auth/ and /email/, so they would drop
 * `idempotencyKey`, `authMethod` or a masked email, and they miss cookies.
 */
const SENSITIVE_FIELDS = [
  /pass(?:code|phrase|word)$/i,
  /secret$/i,
  /token$/i,
  /credentials?$/i,
  /(?:api|private|secret|access)[-_]?key$/i,
  /^(?:proxy-)?authorization$/i,
  /^(?:set-)?cookies?$/i,
  /^session(?:[-_]?id)?$/i
];

function serializeErrors(record: LogRecord): LogRecord {
  return {
    ...record,
    properties: Object.fromEntries(
      Object.entries(record.properties).map(([key, value]) => [
        key,
        value instanceof Error ? serializeError(value) : value
      ])
    )
  };
}

/**
 * Drops sensitive fields at any depth. Errors become plain objects first: `redactByField` copies an
 * `Error` without its stack. Only errors passed as a property (`{ error }`) are converted: one nested in
 * an object or array keeps its message but loses its stack.
 */
function redacted(sink: Sink): Sink {
  const redactingSink = redactByField(sink, SENSITIVE_FIELDS);
  return (record) => redactingSink(serializeErrors(record));
}

function getDevFileSink(): Sink {
  const directory = path.join(process.cwd(), "tmp");
  mkdirSync(directory, { recursive: true });
  return getRotatingFileSink(path.join(directory, "app.log"), {
    bufferSize: 0,
    formatter: getJsonLinesFormatter(),
    maxFiles: 3
  });
}

/**
 * The only place that configures LogTape; `instrumentation.ts` calls it once per server start.
 * Without it (unit tests, a build) loggers stay silent.
 *
 * Development: readable console plus `tmp/app.log`. Everywhere else: JSON lines on stdout/stderr.
 */
export function configureLogging() {
  const sinks: Record<string, Sink> =
    env.NODE_ENV === "development"
      ? {
          console: getConsoleSink({ formatter: getPrettyFormatter({ properties: true, timestamp: "time" }) }),
          file: redacted(getDevFileSink())
        }
      : { console: redacted(getConsoleSink({ formatter: getJsonLinesFormatter() })) };

  configureSync({
    contextLocalStorage: new AsyncLocalStorage<Record<string, unknown>>(),
    loggers: [
      // SKIP_ENV_VALIDATION returns the raw environment, without the schema default
      { category: "app", lowestLevel: env.LOG_LEVEL || "info", sinks: Object.keys(sinks) },
      { category: ["logtape", "meta"], lowestLevel: "warning", sinks: ["console"] }
    ],
    reset: true,
    sinks
  });
}
