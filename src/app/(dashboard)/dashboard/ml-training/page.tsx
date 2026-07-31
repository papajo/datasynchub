"use client";

import { useEffect, useState } from "react";
import {
  BrainCircuit,
  CheckCircle,
  XCircle,
  HelpCircle,
  TrendingUp,
  RefreshCw,
  Award,
  Database,
  ArrowRight,
  Sparkles,
  Layers,
  ChevronRight,
  ShieldCheck,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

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

interface UncertainPair {
  record1: RawRecord;
  record2: RawRecord;
  confidence: number;
}

interface MLStatus {
  status: "default" | "trained";
  labeledPairsCount: number;
  weights: number[];
  bias: number;
}

const FEATURE_NAMES = [
  "Name Similarity",
  "Exact Email Match",
  "Corporate Email Domain Match",
  "Exact Phone Match",
  "Company Name Match",
];

export default function MLTrainingPage() {
  const [status, setStatus] = useState<MLStatus | null>(null);
  const [pairs, setPairs] = useState<UncertainPair[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [training, setTraining] = useState(false);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const getJson = async (res: Response, fallback: any) => {
    try {
      const text = await res.text();
      return text ? JSON.parse(text) : fallback;
    } catch (_) {
      return fallback;
    }
  };

  const fetchData = async () => {
    try {
      setLoading(true);
      const [statusRes, pairsRes] = await Promise.all([
        fetch(`${API_BASE}/ml/status`),
        fetch(`${API_BASE}/ml/uncertain-pairs`),
      ]);

      if (!statusRes.ok || !pairsRes.ok) {
        throw new Error("Failed to load machine learning status");
      }

      const statusData = await getJson(statusRes, null);
      const pairsData = await getJson(pairsRes, { pairs: [] });

      setStatus(statusData);
      setPairs(pairsData.pairs || []);
      setError(null);
    } catch (err: any) {
      console.error(err);
      setError("Unable to connect to the backend ML service. Verify the API is online.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const currentPair = pairs[0];

  const handleLabel = async (label: 0 | 1) => {
    if (!currentPair) return;
    try {
      setActionLoading(true);
      const res = await fetch(`${API_BASE}/ml/label`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recordId1: currentPair.record1.id,
          recordId2: currentPair.record2.id,
          label,
          actor: "Admin Active Learning",
        }),
      });

      if (!res.ok) {
        throw new Error("Failed to save label");
      }

      // Optimistically increment local count
      if (status) {
        setStatus({
          ...status,
          labeledPairsCount: status.labeledPairsCount + 1,
        });
      }

      setSuccessMsg(label === 1 ? "Pair marked as a MATCH" : "Pair marked as DISTINCT");
      setTimeout(() => setSuccessMsg(null), 2000);

      // Load next pair
      setPairs((prev) => prev.slice(1));

      // If we are out of pre-fetched pairs, query backend
      if (pairs.length <= 2) {
        const pairsRes = await fetch(`${API_BASE}/ml/uncertain-pairs`);
        const pairsData = await getJson(pairsRes, { pairs: [] });
        // merge unique pairs
        setPairs((prev) => {
          const ids = new Set(prev.map((p) => `${p.record1.id}-${p.record2.id}`));
          const uniqueNew = (pairsData.pairs || []).filter(
            (p: UncertainPair) => !ids.has(`${p.record1.id}-${p.record2.id}`)
          );
          return [...prev, ...uniqueNew];
        });
      }
    } catch (err: any) {
      alert(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleRetrain = async () => {
    try {
      setTraining(true);
      const res = await fetch(`${API_BASE}/ml/train`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actor: "Admin Active Learning",
        }),
      });

      if (!res.ok) {
        const errData = await getJson(res, {});
        throw new Error(errData?.error?.message || "Retraining failed");
      }

      const data = await getJson(res, {});
      setAccuracy(data.accuracy);
      setSuccessMsg(`Model successfully retrained with ${Math.round(data.accuracy * 100)}% accuracy!`);
      setTimeout(() => setSuccessMsg(null), 5000);

      // Refresh status to load new weights
      await fetchData();
    } catch (err: any) {
      alert(`Retraining error: ${err.message}`);
    } finally {
      setTraining(false);
    }
  };

  // Compare helper to highlight matching values
  const isMatchValue = (val1: string | null, val2: string | null) => {
    if (!val1 || !val2 || val1 === "—" || val2 === "—") return false;
    return val1.trim().toLowerCase() === val2.trim().toLowerCase();
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
            <BrainCircuit className="h-8 w-8 text-indigo-650" />
            ML Training & Active Learning
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1">
            Improve linkage accuracy by training a Logistic Regression classifier on ambiguous record pairs.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={fetchData} disabled={loading} className="gap-2">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Sync Status
          </Button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 flex items-center gap-2">
          <XCircle className="h-5 w-5 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-100 text-emerald-800 rounded-xl flex items-center gap-2 shadow-sm animate-pulse">
          <CheckCircle className="h-5 w-5 shrink-0 text-emerald-600" />
          <span className="text-sm font-semibold">{successMsg}</span>
        </div>
      )}

      {/* Main Grid: Labeling Interface on Left, Model Weights on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Hand: Pair Labeling Workspace */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="border-slate-200 shadow-md">
            <CardHeader className="bg-slate-50/50 border-b border-slate-100 p-5">
              <div className="flex justify-between items-center">
                <div>
                  <CardTitle>Active Learning Loop</CardTitle>
                  <CardDescription>
                    Review the pair below. Your decision retrains the classifier's priority logic.
                  </CardDescription>
                </div>
                {currentPair && (
                  <span className="px-3 py-1 bg-indigo-50 border border-indigo-150 text-indigo-700 text-xs font-black rounded-full shadow-sm">
                    {currentPair.confidence}% Match Estimate
                  </span>
                )}
              </div>
            </CardHeader>
            <CardContent className="p-6">
              {loading ? (
                <div className="flex justify-center py-20">
                  <RefreshCw className="h-8 w-8 text-indigo-650 animate-spin" />
                </div>
              ) : !currentPair ? (
                <div className="text-center py-16 bg-slate-50 border border-dashed border-slate-200 rounded-xl">
                  <CheckCircle className="h-14 w-14 text-emerald-500 mx-auto stroke-[1.5]" />
                  <h3 className="text-lg font-bold text-slate-900 mt-4">Uncertainty Pool Empty</h3>
                  <p className="text-slate-500 text-xs mt-1 max-w-sm mx-auto">
                    The active learning queue has no ambiguous pairs left to review. The model is highly confident about all remaining relations.
                  </p>
                </div>
              ) : (
                <div className="space-y-8">
                  {/* Side-by-side Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 relative">
                    {/* Record 1 */}
                    <div className="p-5 border border-slate-200 rounded-xl bg-white shadow-sm space-y-4">
                      <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Candidate Record A</span>
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-600 text-[10px] font-semibold rounded">
                          {currentPair.record1.source}
                        </span>
                      </div>
                      <div className="space-y-3 text-sm">
                        <div>
                          <label className="text-[10px] font-bold text-slate-450 uppercase block">Name</label>
                          <p className={`font-semibold ${isMatchValue(currentPair.record1.name, currentPair.record2.name) ? "text-emerald-700 font-extrabold" : "text-slate-800"}`}>
                            {currentPair.record1.name || "—"}
                          </p>
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-450 uppercase block">Email</label>
                          <p className={`font-semibold ${isMatchValue(currentPair.record1.email, currentPair.record2.email) ? "text-emerald-700 font-extrabold" : "text-slate-800"}`}>
                            {currentPair.record1.email || "—"}
                          </p>
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-450 uppercase block">Phone</label>
                          <p className={`font-semibold ${isMatchValue(currentPair.record1.phone, currentPair.record2.phone) ? "text-emerald-700 font-extrabold" : "text-slate-800"}`}>
                            {currentPair.record1.phone || "—"}
                          </p>
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-450 uppercase block">Company</label>
                          <p className={`font-semibold ${isMatchValue(currentPair.record1.company, currentPair.record2.company) ? "text-emerald-700 font-extrabold" : "text-slate-800"}`}>
                            {currentPair.record1.company || "—"}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Record 2 */}
                    <div className="p-5 border border-slate-200 rounded-xl bg-white shadow-sm space-y-4">
                      <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Candidate Record B</span>
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-600 text-[10px] font-semibold rounded">
                          {currentPair.record2.source}
                        </span>
                      </div>
                      <div className="space-y-3 text-sm">
                        <div>
                          <label className="text-[10px] font-bold text-slate-450 uppercase block">Name</label>
                          <p className={`font-semibold ${isMatchValue(currentPair.record1.name, currentPair.record2.name) ? "text-emerald-700 font-extrabold" : "text-slate-800"}`}>
                            {currentPair.record2.name || "—"}
                          </p>
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-450 uppercase block">Email</label>
                          <p className={`font-semibold ${isMatchValue(currentPair.record1.email, currentPair.record2.email) ? "text-emerald-700 font-extrabold" : "text-slate-800"}`}>
                            {currentPair.record2.email || "—"}
                          </p>
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-450 uppercase block">Phone</label>
                          <p className={`font-semibold ${isMatchValue(currentPair.record1.phone, currentPair.record2.phone) ? "text-emerald-700 font-extrabold" : "text-slate-800"}`}>
                            {currentPair.record2.phone || "—"}
                          </p>
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-450 uppercase block">Company</label>
                          <p className={`font-semibold ${isMatchValue(currentPair.record1.company, currentPair.record2.company) ? "text-emerald-700 font-extrabold" : "text-slate-800"}`}>
                            {currentPair.record2.company || "—"}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Actions Drawer */}
                  <div className="pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <button
                      onClick={() => setPairs((prev) => prev.slice(1))}
                      className="text-xs font-semibold text-slate-450 hover:text-slate-700 flex items-center gap-1 cursor-pointer"
                    >
                      <HelpCircle className="h-4 w-4" />
                      Skip for now
                    </button>

                    <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
                      <Button
                        variant="danger"
                        onClick={() => handleLabel(0)}
                        disabled={actionLoading}
                        className="gap-2 w-full sm:w-auto cursor-pointer"
                      >
                        <XCircle className="h-4 w-4" />
                        Distinct Records
                      </Button>
                      <Button
                        variant="primary"
                        onClick={() => handleLabel(1)}
                        disabled={actionLoading}
                        className="bg-emerald-600 hover:bg-emerald-750 text-white gap-2 w-full sm:w-auto cursor-pointer"
                      >
                        <CheckCircle className="h-4 w-4" />
                        Confirm Match
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Hand: Model Statistics & Weights */}
        <div className="space-y-6">
          <Card className="border-indigo-100 shadow-md">
            <CardHeader className="border-b border-slate-100 bg-slate-50/50">
              <CardTitle className="text-sm font-extrabold text-indigo-900 uppercase tracking-wider flex items-center gap-2">
                <Layers className="h-4.5 w-4.5 text-indigo-650" />
                Classifier Ranks & Weights
              </CardTitle>
              <CardDescription className="text-xs">
                Real-time features weights calculated by the active learning optimizer.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6 space-y-6">
              {loading || !status ? (
                <div className="flex justify-center py-10">
                  <RefreshCw className="h-6 w-6 text-slate-350 animate-spin" />
                </div>
              ) : (
                <div className="space-y-5">
                  {/* KPI Status */}
                  <div className="grid grid-cols-2 gap-4 border-b border-slate-100 pb-5">
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase block">Training Pairs</span>
                      <span className="text-xl font-bold text-slate-800">{status.labeledPairsCount}</span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase block">Engine Mode</span>
                      <span className={`inline-flex items-center gap-1 text-xs font-bold capitalize mt-0.5 ${
                        status.status === "trained" ? "text-emerald-700" : "text-indigo-650"
                      }`}>
                        <Sparkles className="h-3 w-3" />
                        {status.status} Model
                      </span>
                    </div>
                  </div>

                  {/* Weights Bars */}
                  <div className="space-y-3.5">
                    <h4 className="text-xs font-extrabold text-slate-400 uppercase tracking-wider">Feature Influence</h4>
                    {status.weights.map((w, idx) => {
                      const name = FEATURE_NAMES[idx];
                      // Normalize weight to a percentage for visual width (max weight usually around 3.5)
                      const maxVal = Math.max(...status.weights.map(Math.abs), 2.5);
                      const widthPercent = Math.min(Math.round((Math.abs(w) / maxVal) * 100), 100);

                      return (
                        <div key={idx} className="space-y-1 text-xs">
                          <div className="flex justify-between font-medium">
                            <span className="text-slate-650">{name}</span>
                            <span className="font-mono font-bold text-slate-900">{w.toFixed(2)}</span>
                          </div>
                          <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                            <div
                              className="bg-indigo-650 h-2 rounded-full transition-all duration-500"
                              style={{ width: `${widthPercent}%` }}
                            ></div>
                          </div>
                        </div>
                      );
                    })}
                    <div className="flex justify-between text-[10px] text-slate-400 font-semibold pt-1">
                      <span>Bias Intercept:</span>
                      <span className="font-mono">{status.bias.toFixed(2)}</span>
                    </div>
                  </div>

                  {/* Training triggers */}
                  <div className="pt-4 border-t border-slate-100 space-y-3">
                    <Button
                      onClick={handleRetrain}
                      disabled={training || status.labeledPairsCount < 2}
                      className="w-full text-xs font-semibold gap-2 py-2 cursor-pointer"
                    >
                      {training ? (
                        <>
                          <RefreshCw className="h-4 w-4 animate-spin" />
                          Recalculating Weights...
                        </>
                      ) : (
                        <>
                          <BrainCircuit className="h-4 w-4" />
                          Retrain Machine Learning Model
                        </>
                      )}
                    </Button>

                    {status.labeledPairsCount < 2 ? (
                      <p className="text-[10px] text-rose-500 text-center italic leading-tight">
                        ⚠️ Please label at least 2 pairs in the workspace to enable retraining.
                      </p>
                    ) : (
                      <p className="text-[10px] text-slate-400 text-center italic leading-tight">
                        Retraining takes under 10ms and immediately updates the active threshold scan.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Compliance Card */}
          <Card className="bg-slate-900 border-slate-800 text-white">
            <CardContent className="pt-6 space-y-4">
              <h3 className="text-base font-bold flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-emerald-400" />
                Auditable & Explainable
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Unlike deep-learning black boxes, Logistic Regression provides mathematical proofs for every linkage decision. You can audit precisely why two customer records were unified.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
