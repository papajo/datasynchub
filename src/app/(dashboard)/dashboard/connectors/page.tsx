"use client";

import { useState } from "react";
import {
  Cable,
  Plus,
  Search,
  CheckCircle,
  AlertCircle,
  HelpCircle,
  Sliders,
  Settings,
  ArrowRight,
  Code,
  Zap,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";

interface Connector {
  id: string;
  name: string;
  category: "E-Commerce" | "CRM" | "Payments" | "ERP" | "Database" | "Custom";
  logo: string;
  status: "connected" | "disconnected" | "syncing" | "needs_auth";
  recordsSynced: number;
  lastSynced: string;
}

const INITIAL_CONNECTORS: Connector[] = [
  { id: "shopify", name: "Shopify", category: "E-Commerce", logo: "🛒", status: "connected", recordsSynced: 3412, lastSynced: "10 minutes ago" },
  { id: "salesforce", name: "Salesforce", category: "CRM", logo: "☁️", status: "connected", recordsSynced: 5912, lastSynced: "4 minutes ago" },
  { id: "stripe", name: "Stripe", category: "Payments", logo: "💳", status: "connected", recordsSynced: 8121, lastSynced: "12 minutes ago" },
  { id: "netsuite", name: "NetSuite", category: "ERP", logo: "📈", status: "connected", recordsSynced: 1204, lastSynced: "1 hour ago" },
  { id: "hubspot", name: "HubSpot", category: "CRM", logo: "🧡", status: "disconnected", recordsSynced: 0, lastSynced: "Never" },
  { id: "zendesk", name: "Zendesk", category: "Custom", logo: "💚", status: "needs_auth", recordsSynced: 0, lastSynced: "Never" },
  { id: "postgres", name: "PostgreSQL Database", category: "Database", logo: "🐘", status: "disconnected", recordsSynced: 0, lastSynced: "Never" },
  { id: "mysql", name: "MySQL Database", category: "Database", logo: "🐬", status: "disconnected", recordsSynced: 0, lastSynced: "Never" },
];

export default function ConnectorsPage() {
  const [connectors, setConnectors] = useState<Connector[]>(INITIAL_CONNECTORS);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("All");

  // Custom API endpoint builder states
  const [apiMethod, setApiMethod] = useState("POST");
  const [apiUrl, setApiUrl] = useState("https://api.datasynchub.com/v1/ingest");
  const [authHeader, setAuthHeader] = useState("Bearer dsh_live_83kda...");
  const [customKey, setCustomKey] = useState("");
  const [customVal, setCustomVal] = useState("");
  const [builderOutput, setBuilderOutput] = useState<string | null>(null);

  const categories = ["All", "E-Commerce", "CRM", "Payments", "ERP", "Database", "Custom"];

  const handleGenerateWebhook = (e: React.FormEvent) => {
    e.preventDefault();
    setBuilderOutput(`// cURL Example to ingest data into DataSyncHub
curl -X ${apiMethod} ${apiUrl} \\
  -H "Authorization: ${authHeader}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "records": [
      {
        "source": "Custom API Builder",
        "name": "Alex Mercer",
        "email": "alex.m@example.com",
        "phone": "+1 555-9012",
        "company": "Mercer Tech Solutions"
      }
    ],
    "actor": "api_webhook"
  }'`);
  };

  const handleConnect = (id: string) => {
    setConnectors(
      connectors.map((c) => {
        if (c.id === id) {
          return {
            ...c,
            status: c.status === "connected" ? "disconnected" : "connected",
            recordsSynced: c.status === "connected" ? 0 : Math.floor(Math.random() * 5000) + 500,
            lastSynced: c.status === "connected" ? "Never" : "Just now",
          };
        }
        return c;
      })
    );
  };

  const filtered = connectors.filter((c) => {
    const matchesSearch = c.name.toLowerCase().includes(searchQuery.toLowerCase()) || c.category.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCat = activeCategory === "All" || c.category === activeCategory;
    return matchesSearch && matchesCat;
  });

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-12">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">Source Connectors</h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1">
          Synchronize{" "}
          <Tooltip content="A data catalog is an organized inventory of data assets in an organization. In DataSyncHub, synchronizing catalogs from Shopify, Stripe, etc., builds a single 'Unified Catalog' mapping schemas and structures of all sources.">
            <span className="border-b border-dashed border-slate-400 pb-0.5 font-medium text-slate-700 dark:text-slate-300 cursor-help">
              data catalogs
            </span>
          </Tooltip>{" "}
          from popular business apps or expose incoming webhooks and custom APIs.
        </p>
      </div>

      {/* Categories & Search */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-4 border border-slate-200 rounded-xl shadow-sm">
        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg cursor-pointer transition-colors ${
                activeCategory === cat
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 hover:bg-slate-200 text-slate-700"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-2.5 h-4.5 w-4.5 text-slate-450" />
          <input
            type="text"
            placeholder="Search integrations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
          />
        </div>
      </div>

      {/* Directory Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {filtered.map((connector) => {
          const statusConfig = {
            connected: { label: "Connected", class: "bg-emerald-50 text-emerald-700 border-emerald-100", dot: "bg-emerald-500" },
            disconnected: { label: "Disconnected", class: "bg-slate-100 text-slate-500 border-slate-200", dot: "bg-slate-400" },
            syncing: { label: "Syncing", class: "bg-indigo-50 text-indigo-700 border-indigo-100", dot: "bg-indigo-500 animate-ping" },
            needs_auth: { label: "Action Required", class: "bg-amber-50 text-amber-700 border-amber-100", dot: "bg-amber-500" },
          };
          const conf = statusConfig[connector.status];

          return (
            <Card key={connector.id} className="flex flex-col justify-between hover:-translate-y-0.5 transition-transform duration-200">
              <CardHeader className="flex flex-row items-center justify-between p-5 pb-3">
                <span className="text-3xl">{connector.logo}</span>
                <span className={`px-2 py-0.5 border text-[10px] font-bold rounded-full flex items-center gap-1.5 leading-none ${conf.class}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${conf.dot}`}></span>
                  {conf.label}
                </span>
              </CardHeader>
              <CardContent className="px-5 pb-5 pt-2 flex-1 flex flex-col justify-between space-y-4">
                <div>
                  <h3 className="font-bold text-slate-900 text-base">{connector.name}</h3>
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                    {connector.category}
                  </span>
                  <div className="mt-3.5 space-y-1 text-xs text-slate-500">
                    <div className="flex justify-between">
                      <span>Records Synced:</span>
                      <span className="font-semibold text-slate-800">{connector.recordsSynced.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Last Run:</span>
                      <span className="font-medium text-slate-600">{connector.lastSynced}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button className="p-1.5 text-slate-400 hover:text-slate-950 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer">
                    <Settings className="h-4.5 w-4.5" />
                  </button>
                  <Button
                    onClick={() => handleConnect(connector.id)}
                    variant={connector.status === "connected" ? "outline" : "primary"}
                    size="sm"
                    className="text-xs py-1.5 px-3 h-8 cursor-pointer"
                  >
                    {connector.status === "connected" ? "Disconnect" : "Connect"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Webhook & Custom API Integration Builder */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <Card className="shadow-lg border-indigo-100">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-indigo-600" />
              Custom API Integration Builder
            </CardTitle>
            <CardDescription>
              Deploy a secure webhook endpoint to push data directly into DataSyncHub's ingestion pipeline.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleGenerateWebhook} className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Method</label>
                  <select
                    value={apiMethod}
                    onChange={(e) => setApiMethod(e.target.value)}
                    className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 cursor-pointer"
                  >
                    <option>POST</option>
                    <option>PUT</option>
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Target Endpoint URL</label>
                  <input
                    type="text"
                    value={apiUrl}
                    onChange={(e) => setApiUrl(e.target.value)}
                    className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Authorization Header</label>
                <input
                  type="text"
                  value={authHeader}
                  onChange={(e) => setAuthHeader(e.target.value)}
                  className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Custom Header Key</label>
                  <input
                    type="text"
                    placeholder="e.g. X-Tenant-Id"
                    value={customKey}
                    onChange={(e) => setCustomKey(e.target.value)}
                    className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Custom Header Value</label>
                  <input
                    type="text"
                    placeholder="e.g. tenant_19a3b"
                    value={customVal}
                    onChange={(e) => setCustomVal(e.target.value)}
                    className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="pt-2">
                <Button type="submit" className="w-full">Generate Webhook Code</Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Webhook Output Codeblock */}
        <Card className="bg-slate-900 border-0 shadow-lg text-slate-300 flex flex-col justify-between">
          <CardHeader className="border-b border-slate-800 bg-slate-950/40">
            <div className="flex justify-between items-center">
              <CardTitle className="text-white flex items-center gap-2 text-sm font-semibold">
                <Code className="h-4.5 w-4.5 text-indigo-400" />
                Integration Code Snippet
              </CardTitle>
              <span className="px-2 py-0.5 bg-slate-800 text-indigo-400 text-[10px] font-mono rounded">cURL</span>
            </div>
          </CardHeader>
          <CardContent className="p-6 flex-1 flex flex-col justify-between">
            <div className="overflow-x-auto font-mono text-xs leading-relaxed text-slate-400 whitespace-pre py-2 bg-slate-950 p-4 rounded-xl border border-slate-800">
              {builderOutput || `// Click "Generate Webhook Code" on the left\n// to generate an automated data ingestion snippet.`}
            </div>
            <div className="pt-4 text-xs text-slate-500 flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-indigo-500"></span>
              <span>Point webhooks or cron tasks to the generated endpoint to stream raw data.</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
