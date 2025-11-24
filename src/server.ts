// src/server.ts
import app from "./app";
import { AppDataSource } from "./config/data-source";
import { redis } from "./config/redis";

const PORT = process.env.PORT || 4000;

async function start() {
  try {
    await AppDataSource.initialize();
    console.log("DB connected");
    // check redis
    await redis.ping();
    console.log("Redis connected");

    app.listen(PORT, () => console.log(`Listening ${PORT}`));
  } catch (err) {
    console.error("Startup failed", err);
    process.exit(1);
  }
}

start();
