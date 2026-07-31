import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../middleware/asyncHandler";
import { dismissCluster, getClusters, listGoldenRecords, mergeCluster } from "../services/clusters.service";

export const clustersRouter = Router();

clustersRouter.get(
  "/",
  asyncHandler((req, res) => {
    const threshold = req.query.threshold !== undefined ? Number(req.query.threshold) : 58;
    const clusters = getClusters(threshold);
    res.json({ threshold, clusters });
  })
);

const MergeSchema = z.object({
  recordIds: z.array(z.string()).min(2),
  fieldChoices: z.record(z.enum(["name", "email", "phone", "company"]), z.string()).optional(),
  actor: z.string().optional(),
});

clustersRouter.post(
  "/merge",
  asyncHandler((req, res) => {
    const body = MergeSchema.parse(req.body);
    const golden = mergeCluster(body);
    res.status(201).json({ goldenRecord: golden });
  })
);

const DismissSchema = z.object({
  recordIds: z.array(z.string()).min(2),
  actor: z.string().optional(),
});

clustersRouter.post(
  "/dismiss",
  asyncHandler((req, res) => {
    const body = DismissSchema.parse(req.body);
    dismissCluster(body.recordIds, body.actor);
    res.status(204).send();
  })
);

export const goldenRecordsRouter = Router();
goldenRecordsRouter.get(
  "/",
  asyncHandler((req, res) => {
    res.json({ goldenRecords: listGoldenRecords() });
  })
);
