"use client";

import { useMemo, useState, useEffect } from "react";
import { useFirestore, useCollection, useDoc, useUser } from "@/firebase";
import { query, collection, where, orderBy, doc } from "firebase/firestore";
import { RiskGauge } from "@/components/dashboard/RiskGauge";
import { StatsCard } from "@/components/dashboard/StatsCard";
import { PlatformGrid } from "@/components/dashboard/PlatformGrid";
import { LiveFeed } from "@/components/dashboard/LiveFeed";
import { CrowdPrediction } from "@/components/dashboard/CrowdPrediction";
import { TaskKanban } from "@/components/dashboard/TaskKanban";
import { 
  Users, 
  Activity, 
  AlertTriangle, 
  Clock, 
  LayoutDashboard,
  Signal,
  ShieldAlert,
  Zap,
  Sparkles,
  Loader2,
  FileText
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { summarizeStationStatus } from "@/ai/flows/summarize-station-status";
import { generateStationBrief } from "@/ai/flows/generate-station-brief";

export default function DashboardPage() {
  const db = useFirestore();
  const { profile } = useUser();
  const stationId = profile?.homeStation || "NDLS";
  const { toast } = useToast();
  
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [isBriefing, setIsBriefing] = useState(false);
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  const platformQuery = useMemo(() => 
    db ? query(collection(db, 'platforms'), where('stationId', '==', stationId), orderBy('number')) : null
  , [db, stationId]);

  const reportQuery = useMemo(() => 
    db ? query(collection(db, 'reports'), where('stationId', '==', stationId), orderBy('createdAt', 'desc')) : null
  , [db, stationId]);

  const taskQuery = useMemo(() => 
    db ? query(collection(db, 'tasks'), where('stationId', '==', stationId)) : null
  , [db, stationId]);

  const riskDocRef = useMemo(() => 
    db ? doc(db, 'risk_predictions', `${stationId}_CURRENT`) : null
  , [db, stationId]);

  const { data: platforms } = useCollection(platformQuery);
  const { data: reports } = useCollection(reportQuery);
  const { data: tasks } = useCollection(taskQuery);
  const { data: risk } = useDoc(riskDocRef);

  const activeReportsCount = useMemo(() => reports?.filter(r => r.status !== 'resolved').length || 0, [reports]);
  const criticalReportsCount = useMemo(() => reports?.filter(r => r.severity === 'critical' && r.status !== 'resolved').length || 0, [reports]);
  const pendingTasksCount = useMemo(() => tasks?.filter(t => t.status === 'pending').length || 0, [tasks]);

  const handleAISummary = async () => {
    if (!platforms) return;
    setIsSummarizing(true);
    try {
      const summary = await summarizeStationStatus({
        stationName: "New Delhi Central",
        activeReportsCount,
        criticalAlertsCount: criticalReportsCount,
        platforms: platforms.map(p => ({
          number: p.number,
          density: p.crowdDensity,
          risk: p.riskLevel,
          trains: p.trainList || []
        }))
      });

      toast({
        title: `AI Intelligence Briefing (${summary.riskOutlook})`,
        description: `${summary.summary} URGENT ACTION: ${summary.urgentAction}`,
        variant: "default",
      });
    } catch (e) {
      toast({
        title: "AI Analysis Failed",
        description: "Could not establish a connection to the Institutional AI Hub.",
        variant: "destructive"
      });
    } finally {
      setIsSummarizing(false);
    }
  };

  const handleManualBrief = async () => {
    setIsBriefing(true);
    try {
      await generateStationBrief({ stationId });
      toast({
        title: "Strategic Brief Generated",
        description: "The 8-hour operational report has been stored in Intelligence Hub.",
      });
    } catch (e) {
      toast({ title: "Briefing Failed", variant: "destructive" });
    } finally {
      setIsBriefing(false);
    }
  };

  if (!isClient) return null;

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <Tabs defaultValue="overview" className="w-full">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-6 gap-4">
          <TabsList className="bg-ir-panel/50 border border-white/5 p-1 h-auto">
            <TabsTrigger value="overview" className="gap-2 font-bold uppercase text-[10px] tracking-widest px-4 py-2">
              <LayoutDashboard className="w-3 h-3" /> Overview
            </TabsTrigger>
            <TabsTrigger value="platforms" className="gap-2 font-bold uppercase text-[10px] tracking-widest px-4 py-2">
              <Signal className="w-3 h-3" /> Platforms
            </TabsTrigger>
            <TabsTrigger value="feed" className="gap-2 font-bold uppercase text-[10px] tracking-widest px-4 py-2">
              <ShieldAlert className="w-3 h-3" /> Live Feed
              {activeReportsCount > 0 && (
                <Badge className="bg-status-crit ml-1 px-1.5 py-0 h-4 min-w-4 flex items-center justify-center text-[8px]">
                  {activeReportsCount}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="tasks" className="gap-2 font-bold uppercase text-[10px] tracking-widest px-4 py-2">
              <Zap className="w-3 h-3" /> Operations
            </TabsTrigger>
          </TabsList>

          <div className="flex gap-2">
            {['admin', 'ir_official'].includes(profile?.role || '') && (
              <Button 
                onClick={handleManualBrief}
                disabled={isBriefing}
                size="sm" 
                variant="outline" 
                className="h-9 border-white/10 bg-white/5 text-[10px] font-bold uppercase tracking-widest text-white"
              >
                {isBriefing ? <Loader2 className="w-3 h-3 mr-2 animate-spin" /> : <FileText className="w-3 h-3 mr-2" />} 
                Trigger Brief
              </Button>
            )}
            <Button 
              onClick={handleAISummary}
              disabled={isSummarizing}
              size="sm" 
              variant="outline" 
              className="h-9 border-ai-purple/30 bg-ai-purple/5 text-[10px] font-bold uppercase tracking-widest text-ai-purple hover:bg-ai-purple/10"
            >
              {isSummarizing ? <Loader2 className="w-3 h-3 mr-2 animate-spin" /> : <Sparkles className="w-3 h-3 mr-2" />} 
              AI Intelligence
            </Button>
            <Button size="sm" className="h-9 bg-status-crit hover:bg-red-700 text-white font-bold text-[10px] uppercase tracking-widest px-4">
              Emergency SOS
            </Button>
          </div>
        </div>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-4 lg:grid-cols-5 gap-4">
            <div className="lg:col-span-1">
              <RiskGauge score={risk?.score || 0} label="Current Hub Risk" />
            </div>
            <div className="lg:col-span-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatsCard 
                title="Active Reports" 
                value={activeReportsCount} 
                icon={AlertTriangle} 
                statusColor={activeReportsCount > 10 ? "text-status-crit" : activeReportsCount > 5 ? "text-status-warn" : "text-status-safe"}
              />
              <StatsCard 
                title="Critical Alerts" 
                value={criticalReportsCount} 
                icon={ShieldAlert} 
                statusColor={criticalReportsCount > 0 ? "text-status-crit animate-pulse" : "text-muted-foreground"}
              />
              <StatsCard 
                title="Tasks Pending" 
                value={pendingTasksCount} 
                icon={Clock} 
                statusColor={pendingTasksCount > 8 ? "text-status-warn" : "text-status-safe"}
              />
              <StatsCard 
                title="Hub Capacity" 
                value="74%" 
                icon={Users} 
                statusColor="text-status-safe"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              <CrowdPrediction platforms={platforms || []} />
            </div>
            <div className="lg:col-span-1">
              <PlatformGrid platforms={platforms || []} compact />
            </div>
          </div>
        </TabsContent>

        <TabsContent value="platforms" className="animate-in slide-in-from-bottom-4 duration-500">
          <PlatformGrid platforms={platforms || []} />
        </TabsContent>

        <TabsContent value="feed" className="animate-in slide-in-from-bottom-4 duration-500">
          <LiveFeed reports={reports || []} />
        </TabsContent>

        <TabsContent value="tasks" className="animate-in slide-in-from-bottom-4 duration-500">
          <TaskKanban tasks={tasks || []} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
