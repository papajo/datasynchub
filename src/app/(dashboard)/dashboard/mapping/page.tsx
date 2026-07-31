"use client";

import { useState } from "react";
import {
  GitMerge,
  Plus,
  Trash2,
  CheckCircle,
  Database,
  ArrowRight,
  HelpCircle,
  Sparkles,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";

interface MappingItem {
  sourceField: string;
  destField: string;
}

interface SourceSystem {
  id: string;
  name: string;
  logo: string;
  fields: string[];
  defaultMappings: MappingItem[];
  precedence: number;
}

const SYSTEMS: SourceSystem[] = [
  {
    id: "shopify",
    name: "Shopify",
    logo: "🛒",
    fields: ["first_name", "last_name", "email", "phone", "company", "created_at", "total_spent"],
    defaultMappings: [
      { sourceField: "first_name + last_name", destField: "name" },
      { sourceField: "email", destField: "email" },
      { sourceField: "phone", destField: "phone" },
      { sourceField: "company", destField: "company" },
    ],
    precedence: 3,
  },
  {
    id: "salesforce",
    name: "Salesforce",
    logo: "☁️",
    fields: ["FirstName", "LastName", "Email", "Phone", "AccountName", "Title", "LeadSource"],
    defaultMappings: [
      { sourceField: "FirstName + LastName", destField: "name" },
      { sourceField: "Email", destField: "email" },
      { sourceField: "Phone", destField: "phone" },
      { sourceField: "AccountName", destField: "company" },
    ],
    precedence: 5,
  },
  {
    id: "stripe",
    name: "Stripe",
    logo: "💳",
    fields: ["billing_name", "email", "phone", "metadata_company", "currency", "amount_total"],
    defaultMappings: [
      { sourceField: "billing_name", destField: "name" },
      { sourceField: "email", destField: "email" },
      { sourceField: "phone", destField: "phone" },
      { sourceField: "metadata_company", destField: "company" },
    ],
    precedence: 2,
  },
  {
    id: "netsuite",
    name: "NetSuite",
    logo: "📈",
    fields: ["custentity_full_name", "emailaddr", "phone_number", "company_title", "balance_due"],
    defaultMappings: [
      { sourceField: "custentity_full_name", destField: "name" },
      { sourceField: "emailaddr", destField: "email" },
      { sourceField: "phone_number", destField: "phone" },
      { sourceField: "company_title", destField: "company" },
    ],
    precedence: 4,
  },
];

const DEST_FIELDS = [
  { key: "name", label: "Unified Name", type: "Text", desc: "Full name or corporate entity name" },
  { key: "email", label: "Unified Email", type: "Email", desc: "Primary contact electronic mail" },
  { key: "phone", label: "Unified Phone", type: "Phone", desc: "Normalized contact number" },
  { key: "company", label: "Unified Company", type: "Text", desc: "Associated employer or organization" },
];

export default function DataMappingPage() {
  const [selectedSystem, setSelectedSystem] = useState<SourceSystem>(SYSTEMS[0]);
  const [mappings, setMappings] = useState<MappingItem[]>(SYSTEMS[0].defaultMappings);
  const [customSourceField, setCustomSourceField] = useState<string>("");
  const [customDestField, setCustomDestField] = useState<string>("name");
  const [precedence, setPrecedence] = useState<number>(SYSTEMS[0].precedence);
  const [saving, setSaving] = useState<boolean>(false);
  const [saved, setSaved] = useState<boolean>(false);

  const handleSystemSelect = (system: SourceSystem) => {
    setSelectedSystem(system);
    setMappings(system.defaultMappings);
    setPrecedence(system.precedence);
    setSaved(false);
  };

  const handleAddMapping = () => {
    if (!customSourceField) return;
    // Check if destField already has a mapping and replace it
    const updated = mappings.filter((m) => m.destField !== customDestField);
    updated.push({ sourceField: customSourceField, destField: customDestField });
    setMappings(updated);
    setCustomSourceField("");
    setSaved(false);
  };

  const handleRemoveMapping = (destField: string) => {
    setMappings(mappings.filter((m) => m.destField !== destField));
    setSaved(false);
  };

  const handleSave = () => {
    setSaving(true);
    setTimeout(() => {
      setSaving(false);
      setSaved(true);
    }, 1200);
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-12">
      {/* Page Header */}
      <div>
        <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">Data Mapping Schema Builder</h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1">
          Define ingestion rules and field-level priority schemas to resolve merge conflicts.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Sidebar: Connected Sources */}
        <div className="space-y-4 lg:col-span-1">
          <h3 className="text-sm font-bold text-slate-400 tracking-wider uppercase px-1">Source Connectors</h3>
          <div className="space-y-2">
            {SYSTEMS.map((system) => {
              const isSelected = system.id === selectedSystem.id;
              return (
                <button
                  key={system.id}
                  onClick={() => handleSystemSelect(system)}
                  className={`w-full flex items-center justify-between p-4 rounded-xl border text-left transition-all duration-200 cursor-pointer ${
                    isSelected
                      ? "bg-indigo-600 border-indigo-600 text-white shadow-md shadow-indigo-600/10"
                      : "bg-white border-slate-200 hover:border-slate-350 text-slate-700"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{system.logo}</span>
                    <div>
                      <p className={`font-semibold ${isSelected ? "text-white" : "text-slate-900"}`}>
                        {system.name}
                      </p>
                      <p className={`text-xs ${isSelected ? "text-indigo-200" : "text-slate-400"}`}>
                        {system.fields.length} raw fields detected
                      </p>
                    </div>
                  </div>
                  <CheckCircle className={`h-5 w-5 ${isSelected ? "text-indigo-200" : "text-emerald-500"}`} />
                </button>
              );
            })}
          </div>

          <Card className="bg-gradient-to-br from-indigo-900 to-slate-900 text-white border-0 mt-6 shadow-lg">
            <CardContent className="pt-6 space-y-4">
              <div className="h-8 w-8 bg-white/10 rounded-lg flex items-center justify-center text-indigo-300">
                <Sparkles className="h-4.5 w-4.5" />
              </div>
              <Tooltip content="Golden Record Precedence defines which integration is the most trusted source of truth. If multiple apps (Shopify, Salesforce) have data for the same record, values from the higher rank win during automatic conflict consolidation.">
                <h4 className="font-bold text-base border-b border-dashed border-indigo-300 pb-0.5 inline-block cursor-help">Golden Record Precedence</h4>
              </Tooltip>
              <p className="text-xs text-indigo-200 leading-relaxed">
                Conflict resolution uses field precedence ranks. If multiple systems match a record, values from higher-precedence systems are selected by default.
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Main Work Area: Drag & Map Builder */}
        <div className="lg:col-span-3 space-y-8">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <span>Mapping Schema:</span>
                  <span className="px-2 py-0.5 bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-semibold rounded">
                    {selectedSystem.name}
                  </span>
                </CardTitle>
                <CardDescription>
                  Map raw ingested parameters to the{" "}
                  <Tooltip content="A unified master schema is the standard field layout that all data sources map into. Standardizing fields enables the matching engine to run comparisons and consolidate duplicates successfully.">
                    <span className="border-b border-dashed border-slate-400 pb-0.5 font-medium text-slate-650 cursor-help">
                      unified master schema
                    </span>
                  </Tooltip>
                  .
                </CardDescription>
              </div>
              <div className="flex items-center gap-3 w-full sm:w-auto">
                <span className="text-xs font-bold text-slate-500 uppercase whitespace-nowrap">Precedence Rank:</span>
                <input
                  type="range"
                  min="1"
                  max="5"
                  value={precedence}
                  onChange={(e) => setPrecedence(Number(e.target.value))}
                  className="w-24 h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                />
                <span className="text-sm font-black text-indigo-600 w-4">{precedence}</span>
              </div>
            </CardHeader>
            <CardContent className="space-y-8">
              {/* Mapper Flow Container */}
              <div className="bg-slate-50 p-6 rounded-xl border border-slate-100 relative overflow-hidden">
                <div className="grid grid-cols-1 md:grid-cols-11 gap-4 items-center">
                  {/* Left Hand: Available Source Fields */}
                  <div className="md:col-span-4 space-y-2">
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                      <Database className="h-3.5 w-3.5" />
                      {selectedSystem.name} Raw Fields
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedSystem.fields.map((f) => (
                        <button
                          key={f}
                          onClick={() => setCustomSourceField(f)}
                          className="px-2 py-1 bg-white hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-200 border border-slate-200 text-slate-600 text-xs font-medium rounded-md transition-all cursor-pointer shadow-sm"
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Visual Connections Connector */}
                  <div className="md:col-span-3 flex flex-col items-center justify-center text-slate-350 py-2">
                    <GitMerge className="h-6 w-6 text-indigo-600 hidden md:block" />
                    <span className="text-[10px] font-bold text-slate-400 uppercase hidden md:block mt-1">Maps To</span>
                    <ArrowRight className="h-5 w-5 md:hidden" />
                  </div>

                  {/* Right Hand: Mapping Target Form */}
                  <div className="md:col-span-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
                    <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Create Custom Rule</h4>
                    <div className="space-y-2.5">
                      <div>
                        <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Source Formula / Field</label>
                        <input
                          type="text"
                          placeholder="e.g. first_name + last_name"
                          value={customSourceField}
                          onChange={(e) => setCustomSourceField(e.target.value)}
                          className="w-full text-xs p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Target Master Field</label>
                        <select
                          value={customDestField}
                          onChange={(e) => setCustomDestField(e.target.value)}
                          className="w-full text-xs p-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 cursor-pointer"
                        >
                          {DEST_FIELDS.map((d) => (
                            <option key={d.key} value={d.key}>
                              {d.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <Button onClick={handleAddMapping} size="sm" className="w-full text-xs py-1.5">
                        <Plus className="h-3.5 w-3.5 mr-1" />
                        Apply Mapping Rule
                      </Button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Mapping Status List */}
              <div className="space-y-4">
                <h4 className="text-sm font-bold text-slate-900">Current Ingestion Mappings</h4>
                <div className="grid grid-cols-1 gap-3">
                  {DEST_FIELDS.map((dest) => {
                    const mapped = mappings.find((m) => m.destField === dest.key);
                    return (
                      <div
                        key={dest.key}
                        className={`flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 rounded-xl border transition-all ${
                          mapped
                            ? "bg-white border-slate-200 shadow-sm"
                            : "bg-slate-50 border-slate-200 border-dashed"
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-900 text-sm">{dest.label}</span>
                            <span className="px-1.5 py-0.5 bg-slate-100 text-[10px] text-slate-400 font-mono rounded">
                              {dest.type}
                            </span>
                          </div>
                          <p className="text-xs text-slate-450">{dest.desc}</p>
                        </div>

                        {/* Mapped State */}
                        <div className="mt-3 sm:mt-0 flex items-center gap-3 w-full sm:w-auto justify-end">
                          {mapped ? (
                            <>
                              <div className="flex items-center gap-1.5 text-xs text-indigo-600 bg-indigo-50 border border-indigo-100 px-3 py-1.5 rounded-lg font-mono">
                                <span>{selectedSystem.name}</span>
                                <ArrowRight className="h-3 w-3" />
                                <span className="font-semibold">{mapped.sourceField}</span>
                              </div>
                              <button
                                onClick={() => handleRemoveMapping(dest.key)}
                                className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                              >
                                <Trash2 className="h-4.5 w-4.5" />
                              </button>
                            </>
                          ) : (
                            <div className="flex items-center gap-1 text-slate-400 text-xs py-1.5 px-3">
                              <HelpCircle className="h-4 w-4" />
                              <span>Not mapped — empty at merge</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Actions Footer */}
              <div className="pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4">
                <p className="text-xs text-slate-400 flex items-center gap-1">
                  💡 <i>Changes here immediately alter how golden records default field choices.</i>
                </p>
                <div className="flex items-center gap-3 w-full sm:w-auto">
                  <Button variant="outline" onClick={() => handleSystemSelect(selectedSystem)}>
                    Reset Changes
                  </Button>
                  <Button onClick={handleSave} disabled={saving} className="relative w-full sm:w-auto">
                    {saving ? "Saving Configuration..." : "Save Mappings"}
                  </Button>
                </div>
              </div>

              {saved && (
                <div className="p-4 bg-emerald-50 border border-emerald-100 text-emerald-800 rounded-xl flex items-center gap-2">
                  <CheckCircle className="h-5 w-5 text-emerald-600" />
                  <span className="text-sm font-medium">
                    Schema mappings saved successfully! Logging update action to audit log.
                  </span>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
