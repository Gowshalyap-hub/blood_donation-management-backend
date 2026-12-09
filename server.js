import http from "node:http";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import app from "./app.js";
import { connectDatabase, disconnectDatabase } from "./config/db.js";
import { validateServerConfig } from "./config/env.js";

let server;
let shuttingDown = false;

export async function startServer() {
  const { port, mongoUri } = validateServerConfig();
  await connectDatabase(mongoUri);
  server = http.createServer(app);
  await new Promise((resolveListen, rejectListen) => {
    server.once("error", rejectListen);
    server.listen(port, "0.0.0.0", () => {
      server.removeListener("error", rejectListen);
      console.info(`LifeLink API listening on port ${port}.`);
      resolveListen();
    });
  });
  return server;
}

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.info(`${signal} received. Shutting down LifeLink API.`);
  if (server?.listening) {
    await new Promise(resolveClose => server.close(resolveClose));
  }
  await disconnectDatabase();
  process.exit(0);
}

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));

const isMainModule = process.argv[1] && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1]);
if (isMainModule) {
  startServer().catch(async error => {
    console.error(`LifeLink API startup failed: ${error.message}`);
    if (server?.listening) await new Promise(resolveClose => server.close(resolveClose));
    try {
      await disconnectDatabase();
    } catch (disconnectError) {
      console.error(`MongoDB cleanup after startup failure failed (${disconnectError.name}).`);
    }
    process.exitCode = 1;
  });
}
