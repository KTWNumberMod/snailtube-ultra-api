import "dotenv/config";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import Database from "better-sqlite3";
import { createApp } from "./app.js";
import { initializeDatabase } from "./database.js";

const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535");
}

const databasePath = resolve(process.env.DATABASE_PATH ?? "./data/snailtube.sqlite");
mkdirSync(dirname(databasePath), { recursive: true });

const db = new Database(databasePath);
initializeDatabase(db);

const server = createApp(db).listen(port, () => {
  console.log(`SnailTube Ultra API listening on port ${port}`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
