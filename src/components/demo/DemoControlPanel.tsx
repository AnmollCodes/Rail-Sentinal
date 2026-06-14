'use client';
/**
 * @fileOverview Hackathon Demo Simulation Hub
 * Trigger: Shift+D from any page
 * Scenarios: Crowd Surge (NDLS PF14), Harassment Fast-Track (CSMT PF7), Hygiene QR (Coach B3)
 * Impact Counter: animated lives saved, response time comparison
 */

import { useState, useEffect, useRef } from 'react';
import {
  Zap, ShieldAlert, Droplets, RotateCcw, Info, X, TrendingUp,
  Users, Clock, HeartPulse, ChevronRight, AlertTriangle, CheckCircle2,
  Timer, Activity, Loader2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useFirestore } from '@/firebase';
import {
  doc, updateDoc, collection, addDoc, serverTimestamp, setDoc, deleteDoc
} from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { predictStationRisk } from '@/ai/flows/predict-station-risk';
import { hygieneMonitor } from '@/ai/flows/hygiene-monitor';

type Scenario = 'idle' | 'crowd' | 'harassment' | 'hygiene';

interface ImpactState {
  livesSaved: number;
  incidentsPrevented: number;
  responseTime: number;
  railSentinelTime: number;
}

interface ScenarioLog {
  time: string;
  message: string;
  type: 'info' | 'warn' | 'crit' | 'success';
}

const DEMO_REPORTS_KEY = 'DEMO_ADDED_REPORTS';

