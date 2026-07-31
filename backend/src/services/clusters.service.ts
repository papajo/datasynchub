import { nanoid } from "nanoid";
import { db } from "../db/connection";
import { clusterKey, computeClusters } from "../matching/engine";
import { assertRecordsActive, getRecordsByIds, listActiveRecords, markRecordsMerged } from "./records.service";
import { logAction } from "./audit.service";
import { AppError, type DuplicateCluster, type GoldenRecord, type MergeFieldKey, type RawRecord } from "../types";

const MERGE_FIELDS: MergeFieldKey[] = ["name", "email", "phone", "company"];

function isEmptyField(v: string | null | undefined): boolean {
  return !v || v.trim() === "" || v.trim() === "—";
}

/** Same default the frontend uses: first record with a non-empty value wins
 *  unless the caller explicitly overrides it via fieldChoices. */
function defaultFieldIdx(records: RawRecord[], field: MergeFieldKey): number {
  const idx = records.findIndex((r) => !isEmptyField(r[field]));
  return idx === -1 ? 0 : idx;
}

function dismissedKeys(): Set<string> {
  const rows = db.prepare("SELECT cluster_key FROM dismissed_clusters").all() as { cluster_key: string }[];
  return new Set(rows.map((r) => r.cluster_key));
}

export function getClusters(threshold: number): DuplicateCluster[] {
  if (!Number.isFinite(threshold) || threshold < 0 || threshold > 100) {
    throw new AppError(400, "INVALID_THRESHOLD", "threshold must be a number between 0 and 100");
  }
  const active = listActiveRecords();
  const dismissed = dismissedKeys();
  return computeClusters(active, threshold).filter((c) => !dismissed.has(clusterKey(c.records)));
}

export interface MergeInput {
  recordIds: string[];
  fieldChoices?: Partial<Record<MergeFieldKey, string>>; // field -> record id whose value to keep
  actor?: string;
}

export function mergeCluster(input: MergeInput): GoldenRecord {
  if (!input.recordIds || input.recordIds.length < 2) {
    throw new AppError(400, "INVALID_MERGE", "A merge requires at least two recordIds");
  }
  const records = getRecordsByIds(input.recordIds);
  assertRecordsActive(records, input.recordIds);

  const golden: Record<MergeFieldKey, string | null> = { name: null, email: null, phone: null, company: null };
  for (const field of MERGE_FIELDS) {
    const chosenId = input.fieldChoices?.[field];
    const chosenRecord = chosenId
      ? records.find((r) => r.id === chosenId)
      : records[defaultFieldIdx(records, field)];
    if (chosenId && !chosenRecord) {
      throw new AppError(400, "INVALID_FIELD_CHOICE", `fieldChoices.${field} (${chosenId}) is not one of the merged records`);
    }
    golden[field] = chosenRecord?.[field] ?? null;
  }

  const id = nanoid(10);
  const confidence = Math.max(...computeClusters(records, 0).map((c) => c.confidence), 0) || 100;
  db.prepare(
    `INSERT INTO golden_records (id, name, email, phone, company, source_record_ids, confidence)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(id, golden.name, golden.email, golden.phone, golden.company, JSON.stringify(input.recordIds), confidence);

  markRecordsMerged(input.recordIds, id);

  const actor = input.actor ?? "api";
  const sources = records.map((r) => r.source).join(", ");
  logAction(actor, `Merged ${records.length} records (${sources}) into golden record — ${golden.name ?? id}`, "merge");

  return {
    id,
    name: golden.name,
    email: golden.email,
    phone: golden.phone,
    company: golden.company,
    sourceRecordIds: input.recordIds,
    confidence,
    createdAt: new Date().toISOString(),
  };
}

export function dismissCluster(recordIds: string[], actor = "api"): void {
  if (!recordIds || recordIds.length < 2) {
    throw new AppError(400, "INVALID_DISMISS", "Dismissing a cluster requires at least two recordIds");
  }
  const records = getRecordsByIds(recordIds);
  if (records.length !== recordIds.length) {
    throw new AppError(404, "RECORDS_NOT_FOUND", "One or more recordIds do not exist");
  }
  const key = clusterKey(records);
  db.prepare("INSERT OR IGNORE INTO dismissed_clusters (cluster_key) VALUES (?)").run(key);
  logAction(actor, `Marked cluster of ${records.length} records as not a duplicate (${records.map((r) => r.name).join(", ")})`, "rule");
}

export function listGoldenRecords(): GoldenRecord[] {
  const rows = db.prepare("SELECT * FROM golden_records ORDER BY created_at DESC").all() as any[];
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    company: row.company,
    sourceRecordIds: JSON.parse(row.source_record_ids),
    confidence: row.confidence,
    createdAt: row.created_at,
  }));
}
