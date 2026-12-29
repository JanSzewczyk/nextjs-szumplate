export async function register() {
  // The file sink and AsyncLocalStorage need Node.js
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { configureLogging } = await import("~/lib/logging");
    configureLogging();
  }
}
