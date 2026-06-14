
"use client";

import { useState, useMemo } from "react";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Cell
} from "recharts";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { TrendingUp, AlertCircle, Send, DoorOpen, Info, Sparkles } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface CrowdPredictionProps {
  platforms: any[];
}

export function CrowdPrediction({ platforms }: CrowdPredictionProps) {
  const [selectedPf, setSelectedPf] = useState("NDLS_PF_14");
  const { toast } = useToast();

  const predictionData = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 7 }).map((_, i) => {
      const time = new Date(now.getTime() + (i * 30 * 60 * 1000));
      const surgeFactor = selectedPf === "NDLS_PF_14" ? 35 : 10;
      const timeFactor = Math.sin((i / 6) * Math.PI) * surgeFactor;
      
      return {
        time: time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        load: Math.floor(45 + timeFactor + Math.random() * 5),
      };
    });
  }, [selectedPf]);

  return (
    <div className="bg-ir-deep border border-ir-panel p-6 rounded-2xl space-y-6 shadow-xl relative overflow-hidden group">
      <div className="absolute -top-12 -right-12 w-32 h-32 bg-ai-purple/5 blur-3xl rounded-full"></div>
      
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 relative z-10">
        <div className="space-y-1">
          <h3 className="text-white font-headline text-lg font-bold flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-ai-purple" />
            3-Hour Predictive Crowd Flux
          </h3>
          <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-widest">Forecasting Operational Load</p>
        </div>
        
        <Select value={selectedPf} onValueChange={setSelectedPf}>
          <SelectTrigger className="w-[200px] bg-ir-panel border-white/10 text-white font-bold h-10 rounded-xl">
            <SelectValue placeholder="Platform Segment" />
          </SelectTrigger>
          <SelectContent className="bg-ir-navy border-white/10 text-white">
            {platforms.map(p => (
              <SelectItem key={p.id} value={p.id} className="font-bold">Platform {p.number}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 h-[280px] w-full bg-ir-panel/20 rounded-2xl p-6 border border-white/5">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={predictionData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#172D4E" vertical={false} opacity={0.5} />
              <XAxis dataKey="time" stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
              <YAxis stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} domain={[0, 100]} />
              <Tooltip 
                cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                contentStyle={{ backgroundColor: '#0B1F3A', border: '1px solid #172D4E', borderRadius: '12px', fontSize: '10px', color: '#fff' }}
              />
              <Bar dataKey="load" radius={[6, 6, 0, 0]} barSize={40}>
                {predictionData.map((entry, index) => (
                  <Cell 
                    key={`cell-${index}`} 
                    fill={entry.load > 80 ? '#EF4444' : entry.load > 60 ? '#F59E0B' : '#22C55E'} 
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="space-y-6 flex flex-col justify-between">
          <div className="p-5 bg-white/5 rounded-2xl border border-white/5 space-y-4">
            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-[0.2em] flex items-center gap-2 border-b border-white/5 pb-2">
              <AlertCircle className="w-4 h-4 text-status-warn" />
              Risk Diagnostic
            </p>
            <ul className="space-y-3">
              <li className="text-[11px] text-white flex items-center gap-3 font-medium">
                <div className="w-2 h-2 rounded-full bg-status-crit"></div>
                Prayagraj Exp (Delayed 45m)
              </li>
              <li className="text-[11px] text-white flex items-center gap-3 font-medium">
                <div className="w-2 h-2 rounded-full bg-status-warn"></div>
                Festival surge: +22% forecasted
              </li>
            </ul>
          </div>

          <div className="grid grid-cols-1 gap-3">
            <Button 
              onClick={() => toast({ title: "Broadcast Sent", description: "Alert sent to all staff on Platform 14." })}
              className="w-full bg-status-crit hover:bg-red-700 text-white font-bold text-[11px] uppercase tracking-widest h-12 gap-2 rounded-xl"
            >
              <Send className="w-4 h-4" /> Broadcast Staff Alert
            </Button>
            <Button 
              onClick={() => toast({ title: "Task Created", description: "Holding area opening task assigned." })}
              variant="outline" 
              className="w-full border-status-warn text-status-warn hover:bg-status-warn hover:text-white font-bold text-[11px] uppercase tracking-widest h-12 gap-2 rounded-xl"
            >
              <DoorOpen className="w-4 h-4" /> Trigger Area Protocol
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
