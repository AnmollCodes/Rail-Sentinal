
import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface StatsCardProps {
  title: string;
  value: string | number;
  trend?: string;
  trendUp?: boolean;
  icon: LucideIcon;
  statusColor?: string;
}

export function StatsCard({ title, value, trend, trendUp, icon: Icon, statusColor }: StatsCardProps) {
  return (
    <div className="bg-ir-deep border border-ir-panel p-4 rounded-lg">
      <div className="flex justify-between items-start mb-2">
        <span className="text-[12px] uppercase font-bold text-muted-foreground tracking-wider">{title}</span>
        <Icon className={cn("w-4 h-4", statusColor || "text-muted-foreground")} />
      </div>
      <div className="flex items-baseline gap-2">
        <span className="text-2xl font-headline font-bold text-white">{value}</span>
        {trend && (
          <span className={cn("text-[10px] font-bold", trendUp ? "text-status-safe" : "text-status-crit")}>
            {trend}
          </span>
        )}
      </div>
    </div>
  );
}
