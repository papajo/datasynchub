"use client";

import { useState } from "react";
import {
  UploadCloud,
  FileSpreadsheet,
  Terminal,
  Play,
  Database,
  CheckCircle,
  XCircle,
  FileText,
  Loader,
  ArrowRight,
  ArrowDown,
  Activity,
  AlertTriangle,
  Code2,
  Table,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api";

const PYTHON_TEMPLATE = `# Python ETL Data Ingestion Script
# Write a script that prints a JSON array of records to stdout.
import json
import urllib.request
import time

print("Fetching latest leads from Shopify/CRM...")
time.sleep(0.5)  # Simulate network latency

# In real life, you could query external APIs:
# response = urllib.request.urlopen("https://api.crm.com/leads")
# data = json.loads(response.read())

leads = [
  {
    "name": "Sarah Connor",
    "email": "sconnor@cyberdyne.co",
    "phone": "+1 555-1984",
    "company": "Cyberdyne Systems",
    "source": "Python ETL Script"
  },
  {
    "name": "John Connor",
    "email": "jconnor@resistance.net",
    "phone": "+1 555-1991",
    "company": "The Resistance",
    "source": "Python ETL Script"
  }
]

print("Successfully fetched records.")
# The final line must print the JSON list:
print(json.dumps(leads))
`;

const SQL_TEMPLATE = `-- SQL console query
-- Run query updates or select records directly.
SELECT id, name, email, phone, company, source, status, created_at 
FROM raw_records 
ORDER BY created_at DESC 
LIMIT 10;
`;

export default function IngestionPage() {
  const [activeTab, setActiveTab] = useState<"csv" | "python" | "sql">("csv");
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // CSV Ingestion States
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvRows, setCsvRows] = useState<string[][]>([]);
  const [mappings, setMappings] = useState<Record<string, number>>({
    name: -1,
    email: -1,
    phone: -1,
    company: -1,
    source: -1,
  });

  // Python Ingestion States
  const [pythonScript, setPythonScript] = useState(PYTHON_TEMPLATE);
  const [pythonLogs, setPythonLogs] = useState<string>("");
  const [pythonRecords, setPythonRecords] = useState<any[]>([]);

  // SQL States
  const [sqlQuery, setSqlQuery] = useState(SQL_TEMPLATE);
  const [sqlResult, setSqlResult] = useState<{ columns: string[]; rows: any[] } | null>(null);
  const [sqlWriteResult, setSqlWriteResult] = useState<{ changes: number; lastInsertRowid: number } | null>(null);

  // Simple CSV Parser
  const parseCSV = (text: string): string[][] => {
    const lines: string[][] = [];
    let row: string[] = [""];
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      const nextChar = text[i + 1];
      if (char === '"') {
        if (inQuotes && nextChar === '"') {
          row[row.length - 1] += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === "," && !inQuotes) {
        row.push("");
      } else if ((char === "\r" || char === "\n") && !inQuotes) {
        if (char === "\r" && nextChar === "\n") {
          i++;
        }
        lines.push(row);
        row = [""];
      } else {
        row[row.length - 1] += char;
      }
    }
    if (row.length > 1 || row[0] !== "") {
      lines.push(row);
    }
    return lines;
  };

  const handleCsvFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setCsvFile(file);
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const parsed = parseCSV(text);
      if (parsed.length > 0) {
        const headers = parsed[0].map((h) => h.trim());
        setCsvHeaders(headers);
        setCsvRows(parsed.slice(1).filter((r) => r.length > 1 || r[0] !== ""));

        // Auto-map columns based on common names
        const newMappings = { name: -1, email: -1, phone: -1, company: -1, source: -1 };
        headers.forEach((h, idx) => {
          const norm = h.toLowerCase();
          if (norm.includes("name") || norm === "customer" || norm === "lead") newMappings.name = idx;
          else if (norm.includes("email") || norm.includes("mail")) newMappings.email = idx;
          else if (norm.includes("phone") || norm.includes("tel") || norm.includes("mobile")) newMappings.phone = idx;
          else if (norm.includes("company") || norm.includes("org") || norm.includes("business")) newMappings.company = idx;
          else if (norm.includes("source") || norm.includes("origin")) newMappings.source = idx;
        });
        setMappings(newMappings);
      }
    };
    reader.readAsText(file);
  };

  const handleCsvSubmit = async () => {
    if (mappings.name === -1 && mappings.email === -1) {
      setErrorMsg("Please map at least Name or Email to proceed with import.");
      return;
    }

    try {
      setLoading(true);
      setErrorMsg(null);

      // Translate rows to records using column mappings
      const records = csvRows.map((row) => {
        const nameVal = mappings.name !== -1 ? row[mappings.name] : "";
        const emailVal = mappings.email !== -1 ? row[mappings.email] : "";
        const phoneVal = mappings.phone !== -1 ? row[mappings.phone] : "";
        const companyVal = mappings.company !== -1 ? row[mappings.company] : "";
        const sourceVal = mappings.source !== -1 ? row[mappings.source] : "CSV File Upload";

        return {
          name: nameVal || null,
          email: emailVal || null,
          phone: phoneVal || null,
          company: companyVal || null,
          source: sourceVal || "CSV Upload",
        };
      });

      const res = await fetch(`${API_BASE}/ingest/csv`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ records, actor: "CSV Upload Center" }),
      });

      if (!res.ok) {
        throw new Error("Failed to upload records");
      }

      const data = await res.json();
      setSuccessMsg(`Successfully imported ${data.count} records from CSV.`);
      setCsvFile(null);
      setCsvHeaders([]);
      setCsvRows([]);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handlePythonExecute = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      setPythonLogs("Executing script...");
      setPythonRecords([]);

      const res = await fetch(`${API_BASE}/ingest/python`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ script: pythonScript, actor: "Python Console" }),
      });

      const data = await res.json();

      if (!res.ok) {
        setPythonLogs(data.error?.message || "Execution failed.");
        throw new Error(data.error?.message || "Script execution failed");
      }

      setPythonLogs(data.logs || "Script completed successfully with empty log.");
      setPythonRecords(data.records || []);
      setSuccessMsg(`Successfully executed Python script. Imported ${data.count} records.`);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSqlExecute = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      setSqlResult(null);
      setSqlWriteResult(null);

      const res = await fetch(`${API_BASE}/ingest/sql`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: sqlQuery, actor: "SQL Sandbox" }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || "SQL Error");
      }

      if (data.type === "select") {
        const columns = data.rows.length > 0 ? Object.keys(data.rows[0]) : [];
        setSqlResult({ columns, rows: data.rows });
        setSuccessMsg(`Query returned ${data.count} rows.`);
      } else {
        setSqlWriteResult({
          changes: data.changes,
          lastInsertRowid: data.lastInsertRowid,
        });
        setSuccessMsg(`SQL statement executed. ${data.changes} rows modified.`);
      }
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-12">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
          <UploadCloud className="h-8 w-8 text-indigo-650" />
          Raw Data Ingestion Center
        </h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1">
          Import profiles into your master database from files, Python ETL scripts, or raw SQL.
        </p>
      </div>

      {successMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-100 text-emerald-850 dark:bg-emerald-950/20 dark:border-emerald-800/20 dark:text-emerald-450 rounded-xl flex items-center gap-2 shadow-sm animate-pulse">
          <CheckCircle className="h-5 w-5 shrink-0 text-emerald-600" />
          <span className="text-sm font-semibold">{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 dark:bg-rose-950/20 dark:border-rose-800/20 dark:text-rose-450 rounded-xl flex items-center gap-2">
          <XCircle className="h-5 w-5 shrink-0 text-rose-600" />
          <span className="text-sm">{errorMsg}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800">
        <button
          onClick={() => {
            setActiveTab("csv");
            setErrorMsg(null);
            setSuccessMsg(null);
          }}
          className={`px-6 py-3 border-b-2 text-sm font-bold flex items-center gap-2 cursor-pointer transition-all ${
            activeTab === "csv"
              ? "border-indigo-600 text-indigo-600 dark:text-white"
              : "border-transparent text-slate-400 hover:text-slate-600"
          }`}
        >
          <FileSpreadsheet className="h-4.5 w-4.5" />
          CSV File Upload
        </button>
        <button
          onClick={() => {
            setActiveTab("python");
            setErrorMsg(null);
            setSuccessMsg(null);
          }}
          className={`px-6 py-3 border-b-2 text-sm font-bold flex items-center gap-2 cursor-pointer transition-all ${
            activeTab === "python"
              ? "border-indigo-600 text-indigo-600 dark:text-white"
              : "border-transparent text-slate-400 hover:text-slate-600"
          }`}
        >
          <Code2 className="h-4.5 w-4.5" />
          Python ETL Executor
        </button>
        <button
          onClick={() => {
            setActiveTab("sql");
            setErrorMsg(null);
            setSuccessMsg(null);
          }}
          className={`px-6 py-3 border-b-2 text-sm font-bold flex items-center gap-2 cursor-pointer transition-all ${
            activeTab === "sql"
              ? "border-indigo-600 text-indigo-600 dark:text-white"
              : "border-transparent text-slate-400 hover:text-slate-600"
          }`}
        >
          <Database className="h-4.5 w-4.5" />
          SQL Query Sandbox
        </button>
      </div>

      {/* CSV Ingestion Panel */}
      {activeTab === "csv" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>CSV Data Mapper</CardTitle>
                <CardDescription>
                  Upload your spreadsheet file, map columns to target fields, and ingest records.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {!csvFile ? (
                  <div className="border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center hover:border-indigo-400 cursor-pointer relative transition-all">
                    <input
                      type="file"
                      accept=".csv"
                      onChange={handleCsvFileChange}
                      className="absolute inset-0 opacity-0 cursor-pointer"
                    />
                    <UploadCloud className="h-12 w-12 text-slate-400 mx-auto stroke-[1.5]" />
                    <h4 className="text-sm font-bold text-slate-800 dark:text-white mt-4">Choose a CSV File</h4>
                    <p className="text-xs text-slate-400 mt-1">Drag and drop or click to browse files.</p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    <div className="p-4 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <FileText className="h-8 w-8 text-indigo-600" />
                        <div>
                          <p className="text-sm font-bold text-slate-850 dark:text-white">{csvFile.name}</p>
                          <p className="text-xs text-slate-400">
                            {(csvFile.size / 1024).toFixed(1)} KB • {csvRows.length} records found
                          </p>
                        </div>
                      </div>
                      <Button variant="outline" size="sm" onClick={() => setCsvFile(null)}>
                        Change File
                      </Button>
                    </div>

                    {/* Mapping Grid */}
                    <div className="space-y-4">
                      <h4 className="text-xs font-extrabold text-slate-400 uppercase tracking-wider">
                        Map Columns to Database Fields
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 dark:bg-slate-900/50 p-4 border border-slate-200 dark:border-slate-800 rounded-xl">
                        {["name", "email", "phone", "company", "source"].map((field) => (
                          <div key={field} className="space-y-1">
                            <label className="text-xs font-bold text-slate-650 dark:text-slate-300 capitalize">
                              {field} Field
                            </label>
                            <select
                              value={mappings[field]}
                              onChange={(e) =>
                                setMappings({ ...mappings, [field]: parseInt(e.target.value) })
                              }
                              className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2 text-xs rounded-lg text-slate-700 dark:text-white cursor-pointer"
                            >
                              <option value={-1}>— None —</option>
                              {csvHeaders.map((header, idx) => (
                                <option key={idx} value={idx}>
                                  {header} (Col {idx + 1})
                                </option>
                              ))}
                            </select>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Preview Table */}
                    <div className="space-y-3">
                      <h4 className="text-xs font-extrabold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                        <Table className="h-4 w-4" />
                        Preview Data Mapping
                      </h4>
                      <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto bg-white dark:bg-slate-900">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 text-slate-400 font-bold uppercase">
                            <tr>
                              <th className="p-3">Name</th>
                              <th className="p-3">Email</th>
                              <th className="p-3">Phone</th>
                              <th className="p-3">Company</th>
                              <th className="p-3">Source</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-650 dark:text-slate-350">
                            {csvRows.slice(0, 3).map((row, rowIdx) => (
                              <tr key={rowIdx}>
                                <td className="p-3 font-semibold text-slate-800 dark:text-white">
                                  {mappings.name !== -1 ? row[mappings.name] : "—"}
                                </td>
                                <td className="p-3">{mappings.email !== -1 ? row[mappings.email] : "—"}</td>
                                <td className="p-3">{mappings.phone !== -1 ? row[mappings.phone] : "—"}</td>
                                <td className="p-3">{mappings.company !== -1 ? row[mappings.company] : "—"}</td>
                                <td className="p-3">
                                  <span className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-[10px] rounded font-semibold text-slate-550">
                                    {mappings.source !== -1 ? row[mappings.source] : "CSV Import"}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div className="flex justify-end pt-4 border-t border-slate-100 dark:border-slate-800">
                      <Button onClick={handleCsvSubmit} disabled={loading} className="gap-2 cursor-pointer">
                        {loading && <Loader className="h-4 w-4 animate-spin" />}
                        Ingest {csvRows.length} Records
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
          <div>
            <Card className="bg-slate-900 border-slate-850 text-white">
              <CardContent className="pt-6 space-y-4">
                <h3 className="text-base font-bold flex items-center gap-2 text-indigo-400">
                  <AlertTriangle className="h-5 w-5" />
                  Ingestion Checklist
                </h3>
                <ul className="text-xs text-slate-400 space-y-2.5 list-disc pl-4">
                  <li>CSV must contain a header row (first line).</li>
                  <li>Verify mapping to prevent placing names in email fields.</li>
                  <li>Ingested records will instantly trigger the backend duplicate-detection loop.</li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Python Ingestion Panel */}
      {activeTab === "python" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Python Script Editor</CardTitle>
                <CardDescription>
                  Write an ETL script to pull profiles from an external API or file source.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="border border-slate-250 dark:border-slate-800 rounded-xl overflow-hidden shadow-inner">
                  <textarea
                    value={pythonScript}
                    onChange={(e) => setPythonScript(e.target.value)}
                    rows={16}
                    className="w-full bg-slate-950 text-emerald-450 p-4 font-mono text-xs leading-relaxed outline-none border-none resize-none"
                    spellCheck={false}
                  />
                </div>
                <div className="flex justify-end">
                  <Button onClick={handlePythonExecute} disabled={loading} className="gap-2 cursor-pointer">
                    <Play className="h-4 w-4 fill-current" />
                    Execute Script & Ingest
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Console Output */}
            <Card>
              <CardHeader className="bg-slate-900 text-white p-4 rounded-t-xl">
                <div className="flex items-center gap-2">
                  <Terminal className="h-4.5 w-4.5 text-indigo-400" />
                  <CardTitle className="text-sm font-semibold text-white">Console Logs</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="bg-slate-950 p-4 font-mono text-xs text-slate-350 whitespace-pre-wrap rounded-b-xl border border-slate-900 shadow-inner">
                {pythonLogs || "Press Execute to run your script. Logs will print here..."}
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            {/* Output preview */}
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Ingested Preview</CardTitle>
              </CardHeader>
              <CardContent className="p-4 space-y-3">
                {pythonRecords.length === 0 ? (
                  <div className="text-center py-10 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-400">
                    No records imported yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    <span className="text-[10px] font-extrabold uppercase text-indigo-650 bg-indigo-50 dark:bg-indigo-950/20 px-2 py-1 rounded">
                      Sample Imported Records
                    </span>
                    {pythonRecords.map((r, idx) => (
                      <div key={idx} className="p-3 border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 rounded-lg text-xs space-y-1">
                        <p className="font-bold text-slate-800 dark:text-white">{r.name}</p>
                        <p className="text-slate-500 font-mono">{r.email}</p>
                        <p className="text-slate-400">{r.company}</p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* SQL Ingestion Panel */}
      {activeTab === "sql" && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>SQL Sandbox</CardTitle>
              <CardDescription>
                Execute direct SQL queries against the local catalog. Supports SELECT and DML writes.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="border border-slate-250 dark:border-slate-800 rounded-xl overflow-hidden shadow-inner">
                <textarea
                  value={sqlQuery}
                  onChange={(e) => setSqlQuery(e.target.value)}
                  rows={8}
                  className="w-full bg-slate-950 text-indigo-300 p-4 font-mono text-xs leading-relaxed outline-none border-none resize-none"
                  spellCheck={false}
                />
              </div>
              <div className="flex justify-end">
                <Button onClick={handleSqlExecute} disabled={loading} className="gap-2 cursor-pointer">
                  <Play className="h-4 w-4 fill-current" />
                  Run SQL Command
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* SQL Output Results */}
          {sqlResult && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Query Results ({sqlResult.rows.length} rows)</CardTitle>
              </CardHeader>
              <CardContent className="p-0 border-t border-slate-200 dark:border-slate-800 overflow-x-auto bg-white dark:bg-slate-900">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 text-slate-450 font-bold uppercase">
                    <tr>
                      {sqlResult.columns.map((col) => (
                        <th key={col} className="p-3">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-650 dark:text-slate-350">
                    {sqlResult.rows.length === 0 ? (
                      <tr>
                        <td colSpan={sqlResult.columns.length || 1} className="p-6 text-center text-slate-400">
                          Query returned zero rows.
                        </td>
                      </tr>
                    ) : (
                      sqlResult.rows.map((row, idx) => (
                        <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-all">
                          {sqlResult.columns.map((col) => (
                            <td key={col} className="p-3 font-mono">
                              {row[col] === null || row[col] === undefined ? (
                                <span className="text-slate-300 italic">null</span>
                              ) : (
                                row[col].toString()
                              )}
                            </td>
                          ))}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}

          {sqlWriteResult && (
            <Card className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <CardContent className="p-6 flex items-center gap-3">
                <CheckCircle className="h-8 w-8 text-emerald-600" />
                <div>
                  <h4 className="text-sm font-bold text-slate-800 dark:text-white">Transaction Success</h4>
                  <p className="text-xs text-slate-500">
                    Rows modified: <span className="font-bold text-slate-800 dark:text-white">{sqlWriteResult.changes}</span> • Last inserted row ID: <span className="font-bold text-slate-800 dark:text-white">{sqlWriteResult.lastInsertRowid}</span>
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
