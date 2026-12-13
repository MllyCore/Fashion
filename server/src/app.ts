/* Express application: middleware order and route mounting. */

import express from "express";
import { config } from "./config.js";
import type { Db } from "./db.js";
import { csrf, errorHandler, requireAuth, sessionMiddleware } from "./http.js";
import { authRouter } from "./routes/auth.js";
import { designJobsRouter, plotterBridgeRouter, plotterJobsRouter } from "./routes/designJobs.js";
import { factoryRouter } from "./routes/factory.js";
import { intakeRouter } from "./routes/intake.js";
import { usersRouter } from "./routes/users.js";
import { FileStore } from "./storage.js";

export function createApp(db: Db) {
  const store = new FileStore(config.filesDir, config.filesQuotaMb * 1024 * 1024, config.maxFileMb * 1024 * 1024);
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", config.trustProxy);

  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  app.use(express.json({ limit: "32kb" }));
  app.use(sessionMiddleware(db));

  app.get("/api/health", (_req, res) => {
    db.prepare("SELECT 1").get();
    res.json({ status: "ok", time: Date.now() });
  });

  app.use("/api/auth", authRouter(db));
  // Machine-to-machine endpoints use an API key instead of a session.
  app.use("/api/v1/jobs", intakeRouter(db, store));
  app.use("/api/v1/plotter", plotterBridgeRouter(db, store));
  // Everything below requires a session, and state-changing requests also need a valid CSRF token.
  app.use("/api/users", requireAuth, csrf, usersRouter(db));
  app.use("/api/design-jobs", requireAuth, csrf, designJobsRouter(db, store));
  app.use("/api/plotter-jobs", requireAuth, csrf, plotterJobsRouter(db));
  app.use("/api", requireAuth, csrf, factoryRouter(db));

  app.use((_req, res) => {
    res.status(404).json({ error: "Topilmadi" });
  });
  app.use(errorHandler);
  return app;
}
