"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  ArrowRight,
  ArrowLeft,
  X,
  Cable,
  GitMerge,
  ShieldCheck,
  History,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface TourStep {
  title: string;
  description: string;
  icon: React.ReactNode;
  route: string;
  highlightText: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    title: "Welcome to DataSyncHub",
    description: "Let's take a 1-minute tour to see how DataSyncHub unifies customer profiles, cleans up records, and creates a master data source.",
    icon: <Sparkles className="h-6 w-6 text-indigo-400 animate-pulse" />,
    route: "/dashboard",
    highlightText: "This is your Overview Dashboard where you monitor real-time data syncs, quality score, and active anomalies.",
  },
  {
    title: "Unified Catalogs & Connectors",
    description: "Connect e-commerce (Shopify), CRM (Salesforce), payment processors (Stripe), and ERPs (NetSuite). Connecting these creates a Unified Catalog—indexing metadata across all raw systems.",
    icon: <Cable className="h-6 w-6 text-emerald-400" />,
    route: "/dashboard/connectors",
    highlightText: "In this screen, you manage API connections, verify webhook endpoints, and sync incoming data streams.",
  },
  {
    title: "Schema Mapping & Precedence",
    description: "Map raw external parameters to a unified schema. Assign precedence ranks (1-5) to define which platform is the source of truth if their data conflicts.",
    icon: <GitMerge className="h-6 w-6 text-indigo-450" />,
    route: "/dashboard/mapping",
    highlightText: "This drag-and-drop workspace defines the master rules. Higher precedence sources overwrite lower ones.",
  },
  {
    title: "Governance & Golden Records",
    description: "Review flagged duplicates from the machine-learning engine. Clean duplicate profiles by merging them into a consolidated Golden Record (the master record).",
    icon: <ShieldCheck className="h-6 w-6 text-violet-400" />,
    route: "/dashboard/governance",
    highlightText: "Select which fields (email, phone, name) to keep from Shopify vs. Salesforce to build the master Golden Record.",
  },
  {
    title: "Audit Trail & Lineage",
    description: "Trace every consolidated record back to its origin payloads. Verify the complete audit path for GDPR/CCPA data lineage compliance.",
    icon: <History className="h-6 w-6 text-sky-400" />,
    route: "/dashboard/audit",
    highlightText: "Track lineage traces and view precisely when records were consolidated, by whom, and from which source fields.",
  },
];

export function OnboardingTour() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = React.useState<number>(() => {
    if (typeof window !== "undefined") {
      const isCompleted = localStorage.getItem("dsh_onboarding_completed");
      return isCompleted ? -1 : 0;
    }
    return -1;
  });

  // Listen for external custom events to reset the tour
  React.useEffect(() => {
    const handleRestartTour = () => {
      setCurrentStep(0);
      router.push(TOUR_STEPS[0].route);
    };

    window.addEventListener("dsh-restart-tour", handleRestartTour);
    return () => {
      window.removeEventListener("dsh-restart-tour", handleRestartTour);
    };
  }, [router]);

  if (currentStep === -1 || currentStep >= TOUR_STEPS.length) {
    return null;
  }

  const step = TOUR_STEPS[currentStep];

  const handleNext = () => {
    if (currentStep < TOUR_STEPS.length - 1) {
      const nextIdx = currentStep + 1;
      setCurrentStep(nextIdx);
      router.push(TOUR_STEPS[nextIdx].route);
    } else {
      handleComplete();
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      const prevIdx = currentStep - 1;
      setCurrentStep(prevIdx);
      router.push(TOUR_STEPS[prevIdx].route);
    }
  };

  const handleSkip = () => {
    handleComplete();
  };

  const handleComplete = () => {
    localStorage.setItem("dsh_onboarding_completed", "true");
    setCurrentStep(-1);
    router.push("/dashboard");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center p-4 bg-slate-950/40 backdrop-blur-xs transition-opacity duration-300">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl text-white overflow-hidden relative animate-in fade-in zoom-in-95 duration-200">
        {/* Header Ribbon */}
        <div className="bg-gradient-to-r from-indigo-650 via-indigo-600 to-violet-650 h-1.5 w-full"></div>

        {/* Close Button */}
        <button
          onClick={handleSkip}
          className="absolute top-4 right-4 p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Content */}
        <div className="p-6 space-y-6">
          <div className="flex items-start gap-4">
            <div className="h-12 w-12 bg-slate-800 border border-slate-700/50 rounded-xl flex items-center justify-center shrink-0">
              {step.icon}
            </div>
            <div className="space-y-1">
              <span className="text-[10px] text-indigo-400 font-extrabold uppercase tracking-wider">
                Step {currentStep + 1} of {TOUR_STEPS.length}
              </span>
              <h3 className="text-lg font-bold text-white tracking-tight">{step.title}</h3>
            </div>
          </div>

          <div className="space-y-3.5">
            <p className="text-slate-300 text-sm leading-relaxed">{step.description}</p>

            <div className="bg-slate-950/60 border border-slate-800/80 p-3.5 rounded-xl text-xs text-slate-400 leading-relaxed">
              <span className="text-indigo-400 font-bold block mb-1">💡 What to look for:</span>
              {step.highlightText}
            </div>
          </div>

          {/* Actions & Progress */}
          <div className="pt-4 border-t border-slate-800 flex items-center justify-between gap-4">
            {/* Progress Dots */}
            <div className="flex gap-1.5">
              {TOUR_STEPS.map((_, idx) => (
                <span
                  key={idx}
                  className={`h-2 rounded-full transition-all duration-300 ${
                    idx === currentStep ? "w-5 bg-indigo-500" : "w-2 bg-slate-700"
                  }`}
                />
              ))}
            </div>

            {/* Buttons */}
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleSkip}
                className="text-xs text-slate-400 border-slate-800 hover:bg-slate-800 hover:text-white"
              >
                Skip
              </Button>
              {currentStep > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleBack}
                  className="text-xs text-slate-300 border-slate-850 hover:bg-slate-805 hover:text-white gap-1"
                >
                  <ArrowLeft className="h-3 w-3" />
                  Back
                </Button>
              )}
              <Button
                size="sm"
                onClick={handleNext}
                className="text-xs bg-indigo-600 hover:bg-indigo-550 text-white font-bold gap-1"
              >
                {currentStep === TOUR_STEPS.length - 1 ? (
                  "Finish"
                ) : (
                  <>
                    Next
                    <ArrowRight className="h-3.5 w-3.5" />
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
