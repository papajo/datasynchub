import { Router } from "express";
import { z } from "zod";
import { exec } from "child_process";
import fs from "fs";
import path from "path";
import { db } from "../db/connection";
import { insertRecords } from "../services/records.service";
import { logAction } from "../services/audit.service";
import { asyncHandler } from "../middleware/asyncHandler";
import { AppError } from "../types";

export const ingestRouter = Router();

// Zod validation schemas
const CsvIngestSchema = z.object({
  records: z.array(
    z.object({
      name: z.string().nullable().optional(),
      email: z.string().nullable().optional(),
      phone: z.string().nullable().optional(),
      company: z.string().nullable().optional(),
      source: z.string().default("CSV Upload"),
    })
  ),
  actor: z.string().default("CSV Importer"),
});

const PythonIngestSchema = z.object({
  script: z.string(),
  actor: z.string().default("Python Script Executor"),
});

const SqlIngestSchema = z.object({
  query: z.string(),
  actor: z.string().default("SQL Console"),
});

// POST /api/ingest/csv
ingestRouter.post(
  "/csv",
  asyncHandler(async (req, res) => {
    const { records, actor } = CsvIngestSchema.parse(req.body);
    
    if (records.length === 0) {
      throw new AppError(400, "EMPTY_BATCH", "No records provided for CSV ingestion");
    }

    const normalized = records.map((r) => ({
      name: r.name || "—",
      email: r.email || "—",
      phone: r.phone || "—",
      company: r.company || "—",
      source: r.source || "CSV Upload",
    }));

    insertRecords(normalized);
    logAction(actor, `Uploaded ${normalized.length} records via CSV`, "ingest");
    res.status(201).json({ success: true, count: normalized.length });
  })
);

// POST /api/ingest/python
ingestRouter.post(
  "/python",
  asyncHandler(async (req, res) => {
    const { script, actor } = PythonIngestSchema.parse(req.body);

    // Create a temporary file inside the backend directory
    const tempFileName = `temp_ingest_${Date.now()}_${Math.round(Math.random() * 1000)}.py`;
    const tempFilePath = path.join(__dirname, "../..", tempFileName);

    // Write python code to file
    fs.writeFileSync(tempFilePath, script, "utf-8");

    try {
      const result = await new Promise<{ stdout: string; stderr: string }>((resolve, reject) => {
        exec(
          `python3 ${tempFilePath}`,
          { timeout: 5000 }, // 5s timeout
          (error, stdout, stderr) => {
            if (error) {
              reject(new AppError(400, "PYTHON_EXECUTION_ERROR", stderr || error.message));
            } else {
              resolve({ stdout, stderr });
            }
          }
        );
      });

      // Parse JSON from output
      const rawOutput = result.stdout.trim();
      let records: any[] = [];
      try {
        records = JSON.parse(rawOutput);
      } catch (err) {
        throw new AppError(
          400,
          "PYTHON_PARSE_ERROR",
          `Python script executed successfully, but did not print valid JSON on stdout. Output: ${rawOutput}`
        );
      }

      if (!Array.isArray(records)) {
        throw new AppError(
          400,
          "INVALID_PYTHON_OUTPUT",
          "Python script output must be a JSON array of objects"
        );
      }

      const normalized = records.map((r: any) => ({
        name: r.name || "—",
        email: r.email || "—",
        phone: r.phone || "—",
        company: r.company || "—",
        source: r.source || "Python Script Ingest",
      }));

      if (normalized.length > 0) {
        insertRecords(normalized);
      }

      logAction(actor, `Executed Python Ingestion script. Imported ${normalized.length} records.`, "ingest");

      res.json({
        success: true,
        count: normalized.length,
        logs: result.stdout,
        records: normalized.slice(0, 5), // return first 5 records as preview
      });
    } finally {
      // Clean up the temp file
      if (fs.existsSync(tempFilePath)) {
        try {
          fs.unlinkSync(tempFilePath);
        } catch (err) {
          console.error("Failed to delete temp python script:", err);
        }
      }
    }
  })
);

// POST /api/ingest/sql
ingestRouter.post(
  "/sql",
  asyncHandler(async (req, res) => {
    const { query, actor } = SqlIngestSchema.parse(req.body);
    const trimmed = query.trim();

    // Restrict to SELECT, INSERT, UPDATE, DELETE to keep catalog database safe
    const lowerQuery = trimmed.toLowerCase();
    if (
      !lowerQuery.startsWith("select") &&
      !lowerQuery.startsWith("insert") &&
      !lowerQuery.startsWith("update") &&
      !lowerQuery.startsWith("delete")
    ) {
      throw new AppError(
        400,
        "UNSUPPORTED_SQL_STATEMENT",
        "Only SELECT, INSERT, UPDATE, and DELETE statements are supported."
      );
    }

    try {
      const stmt = db.prepare(trimmed);

      if (lowerQuery.startsWith("select")) {
        const rows = stmt.all();
        logAction(actor, `Executed SELECT query: "${trimmed.substring(0, 60)}..."`, "compliance");
        res.json({ success: true, type: "select", count: rows.length, rows });
      } else {
        const info = stmt.run();
        logAction(actor, `Executed SQL Write: "${trimmed.substring(0, 60)}..."`, "rule");
        res.json({
          success: true,
          type: "write",
          changes: info.changes,
          lastInsertRowid: info.lastInsertRowid,
        });
      }
    } catch (err: any) {
      throw new AppError(400, "SQL_ERROR", err.message);
    }
  })
);
