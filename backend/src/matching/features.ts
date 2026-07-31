import { nameSimilarity, companyMatches } from "./engine";
import type { RawRecord } from "../types";

const FREEMAIL_DOMAINS = new Set([
  "gmail.com", "yahoo.com", "outlook.com", "hotmail.com", "icloud.com", "fastmail.com", "aol.com",
]);

const norm = (s: string | null | undefined): string => (s ?? "").toString().trim().toLowerCase();
const isEmpty = (s: string | null | undefined): boolean => !s || norm(s) === "—";

export function extractFeatures(r1: RawRecord, r2: RawRecord): number[] {
  const nameSim = nameSimilarity(r1.name, r2.name); // returns 0 to 1

  const e1 = norm(r1.email);
  const e2 = norm(r2.email);
  const emailEq = e1 && e2 && e1 === e2 ? 1 : 0;

  const d1 = e1.split("@")[1] ?? "";
  const d2 = e2.split("@")[1] ?? "";
  const domainEq = d1 && d1 === d2 && !FREEMAIL_DOMAINS.has(d1) ? 1 : 0;

  const p1 = norm(r1.phone);
  const p2 = norm(r2.phone);
  const phoneEq = !isEmpty(p1) && !isEmpty(p2) && p1 === p2 ? 1 : 0;

  const compMatch = companyMatches(r1.company, r2.company) ? 1 : 0;

  return [nameSim, emailEq, domainEq, phoneEq, compMatch];
}

export const FEATURE_NAMES = [
  "Name Similarity Score",
  "Exact Email Match",
  "Corporate Email Domain Match",
  "Exact Phone Match",
  "Company Name Match",
];
