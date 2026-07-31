import type { DuplicateCluster, MatchResult, RawRecord } from "../types";
import { LogisticRegressionClassifier } from "./classifier";
import { extractFeatures } from "./features";

export const activeModel = new LogisticRegressionClassifier();

/**
 * Duplicate-detection engine.
 *
 * Deliberately simple and dependency-free (no ML model, no
 * external service) so it's easy to read, test, and swap out
 * later — e.g. replace `pairScore` with a call to a hosted
 * entity-resolution service, or replace `computeClusters` with
 * a query against a proper similarity index, without touching
 * the callers in services/clusters.service.ts.
 */

const FREEMAIL_DOMAINS = new Set([
  "gmail.com", "yahoo.com", "outlook.com", "hotmail.com", "icloud.com", "fastmail.com", "aol.com",
]);
const CORP_SUFFIXES = new Set(["llc", "inc", "co", "ltd", "corp"]);

const norm = (s: string | null | undefined): string => (s ?? "").toString().trim().toLowerCase();
const isEmpty = (s: string | null | undefined): boolean => !s || norm(s) === "—";

function tokenizeName(s: string | null | undefined): string[] {
  return norm(s)
    .replace(/[.,]/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .filter((t) => !CORP_SUFFIXES.has(t));
}

function emailDomain(e: string | null | undefined): string {
  return norm(e).split("@")[1] ?? "";
}

/** Weighted token comparison: surname carries more signal than a
 *  given name; initials count as partial evidence, not a full match. */
export function nameSimilarity(a: string | null | undefined, b: string | null | undefined): number {
  const ta = tokenizeName(a);
  const tb = tokenizeName(b);
  if (!ta.length || !tb.length) return 0;
  const lastA = ta[ta.length - 1];
  const lastB = tb[tb.length - 1];
  const lastMatch = lastA === lastB ? 1 : lastA[0] === lastB[0] ? 0.3 : 0;
  const firstA = ta[0];
  const firstB = tb[0];
  const firstMatch = firstA === firstB ? 1 : firstA[0] === firstB[0] ? 0.6 : 0;
  return lastMatch * 0.65 + firstMatch * 0.35;
}

export function companyMatches(a: string | null | undefined, b: string | null | undefined): boolean {
  if (isEmpty(a) || isEmpty(b)) return false;
  const ta = tokenizeName(a).join(" ");
  const tb = tokenizeName(b).join(" ");
  return !!ta && ta === tb;
}

/** Scores one record pair and explains which fields drove the score,
 *  so the API — and the human reviewing it — can see *why* two
 *  records were linked, not just a bare confidence number. */
export function pairScore(r1: RawRecord, r2: RawRecord): MatchResult {
  const features = extractFeatures(r1, r2);
  const prob = activeModel.predict(features);
  const score = Math.round(prob * 100);

  const reasons: string[] = [];
  const [nameSim, emailEq, domainEq, phoneEq, compMatch] = features;

  if (emailEq === 1) reasons.push("exact email match");
  else if (domainEq === 1) reasons.push("shared company email domain");
  
  if (phoneEq === 1) reasons.push("exact phone match");
  if (compMatch === 1) reasons.push("company name match");
  if (nameSim >= 0.5) reasons.push("name similarity");

  return { score, reasons };
}

/**
 * Union-find clustering over every record pair scoring at/above the
 * threshold. A record can join a cluster through a chain of matches
 * even without directly matching every other member — mirrors how
 * real-world dedup usually works (A~B, B~C implies review A with C).
 *
 * O(n^2) pair comparisons — fine for the low thousands of active
 * records typical of an incremental dedup pass. For a bulk/first-run
 * scan over hundreds of thousands of records, replace with blocking
 * (e.g. group by normalized email domain or phone prefix first) so
 * you're not comparing every record against every other record.
 */
export function computeClusters(records: RawRecord[], threshold: number): DuplicateCluster[] {
  const n = records.length;
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  const union = (a: number, b: number): void => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[ra] = rb;
  };

  const edges = new Map<string, MatchResult>();
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const result = pairScore(records[i], records[j]);
      if (result.score >= threshold) {
        union(i, j);
        edges.set(`${i}-${j}`, result);
      }
    }
  }

  const groups = new Map<number, number[]>();
  for (let i = 0; i < n; i++) {
    const root = find(i);
    const group = groups.get(root) ?? [];
    group.push(i);
    groups.set(root, group);
  }

  const clusters: DuplicateCluster[] = [];
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    let confidence = 0;
    const reasonSet = new Set<string>();
    for (let a = 0; a < group.length; a++) {
      for (let b = a + 1; b < group.length; b++) {
        const key = `${Math.min(group[a], group[b])}-${Math.max(group[a], group[b])}`;
        const edge = edges.get(key);
        if (edge) {
          confidence = Math.max(confidence, edge.score);
          edge.reasons.forEach((r) => reasonSet.add(r));
        }
      }
    }
    clusters.push({
      records: group.map((idx) => records[idx]),
      confidence,
      reasons: Array.from(reasonSet),
    });
  }

  clusters.sort((a, b) => b.confidence - a.confidence);
  return clusters;
}

/** Stable key identifying a specific set of records, independent of
 *  order — used to remember "not a duplicate" decisions across runs. */
export function clusterKey(records: RawRecord[]): string {
  return records.map((r) => r.id).sort().join(",");
}
