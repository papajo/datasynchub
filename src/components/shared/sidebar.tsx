"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  GitMerge,
  ShieldCheck,
  Cable,
  History,
  Activity,
  BrainCircuit,
} from "lucide-react";

export function Sidebar() {
  const pathname = usePathname();

  const navItems = [
    { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
    { href: "/dashboard/mapping", label: "Data Mapping", icon: GitMerge },
    { href: "/dashboard/governance", label: "Data Governance", icon: ShieldCheck },
    { href: "/dashboard/ml-training", label: "ML Training", icon: BrainCircuit },
    { href: "/dashboard/connectors", label: "Connectors", icon: Cable },
    { href: "/dashboard/audit", label: "Audit & Lineage", icon: History },
  ];

  return (
    <aside className="fixed inset-y-0 left-0 z-25 w-64 bg-slate-900 border-r border-slate-800 text-slate-350 flex flex-col justify-between hidden lg:flex">
      <div className="p-6 flex-1 flex flex-col">
        {/* Brand Header */}
        <div className="flex items-center gap-3 px-2 py-1 mb-8">
          <div className="h-9 w-9 bg-indigo-600 rounded-lg flex items-center justify-center text-white font-bold shadow-md shadow-indigo-600/30">
            DS
          </div>
          <div>
            <h2 className="text-lg font-bold text-white leading-none">DataSyncHub</h2>
            <span className="text-xs text-slate-500 font-medium">Master Data Platform</span>
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="space-y-1.5 flex-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 cursor-pointer ${
                  isActive
                    ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/10"
                    : "hover:bg-slate-800 hover:text-white"
                }`}
              >
                <Icon className={`h-4.5 w-4.5 ${isActive ? "text-white" : "text-slate-400 group-hover:text-white"}`} />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Footer Info */}
      <div className="p-4 border-t border-slate-800 bg-slate-950/40">
        <div className="flex items-center gap-3 px-2 py-1">
          <div className="h-8 w-8 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
            <Activity className="h-4 w-4 text-emerald-400 animate-pulse" />
          </div>
          <div>
            <p className="text-xs text-slate-400 font-semibold leading-none">Status: Live</p>
            <span className="text-[10px] text-slate-500">All connectors synced</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
