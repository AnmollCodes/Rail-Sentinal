
"use client";

import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { Train, Users, AlertTriangle } from "lucide-react";

interface PlatformGridProps {
  platforms: any[];
  compact?: boolean;
}

export function PlatformGrid({ platforms, compact = false }: PlatformGridProps) {
  return (
    <div className="bg-ir-deep border border-ir-panel rounded-lg overflow-hidden">
      <div className="p-4 border-b border-ir-panel bg-ir-panel/20">
        <h3 className="text-white font-headline text-sm flex items-center gap-2">
          <Users className="w-4 h-4 text-status-warn" />
          Live Platform Status Grid
        </h3>
      </div>
      
      <div className={cn(
        "p-4 grid gap-4",
        compact ? "grid-cols-1" : "grid-cols-1 md:grid-cols-2 xl:grid-cols-4"
      )}>
        {platforms.map((p) => {
          const isCritical = p.crowdDensity > 80;
          const isWarning = p.crowdDensity > 60;

          return (
            <div 
              key={p.id} 
              className={cn(
                "p-4 rounded-xl bg-ir-panel/30 border transition-all",
                isCritical ? "border-status-crit/50 shadow-[0_0_15px_rgba(239,68,68,0.1)]" : "border-white/5"
              )}
            >
              <div className="flex justify-between items-start mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-ir-navy flex items-center justify-center font-bold text-white text-sm border border-white/10">
                    {p.number}
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white">PF-{p.number}</h4>
                    <p className="text-[9px] text-muted-foreground uppercase tracking-widest">{p.status}</p>
                  </div>
                </div>
                <Badge className={cn(
                  "text-[8px] px-1.5 py-0",
                  isCritical ? "bg-status-crit" : isWarning ? "bg-status-warn" : "bg-status-safe"
                )}>
                  {p.crowdDensity}%
                </Badge>
              </div>

              <div className="space-y-3">
                <div className="space-y-1">
                  <Progress 
                    value={p.crowdDensity} 
                    className={cn(
                      "h-1.5 bg-white/5",
                      isCritical ? "[&>div]:bg-status-crit" : isWarning ? "[&>div]:bg-status-warn" : "[&>div]:bg-status-safe"
                    )} 
                  />
                </div>

                {p.trainList && p.trainList.length > 0 && (
                  <div className="p-2 bg-white/5 rounded-lg space-y-1">
                    <p className="text-[8px] font-bold text-muted-foreground uppercase flex items-center gap-1">
                      <Train className="w-3 h-3" /> Active Trains
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {p.trainList.map((t: string, i: number) => (
                        <span key={i} className="text-[9px] text-white font-medium bg-white/10 px-1.5 py-0.5 rounded">
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
