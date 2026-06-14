'use client';

import { useEffect, useState, useTransition } from 'react';
import { collection, query, where, onSnapshot, orderBy, limit } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { predictStationRisk } from '@/ai/flows/predict-station-risk';
import { Activity, Clock, ShieldAlert, Users, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';

export default function DashboardPage() {
  const [riskScore, setRiskScore] = useState(0);
  const [activeIncidents, setActiveIncidents] = useState(0);
  const [pendingReports, setPendingReports] = useState(0);
  const [reportsFeed, setReportsFeed] = useState<any[]>([]);
  const [isPending, startTransition] = useTransition();
  const { toast } = useToast();

  useEffect(() => {
    if (!db) return;

    // 1. Risk Score Listener (NDLS PF 14)
    const qRisk = query(collection(db, 'risk_predictions'), where('stationId', '==', 'NDLS'), where('platformId', '==', '14'));
    const unsubRisk = onSnapshot(qRisk, (snap) => {
      if (!snap.empty) {
        const doc = snap.docs[0].data();
        setRiskScore(doc.score || 0);
      }
    });

    // 2. Active Incidents Listener
    const qIncidents = query(collection(db, 'incidents'), where('stationId', '==', 'NDLS'), where('status', '==', 'ACTIVE'));
    const unsubIncidents = onSnapshot(qIncidents, (snap) => {
      setActiveIncidents(snap.docs.length);
    });

    // 3. Pending Reports Listener
    const qReports = query(collection(db, 'reports'), where('stationId', '==', 'NDLS'), where('status', '==', 'OPEN'));
    const unsubReportsCount = onSnapshot(qReports, (snap) => {
      setPendingReports(snap.docs.length);
    });

    // 4. Incident Feed (Recent 50)
    const qFeed = query(collection(db, 'reports'), where('stationId', '==', 'NDLS'), orderBy('createdAt', 'desc'), limit(50));
    const unsubFeed = onSnapshot(qFeed, (snap) => {
      setReportsFeed(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    return () => {
      unsubRisk();
      unsubIncidents();
      unsubReportsCount();
      unsubFeed();
    };
  }, []);

  const handleSimulation = () => {
    startTransition(async () => {
      try {
        toast({ title: "Simulation Triggered", description: "Running Genkit Flow..." });
        await predictStationRisk({
          stationId: 'NDLS',
          platformId: '14',
          crowdDensity: 95,
          currentLoad: 'Overcrowded',
          trainsOnPlatform: [
            { trainId: 'TRN1', trainName: 'Prayagraj Exp', delayMinutes: 45, passengerLoad: 'very high' },
            { trainId: 'TRN2', trainName: 'Kumbh Spl', delayMinutes: 30, passengerLoad: 'high' }
          ],
          historicalFactor: 80,
          infrastructureFactor: 10,
          recentReportFactor: 90
        });
        toast({ title: "Simulation Complete", description: "Risk Prediction updated via Genkit." });
      } catch (err) {
        console.error(err);
        toast({ title: "Error", description: "Simulation failed. " + String(err), variant: "destructive" });
      }
    });
  };

  const getStatusColor = (score: number) => {
    if (score > 70) return 'text-status-crit border-status-crit';
    if (score > 30) return 'text-status-warn border-status-warn';
    return 'text-status-safe border-status-safe';
  };

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-white">Command Center</h1>
        <Button 
          onClick={handleSimulation} 
          disabled={isPending}
          className="bg-ir-panel border border-white/10 hover:bg-ir-hover text-ir-white text-[13px] font-headline h-10 px-4 rounded-md"
        >
          {isPending ? <Zap className="w-4 h-4 mr-2 animate-pulse text-ir-saffron" /> : <Zap className="w-4 h-4 mr-2 text-ir-saffron" />}
          Trigger Surge Simulation
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {/* Risk Score Card */}
        <div className="bg-ir-panel rounded-lg p-4 border border-white/5 relative overflow-hidden">
          <div className="label-eyebrow text-ir-mist mb-1">Live Risk Score</div>
          <div className={`metric-value risk-score-numeral ${getStatusColor(riskScore).split(' ')[0]}`}>
            {riskScore}
          </div>
          <div className="text-[11px] text-ir-steel mt-1 flex items-center gap-1">
            <Activity size={12} /> PF-14 {riskScore > 70 ? 'Critical' : 'Normal'}
          </div>
          {riskScore > 70 && (
            <div className="absolute top-0 left-0 w-[3px] h-full bg-status-crit animate-pulse-crit" />
          )}
        </div>

        {/* Active Incidents */}
        <div className="bg-ir-panel rounded-lg p-4 border border-white/5">
          <div className="label-eyebrow text-ir-mist mb-1">Active Incidents</div>
          <div className="metric-value text-white">{activeIncidents}</div>
          <div className="text-[11px] text-ir-steel mt-1 flex items-center gap-1">
            <ShieldAlert size={12} className={activeIncidents > 0 ? "text-status-warn" : "text-status-safe"} /> 
            {activeIncidents > 0 ? 'Requires attention' : 'All clear'}
          </div>
        </div>

        {/* Pending Reports */}
        <div className="bg-ir-panel rounded-lg p-4 border border-white/5">
          <div className="label-eyebrow text-ir-mist mb-1">Open Reports</div>
          <div className="metric-value text-white">{pendingReports}</div>
          <div className="text-[11px] text-ir-steel mt-1 flex items-center gap-1">
            <Clock size={12} /> SLA tracking active
          </div>
        </div>

        {/* Platform Load */}
        <div className="bg-ir-panel rounded-lg p-4 border border-white/5">
          <div className="label-eyebrow text-ir-mist mb-1">Est. Platform Load</div>
          <div className="metric-value text-white">14.2k</div>
          <div className="text-[11px] text-ir-steel mt-1 flex items-center gap-1">
            <Users size={12} /> 94% Capacity
          </div>
        </div>
      </div>

      <h2 className="text-white mb-4">Real-time Intelligence Feed</h2>
      <div className="space-y-2">
        {reportsFeed.map((report) => (
          <div 
            key={report.id} 
            className={`h-[72px] bg-ir-panel rounded border border-white/5 flex items-center px-4 ${
              report.severity === 'CRITICAL' ? 'border-l-[3px] border-l-status-crit' : 
              report.severity === 'HIGH' ? 'border-l-[3px] border-l-status-warn' : 
              'border-l-[3px] border-l-status-safe'
            }`}
          >
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] uppercase font-bold text-ir-mist tracking-wider">{report.type}</span>
                {report.aiClassification && (
                  <span className="badge-ai">{report.aiClassification}</span>
                )}
              </div>
              <p className="text-[13px] text-ir-white font-medium truncate">{report.description || 'Report filed by passenger'}</p>
            </div>
            <div className="text-right">
              <div className="text-[11px] font-code text-ir-steel">PF-{report.platformId}</div>
              <div className="text-[10px] text-ir-mist mt-1">Just now</div>
            </div>
          </div>
        ))}
        {reportsFeed.length === 0 && (
          <div className="text-center py-8 text-ir-steel text-[13px]">No recent reports.</div>
        )}
      </div>
    </div>
  );
}
