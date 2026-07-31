"use client";

import * as React from "react";

interface TooltipProps {
  content: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  position?: "top" | "bottom" | "left" | "right";
}

export function Tooltip({
  content,
  children,
  className = "",
  position = "top",
}: TooltipProps) {
  const [isVisible, setIsVisible] = React.useState(false);

  const getPositionClasses = () => {
    switch (position) {
      case "bottom":
        return "top-full left-1/2 -translate-x-1/2 mt-2";
      case "left":
        return "right-full top-1/2 -translate-y-1/2 mr-2";
      case "right":
        return "left-full top-1/2 -translate-y-1/2 ml-2";
      case "top":
      default:
        return "bottom-full left-1/2 -translate-x-1/2 mb-2";
    }
  };

  return (
    <span
      className={`relative inline-flex items-center group cursor-help ${className}`}
      onMouseEnter={() => setIsVisible(true)}
      onMouseLeave={() => setIsVisible(false)}
      onFocusCapture={() => setIsVisible(true)}
      onBlurCapture={() => setIsVisible(false)}
    >
      {children}
      {isVisible && (
        <span
          role="tooltip"
          className={`absolute z-50 w-72 p-3 text-left text-xs font-normal leading-relaxed text-slate-100 bg-slate-900/95 dark:bg-slate-950/95 border border-slate-700/50 dark:border-slate-800 rounded-xl shadow-xl shadow-slate-900/30 backdrop-blur-md transition-all duration-200 animate-in fade-in zoom-in-95 pointer-events-none select-none ${getPositionClasses()}`}
        >
          {content}
        </span>
      )}
    </span>
  );
}
