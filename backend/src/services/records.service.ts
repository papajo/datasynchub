import { nanoid } from "nanoid";
import { db } from "../db/connection";
import { AppError, type NewRawRecordInput, type RawRecord } from "../types";

interface RawRecordRow {
  id: string;
  source: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  company: string | null;
  status: string;
  golden_record_id: string | null;
  created_at: string;
}

function toRawRecord(row: RawRecordRow): RawRecord {
  return {
    id: row.id,
    source: row.source,
    name: row.name,
    email: row.email,
    phone: row.phone,
    company: row.company,
    status: row.status as RawRecord["status"],
    goldenRecordId: row.golden_record_id,
    createdAt: row.created_at,
  };
}

export function listActiveRecords(): RawRecord[] {
  const rows = db.prepare("SELECT * FROM raw_records WHERE status = 'active' ORDER BY created_at ASC").all() as RawRecordRow[];
  return rows.map(toRawRecord);
}

export function listAllRecords(): RawRecord[] {
  const rows = db.prepare("SELECT * FROM raw_records ORDER BY created_at ASC").all() as RawRecordRow[];
  return rows.map(toRawRecord);
}

export function getRecordsByIds(ids: string[]): RawRecord[] {
  if (ids.length === 0) return [];
  const placeholders = ids.map(() => "?").join(",");
  const rows = db.prepare(`SELECT * FROM raw_records WHERE id IN (${placeholders})`).all(...ids) as RawRecordRow[];
  // SQLite does not guarantee IN(...) result order matches the input
  // list — it's typically primary-key order, not caller order — and
  // callers (e.g. merge field defaults) rely on input order. Re-sort here.
  const byId = new Map(rows.map((row) => [row.id, toRawRecord(row)]));
  return ids.map((id) => byId.get(id)).filter((r): r is RawRecord => r !== undefined);
}

export function insertRecords(inputs: NewRawRecordInput[]): RawRecord[] {
  const insert = db.prepare(
    `INSERT INTO raw_records (id, source, name, email, phone, company, status)
     VALUES (@id, @source, @name, @email, @phone, @company, 'active')`
  );
  const txn = db.transaction((rows: NewRawRecordInput[]) => {
    const created: RawRecord[] = [];
    for (const input of rows) {
      const id = nanoid(10);
      insert.run({
        id,
        source: input.source,
        name: input.name ?? null,
        email: input.email ?? null,
        phone: input.phone ?? null,
        company: input.company ?? null,
      });
      created.push({
        id,
        source: input.source,
        name: input.name ?? null,
        email: input.email ?? null,
        phone: input.phone ?? null,
        company: input.company ?? null,
        status: "active",
        goldenRecordId: null,
        createdAt: new Date().toISOString(),
      });
    }
    return created;
  });
  return txn(inputs);
}

export function markRecordsMerged(ids: string[], goldenRecordId: string): void {
  const update = db.prepare("UPDATE raw_records SET status = 'merged', golden_record_id = ? WHERE id = ?");
  const txn = db.transaction((recordIds: string[]) => {
    for (const id of recordIds) update.run(goldenRecordId, id);
  });
  txn(ids);
}

export function assertRecordsActive(records: RawRecord[], requestedIds: string[]): void {
  if (records.length !== requestedIds.length) {
    const foundIds = new Set(records.map((r) => r.id));
    const missing = requestedIds.filter((id) => !foundIds.has(id));
    throw new AppError(404, "RECORDS_NOT_FOUND", `Record(s) not found: ${missing.join(", ")}`);
  }
  const notActive = records.filter((r) => r.status !== "active");
  if (notActive.length > 0) {
    throw new AppError(409, "RECORDS_ALREADY_MERGED", `Record(s) already merged: ${notActive.map((r) => r.id).join(", ")}`);
  }
}
