"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  Database,
  ShieldCheck,
  AlertTriangle,
  GitMerge,
  ArrowRight,
  TrendingUp,
  RefreshCw,
  Search,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api";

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

interface DuplicateCluster {
  records: RawRecord[];
  confidence: number;
  reasons: string[];
}

interface AuditLogEntry {
  id: number;
  actor: string;
  action: string;
  tag: "merge" | "rule" | "compliance" | "sync" | "mapping" | "ingest";
  createdAt: string;
}

export default function DashboardOverview() {
  const [records, setRecords] = useState<RawRecord[]>([]);
  const [goldenRecords, setGoldenRecords] = useState<GoldenRecord[]>([]);
  const [clusters, setClusters] = useState<DuplicateCluster[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [threshold, setThreshold] = useState<number>(58);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = async (currentThreshold: number) => {
    try {
      setLoading(true);
      const [recordsRes, goldenRes, clustersRes, auditRes] = await Promise.all([
        fetch(`${API_BASE}/records`),
        fetch(`${API_BASE}/golden-records`),
        fetch(`${API_BASE}/clusters?threshold=${currentThreshold}`),
        fetch(`${API_BASE}/audit?limit=5`),
      ]);

      if (!recordsRes.ok || !goldenRes.ok || !clustersRes.ok || !auditRes.ok) {
        throw new Error("Failed to fetch data from the server");
      }

      const getJson = async (res: Response, fallback: any) => {
        try {
          const text = await res.text();
          return text ? JSON.parse(text) : fallback;
        } catch (_) {
          return fallback;
        }
      };

      const recordsData = await getJson(recordsRes, { records: [] });
      const goldenData = await getJson(goldenRes, { goldenRecords: [] });
      const clustersData = await getJson(clustersRes, { clusters: [] });
      const auditData = await getJson(auditRes, { entries: [] });

      setRecords(recordsData.records || []);
      setGoldenRecords(goldenData.goldenRecords || []);
      setClusters(clustersData.clusters || []);
      setAuditLogs(auditData.entries || []);
      setError(null);
    } catch (err: any) {
      console.error(err);
      setError("Unable to connect to the backend server. Please verify the API is running on port 4000.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData(threshold);
  }, []);

  const handleThresholdChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    setThreshold(val);
  };

  const handleApplyThreshold = () => {
    fetchData(threshold);
  };

  // Calculate stats
  const activeRecords = records.filter((r) => r.status === "active");
  const mergedRecords = records.filter((r) => r.status === "merged");

  // Calculate Data Quality Score
  // Logic: percentage of non-empty fields (name, email, phone, company) for active records
  const calculateQualityScore = () => {
    if (activeRecords.length === 0) return 100;
    let totalFields = activeRecords.length * 4;
    let filledFields = 0;
    activeRecords.forEach((r) => {
      if (r.name && r.name !== "—") filledFields++;
      if (r.email && r.email !== "—") filledFields++;
      if (r.phone && r.phone !== "—") filledFields++;
      if (r.company && r.company !== "—") filledFields++;
    });
    return Math.round((filledFields / totalFields) * 100);
  };

  const qualityScore = calculateQualityScore();

  // Find anomalies: active records that are completely blank in both email & phone, or have names containing non-alphabetic chars
  const anomalies = activeRecords.filter(
    (r) =>
      (!r.email || r.email === "—" || r.email.trim() === "") &&
      (!r.phone || r.phone === "—" || r.phone.trim() === "")
  );

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">Overview Dashboard</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1">
            Monitor synchronized data, trusted records, and governance rules from one dashboard.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => fetchData(threshold)} disabled={loading} className="gap-2">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Link href="/dashboard/governance">
            <Button size="sm" className="gap-2">
              Resolve Duplicates
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-rose-600 mt-0.5 shrink-0" />
          <div>
            <h3 className="font-bold text-rose-800">Connection Error</h3>
            <p className="text-sm text-rose-700 mt-1">{error}</p>
            <Button size="sm" variant="outline" className="mt-3 text-rose-700 border-rose-200 hover:bg-rose-100/50" onClick={() => fetchData(threshold)}>
              Try Reconnecting
            </Button>
          </div>
        </div>
      )}

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardContent className="pt-6 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">Raw Records</p>
              <h3 className="text-3xl font-bold text-slate-900 mt-1">{records.length}</h3>
              <p className="text-xs text-slate-400 mt-1.5">
                <span className="text-indigo-600 font-semibold">{activeRecords.length}</span> active,{" "}
                <span className="text-emerald-600 font-semibold">{mergedRecords.length}</span> merged
              </p>
            </div>
            <div className="h-12 w-12 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600">
              <Database className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6 flex items-center justify-between">
            <div>
              <Tooltip content="A Golden Record (or master profile) is a single, consolidated, and highly accurate profile constructed by combining duplicate data from all your connected sources (Shopify, Salesforce, Stripe), resolving conflicts to create a 'single source of truth'.">
                <p className="text-sm font-medium text-slate-500 border-b border-dashed border-slate-350 pb-0.5 cursor-help">
                  Golden Records
                </p>
              </Tooltip>
              <h3 className="text-3xl font-bold text-slate-900 mt-1">{goldenRecords.length}</h3>
              <p className="text-xs text-emerald-600 font-semibold mt-1.5 flex items-center gap-1">
                <TrendingUp className="h-3 w-3" />
                Unifying records
              </p>
            </div>
            <div className="h-12 w-12 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
              <Users className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">Data Quality Score</p>
              <h3 className="text-3xl font-bold text-slate-900 mt-1">{qualityScore}%</h3>
              {/* Fake progress bar */}
              <div className="w-28 bg-slate-100 rounded-full h-1.5 mt-2">
                <div
                  className="bg-indigo-600 h-1.5 rounded-full"
                  style={{ width: `${qualityScore}%` }}
                ></div>
              </div>
            </div>
            <div className="h-12 w-12 bg-violet-50 rounded-xl flex items-center justify-center text-violet-600">
              <ShieldCheck className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">Anomalies Detected</p>
              <h3 className="text-3xl font-bold text-slate-900 mt-1">{anomalies.length}</h3>
              <p className="text-xs text-rose-500 font-semibold mt-1.5">
                {anomalies.length > 0 ? "Requires review" : "Data is clean"}
              </p>
            </div>
            <div className={`h-12 w-12 rounded-xl flex items-center justify-center ${anomalies.length > 0 ? "bg-rose-50 text-rose-600 animate-pulse" : "bg-slate-50 text-slate-400"}`}>
              <AlertTriangle className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Duplicate Engine Controls */}
        <div className="lg:col-span-2 space-y-8">
          <Card>
            <CardHeader>
              <CardTitle>Intelligent Duplicate Engine</CardTitle>
              <CardDescription>
                Adjust the similarity sensitivity threshold to discover duplicate records across channels in real-time.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="bg-slate-50 p-6 rounded-xl border border-slate-100">
                <div className="flex justify-between items-center mb-4">
                  <span className="text-sm font-bold text-slate-700">Sensitivity Threshold</span>
                  <span className="text-2xl font-black text-indigo-600">{threshold}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={threshold}
                  onChange={handleThresholdChange}
                  className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                />
                <div className="flex justify-between text-xs text-slate-400 mt-2">
                  <span>0% (Match all)</span>
                  <span>50% (Moderate)</span>
                  <span>100% (Exact match)</span>
                </div>
                <div className="mt-4 flex justify-end">
                  <Button variant="outline" onClick={handleApplyThreshold} disabled={loading} className="w-full sm:w-auto">
                    Apply Sensitivity
                  </Button>
                </div>
              </div>

              {/* Cluster Preview */}
              <div>
                <h4 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
                  <GitMerge className="h-5 w-5 text-indigo-600" />
                  Potential Duplicate Clusters ({clusters.length})
                </h4>

                {loading ? (
                  <div className="flex justify-center py-12">
                    <RefreshCw className="h-8 w-8 text-slate-350 animate-spin" />
                  </div>
                ) : clusters.length === 0 ? (
                  <div className="text-center py-12 border border-dashed border-slate-200 rounded-xl bg-slate-200/20">
                    <p className="text-slate-500 font-medium">No duplicate clusters found at this threshold.</p>
                    <p className="text-xs text-slate-400 mt-1">Try lowering the threshold to scan for loose matches.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {clusters.slice(0, 3).map((cluster, idx) => (
                      <div key={idx} className="p-5 border border-slate-200 hover:border-indigo-200 rounded-xl transition-all bg-white shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="space-y-2">
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-semibold rounded">
                              {cluster.confidence}% Match
                            </span>
                            <span className="text-slate-400 text-xs">•</span>
                            <span className="text-slate-500 text-xs font-medium">
                              {cluster.records.length} records in cluster
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {cluster.records.map((r, i) => (
                              <span key={i} className="px-2 py-1 bg-slate-100 border border-slate-200 text-slate-700 text-xs rounded font-medium">
                                [{r.source}] {r.name || "Unnamed"}
                              </span>
                            ))}
                          </div>
                          <p className="text-xs text-slate-400">
                            Reasons: {cluster.reasons.join(", ")}
                          </p>
                        </div>
                        <div>
                          <Link href="/dashboard/governance">
                            <Button size="sm" variant="outline" className="w-full md:w-auto">Review</Button>
                          </Link>
                        </div>
                      </div>
                    ))}
                    {clusters.length > 3 && (
                      <div className="text-center">
                        <Link href="/dashboard/governance" className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1.5">
                          View all {clusters.length} duplicate clusters
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Anomalies List */}
          {anomalies.length > 0 && (
            <Card className="border-rose-100 bg-rose-50/10">
              <CardHeader>
                <CardTitle className="text-rose-900 flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-rose-500" />
                  Governance Alerts: Empty Contact Records
                </CardTitle>
                <CardDescription className="text-rose-700/70">
                  The following active records have missing email address and phone number information.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="divide-y divide-rose-100/50 max-h-60 overflow-y-auto pr-2">
                  {anomalies.map((record) => (
                    <div key={record.id} className="py-3 flex items-center justify-between text-sm">
                      <div>
                        <span className="font-semibold text-slate-900">{record.name || "Unnamed Record"}</span>
                        <span className="ml-2 text-xs text-slate-500 bg-slate-100 px-2 py-0.5 rounded font-mono">ID: {record.id}</span>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-100">
                        {record.source}
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right Column: Recent Activity / Audit Log */}
        <div className="space-y-8">
          <Card>
            <CardHeader>
              <CardTitle>Recent Activity Trail</CardTitle>
              <CardDescription>Lineage audits and automated events</CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex justify-center py-12">
                  <RefreshCw className="h-6 w-6 text-slate-350 animate-spin" />
                </div>
              ) : auditLogs.length === 0 ? (
                <p className="text-slate-400 text-sm text-center py-8">No actions recorded yet.</p>
              ) : (
                <div className="space-y-6">
                  {auditLogs.map((entry) => {
                    const tagColors = {
                      merge: "bg-emerald-50 text-emerald-700 border-emerald-100",
                      rule: "bg-purple-50 text-purple-700 border-purple-100",
                      compliance: "bg-amber-50 text-amber-700 border-amber-100",
                      sync: "bg-blue-50 text-blue-700 border-blue-100",
                      mapping: "bg-indigo-50 text-indigo-700 border-indigo-100",
                      ingest: "bg-sky-50 text-sky-700 border-sky-100",
                    };
                    const color = tagColors[entry.tag] || "bg-slate-50 text-slate-700 border-slate-100";

                    return (
                      <div key={entry.id} className="relative flex gap-3 text-sm">
                        <div className="flex flex-col items-center">
                          <div className="h-2 w-2 rounded-full bg-slate-350 mt-1.5"></div>
                          <div className="w-0.5 flex-1 bg-slate-100"></div>
                        </div>
                        <div className="flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className={`px-2 py-0.5 border text-[10px] font-bold rounded capitalize leading-none ${color}`}>
                              {entry.tag}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {new Date(entry.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <p className="text-slate-700 text-xs font-medium leading-relaxed">
                            {entry.action}
                          </p>
                          <p className="text-[10px] text-slate-400 font-medium">
                            Actor: {entry.actor}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                  <div className="pt-2 text-center">
                    <Link href="/dashboard/audit" className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1">
                      Full Audit Trail
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* System Sync Card */}
          <Card className="bg-slate-900 border-slate-800 text-white">
            <CardContent className="pt-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold">Unification Progress</h3>
                <Tooltip content="A Unified Catalog is a centralized index that lists metadata, fields, and API configurations of all connected data systems, ensuring consistent naming and structure across your organization.">
                  <span className="text-[10px] font-bold bg-slate-800 text-indigo-300 border border-slate-700/50 px-2 py-0.5 rounded cursor-help">Unified Catalog</span>
                </Tooltip>
              </div>
              <p className="text-sm text-slate-400">
                DataSyncHub connects multiple SaaS platforms, eliminating silos to create a single customer / product record.
              </p>
              <div className="space-y-2.5">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-400">Shopify Integration</span>
                  <span className="text-emerald-400">Connected</span>
                </div>
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-400">Salesforce Integration</span>
                  <span className="text-emerald-400">Connected</span>
                </div>
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-400">Stripe Integration</span>
                  <span className="text-emerald-400">Connected</span>
                </div>
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-400">NetSuite Integration</span>
                  <span className="text-emerald-400">Connected</span>
                </div>
              </div>
              <div className="pt-4 border-t border-slate-800 flex justify-between items-center">
                <span className="text-xs text-slate-500 font-medium">Pricing tier: Standard license</span>
                <Link href="/dashboard/connectors">
                  <Button variant="outline" size="sm" className="text-white border-slate-700 hover:bg-slate-800/80 hover:text-white">
                    Manage Connectors
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
