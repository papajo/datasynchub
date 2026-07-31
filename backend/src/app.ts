import cors from "cors";
import express from "express";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import { recordsRouter } from "./routes/records.routes";
import { clustersRouter, goldenRecordsRouter } from "./routes/clusters.routes";
import { auditRouter } from "./routes/audit.routes";
import { mlRouter } from "./routes/ml.routes";
import { ingestRouter } from "./routes/ingest.routes";

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get("/api/health", (req, res) => res.json({ status: "ok" }));
  app.use("/api/records", recordsRouter);
  app.use("/api/clusters", clustersRouter);
  app.use("/api/golden-records", goldenRecordsRouter);
  app.use("/api/audit", auditRouter);
  app.use("/api/ml", mlRouter);
  app.use("/api/ingest", ingestRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
