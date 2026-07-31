import "./db/connection"; // ensures schema is applied before the server accepts traffic
import { db } from "./db/connection";
import { createApp } from "./app";
import { activeModel } from "./matching/engine";
import { insertRecords } from "./services/records.service";
import { logAction } from "./services/audit.service";

// Load ML model weights on start
try {
  const row = db.prepare("SELECT value FROM model_state WHERE key = 'classifier'").get() as { value: string } | undefined;
  if (row) {
    console.log("Loading saved Machine Learning model weights...");
    activeModel.deserialize(row.value);
  } else {
    console.log("No saved Machine Learning model weights found. Using default weights.");
  }
} catch (err) {
  console.error("Failed to load ML model weights on startup:", err);
}

// Auto-seed if database has 0 records
try {
  const recordCount = (db.prepare("SELECT COUNT(*) as count FROM raw_records").get() as { count: number }).count;
  if (recordCount === 0) {
    console.log("Database is empty. Auto-seeding initial records...");
    const RAW_RECORDS = [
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
    logAction("system_init", `Auto-seeded ${created.length} demo records on deploy`, "sync");
    console.log(`Auto-seeded ${created.length} records.`);
  }
} catch (err) {
  console.error("Failed to run auto-seeding check:", err);
}

const PORT = process.env.PORT ? Number(process.env.PORT) : 4000;

const app = createApp();
app.listen(PORT, () => {
  console.log(`DataSyncHub API listening on http://localhost:${PORT}`);
});
