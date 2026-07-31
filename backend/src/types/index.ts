export type RecordStatus = "active" | "merged";

export interface RawRecord {
  id: string;
  source: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  company: string | null;
  status: RecordStatus;
  goldenRecordId: string | null;
  createdAt: string;
}

export interface NewRawRecordInput {
  source: string;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  company?: string | null;
}

export interface MatchResult {
  score: number;
  reasons: string[];
}

export interface DuplicateCluster {
  records: RawRecord[];
  confidence: number;
  reasons: string[];
}

export type MergeFieldKey = "name" | "email" | "phone" | "company";

export interface GoldenRecord {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  company: string | null;
  sourceRecordIds: string[];
  confidence: number;
  createdAt: string;
}

export interface AuditLogEntry {
  id: number;
  actor: string;
  action: string;
  tag: "merge" | "rule" | "compliance" | "sync" | "mapping" | "ingest";
  createdAt: string;
}

export class AppError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
