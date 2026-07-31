import { db } from "../db/connection";
import type { AuditLogEntry } from "../types";

interface AuditRow {
  id: number;
  actor: string;
  action: string;
  tag: string;
  created_at: string;
}

function toEntry(row: AuditRow): AuditLogEntry {
  return {
    id: row.id,
    actor: row.actor,
    action: row.action,
    tag: row.tag as AuditLogEntry["tag"],
    createdAt: row.created_at,
  };
}

export function logAction(actor: string, action: string, tag: AuditLogEntry["tag"]): AuditLogEntry {
  const result = db
    .prepare("INSERT INTO audit_log (actor, action, tag) VALUES (?, ?, ?)")
    .run(actor, action, tag);
  const row = db.prepare("SELECT * FROM audit_log WHERE id = ?").get(result.lastInsertRowid) as AuditRow;
  return toEntry(row);
}

export function listAuditLog(limit = 100): AuditLogEntry[] {
  const rows = db
    .prepare("SELECT * FROM audit_log ORDER BY created_at DESC, id DESC LIMIT ?")
    .all(limit) as AuditRow[];
  return rows.map(toEntry);
}
