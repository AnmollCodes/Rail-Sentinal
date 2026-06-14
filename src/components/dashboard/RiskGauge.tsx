
"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

interface RiskGaugeProps {
  score: number;
  label: string;
}

export function RiskGauge({ score, label }: RiskGaugeProps) {
  const [currentScore, setCurrentScore] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setCurrentScore(score);
    }, 100);
    return () => clearTimeout(timer);
  }, [score]);

  const getColor = (s: number) => {
    if (s < 40) return "text-status-safe";
    if (s < 75) return "text-status-warn";
    return "text-status-crit";
  };

  const getBorderColor = (s: number) => {
    if (s < 40) return "border-status-safe";
    if (s < 75) return "border-status-warn";
    return "border-status-crit";
  };

  return (
    <div className="flex flex-col items-center justify-center p-6 bg-ir-deep border border-ir-panel rounded-lg shadow-lg">
      <div className={cn(
        "relative w-32 h-32 flex items-center justify-center rounded-full border-4 transition-all duration-800",
        getBorderColor(currentScore)
      )}>
        <span className={cn("risk-value tabular-nums", getColor(currentScore))}>
          {currentScore}
        </span>
        <div className="absolute -bottom-2 bg-ir-navy px-2 text-[10px] uppercase font-bold tracking-tighter border border-ir-panel rounded">
          Score
        </div>
      </div>
      <p className="mt-4 text-sm font-semibold text-muted-foreground uppercase tracking-wider">{label}</p>
    </div>
  );
}
