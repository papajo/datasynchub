"use client";

import { useEffect, useState } from "react";
import {
  ShieldCheck,
  GitMerge,
  Trash2,
  CheckCircle,
  HelpCircle,
  TrendingUp,
  Grid,
  Filter,
  AlertTriangle,
  RefreshCw,
  Clock,
  ChevronDown,
  User,
  Check,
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

interface DuplicateCluster {
  records: RawRecord[];
  confidence: number;
  reasons: string[];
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

export default function DataGovernancePage() {
  const [activeTab, setActiveTab] = useState<"clusters" | "golden">("clusters");
  const [threshold, setThreshold] = useState<number>(58);
  const [clusters, setClusters] = useState<DuplicateCluster[]>([]);
  const [goldenRecords, setGoldenRecords] = useState<GoldenRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null); // holds cluster key being operated on
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Field selections for merges: maps clusterIndex -> { fieldName -> recordId }
  const [fieldChoices, setFieldChoices] = useState<Record<number, Record<string, string>>>({});

  const fetchData = async (currentThreshold: number) => {
    try {
      setLoading(true);
      const [clustersRes, goldenRes] = await Promise.all([
        fetch(`${API_BASE}/clusters?threshold=${currentThreshold}`),
        fetch(`${API_BASE}/golden-records`),
      ]);

      if (!clustersRes.ok || !goldenRes.ok) {
        throw new Error("Failed to load governance records");
      }

      const getJson = async (res: Response, fallback: any) => {
        try {
          const text = await res.text();
          return text ? JSON.parse(text) : fallback;
        } catch (_) {
          return fallback;
        }
      };

      const clustersData = await getJson(clustersRes, { clusters: [] });
      const goldenData = await getJson(goldenRes, { goldenRecords: [] });

      setClusters(clustersData.clusters || []);
      setGoldenRecords(goldenData.goldenRecords || []);

      // Initialize default field choices for clusters:
      // For each cluster and each field (name, email, phone, company), default to first record that has a non-empty value.
      const initialChoices: Record<number, Record<string, string>> = {};
      clustersData.clusters.forEach((cluster: DuplicateCluster, idx: number) => {
        const choices: Record<string, string> = {};
        const fields = ["name", "email", "phone", "company"] as const;

        fields.forEach((field) => {
          // find first record with non-empty value
          const nonEm = cluster.records.find(
            (r) => r[field] && r[field] !== "—" && r[field]?.trim() !== ""
          );
          choices[field] = nonEm ? nonEm.id : cluster.records[0].id;
        });

        initialChoices[idx] = choices;
      });

      setFieldChoices(initialChoices);
      setError(null);
    } catch (err: any) {
      console.error(err);
      setError("Unable to connect to the backend. Verify the API server is online.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData(threshold);
  }, []);

  const handleApplyThreshold = () => {
    fetchData(threshold);
  };

  const handleFieldSelect = (clusterIdx: number, field: string, recordId: string) => {
    setFieldChoices((prev) => ({
      ...prev,
      [clusterIdx]: {
        ...(prev[clusterIdx] || {}),
        [field]: recordId,
      },
    }));
  };

  // Perform Golden Record Merge
  const handleMerge = async (cluster: DuplicateCluster, clusterIdx: number) => {
    const recordIds = cluster.records.map((r) => r.id);
    const key = recordIds.sort().join(",");
    const choices = fieldChoices[clusterIdx];

    try {
      setActionLoading(key);
      const res = await fetch(`${API_BASE}/clusters/merge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recordIds,
          fieldChoices: choices,
          actor: "Admin Consolidation",
        }),
      });

      if (!res.ok) {
        let errMsg = "Failed to merge cluster";
        try {
          const errData = await res.json();
          errMsg = errData?.error?.message || errMsg;
        } catch (_) {}
        throw new Error(errMsg);
      }

      setSuccessMsg(`Successfully merged ${cluster.records.length} records into a Golden Record.`);
      setTimeout(() => setSuccessMsg(null), 4000);

      // Refresh list
      await fetchData(threshold);
    } catch (err: any) {
      alert(`Merge error: ${err.message}`);
    } finally {
      setActionLoading(null);
    }
  };

  // Perform Cluster Dismissal
  const handleDismiss = async (cluster: DuplicateCluster) => {
    const recordIds = cluster.records.map((r) => r.id);
    const key = recordIds.sort().join(",");

    try {
      setActionLoading(key);
      const res = await fetch(`${API_BASE}/clusters/dismiss`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recordIds,
          actor: "Admin Consolidation",
        }),
      });

      if (!res.ok) {
        throw new Error("Failed to dismiss duplicate candidates");
      }

      setSuccessMsg("Dismissed candidates. These records won't be flagged as duplicates again.");
      setTimeout(() => setSuccessMsg(null), 4000);

      // Refresh list
      await fetchData(threshold);
    } catch (err: any) {
      alert(`Dismiss error: ${err.message}`);
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">Data Governance & Merges</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1">
            Resolve merge conflicts, consolidate duplicate customer profiles, and audit master records.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => fetchData(threshold)} disabled={loading} className="gap-2">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Sync Lists
          </Button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl flex items-center gap-2 animate-bounce">
          <CheckCircle className="h-5 w-5 shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Tabs Menu */}
      <div className="border-b border-slate-200 flex items-center justify-between">
        <div className="flex gap-6">
          <button
            onClick={() => setActiveTab("clusters")}
            className={`py-4 text-sm font-bold border-b-2 cursor-pointer transition-all ${
              activeTab === "clusters"
                ? "border-indigo-600 text-indigo-600"
                : "border-transparent text-slate-500 hover:text-slate-900"
            }`}
          >
            Potential Duplicates ({clusters.length})
          </button>
          <button
            onClick={() => setActiveTab("golden")}
            className={`py-4 text-sm font-bold border-b-2 cursor-pointer transition-all ${
              activeTab === "golden"
                ? "border-indigo-600 text-indigo-600"
                : "border-transparent text-slate-500 hover:text-slate-900"
            }`}
          >
            <Tooltip content="A Golden Record (or master record) is a single, consolidated customer profile generated by merging duplicates, serving as the trusted truth source.">
              <span className="border-b border-dashed border-slate-350 pb-0.5 cursor-help">
                Unified Golden Records ({goldenRecords.length})
              </span>
            </Tooltip>
          </button>
        </div>

        {activeTab === "clusters" && (
          <div className="pb-3 flex items-center gap-3">
            <span className="text-xs font-semibold text-slate-500">Threshold:</span>
            <input
              type="range"
              min="0"
              max="100"
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              className="w-24 h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
            />
            <span className="text-xs font-bold text-indigo-600 w-6">{threshold}%</span>
            <Button size="sm" variant="secondary" onClick={handleApplyThreshold} className="text-xs py-1 px-2.5 h-7">
              Apply
            </Button>
          </div>
        )}
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex justify-center py-20">
          <RefreshCw className="h-8 w-8 text-indigo-600 animate-spin" />
        </div>
      ) : activeTab === "clusters" ? (
        /* TAB 1: Duplicate Clusters */
        <div className="space-y-8">
          {clusters.length === 0 ? (
            <div className="text-center py-20 bg-white border border-slate-200 rounded-xl shadow-sm">
              <ShieldCheck className="h-16 w-16 text-emerald-500 mx-auto stroke-[1.5]" />
              <h3 className="text-xl font-bold text-slate-900 mt-4">Database Consolidated</h3>
              <p className="text-slate-500 mt-1 max-w-sm mx-auto">
                No potential duplicates found at {threshold}% matching sensitivity. All records are currently distinct.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {clusters.map((cluster, idx) => {
                const recordIds = cluster.records.map((r) => r.id);
                const clusterKey = recordIds.sort().join(",");
                const isOperating = actionLoading === clusterKey;

                // Build a preview of the Golden Record based on current field selections
                const choices = fieldChoices[idx] || {};
                const previewGolden = {
                  name: cluster.records.find((r) => r.id === choices.name)?.name || "—",
                  email: cluster.records.find((r) => r.id === choices.email)?.email || "—",
                  phone: cluster.records.find((r) => r.id === choices.phone)?.phone || "—",
                  company: cluster.records.find((r) => r.id === choices.company)?.company || "—",
                };

                return (
                  <Card key={clusterIdx(cluster, idx)} className="overflow-hidden border-slate-250">
                    <CardHeader className="bg-slate-50/50 flex flex-col md:flex-row md:items-center justify-between gap-4 p-5">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-0.5 bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-bold rounded">
                            {cluster.confidence}% Match Confidence
                          </span>
                          <span className="text-slate-350">•</span>
                          <span className="text-slate-500 text-xs font-semibold">
                            {cluster.records.length} duplicate records flagged
                          </span>
                        </div>
                        <p className="text-xs text-slate-400">
                          Trigger reasons: {cluster.reasons.join(", ")}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 w-full md:w-auto">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDismiss(cluster)}
                          disabled={isOperating}
                          className="w-full md:w-auto hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 border-slate-300"
                        >
                          Dismiss (Not Duplicate)
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => handleMerge(cluster, idx)}
                          disabled={isOperating}
                          className="w-full md:w-auto"
                        >
                          Consolidate Golden Record
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="p-6 space-y-6">
                      {/* Conflict Resolution Workspace */}
                      <div>
                        <h4 className="text-xs font-bold text-slate-400 tracking-wider uppercase mb-3">Conflict Resolution Field Picker</h4>
                        <div className="overflow-x-auto border border-slate-200 rounded-xl shadow-sm">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase">
                                <th className="p-3">Field</th>
                                {cluster.records.map((record) => (
                                  <th key={record.id} className="p-3 border-l border-slate-200 min-w-[150px]">
                                    <div className="flex items-center gap-1.5">
                                      <span className="h-5 w-5 bg-indigo-100 text-indigo-800 font-extrabold flex items-center justify-center rounded text-[10px]">
                                        {record.source[0]}
                                      </span>
                                      <div>
                                        <p className="text-slate-800 font-semibold leading-none">{record.source}</p>
                                        <span className="text-[10px] text-slate-400 font-medium">ID: {record.id}</span>
                                      </div>
                                    </div>
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                              {(["name", "email", "phone", "company"] as const).map((field) => (
                                <tr key={field} className="hover:bg-slate-50/50">
                                  <td className="p-3 font-semibold text-slate-700 capitalize w-28 bg-slate-50/30">
                                    {field}
                                  </td>
                                  {cluster.records.map((record) => {
                                    const val = record[field] || "—";
                                    const isSelected = choices[field] === record.id;
                                    const isEmpty = !record[field] || record[field] === "—";

                                    return (
                                      <td
                                        key={record.id}
                                        onClick={() => !isEmpty && handleFieldSelect(idx, field, record.id)}
                                        className={`p-3 border-l border-slate-200 transition-all cursor-pointer ${
                                          isSelected
                                            ? "bg-indigo-50/40 text-indigo-900"
                                            : isEmpty
                                            ? "text-slate-400 bg-slate-50/20 cursor-not-allowed"
                                            : "text-slate-700 hover:bg-slate-100/55"
                                        }`}
                                      >
                                        <div className="flex items-center justify-between gap-2">
                                          <span className={isSelected ? "font-bold" : ""}>{val}</span>
                                          {!isEmpty && (
                                            <div
                                              className={`h-4.5 w-4.5 rounded-full border flex items-center justify-center transition-all ${
                                                isSelected
                                                  ? "border-indigo-600 bg-indigo-600 text-white"
                                                  : "border-slate-350 bg-white"
                                              }`}
                                            >
                                              {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                                            </div>
                                          )}
                                        </div>
                                      </td>
                                    );
                                  })}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Golden Record Preview Banner */}
                      <div className="bg-gradient-to-r from-slate-50 to-indigo-50/20 p-5 rounded-xl border border-indigo-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                        <div className="space-y-1">
                          <h4 className="text-xs font-extrabold text-indigo-900 uppercase tracking-wider flex items-center gap-1.5">
                            <ShieldCheck className="h-4.5 w-4.5 text-indigo-600" />
                            <Tooltip content="This preview displays the merged master record. The system pre-selects the best fields based on priority rules, but you can override choices by clicking cells.">
                              <span className="border-b border-dashed border-indigo-400 pb-0.5 cursor-help">
                                Master Golden Record Output Preview
                              </span>
                            </Tooltip>
                          </h4>
                          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1 text-xs">
                            <span className="text-slate-700">
                              Name: <b>{previewGolden.name}</b>
                            </span>
                            <span className="text-slate-700">
                              Email: <b>{previewGolden.email}</b>
                            </span>
                            <span className="text-slate-700">
                              Phone: <b>{previewGolden.phone}</b>
                            </span>
                            <span className="text-slate-700">
                              Company: <b>{previewGolden.company}</b>
                            </span>
                          </div>
                        </div>
                        <div className="text-[10px] text-slate-400 font-semibold italic text-right">
                          Unifies {cluster.records.length} distinct system payloads
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* TAB 2: Unified Golden Records */
        <div className="space-y-6">
          {goldenRecords.length === 0 ? (
            <div className="text-center py-20 bg-white border border-slate-200 rounded-xl shadow-sm">
              <Clock className="h-16 w-16 text-slate-355 mx-auto stroke-[1.5]" />
              <h3 className="text-xl font-bold text-slate-900 mt-4 font-sans">No Golden Records Available</h3>
              <p className="text-slate-500 mt-1 max-w-sm mx-auto text-sm">
                No record consolidation has taken place yet. Scan duplicate clusters and merge them to write master records.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {goldenRecords.map((golden) => (
                <Card key={golden.id} className="hover:shadow-md transition-shadow">
                  <CardContent className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-2 flex-1">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 bg-emerald-50 rounded-xl border border-emerald-250 flex items-center justify-center text-emerald-600">
                          <User className="h-5 w-5" />
                        </div>
                        <div>
                          <h3 className="font-bold text-slate-900 text-lg leading-none">
                            {golden.name || "Unnamed Golden Record"}
                          </h3>
                          <span className="text-xs text-slate-450 mt-1 block">
                            Golden ID: <span className="font-mono font-bold text-indigo-600 bg-indigo-50 border border-indigo-100 px-1 py-0.5 rounded text-[10px]">{golden.id}</span>
                          </span>
                        </div>
                        <span className="ml-auto md:ml-0 px-2 py-0.5 bg-emerald-50 text-emerald-700 text-xs font-bold rounded border border-emerald-100">
                          {golden.confidence}% confidence
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs pt-3 border-t border-slate-100 text-slate-600">
                        <div>
                          Email: <span className="font-medium text-slate-900">{golden.email || "—"}</span>
                        </div>
                        <div>
                          Phone: <span className="font-medium text-slate-900">{golden.phone || "—"}</span>
                        </div>
                        <div>
                          Company: <span className="font-medium text-slate-900">{golden.company || "—"}</span>
                        </div>
                      </div>
                    </div>

                    <div className="md:border-l md:border-slate-200 md:pl-6 space-y-1.5 shrink-0">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Unified Sources</p>
                      <div className="flex flex-wrap gap-1">
                        {golden.sourceRecordIds.map((recId) => (
                          <span key={recId} className="px-2 py-1 bg-slate-100 border border-slate-200 text-slate-600 text-[10px] font-medium rounded">
                            Record {recId}
                          </span>
                        ))}
                      </div>
                      <p className="text-[10px] text-slate-400 pt-1">
                        Merged: {new Date(golden.createdAt).toLocaleDateString()} at {new Date(golden.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Generate stable keys for React list items
function clusterIdx(cluster: DuplicateCluster, index: number): string {
  const ids = cluster.records.map((r) => r.id).sort().join(",");
  return `${ids}-${index}`;
}
