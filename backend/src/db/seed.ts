import "./connection";
import { insertRecords } from "../services/records.service";
import { logAction } from "../services/audit.service";
import type { NewRawRecordInput } from "../types";

const RAW_RECORDS: NewRawRecordInput[] = [
  { source: "Salesforce", name: "Aria Whitfield", email: "aria.w@northline.co", phone: "+1 555-0142", company: "—" },
  { source: "Stripe", name: "Aria N. Whitfield", email: "aria.whitfield@gmail.com", phone: "+1 555-0142", company: "—" },
  { source: "Shopify", name: "A. Whitfield", email: "aria.w@northline.co", phone: "—", company: "—" },
  { source: "NetSuite", name: "Odell Trading LLC", email: "billing@odelltrading.com", phone: "+1 555-8891", company: "Odell Trading LLC" },
  { source: "Salesforce", name: "Marcus Odell", email: "marcus@odelltrading.com", phone: "+1 555-8891", company: "Odell Trading LLC" },
  { source: "Stripe", name: "M. Odell", email: "marcus@odelltrading.com", phone: "—", company: "—" },
  { source: "Shopify", name: "Priya Kanth", email: "priya.kanth@outlook.com", phone: "+1 555-2207", company: "—" },
  { source: "Salesforce", name: "Priya Kanth", email: "p.kanth@outlook.com", phone: "+1 555-2207", company: "Kanth Design Studio" },
  { source: "NetSuite", name: "Devon Marsh", email: "devon@marshfreight.com", phone: "+1 555-3390", company: "Marsh Freight" },
  { source: "Salesforce", name: "Devan Marsh", email: "devon@marshfreight.com", phone: "+1 555-3391", company: "Marsh Freight Inc." },
  { source: "Shopify", name: "Wendy Cole", email: "wendy.cole@fastmail.com", phone: "+1 555-7712", company: "—" },
  { source: "Stripe", name: "Wendy Cole", email: "wcole@fastmail.com", phone: "+1 555-9981", company: "—" },
  { source: "Salesforce", name: "Tomas Reyes", email: "tomas.reyes@brightpath.io", phone: "+1 555-4460", company: "Brightpath" },
  { source: "NetSuite", name: "Elena Reyes", email: "elena.reyes@brightpath.io", phone: "+1 555-4461", company: "Brightpath" },
];

const created = insertRecords(RAW_RECORDS);
logAction("seed", `Seeded ${created.length} demo records across ${new Set(created.map((r) => r.source)).size} systems`, "sync");
console.log(`Seeded ${created.length} records.`);
