import { Sidebar } from "@/components/shared/sidebar";
import { OnboardingTour } from "@/components/shared/onboarding";
import type { Metadata } from "next";
import "@/app/globals.css";

export const metadata: Metadata = {
  title: "DataSyncHub — Dashboard",
  description: "Master Data Management Platform",
};

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-gray-50 dark:bg-slate-950 dark:text-slate-100">
        <div className="flex min-h-screen">
          <Sidebar />
          <OnboardingTour />
          <main className="flex-1 overflow-auto p-6 lg:ml-64 bg-gray-50 dark:bg-slate-950">
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}