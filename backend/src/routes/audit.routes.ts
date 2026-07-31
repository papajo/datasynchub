import { Router } from "express";
import { asyncHandler } from "../middleware/asyncHandler";
import { listAuditLog } from "../services/audit.service";

export const auditRouter = Router();

auditRouter.get(
  "/",
  asyncHandler((req, res) => {
    const limit = req.query.limit ? Number(req.query.limit) : 100;
    res.json({ entries: listAuditLog(limit) });
  })
);