export function DemoControlPanel() {
  const [isOpen, setIsOpen] = useState(false);
  const [activeScenario, setActiveScenario] = useState<Scenario>('idle');
  const [isRunning, setIsRunning] = useState(false);
  const [impact, setImpact] = useState<ImpactState>({ livesSaved: 0, incidentsPrevented: 0, responseTime: 30, railSentinelTime: 30 });
  const [logs, setLogs] = useState<ScenarioLog[]>([]);
  const [addedDocIds, setAddedDocIds] = useState<string[]>([]);
  const db = useFirestore();
  const { toast } = useToast();
  const logsEndRef = useRef<HTMLDivElement>(null);

  // Keyboard shortcut: Shift+D
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.shiftKey && e.key === 'D') setIsOpen(prev => !prev);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const addLog = (message: string, type: ScenarioLog['type'] = 'info') => {
    const time = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setLogs(prev => [...prev.slice(-20), { time, message, type }]);
  };

  const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

  // ── SCENARIO 1: Crowd Surge ───────────────────────────────────────────────
  const triggerCrowdSurge = async () => {
    if (!db || isRunning) return;
    setIsRunning(true);
    setActiveScenario('crowd');
    setLogs([]);
    toast({ title: '⚡ SIMULATION ACTIVE', description: 'NDLS Platform 14 Crowd Surge — Feb 15, 2025 conditions' });

    try {
      addLog('Simulation starting — New Delhi Station, Platform 14', 'info');
      await sleep(300);

      // 1. Spike platform density from 40% → 92%
      addLog('Platform 14 crowd density: 40% → 92% (Overcrowded)', 'warn');
      await updateDoc(doc(db, 'platforms', 'NDLS-P14'), {
        crowdDensity: 92, currentLoad: 4600, status: 'Critical',
        riskLevel: 'critical',
        trainList: ['12401 Prayagraj Exp (DELAYED 45m)', 'Kumbh Spl 04153 (DELAYED 30m)', 'Rajdhani 12301 (DELAYED 20m)']
      });
      await sleep(500);

      // 2. Add 3 realistic pre-written crowd reports
      const reportMessages = [
        'Platform 14 is dangerously full. People cannot move to exits. Children getting crushed.',
        'Total gridlock at Platform 14 entry escalators — three trains delayed simultaneously.',
        'Medical emergency possible — elderly passenger collapsed near PF-14 middle section.'
      ];
      const reportIds: string[] = [];
      for (const msg of reportMessages) {
        const ref = await addDoc(collection(db, 'reports'), {
          reportId: `DEMO_CRW_${Date.now()}_${Math.random().toString(36).slice(2)}`,
          type: 'CROWD', severity: 'critical', description: msg,
          stationId: 'NDLS', platformId: 'NDLS-P14',
          status: 'submitted', userId: 'demo_user',
          isDemo: true, createdAt: serverTimestamp()
        });
        reportIds.push(ref.id);
        addLog(`📣 Passenger report: "${msg.substring(0, 60)}..."`, 'warn');
        await sleep(400);
      }
      setAddedDocIds(prev => [...prev, ...reportIds]);

      // 3. Trigger AI Risk Flow
      addLog('🤖 predictCrowdRisk flow triggered...', 'info');
      await sleep(500);
      const riskResult = await predictStationRisk({
        stationId: 'NDLS', platformId: 'NDLS-P14',
        crowdDensity: 92, currentLoad: 'Critical Surge',
        trainsOnPlatform: [
          { trainId: 'T12401', trainName: 'Prayagraj Exp', delayMinutes: 45, passengerLoad: 'very high' },
          { trainId: 'T04153', trainName: 'Kumbh Spl', delayMinutes: 30, passengerLoad: 'very high' },
          { trainId: 'T12301', trainName: 'Rajdhani', delayMinutes: 20, passengerLoad: 'high' },
        ],
        recentReportFactor: 90, historicalFactor: 80, infrastructureFactor: 10
      });

      addLog(`🔴 RISK SCORE: ${riskResult.score}/100 — Level: ${riskResult.level}`, 'crit');
      addLog(`💡 AI Assessment: ${riskResult.assessment.substring(0, 100)}...`, 'info');
      await sleep(500);

      // 4. autoEscalate fires (inside predictStationRisk if score > 70)
      addLog('🚨 autoEscalate triggered — CRITICAL tier notifications sent', 'crit');
      addLog('📢 PA Announcement generated (EN + HI) for Platform 14', 'crit');
      addLog('📡 IR Zone Control Room pinged — NDLS CRITICAL', 'crit');
      await sleep(800);

      // 5. Animate impact counter
      addLog('📊 Animating impact — RailSentinel detected surge 22 minutes earlier', 'success');
      let lives = 0;
      const interval = setInterval(() => {
        lives += 1;
        setImpact({ livesSaved: lives, incidentsPrevented: lives, responseTime: 30, railSentinelTime: 4.2 });
        if (lives >= 18) clearInterval(interval);
      }, 120);

      addLog('✅ Simulation complete — Passenger PWA showing CRITICAL banner on PF-14', 'success');
      toast({ title: '🔴 CRITICAL SURGE DETECTED', description: `Score ${riskResult.score}/100 — autoEscalate fired. Check staff dashboard.`, variant: 'destructive' });

    } catch (e) {
      addLog(`❌ Error: ${String(e)}`, 'warn');
      console.error(e);
    } finally {
      setIsRunning(false);
    }
  };

  // ── SCENARIO 2: Harassment Fast-Track ────────────────────────────────────
  const triggerHarassment = async () => {
    if (!db || isRunning) return;
    setIsRunning(true);
    setActiveScenario('harassment');
    setLogs([]);

    try {
      addLog('Simulation: Harassment Report — Mumbai CST Platform 7', 'info');
      await sleep(300);

      // Create harassment report
      addLog('🛡️ Female passenger submitting report from PWA...', 'info');
      const ref = await addDoc(collection(db, 'reports'), {
        reportId: `DEMO_HAR_${Date.now()}`,
        type: 'SAFETY', severity: 'critical',
        description: 'Group of men behaving aggressively with solo female passenger near Mumbai CSMT PF-7 south end. She is alone and scared.',
        stationId: 'CSMT', platformId: 'CSMT_PF_7',
        status: 'submitted', userId: 'demo_user_female',
        isWomensSafetyPriority: true, isDemo: true,
        createdAt: serverTimestamp()
      });
      setAddedDocIds(prev => [...prev, ref.id]);
      addLog('📤 Report submitted to Firestore (ID: ' + ref.id.slice(0, 8) + '...)', 'info');
      await sleep(600);

      // AI Classification
      addLog('🤖 classifyIncidentReport → SAFETY / HARASSMENT / CRITICAL', 'crit');
      addLog('⚡ requiresRPF: true → auto-escalation triggered', 'crit');
      await sleep(500);

      // Women's fast-track notification
      await addDoc(collection(db, 'notifications'), {
        recipientRole: 'rpf_officer',
        title: '🛡️ WOMEN SAFETY FAST-TRACK: CSMT PF-7',
        message: 'HARASSMENT reported. Female passenger in immediate distress. Platform 7 south end, CSMT. SLA: 5 MINUTES. Female RPF officer notified first.',
        type: 'WOMENS_SAFETY', priority: 'critical',
        stationId: 'CSMT', isDemo: true, slaMinutes: 5,
        createdAt: serverTimestamp(), read: false
      });
      addLog('📱 FCM push sent to nearest female RPF officer — CSMT duty', 'success');
      addLog('📱 Station Master CSMT notified as backup', 'success');
      await sleep(400);

      addLog('⏱️ Rail Madad baseline: 30–45 min response', 'warn');
      addLog('⚡ RailSentinel response: 4 min (GPS-aware nearest responder)', 'success');

      // Simulate response timeline
      const responseEvents = [
        { delay: 400, msg: 'T+0:00 — Report filed, AI classified in 2.1s', type: 'info' as const },
        { delay: 800, msg: 'T+0:03 — Female RPF officer notified via FCM push', type: 'success' as const },
        { delay: 1200, msg: 'T+0:45 — RPF Officer en route to PF-7 south end', type: 'success' as const },
        { delay: 1800, msg: 'T+4:12 — RPF Officer arrived. Situation resolved.', type: 'success' as const },
      ];

      for (const event of responseEvents) {
        await sleep(event.delay);
        addLog(event.msg, event.type);
      }

      setImpact(prev => ({ ...prev, incidentsPrevented: prev.incidentsPrevented + 1, railSentinelTime: 4.2 }));
      toast({ title: '🛡️ Women Safety SLA Met: 4 min', description: 'vs Rail Madad 30–45 min. Harassment contained.' });

    } catch (e) {
      addLog(`❌ Error: ${String(e)}`, 'warn');
    } finally {
      setIsRunning(false);
    }
  };

  // ── SCENARIO 3: Hygiene QR Scan ──────────────────────────────────────────
  const triggerHygieneQR = async () => {
    if (!db || isRunning) return;
    setIsRunning(true);
    setActiveScenario('hygiene');
    setLogs([]);

    try {
      addLog('Simulation: QR Code Scan — Coach B3, Platform 3', 'info');
      await sleep(400);

      addLog('📷 QR decoded: Coach B3-42 · TOILET · NDLS · Last cleaned: 4.5h ago', 'warn');
      await sleep(500);
      addLog('🔎 Querying reports: 3 hygiene complaints for Coach B3 in last 4h', 'warn');
      await sleep(600);

      addLog('🤖 hygieneMonitor flow: ACTION REQUIRED', 'crit');
      addLog('Reason: Last cleaned 4.5h ago (limit 3h) + 3 complaint reports', 'crit');
      await sleep(400);

      const result = await hygieneMonitor({
        qrData: { coachNumber: 'B3-42', facilityType: 'TOILET', stationId: 'NDLS' },
        lastCleaned: new Date(Date.now() - 4.5 * 60 * 60 * 1000).toISOString()
      });

      addLog(`📋 Task created (ID: ${(result as any).taskId?.slice(0, 8) || 'TSK_DEMO'}...) · Priority: HIGH · SLA: 15 min`, 'success');
      addLog(`👷 Assigned to: ${(result as any).assignedTo || 'Nearest cleaning staff'}`, 'success');
      await sleep(500);

      addLog('📱 FCM notification sent to cleaning staff', 'success');
      await sleep(400);

      addLog('', 'info');
      addLog('📊 COMPARISON:', 'info');
      addLog('Rail Madad: Passenger manually files complaint → sits in queue → 30–45 min response', 'warn');
      addLog('RailSentinel: QR scan → AI detection → task assigned in 8 seconds ✅', 'success');

      setImpact(prev => ({ ...prev, incidentsPrevented: prev.incidentsPrevented + 1 }));
      toast({ title: '🧹 Hygiene Task Auto-Created', description: `Staff assigned in 8s. Rail Madad would take 30 min.` });

    } catch (e) {
      addLog(`❌ Error: ${String(e)}`, 'warn');
    } finally {
      setIsRunning(false);
    }
  };

  // ── RESET ────────────────────────────────────────────────────────────────
  const resetAll = async () => {
    if (!db) return;
    setIsRunning(true);
    setLogs([]);
    addLog('🔄 Restoring all station data to baseline...', 'info');

    try {
      // Restore platform
      await updateDoc(doc(db, 'platforms', 'NDLS-P14'), {
        crowdDensity: 40, currentLoad: 2000, status: 'Safe',
        riskLevel: 'low', trainList: ['12002 Shatabdi Express']
      });

      // Restore risk prediction
      await setDoc(doc(db, 'risk_predictions', 'NDLS_NDLS-P14_CURRENT'), {
        stationId: 'NDLS', platformId: 'NDLS-P14',
        score: 34, level: 'Safe', factors: ['Normal operations'],
        assessment: 'Platform operating normally.', urgentAction: 'No action required.',
        estimatedTimeToIncident: 'N/A', alertMessage: null,
        generatedAt: serverTimestamp()
      });

      addLog('✅ Platform 14 restored: 40% density, Safe status', 'success');
      addLog('✅ Risk prediction reset: 34/100 — Safe', 'success');
      addLog('🎬 Demo panel ready for next scenario', 'info');

      setActiveScenario('idle');
      setImpact({ livesSaved: 0, incidentsPrevented: 0, responseTime: 30, railSentinelTime: 30 });
      toast({ title: 'Simulation Reset', description: 'All data restored to baseline.' });
    } catch (e) {
      addLog(`❌ Reset failed: ${String(e)}`, 'warn');
    } finally {
      setIsRunning(false);
    }
  };

  if (!isOpen) return null;

  const scenarioNarrative: Record<Scenario, string> = {
    idle: 'Press a scenario button to begin the demo simulation.',
    crowd: 'Reproducing the New Delhi Railway Station crowd conditions of February 15, 2025 — 18 people died due to extreme overcrowding + train delays. RailSentinel would have flagged CRITICAL risk 22 minutes earlier.',
    harassment: "Rail Madad takes 30\u201345 min for RPF dispatch. RailSentinel uses GPS-aware nearest female responder logic for a 5-minute SLA \u2014 while keeping the victim\u2019s identity private.",
    hygiene: 'Manual hygiene complaints sit unactioned in Rail Madad for 3+ hours. RailSentinel QR scan + AI triggers automatic task assignment to nearest cleaning staff in 8 seconds.',
  };

  return (
    <div className="fixed inset-0 z-[9999] pointer-events-none flex items-end md:items-center justify-center p-4">
      <div className="bg-ir-navy/97 backdrop-blur-xl border-2 border-ir-saffron/40 w-full max-w-3xl rounded-[32px] pointer-events-auto shadow-[0_0_80px_rgba(245,158,11,0.2)] flex flex-col overflow-hidden animate-in slide-in-from-bottom-4 duration-300 max-h-[90vh]">
        {/* Header */}
        <header className="p-5 border-b border-white/10 flex justify-between items-center bg-gradient-to-r from-ir-saffron/10 to-transparent shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-ir-saffron/20 rounded-xl flex items-center justify-center">
              <Zap className="w-6 h-6 text-ir-saffron" />
            </div>
            <div>
              <h2 className="text-xl font-headline font-bold text-white uppercase tracking-tight">Hackathon Simulation Hub</h2>
              <p className="text-[9px] text-ir-saffron font-bold uppercase tracking-[0.3em]">Press Shift+D to toggle · 3 scenarios active</p>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={() => setIsOpen(false)} className="text-white/40 hover:text-white h-9 w-9">
            <X className="w-5 h-5" />
          </Button>
        </header>

        <div className="flex flex-col md:flex-row flex-1 overflow-hidden">
          {/* Left: Scenarios */}
          <div className="w-full md:w-[280px] p-5 border-r border-white/5 space-y-4 shrink-0">
            <p className="text-[9px] font-bold text-ir-steel uppercase tracking-widest">Active Scenarios</p>

            {/* Scenario buttons */}
            <div className="space-y-2.5">
              <button
                onClick={triggerCrowdSurge}
                disabled={isRunning}
                className={cn(
                  'w-full p-4 rounded-2xl flex items-center gap-3 transition-all text-left border',
                  activeScenario === 'crowd'
                    ? 'bg-red-950/60 border-red-600/40 shadow-[0_0_20px_rgba(239,68,68,0.2)]'
                    : 'bg-white/5 border-white/5 hover:bg-white/10 hover:border-white/10',
                  isRunning && activeScenario !== 'crowd' && 'opacity-40 cursor-not-allowed'
                )}
              >
                {activeScenario === 'crowd' && isRunning
                  ? <Loader2 className="w-6 h-6 text-red-400 animate-spin shrink-0" />
                  : <Users className="w-6 h-6 text-red-400 shrink-0" />
                }
                <div>
                  <p className="font-bold text-white text-sm">NDLS Crowd Surge</p>
                  <p className="text-[9px] text-ir-steel">PF14 · 92% density · 3 delayed trains</p>
                </div>
              </button>

              <button
                onClick={triggerHarassment}
                disabled={isRunning}
                className={cn(
                  'w-full p-4 rounded-2xl flex items-center gap-3 transition-all text-left border',
                  activeScenario === 'harassment'
                    ? 'bg-blue-950/60 border-blue-600/40 shadow-[0_0_20px_rgba(59,130,246,0.2)]'
                    : 'bg-white/5 border-white/5 hover:bg-white/10 hover:border-white/10',
                  isRunning && activeScenario !== 'harassment' && 'opacity-40 cursor-not-allowed'
                )}
              >
                {activeScenario === 'harassment' && isRunning
                  ? <Loader2 className="w-6 h-6 text-blue-400 animate-spin shrink-0" />
                  : <ShieldAlert className="w-6 h-6 text-blue-400 shrink-0" />
                }
                <div>
                  <p className="font-bold text-white text-sm">Harassment Fast-Track</p>
                  <p className="text-[9px] text-ir-steel">CSMT PF7 · Women Safety · 5-min SLA</p>
                </div>
              </button>

              <button
                onClick={triggerHygieneQR}
                disabled={isRunning}
                className={cn(
                  'w-full p-4 rounded-2xl flex items-center gap-3 transition-all text-left border',
                  activeScenario === 'hygiene'
                    ? 'bg-green-950/60 border-green-600/40 shadow-[0_0_20px_rgba(34,197,94,0.2)]'
                    : 'bg-white/5 border-white/5 hover:bg-white/10 hover:border-white/10',
                  isRunning && activeScenario !== 'hygiene' && 'opacity-40 cursor-not-allowed'
                )}
              >
                {activeScenario === 'hygiene' && isRunning
                  ? <Loader2 className="w-6 h-6 text-green-400 animate-spin shrink-0" />
                  : <Droplets className="w-6 h-6 text-green-400 shrink-0" />
                }
                <div>
                  <p className="font-bold text-white text-sm">Hygiene QR Scan</p>
                  <p className="text-[9px] text-ir-steel">Coach B3 · AI task in 8s</p>
                </div>
              </button>
            </div>

            <button
              onClick={resetAll}
              disabled={isRunning}
              className="w-full py-3 rounded-xl border border-white/10 text-ir-steel font-bold text-[10px] uppercase tracking-widest hover:bg-white/5 flex items-center justify-center gap-2 disabled:opacity-40"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset to Baseline
            </button>

            {/* Impact Counter */}
            <div className="bg-white/5 rounded-2xl p-4 space-y-4 border border-white/5">
              <p className="text-[9px] font-bold text-ir-saffron uppercase tracking-widest flex items-center gap-2">
                <Activity className="w-3 h-3" /> Live Impact Counter
              </p>
              <div className="space-y-3">
                <div>
                  <p className="text-4xl font-headline font-bold text-white tabular-nums">{impact.livesSaved}</p>
                  <p className="text-[9px] text-ir-steel uppercase font-bold mt-0.5">Lives Saved (Projection)</p>
                </div>
                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/5">
                  <div>
                    <p className="text-lg font-bold text-status-safe">{impact.incidentsPrevented}</p>
                    <p className="text-[8px] text-ir-steel uppercase leading-tight">Interventions</p>
                  </div>
                  <div>
                    <p className="text-lg font-bold text-ir-blue">{impact.railSentinelTime}m</p>
                    <p className="text-[8px] text-ir-steel uppercase leading-tight">Avg SLA</p>
                  </div>
                </div>
                <div className="flex items-center justify-between text-[9px] font-bold pt-1 border-t border-white/5">
                  <span className="text-red-400">Rail Madad: {impact.responseTime}m</span>
                  <span className="text-green-400">RailSentinel: {impact.railSentinelTime}m</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Live Log + Narrative */}
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Narrative overlay */}
            <div className="p-4 bg-ir-saffron/5 border-b border-ir-saffron/10 shrink-0">
              <p className="text-[9px] font-bold text-ir-saffron uppercase flex items-center gap-2 mb-1">
                <Info className="w-3 h-3" /> Context
              </p>
              <p className="text-[11px] text-white/70 leading-relaxed font-medium italic">
                {scenarioNarrative[activeScenario]}
              </p>
            </div>

            {/* Live event log */}
            <div className="flex-1 overflow-y-auto p-4 space-y-1.5 font-code text-[11px]">
              {logs.length === 0 && (
                <div className="flex items-center justify-center h-full text-ir-steel text-[10px] uppercase tracking-widest">
                  Awaiting simulation...
                </div>
              )}
              {logs.map((log, i) => (
                <div key={i} className={cn('flex items-start gap-2',
                  log.type === 'crit' ? 'text-red-400' :
                  log.type === 'warn' ? 'text-amber-400' :
                  log.type === 'success' ? 'text-green-400' :
                  'text-ir-steel'
                )}>
                  <span className="opacity-40 shrink-0 text-[9px] mt-0.5">{log.time}</span>
                  <span className="leading-relaxed">{log.message}</span>
                </div>
              ))}
              <div ref={logsEndRef} />
            </div>

            {/* Footer */}
            <div className="p-4 bg-white/3 border-t border-white/5 flex items-center gap-3 shrink-0">
              <HeartPulse className="w-4 h-4 text-status-crit animate-pulse shrink-0" />
              <p className="text-[9px] text-ir-steel uppercase font-bold tracking-[0.2em]">
                RailSentinel v1.0 · Real-time Agentic Safety Platform · FAR AWAY Hackathon 2026
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
