import { describe, expect, it } from "vitest";
import { computeClusters, nameSimilarity, pairScore } from "./engine";
import type { RawRecord } from "../types";

function rec(partial: Partial<RawRecord> & { id: string }): RawRecord {
  return {
    source: "Test",
    name: null,
    email: null,
    phone: null,
    company: null,
    status: "active",
    goldenRecordId: null,
    createdAt: new Date().toISOString(),
    ...partial,
  };
}

describe("nameSimilarity", () => {
  it("scores identical names at 1.0", () => {
    expect(nameSimilarity("Priya Kanth", "Priya Kanth")).toBe(1);
  });
  it("gives partial credit for a matching surname and initial", () => {
    const score = nameSimilarity("Aria Whitfield", "A. Whitfield");
    expect(score).toBeGreaterThan(0.7);
    expect(score).toBeLessThan(1);
  });
  it("scores unrelated names near zero", () => {
    expect(nameSimilarity("Priya Kanth", "Devon Marsh")).toBe(0);
  });
});

describe("pairScore", () => {
  it("weights an exact email match heavily", () => {
    const a = rec({ id: "a", name: "M. Odell", email: "marcus@odelltrading.com" });
    const b = rec({ id: "b", name: "Marcus Odell", email: "marcus@odelltrading.com" });
    const { score, reasons } = pairScore(a, b);
    expect(reasons).toContain("exact email match");
    expect(score).toBeGreaterThanOrEqual(45);
  });

  it("credits a shared non-freemail domain but not a shared freemail domain", () => {
    const corpA = rec({ id: "a", email: "billing@odelltrading.com" });
    const corpB = rec({ id: "b", email: "marcus@odelltrading.com" });
    expect(pairScore(corpA, corpB).reasons).toContain("shared company email domain");

    const freeA = rec({ id: "c", email: "wendy.cole@fastmail.com" });
    const freeB = rec({ id: "d", email: "wcole@fastmail.com" });
    expect(pairScore(freeA, freeB).reasons).not.toContain("shared company email domain");
  });

  it("does not treat placeholder '—' phones as a match", () => {
    const a = rec({ id: "a", phone: "—" });
    const b = rec({ id: "b", phone: "—" });
    expect(pairScore(a, b).reasons).not.toContain("exact phone match");
  });
});

describe("computeClusters", () => {
  const whitfield = [
    rec({ id: "r1", source: "Salesforce", name: "Aria Whitfield", email: "aria.w@northline.co", phone: "+1 555-0142" }),
    rec({ id: "r2", source: "Stripe", name: "Aria N. Whitfield", email: "aria.whitfield@gmail.com", phone: "+1 555-0142" }),
    rec({ id: "r3", source: "Shopify", name: "A. Whitfield", email: "aria.w@northline.co", phone: "—" }),
  ];

  it("clusters records connected transitively even without every pair matching directly", () => {
    const clusters = computeClusters(whitfield, 58);
    expect(clusters).toHaveLength(1);
    expect(clusters[0].records.map((r) => r.id).sort()).toEqual(["r1", "r2", "r3"]);
  });

  it("produces no clusters when nothing meets the threshold", () => {
    const distinct = [
      rec({ id: "x", name: "Priya Kanth", email: "priya@example.com" }),
      rec({ id: "y", name: "Devon Marsh", email: "devon@example.com" }),
    ];
    expect(computeClusters(distinct, 58)).toHaveLength(0);
  });

  it("raising the threshold can split a cluster; lowering it can merge one", () => {
    const marginal = [
      rec({ id: "a", name: "Wendy Cole", email: "wendy.cole@fastmail.com", phone: "+1 555-7712" }),
      rec({ id: "b", name: "Wendy Cole", email: "wcole@fastmail.com", phone: "+1 555-9981" }),
    ];
    // name-only match (30 pts) — below the default 58 threshold
    expect(computeClusters(marginal, 58)).toHaveLength(0);
    // lowering sensitivity surfaces it as a candidate
    expect(computeClusters(marginal, 25)).toHaveLength(1);
  });

  it("flags the same-company, different-person pair as a borderline candidate (by design)", () => {
    // Same company + email domain, but genuinely different people —
    // this is the case that should always require human review.
    const reyes = [
      rec({ id: "r13", name: "Tomas Reyes", email: "tomas.reyes@brightpath.io", phone: "+1 555-4460", company: "Brightpath" }),
      rec({ id: "r14", name: "Elena Reyes", email: "elena.reyes@brightpath.io", phone: "+1 555-4461", company: "Brightpath" }),
    ];
    const { score, reasons } = pairScore(reyes[0], reyes[1]);
    expect(score).toBeGreaterThanOrEqual(58);
    expect(reasons).toContain("company name match");
    expect(reasons).not.toContain("exact phone match");
  });
});
