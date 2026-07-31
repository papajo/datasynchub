"use client";

import { useEffect, useState } from "react";
import {
  History,
  Search,
  Filter,
  CheckCircle,
  Clock,
  User,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
  GitBranch,
  SearchCode,
  FileSpreadsheet,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api";

interface AuditLogEntry {
  id: number;
  actor: string;
  action: string;
  tag: "merge" | "rule" | "compliance" | "sync" | "mapping" | "ingest";
  createdAt: string;
}

interface RawRecord {
  id: string;
  source: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  company: string | null;
  status: "active" | "merged";
  goldenRecordId: string | null;
  createdAt: string;
}

interface GoldenRecord {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  company: string | null;
  sourceRecordIds: string[];
  confidence: number;
  createdAt: string;
}

export default function AuditTrailPage() {
  const [entries, setEntries] = useState<AuditLogEntry[]>([]);
  const [records, setRecords] = useState<RawRecord[]>([]);
  const [goldenRecords, setGoldenRecords] = useState<GoldenRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTag, setActiveTag] = useState<string>("all");
  const [selectedEntry, setSelectedEntry] = useState<AuditLogEntry | null>(null);

  const tags = ["all", "merge", "ingest", "rule", "mapping", "sync"];

  const fetchData = async () => {
    try {
      setLoading(true);
      const [auditRes, recordsRes, goldenRes] = await Promise.all([
        fetch(`${API_BASE}/audit?limit=100`),
        fetch(`${API_BASE}/records`),
        fetch(`${API_BASE}/golden-records`),
      ]);

      if (!auditRes.ok || !recordsRes.ok || !goldenRes.ok) {
        throw new Error("Failed to load audit and lineage data");
      }

      const getJson = async (res: Response, fallback: any) => {
        try {
          const text = await res.text();
          return text ? JSON.parse(text) : fallback;
        } catch (_) {
          return fallback;
        }
      };

      const auditData = await getJson(auditRes, { entries: [] });
      const recordsData = await getJson(recordsRes, { records: [] });
      const goldenData = await getJson(goldenRes, { goldenRecords: [] });

      setEntries(auditData.entries || []);
      setRecords(recordsData.records || []);
      setGoldenRecords(goldenData.goldenRecords || []);

      if (auditData.entries.length > 0) {
        setSelectedEntry(auditData.entries[0]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filtered = entries.filter((e) => {
    const matchesSearch = e.action.toLowerCase().includes(searchQuery.toLowerCase()) || e.actor.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesTag = activeTag === "all" || e.tag === activeTag;
    return matchesSearch && matchesTag;
  });

  // Find details for selected lineage record
  const getLineageDetails = () => {
    if (!selectedEntry || selectedEntry.tag !== "merge") return null;

    // Search for a golden record that corresponds to this action.
    // The action string looks like: "Merged X records (Y, Z) into golden record — NameOrId"
    // We can search for a golden record whose ID is in the action string, or whose name matches the name.
    const match = goldenRecords.find(
      (gr) =>
        selectedEntry.action.includes(gr.id) ||
        (gr.name && selectedEntry.action.includes(gr.name))
    );

    if (!match) return null;

    // Find the raw records that were merged into it
    const sources = records.filter((r) => match.sourceRecordIds.includes(r.id));

    return {
      golden: match,
      sources,
    };
  };

  const lineage = getLineageDetails();

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-12">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">Audit Trail & Data Lineage</h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1">
          GDPR/CCPA ready lineage mapping. Track every golden record consolidation back to its original source payload.
        </p>
      </div>

      {/* Main Grid split: Logs list on Left, Lineage Diagram on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Side: Audit Trail List */}
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 p-5">
              <div>
                <CardTitle>System Activity Logs</CardTitle>
                <CardDescription>Actions recorded in the immutable audit log.</CardDescription>
              </div>
              <Button size="sm" variant="outline" onClick={fetchData} className="gap-2">
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh
              </Button>
            </CardHeader>

            <CardContent className="space-y-4">
              {/* Filter Tabs & Search */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-slate-50 p-3 rounded-xl border border-slate-100">
                <div className="flex flex-wrap gap-1.5">
                  {tags.map((tag) => (
                    <button
                      key={tag}
                      onClick={() => setActiveTag(tag)}
                      className={`px-2.5 py-1 text-[10px] font-bold rounded capitalize cursor-pointer transition-colors ${
                        activeTag === tag
                          ? "bg-slate-900 text-white"
                          : "bg-white hover:bg-slate-100 text-slate-600 border border-slate-200"
                      }`}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
                <div className="relative w-full sm:w-48">
                  <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-450" />
                  <input
                    type="text"
                    placeholder="Search logs..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>

              {/* Logs Table */}
              {loading ? (
                <div className="flex justify-center py-12">
                  <RefreshCw className="h-6 w-6 text-indigo-600 animate-spin" />
                </div>
              ) : filtered.length === 0 ? (
                <div className="text-center py-12 border border-dashed border-slate-200 rounded-xl">
                  <p className="text-slate-400 text-sm">No activity logs match your filter.</p>
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-550 font-bold uppercase">
                        <th className="p-3">Event Tag</th>
                        <th className="p-3">Action Description</th>
                        <th className="p-3">Trigger Actor</th>
                        <th className="p-3">Timestamp</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {filtered.map((entry) => {
                        const tagColors = {
                          merge: "bg-emerald-50 text-emerald-700 border-emerald-100",
                          rule: "bg-purple-50 text-purple-700 border-purple-100",
                          compliance: "bg-amber-50 text-amber-700 border-amber-100",
                          sync: "bg-blue-50 text-blue-700 border-blue-100",
                          mapping: "bg-indigo-50 text-indigo-700 border-indigo-100",
                          ingest: "bg-sky-50 text-sky-700 border-sky-100",
                        };
                        const color = tagColors[entry.tag] || "bg-slate-50 text-slate-700 border-slate-100";
                        const isSelected = selectedEntry?.id === entry.id;

                        return (
                          <tr
                            key={entry.id}
                            onClick={() => setSelectedEntry(entry)}
                            className={`hover:bg-indigo-50/20 cursor-pointer transition-colors ${
                              isSelected ? "bg-indigo-50/40" : ""
                            }`}
                          >
                            <td className="p-3">
                              <span className={`px-2 py-0.5 border text-[10px] font-bold rounded capitalize ${color}`}>
                                {entry.tag}
                              </span>
                            </td>
                            <td className="p-3 font-medium text-slate-900 max-w-[280px] truncate">
                              {entry.action}
                            </td>
                            <td className="p-3 text-slate-500 font-medium">
                              {entry.actor}
                            </td>
                            <td className="p-3 text-slate-450 whitespace-nowrap">
                              {new Date(entry.createdAt).toLocaleString()}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Side: Data Lineage Visualizer */}
        <div className="space-y-6">
          <Card className="border-indigo-100 shadow-md h-full flex flex-col">
            <CardHeader className="border-b border-slate-100 bg-slate-50/50">
              <CardTitle className="text-sm font-extrabold text-indigo-900 uppercase tracking-wider flex items-center gap-2">
                <GitBranch className="h-4.5 w-4.5 text-indigo-600" />
                Data Lineage Mapping
              </CardTitle>
              <CardDescription className="text-xs">
                Visualize how source payloads aggregate into the master records.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6 flex-1 flex flex-col justify-between">
              {loading ? (
                <div className="flex justify-center py-12 flex-1 items-center">
                  <RefreshCw className="h-6 w-6 text-slate-350 animate-spin" />
                </div>
              ) : !selectedEntry ? (
                <div className="text-center py-12 text-slate-400 text-xs italic flex-1 flex items-center justify-center">
                  Select an audit trail row to inspect data lineage.
                </div>
              ) : selectedEntry.tag !== "merge" || !lineage ? (
                /* Non-Merge Lineage / Standard Log Details */
                <div className="space-y-6 flex-1 py-4">
                  <div className="bg-slate-50 p-5 rounded-xl border border-slate-200 space-y-4">
                    <div className="flex justify-between items-center border-b border-slate-200 pb-3">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">Event Details</span>
                      <span className="text-[10px] font-bold text-slate-400">ID: #{selectedEntry.id}</span>
                    </div>

                    <div className="space-y-2">
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase block">Action</span>
                        <p className="text-slate-800 text-sm font-semibold leading-relaxed">
                          {selectedEntry.action}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-4 pt-2">
                        <div>
                          <span className="text-[10px] font-bold text-slate-400 uppercase block">Actor</span>
                          <span className="text-slate-700 text-xs font-semibold">{selectedEntry.actor}</span>
                        </div>
                        <div>
                          <span className="text-[10px] font-bold text-slate-400 uppercase block">Type</span>
                          <span className="text-slate-700 text-xs font-semibold capitalize">{selectedEntry.tag}</span>
                        </div>
                      </div>

                      <div className="pt-2">
                        <span className="text-[10px] font-bold text-slate-400 uppercase block">Recorded At</span>
                        <span className="text-slate-550 text-xs font-medium">
                          {new Date(selectedEntry.createdAt).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="text-xs text-slate-400 flex items-start gap-2 italic bg-indigo-50/20 border border-indigo-100/30 p-4 rounded-xl">
                    <SearchCode className="h-4.5 w-4.5 text-indigo-500 mt-0.5 shrink-0" />
                    <span>
                      Data Lineage graphs are available specifically for <b>merge consolidation</b> events where raw records are combined to write master records.
                    </span>
                  </div>
                </div>
              ) : (
                /* Merge Data Lineage Graph */
                <div className="space-y-6 flex-1 py-2">
                  {/* Visual Node Graph */}
                  <div className="space-y-4">
                    {/* Source nodes */}
                    <div className="space-y-2.5">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Raw Inputs ({lineage.sources.length})</span>
                      <div className="grid grid-cols-1 gap-2">
                        {lineage.sources.map((src) => (
                          <div key={src.id} className="p-3 bg-white border border-slate-200 hover:border-slate-350 rounded-xl text-xs shadow-sm flex items-center justify-between">
                            <div>
                              <div className="flex items-center gap-1">
                                <span className="font-bold text-slate-900">{src.name || "Unnamed"}</span>
                                <span className="text-slate-400 text-[10px]">({src.source})</span>
                              </div>
                              <span className="text-[10px] text-slate-400 font-mono">ID: {src.id}</span>
                            </div>
                            <div className="h-2 w-2 rounded-full bg-indigo-500"></div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Central connector link */}
                    <div className="flex flex-col items-center py-2">
                      <div className="h-6 w-0.5 bg-dashed bg-slate-300"></div>
                      <div className="px-3 py-1 bg-indigo-600 text-white text-[10px] font-bold rounded-full shadow-sm my-0.5">
                        Consolidated (Confidence {lineage.golden.confidence}%)
                      </div>
                      <div className="h-6 w-0.5 bg-dashed bg-slate-300"></div>
                    </div>

                    {/* Golden Record output node */}
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2">Master Golden Record</span>
                      <div className="p-4 bg-gradient-to-r from-emerald-50 to-emerald-50/20 border border-emerald-250 rounded-xl shadow-sm text-xs">
                        <div className="flex items-center justify-between pb-2 border-b border-emerald-100/50">
                          <div>
                            <p className="font-bold text-slate-900 text-sm leading-none">
                              {lineage.golden.name || "Unnamed Master Record"}
                            </p>
                            <span className="text-[10px] text-slate-450 block mt-1 font-mono">
                              Master ID: {lineage.golden.id}
                            </span>
                          </div>
                          <ShieldCheck className="h-5 w-5 text-emerald-600 shrink-0" />
                        </div>
                        <div className="space-y-1.5 pt-2 text-slate-600 font-medium">
                          <p>
                            Email: <span className="text-slate-900 font-semibold">{lineage.golden.email || "—"}</span>
                          </p>
                          <p>
                            Phone: <span className="text-slate-900 font-semibold">{lineage.golden.phone || "—"}</span>
                          </p>
                          <p>
                            Company: <span className="text-slate-900 font-semibold">{lineage.golden.company || "—"}</span>
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="text-[10px] text-slate-400 bg-slate-50 p-4 border border-slate-200 rounded-xl leading-relaxed">
                    🛡️ <b>GDPR Compliance Notice:</b> Right to rectification has been applied. Consolidation metadata is preserved indefinitely to support audit queries.
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
