import { Router } from "express";
import { z } from "zod";
import { db } from "../db/connection";
import { activeModel } from "../matching/engine";
import { extractFeatures } from "../matching/features";
import { listActiveRecords, getRecordsByIds } from "../services/records.service";
import { logAction } from "../services/audit.service";
import { asyncHandler } from "../middleware/asyncHandler";
import { AppError } from "../types";

export const mlRouter = Router();

// Zod schemas
const LabelSchema = z.object({
  recordId1: z.string(),
  recordId2: z.string(),
  label: z.union([z.literal(0), z.literal(1)]),
  actor: z.string().optional(),
});

const TrainSchema = z.object({
  actor: z.string().optional(),
});

// GET /api/ml/status
mlRouter.get(
  "/status",
  asyncHandler((req, res) => {
    const labeledCount = (db.prepare("SELECT COUNT(*) as count FROM labeled_pairs").get() as { count: number }).count;
    const hasTrainedWeights = (db.prepare("SELECT COUNT(*) as count FROM model_state WHERE key = 'classifier'").get() as { count: number }).count > 0;

    res.json({
      status: hasTrainedWeights ? "trained" : "default",
      labeledPairsCount: labeledCount,
      weights: activeModel.weights,
      bias: activeModel.bias,
    });
  })
);

// GET /api/ml/uncertain-pairs
mlRouter.get(
  "/uncertain-pairs",
  asyncHandler((req, res) => {
    const active = listActiveRecords();
    const labeled = new Set<string>();
    
    const rows = db.prepare("SELECT record_id_1, record_id_2 FROM labeled_pairs").all() as { record_id_1: string; record_id_2: string }[];
    for (const r of rows) {
      labeled.add(`${r.record_id_1}-${r.record_id_2}`);
      labeled.add(`${r.record_id_2}-${r.record_id_1}`);
    }

    const pairs: { r1: any; r2: any; prob: number; dist: number }[] = [];
    
    // O(n^2) similarity check for active pairs to find uncertainty
    for (let i = 0; i < active.length; i++) {
      for (let j = i + 1; j < active.length; j++) {
        const r1 = active[i];
        const r2 = active[j];
        
        // Skip already labeled pairs
        if (labeled.has(`${r1.id}-${r2.id}`)) continue;

        const features = extractFeatures(r1, r2);
        const prob = activeModel.predict(features);
        const dist = Math.abs(prob - 0.5); // distance from the boundary (0.5 is maximum uncertainty)
        
        pairs.push({ r1, r2, prob, dist });
      }
    }

    // Sort by smallest distance to 0.5 (most uncertain first)
    pairs.sort((a, b) => a.dist - b.dist);

    res.json({
      pairs: pairs.slice(0, 5).map((p) => ({
        record1: p.r1,
        record2: p.r2,
        confidence: Math.round(p.prob * 100),
      })),
    });
  })
);

// POST /api/ml/label
mlRouter.post(
  "/label",
  asyncHandler((req, res) => {
    const body = LabelSchema.parse(req.body);
    const id1 = body.recordId1 < body.recordId2 ? body.recordId1 : body.recordId2;
    const id2 = body.recordId1 < body.recordId2 ? body.recordId2 : body.recordId1;

    // Verify records exist
    const records = getRecordsByIds([id1, id2]);
    if (records.length !== 2) {
      throw new AppError(404, "RECORDS_NOT_FOUND", "One or both records not found for labeling");
    }

    db.prepare(
      "INSERT OR REPLACE INTO labeled_pairs (record_id_1, record_id_2, label) VALUES (?, ?, ?)"
    ).run(id1, id2, body.label);

    const matchText = body.label === 1 ? "match" : "distinct";
    logAction(
      body.actor ?? "ml_trainer",
      `Labeled pair (${records[0].name || id1} & ${records[1].name || id2}) as ${matchText}`,
      "rule"
    );

    res.status(201).json({ success: true });
  })
);

// POST /api/ml/train
mlRouter.post(
  "/train",
  asyncHandler((req, res) => {
    const body = TrainSchema.parse(req.body);
    
    // Fetch all training data
    const rows = db.prepare("SELECT * FROM labeled_pairs").all() as { record_id_1: string; record_id_2: string; label: number }[];
    if (rows.length < 2) {
      throw new AppError(400, "INSUFFICIENT_TRAINING_DATA", "Requires at least 2 labeled pairs to train the classifier");
    }

    const X: number[][] = [];
    const y: number[] = [];

    for (const row of rows) {
      const records = getRecordsByIds([row.record_id_1, row.record_id_2]);
      if (records.length === 2) {
        const features = extractFeatures(records[0], records[1]);
        X.push(features);
        y.push(row.label);
      }
    }

    if (X.length < 2) {
      throw new AppError(400, "INSUFFICIENT_TRAINING_DATA", "Failed to retrieve records for labeled pairs");
    }

    // Train the model
    const result = activeModel.train(X, y);

    // Save weights to database
    const serialized = activeModel.serialize();
    db.prepare("INSERT OR REPLACE INTO model_state (key, value) VALUES ('classifier', ?)").run(serialized);

    logAction(
      body.actor ?? "ml_trainer",
      `Retrained ML record-linkage model on ${X.length} labeled pairs. Accuracy: ${Math.round(result.accuracy * 100)}%`,
      "rule"
    );

    res.json({
      success: true,
      accuracy: result.accuracy,
      weights: activeModel.weights,
      bias: activeModel.bias,
    });
  })
);
