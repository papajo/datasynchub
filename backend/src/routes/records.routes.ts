import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../middleware/asyncHandler";
import { insertRecords, listAllRecords } from "../services/records.service";
import { logAction } from "../services/audit.service";

export const recordsRouter = Router();

const NewRecordSchema = z.object({
  source: z.string().min(1),
  name: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  company: z.string().optional(),
});
const IngestSchema = z.object({
  records: z.array(NewRecordSchema).min(1).max(500),
  actor: z.string().optional(),
});

recordsRouter.get(
  "/",
  asyncHandler((req, res) => {
    res.json({ records: listAllRecords() });
  })
);

recordsRouter.post(
  "/",
  asyncHandler((req, res) => {
    const body = IngestSchema.parse(req.body);
    const created = insertRecords(body.records);
    logAction(body.actor ?? "api", `Ingested ${created.length} record(s) from ${[...new Set(created.map((r) => r.source))].join(", ")}`, "ingest");
    res.status(201).json({ records: created });
  })
);
