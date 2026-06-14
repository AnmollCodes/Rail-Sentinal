
'use client';

import { useMemo, useState, useEffect, useRef } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { AlertCircle, ArrowRight, Clock, MapPin, ShieldAlert, Users, Info, Droplets, Wrench, HeartPulse, Sparkles, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useFirestore } from "@/firebase";
import { doc, updateDoc, increment, addDoc, collection, serverTimestamp } from "firebase/firestore";
import { useToast } from "@/hooks/use-toast";

const ICONS: Record<string, any> = {
  CROWD: Users,
  SAFETY: ShieldAlert,
  HYGIENE: Droplets,
  INFRASTRUCTURE: Wrench,
  MEDICAL: HeartPulse,
  INFORMATION: Info,
};

interface LiveFeedProps {
  reports: any[];
}

export function LiveFeed({ reports }: LiveFeedProps) {
  const [filter, setFilter] = useState("ALL");
  const scrollRef = useRef<HTMLDivElement>(null);
  const db = useFirestore();
  const { toast } = useToast();

  const filteredReports = useMemo(() => {
    if (filter === "ALL") return reports;
    if (filter === "CRITICAL") return reports.filter(r => r.severity === "critical");
    return reports.filter(r => r.type === filter);
  }, [reports, filter]);

  const categories = ["ALL", "CRITICAL", "CROWD", "SAFETY", "HYGIENE", "MEDICAL"];

  // Auto-scroll to newest critical report if one exists
  useEffect(() => {
    const newestCritical = reports?.find(r => r.severity === 'critical' && r.status !== 'resolved');
    if (newestCritical && scrollRef.current) {
      const scrollContainer = scrollRef.current.querySelector('[data-radix-scroll-area-viewport]');
      if (scrollContainer) {
        scrollContainer.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  }, [reports]);

  const handleVerify = async (report: any) => {
    if (!db) return;
    try {
      await updateDoc(doc(db, 'reports', report.id), {
        status: 'resolved',
        verified: true
      });

      await updateDoc(doc(db, 'users', report.userId), {
        points: increment(15)
      });

      await addDoc(collection(db, 'notifications'), {
        recipientId: report.userId,
        title: "Report Verified!",
        message: `Your ${report.type} report has been actioned. +15 bonus points added.`,
        read: false,
        createdAt: serverTimestamp()
      });

      toast({ title: "Report Verified", description: "Passenger awarded +15 bonus points." });
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="bg-ir-deep border border-white/5 rounded-3xl overflow-hidden flex flex-col h-[75vh] shadow-2xl">
      <div className="p-6 border-b border-white/5 bg-white/5 flex flex-col gap-6">
        <div className="flex justify-between items-center">
          <div className="space-y-1">
            <h3 className="text-white font-headline font-bold text-xl flex items-center gap-2 tracking-tight">
              <ShieldAlert className="w-6 h-6 text-status-warn" />
              Live Safety Feed
            </h3>
            <p className="text-[10px] text-muted-foreground uppercase tracking-[0.3em] font-bold">Field-Synchronized AI Dispatch</p>
          </div>
          <div className="flex items-center gap-2">
             <span className="w-2 h-2 rounded-full bg-status-safe animate-pulse"></span>
             <span className="text-[10px] text-status-safe font-bold uppercase tracking-widest">Connected</span>
          </div>
        </div>
        
        <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
          {categories.map((cat) => (
            <Button
              key={cat}
              variant="ghost"
              size="sm"
              onClick={() => setFilter(cat)}
              className={cn(
                "h-9 text-[10px] font-bold uppercase tracking-widest rounded-xl border px-5 transition-all",
                filter === cat 
                  ? "bg-ir-blue text-white border-ir-blue shadow-lg shadow-ir-blue/20" 
                  : "text-slate-400 border-white/10 hover:bg-white/5 hover:text-white"
              )}
            >
              {cat}
            </Button>
          ))}
        </div>
      </div>

      <ScrollArea className="flex-1" ref={scrollRef}>
        <div className="p-4 space-y-4">
          {filteredReports.map((report) => {
            const Icon = ICONS[report.type] || AlertCircle;
            const isCritical = report.severity === "critical";
            const isHigh = report.severity === "high";

            return (
              <div
                key={report.id}
                className={cn(
                  "p-6 bg-ir-panel/20 border-l-4 rounded-3xl space-y-4 transition-all animate-in slide-in-from-right-4 duration-500 hover:bg-white/5",
                  isCritical ? "border-status-crit bg-status-crit/5" : isHigh ? "border-status-warn bg-status-warn/5" : "border-status-safe"
                )}
              >
                <div className="flex justify-between items-start">
                  <div className="flex items-center gap-4">
                    <div className={cn(
                      "w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg", 
                      isCritical ? "bg-status-crit text-white" : "bg-ir-panel text-slate-400 border border-white/5"
                    )}>
                      <Icon className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <Badge className={cn(
                          "text-[10px] py-0.5 px-3 uppercase font-bold tracking-widest",
                          isCritical ? "bg-status-crit" : "bg-ir-panel text-slate-400 border border-white/5"
                        )}>
                          {report.type}
                        </Badge>
                        {isCritical && <span className="text-[10px] text-status-crit font-bold animate-pulse uppercase tracking-widest">Immediate Response</span>}
                      </div>
                      <p className="text-[10px] text-muted-foreground font-mono uppercase tracking-tighter">
                        Platform {report.platformId?.split('_').pop() || 'HUB'} • {report.stationId}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="flex items-center justify-end gap-1.5 text-[10px] text-muted-foreground font-bold font-mono">
                      <Clock className="w-3.5 h-3.5" />
                      {new Date(report.createdAt?.seconds * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </div>

                <p className="text-sm text-white/90 leading-relaxed font-medium pl-1">{report.description}</p>

                {report.aiClassification && (
                  <div className="p-5 bg-ai-purple/5 border border-ai-purple/10 rounded-2xl relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-3 opacity-10">
                      <Sparkles className="w-10 h-10 text-ai-purple" />
                    </div>
                    <p className="text-[10px] font-bold text-ai-purple uppercase tracking-[0.2em] mb-2 flex items-center gap-2">
                      <Sparkles className="w-3.5 h-3.5" /> Institutional AI Triage
                    </p>
                    <p className="text-xs text-white/90 leading-snug italic font-medium pr-4">"{report.aiClassification.suggestedAction}"</p>
                  </div>
                )}

                <div className="flex items-center justify-between pt-4 border-t border-white/5">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-slate-500" />
                    <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">GPS Authenticated Access</span>
                  </div>
                  <div className="flex gap-2">
                    <Button 
                      size="sm" 
                      variant="outline" 
                      onClick={() => handleVerify(report)}
                      className="h-10 border-status-safe/30 text-status-safe text-[10px] uppercase font-bold tracking-widest hover:bg-status-safe hover:text-white rounded-xl px-4"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 mr-2" /> Verify
                    </Button>
                    <Button size="sm" className="h-10 bg-ir-blue hover:bg-blue-700 text-white font-bold text-[10px] uppercase tracking-widest px-6 rounded-xl gap-2 shadow-lg shadow-ir-blue/20">
                      Assign Responder <ArrowRight className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </ScrollArea>
    </div>
  );
}
