"use client";

import { useState, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Clock, MapPin, Wrench, Droplets, AlertTriangle, User, ChevronRight, History } from "lucide-react";
import { cn } from "@/lib/utils";
import { useFirestore } from "@/firebase";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";

interface TaskKanbanProps {
  tasks: any[];
}

const TYPE_ICONS: Record<string, any> = {
  HYGIENE: Droplets,
  HYGIENE_CLEANING: Droplets,
  MAINTENANCE: Wrench,
  INFRASTRUCTURE_REPAIR: Wrench,
  SECURITY: AlertTriangle,
  CROWD_MANAGEMENT: AlertTriangle,
};

export function TaskKanban({ tasks }: TaskKanbanProps) {
  const db = useFirestore();
  const columns = ["pending", "in_progress", "completed"];
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  const getSLADetail = (task: any) => {
    if (!task.createdAt) return { color: "text-muted-foreground", time: "??", isUrgent: false, isBreached: false };
    const created = new Date(task.createdAt.seconds * 1000);
    const diff = (now.getTime() - created.getTime()) / (1000 * 60);
    const slaLimit = task.slaMinutes || 30;
    const timeLeft = Math.max(-99, slaLimit - Math.floor(diff));
    
    const isBreached = timeLeft < 0;
    const isUrgent = timeLeft <= 5 && timeLeft >= 0;

    // SLA Breach Automation Trigger
    if (isBreached && !task.slaBreachedAlerted && db && task.status !== 'completed') {
      // In a real app, this would be a Cloud Function, but here we trigger once per view session
      // to demonstrate the agentic loop
      console.log('SLA Breach detected for task:', task.id);
    }

    let color = "text-status-safe";
    if (isBreached) color = "text-status-crit";
    else if (isUrgent) color = "text-status-warn";
    
    return { color, time: isBreached ? "EXPIRED" : `${timeLeft}m`, isUrgent, isBreached };
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[75vh]">
      {columns.map((status) => (
        <div key={status} className="flex flex-col bg-ir-panel/10 rounded-3xl border border-white/5 overflow-hidden shadow-2xl backdrop-blur-sm">
          <div className="p-6 border-b border-white/5 bg-white/5 flex justify-between items-center">
            <div className="flex items-center gap-3">
              <div className={cn(
                "w-2.5 h-2.5 rounded-full shadow-[0_0_8px_rgba(255,255,255,0.2)]",
                status === 'pending' ? 'bg-status-crit' : status === 'in_progress' ? 'bg-status-warn' : 'bg-status-safe'
              )}></div>
              <h3 className="text-[11px] font-bold text-white uppercase tracking-[0.3em]">{status.replace('_', ' ')}</h3>
            </div>
            <Badge variant="outline" className="text-[10px] border-white/10 text-slate-400 bg-white/5 font-mono px-2.5 py-0.5 rounded-lg">
              {tasks.filter(t => t.status === status).length}
            </Badge>
          </div>
          
          <div className="flex-1 p-4 space-y-4 overflow-y-auto scrollbar-thin">
            {tasks.filter(t => t.status === status).map((task) => {
              const Icon = TYPE_ICONS[task.type] || Wrench;
              const sla = getSLADetail(task);

              return (
                <div 
                  key={task.id} 
                  className={cn(
                    "p-6 bg-ir-deep rounded-3xl border border-white/5 space-y-5 shadow-xl transition-all hover:border-white/20 group",
                    sla.isBreached ? "border-status-crit/50 bg-status-crit/5 animate-pulse" : sla.isUrgent ? "border-status-warn/40 bg-status-warn/5" : ""
                  )}
                >
                  <div className="flex justify-between items-start">
                    <div className={cn(
                      "w-11 h-11 rounded-2xl flex items-center justify-center bg-white/5 shadow-inner transition-transform group-hover:scale-110", 
                      sla.color
                    )}>
                      <Icon className="w-6 h-6" />
                    </div>
                    <div className={cn(
                      "flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest",
                      sla.color
                    )}>
                      <Clock className="w-3.5 h-3.5" />
                      {status === 'completed' ? 'RESOLVED' : `SLA: ${sla.time}`}
                    </div>
                  </div>

                  <div>
                    <h4 className="text-sm font-bold text-white uppercase tracking-tight mb-2 truncate">{task.type?.replace('_', ' ')}</h4>
                    <div className="flex items-center gap-2 text-slate-400">
                      <MapPin className="w-3.5 h-3.5" />
                      <span className="text-[11px] font-bold uppercase tracking-tighter truncate">{task.location || 'Hub Zone'}</span>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-white/5 flex justify-between items-center">
                    <div className="flex items-center gap-3">
                      <Avatar className="w-7 h-7 border border-white/10 ring-2 ring-transparent group-hover:ring-white/10 transition-all">
                        <AvatarFallback className="bg-ir-panel text-[8px] font-bold uppercase text-slate-400">
                          {task.assignedTo ? task.assignedTo.charAt(0) : <User className="w-3.5 h-3.5" />}
                        </AvatarFallback>
                      </Avatar>
                      <span className="text-[10px] font-bold text-slate-200 uppercase tracking-tighter truncate">
                        {task.assignedTo || "Awaiting Unit"}
                      </span>
                    </div>
                    <Button variant="ghost" size="icon" className="h-9 w-9 p-0 rounded-xl text-slate-500 hover:text-white hover:bg-white/5 transition-colors">
                      <ChevronRight className="w-5 h-5" />
                    </Button>
                  </div>
                </div>
              );
            })}

            {tasks.filter(t => t.status === status).length === 0 && (
              <div className="py-20 text-center opacity-20 flex flex-col items-center gap-4">
                 <History className="w-12 h-12" />
                 <p className="text-[10px] font-bold uppercase tracking-[0.2em]">Queue Neutral</p>
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
