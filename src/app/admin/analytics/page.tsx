'use client';
/**
 * @fileOverview /admin/analytics — IR Official Strategic Analytics Dashboard
 * What a Railway Minister actually looks at: live KPIs, multi-station comparison,
 * Recharts time-series, Gemini Policy Insights, Rail Madad comparison, PDF/CSV export.
 */

import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, ResponsiveContainer, Cell, AreaChart, Area
} from 'recharts';
import {
  TrendingDown, TrendingUp, Shield, AlertTriangle, CheckCircle2,
  Download, FileText, Loader2, RefreshCw, ArrowUpDown, Activity,
  Zap, Users, Clock, Star, ChevronUp, ChevronDown, Minus
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { generatePolicyBrief } from '@/ai/flows/generate-policy-brief';

// ─── Simulation data (Firestore-backed in prod; rich static data for demo) ──

const RISK_TREND_DATA = [
  { day: 'Jun 8',  NDLS: 72, CSMT: 45, MAS: 28, HOWRAH: 55 },
  { day: 'Jun 9',  NDLS: 68, CSMT: 52, MAS: 31, HOWRAH: 48 },
  { day: 'Jun 10', NDLS: 85, CSMT: 41, MAS: 29, HOWRAH: 62 },
  { day: 'Jun 11', NDLS: 91, CSMT: 38, MAS: 35, HOWRAH: 71 },
  { day: 'Jun 12', NDLS: 77, CSMT: 49, MAS: 27, HOWRAH: 58 },
  { day: 'Jun 13', NDLS: 63, CSMT: 55, MAS: 33, HOWRAH: 44 },
  { day: 'Jun 14', NDLS: 87, CSMT: 43, MAS: 30, HOWRAH: 67 },
];

const REPORTS_BY_TYPE_DATA = Array.from({ length: 30 }, (_, i) => {
  const d = new Date(); d.setDate(d.getDate() - (29 - i));
  return {
    date: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
    CROWD: Math.floor(Math.random() * 40 + 15),
    SAFETY: Math.floor(Math.random() * 20 + 5),
    HYGIENE: Math.floor(Math.random() * 30 + 10),
    INFRASTRUCTURE: Math.floor(Math.random() * 15 + 3),
    MEDICAL: Math.floor(Math.random() * 8 + 2),
  };
});

const RESOLUTION_HIST_DATA = [
  { bucket: '0–5 min',  RailSentinel: 42, RailMadad: 3 },
  { bucket: '5–10 min', RailSentinel: 28, RailMadad: 8 },
  { bucket: '10–20 min',RailSentinel: 15, RailMadad: 19 },
  { bucket: '20–30 min',RailSentinel: 9,  RailMadad: 31 },
  { bucket: '30–60 min',RailSentinel: 4,  RailMadad: 26 },
  { bucket: '60+ min',  RailSentinel: 2,  RailMadad: 13 },
];

const STATIONS_DATA = [
  { id: 'NDLS', name: 'New Delhi',     zone: 'NR',  riskScore: 87, activeReports: 14, tasksPending: 6, slaCompliance: 72, incidents: 8,  hygiene: 68 },
  { id: 'CSMT', name: 'Mumbai CST',    zone: 'CR',  riskScore: 43, activeReports: 7,  tasksPending: 3, slaCompliance: 91, incidents: 3,  hygiene: 84 },
  { id: 'MAS',  name: 'Chennai Cent.', zone: 'SR',  riskScore: 30, activeReports: 4,  tasksPending: 2, slaCompliance: 95, incidents: 1,  hygiene: 92 },
  { id: 'HWH',  name: 'Howrah Jn.',    zone: 'ER',  riskScore: 67, activeReports: 11, tasksPending: 5, slaCompliance: 78, incidents: 6,  hygiene: 71 },
  { id: 'SBC',  name: 'KSR Bengaluru', zone: 'SWR', riskScore: 41, activeReports: 5,  tasksPending: 2, slaCompliance: 89, incidents: 2,  hygiene: 88 },
  { id: 'PRYJ', name: 'Prayagraj',     zone: 'NCR', riskScore: 79, activeReports: 18, tasksPending: 9, slaCompliance: 61, incidents: 11, hygiene: 55 },
];

type SortKey = 'name' | 'riskScore' | 'activeReports' | 'tasksPending' | 'slaCompliance' | 'incidents' | 'hygiene';

const TYPE_COLORS: Record<string, string> = {
  CROWD: '#EF4444', SAFETY: '#F97316', HYGIENE: '#22C55E',
  INFRASTRUCTURE: '#3B82F6', MEDICAL: '#A855F7',
};

const STATION_LINE_COLORS: Record<string, string> = {
  NDLS: '#EF4444', CSMT: '#F97316', MAS: '#22C55E', HOWRAH: '#3B82F6',
};

function getRiskColor(score: number) {
  if (score >= 75) return 'text-red-400 bg-red-950/40 border-red-800/30';
  if (score >= 50) return 'text-amber-400 bg-amber-950/30 border-amber-800/30';
  return 'text-green-400 bg-green-950/30 border-green-800/30';
}

function getSLAColor(pct: number) {
  if (pct >= 88) return 'text-green-400';
  if (pct >= 70) return 'text-amber-400';
  return 'text-red-400';
}

// ─── Main Component ──────────────────────────────────────────────────────────

export default function AnalyticsPage() {
  const { toast } = useToast();
  const [sortKey, setSortKey] = useState<SortKey>('riskScore');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [generatingBrief, setGeneratingBrief] = useState(false);
  const [policyBrief, setPolicyBrief] = useState<{
    executiveSummary: string;
    topRiskPatterns: string[];
    recommendedPolicyActions: string[];
    predictedRisk: string;
  } | null>(null);
  const [liveRefreshed, setLiveRefreshed] = useState(new Date());

  // KPI metrics (in prod: Firestore aggregation queries)
  const kpis = {
    incidentsPrevented: 47,
    incidentsChange: +12,
    avgRPFResponse: 4.2,
    responseChange: -68,
    hygieneCompliance: 81,
    hygieneChange: +9,
    safetyScore: 73,
    safetyChange: +5,
  };

  const sortedStations = useMemo(() => {
    return [...STATIONS_DATA].sort((a, b) => {
      const av = a[sortKey as keyof typeof a] as number;
      const bv = b[sortKey as keyof typeof b] as number;
      return sortDir === 'desc' ? (bv > av ? 1 : -1) : (av > bv ? 1 : -1);
    });
  }, [sortKey, sortDir]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir(d => d === 'desc' ? 'asc' : 'desc');
    else { setSortKey(key); setSortDir('desc'); }
  };

  const handleGenerateBrief = async () => {
    setGeneratingBrief(true);
    try {
      const result = await generatePolicyBrief({ days: 7 });
      setPolicyBrief(result);
      toast({ title: 'Ministry Brief Generated', description: 'Gemini analysis complete.' });
    } catch {
      toast({ title: 'Brief Generation Failed', variant: 'destructive' });
    } finally {
      setGeneratingBrief(false);
    }
  };

  const handleExportCSV = () => {
    const headers = ['Station', 'Zone', 'Risk Score', 'Active Reports', 'Tasks Pending', 'SLA Compliance %', 'Incidents', 'Hygiene %'];
    const rows = STATIONS_DATA.map(s =>
      [s.name, s.zone, s.riskScore, s.activeReports, s.tasksPending, s.slaCompliance, s.incidents, s.hygiene].join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'railsentinel-station-report.csv'; a.click();
    URL.revokeObjectURL(url);
    toast({ title: 'CSV Downloaded', description: 'railsentinel-station-report.csv' });
  };

  const handleExportPDF = () => {
    window.print();
    toast({ title: 'Print dialog opened', description: 'Save as PDF from your browser.' });
  };

  const SortIcon = ({ col }: { col: SortKey }) => {
    if (sortKey !== col) return <ArrowUpDown className="w-3 h-3 opacity-30" />;
    return sortDir === 'desc' ? <ChevronDown className="w-3 h-3 text-ir-saffron" /> : <ChevronUp className="w-3 h-3 text-ir-saffron" />;
  };

  return (
    <div className="p-6 space-y-8 min-h-screen text-white print:bg-white print:text-black">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-headline font-bold text-white tracking-tight">Strategic Command</h1>
          <p className="text-xs text-ir-steel uppercase tracking-widest mt-1 font-bold">
            Ministry of Railways · Multi-Zone Intelligence Dashboard
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-[10px] text-ir-mist font-bold uppercase tracking-widest">
            <span className="w-1.5 h-1.5 rounded-full bg-status-safe animate-pulse" />
            Live · {liveRefreshed.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
          </div>
          <Button size="sm" variant="ghost" className="border border-white/10 text-ir-mist h-8 text-[10px] font-bold gap-2" onClick={() => setLiveRefreshed(new Date())}>
            <RefreshCw className="w-3 h-3" /> Refresh
          </Button>
          <Button size="sm" className="bg-ir-panel border border-white/10 text-ir-white h-8 text-[10px] font-bold gap-2 hover:bg-ir-hover" onClick={handleExportCSV}>
            <Download className="w-3 h-3" /> CSV
          </Button>
          <Button size="sm" className="bg-ir-saffron text-ir-navy h-8 text-[10px] font-bold gap-2 hover:bg-ir-saffron/90" onClick={handleExportPDF}>
            <FileText className="w-3 h-3" /> PDF
          </Button>
        </div>
      </div>

      {/* ── KPI Metric Cards ─────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 print:grid-cols-4">
        {[
          {
            label: 'Incidents Prevented',
            sub: 'Reports actioned before escalation — this week',
            value: kpis.incidentsPrevented,
            change: kpis.incidentsChange,
            icon: Shield,
            color: 'text-status-safe',
            positive: true,
          },
          {
            label: 'Avg RPF Response',
            sub: 'Minutes across all stations (vs 30m Rail Madad baseline)',
            value: `${kpis.avgRPFResponse}m`,
            change: kpis.responseChange,
            icon: Clock,
            color: 'text-ir-blue',
            positive: false,
          },
          {
            label: 'Hygiene Compliance',
            sub: '% of coaches cleaned within 3h SLA window',
            value: `${kpis.hygieneCompliance}%`,
            change: kpis.hygieneChange,
            icon: Activity,
            color: 'text-green-400',
            positive: true,
          },
          {
            label: 'Passenger Safety Score',
            sub: 'Composite index: reports, response, crowd, hygiene',
            value: kpis.safetyScore,
            change: kpis.safetyChange,
            icon: Star,
            color: 'text-ir-saffron',
            positive: true,
          },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-ir-panel rounded-2xl p-5 border border-white/5 relative overflow-hidden group hover:border-white/10 transition-all">
            <div className="flex justify-between items-start mb-4">
              <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center bg-white/5', kpi.color)}>
                <kpi.icon className="w-5 h-5" />
              </div>
              <div className={cn('flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-full',
                (kpi.positive ? kpi.change > 0 : kpi.change < 0) ? 'bg-green-950/50 text-green-400' : 'bg-red-950/50 text-red-400'
              )}>
                {kpi.change > 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                {Math.abs(kpi.change)}{typeof kpi.value === 'string' && kpi.value.includes('%') ? 'pp' : kpi.label.includes('Response') ? '%' : ''}
              </div>
            </div>
            <p className="text-3xl font-headline font-bold text-white tabular-nums tracking-tight">{kpi.value}</p>
            <p className="text-[10px] font-bold text-ir-mist uppercase tracking-wider mt-1">{kpi.label}</p>
            <p className="text-[9px] text-ir-steel mt-1 leading-relaxed">{kpi.sub}</p>
            <div className="absolute bottom-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
          </div>
        ))}
      </div>

      {/* ── Multi-Station Comparison Table ──────────────────── */}
      <div className="bg-ir-panel rounded-2xl border border-white/5 overflow-hidden">
        <div className="p-5 border-b border-white/5 flex items-center justify-between">
          <div>
            <h2 className="text-white font-headline font-bold">Multi-Station Comparison</h2>
            <p className="text-[10px] text-ir-steel uppercase tracking-widest mt-0.5">Click columns to sort · All zones live</p>
          </div>
          <Badge className="bg-ir-saffron/20 text-ir-saffron border-ir-saffron/30 text-[9px] font-bold uppercase">
            {STATIONS_DATA.length} Stations
          </Badge>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/5 bg-white/2">
                {[
                  { key: 'name', label: 'Station' },
                  { key: 'riskScore', label: 'Risk Score' },
                  { key: 'activeReports', label: 'Active Reports' },
                  { key: 'tasksPending', label: 'Tasks Pending' },
                  { key: 'slaCompliance', label: 'SLA Compliance' },
                  { key: 'incidents', label: 'Incidents/Wk' },
                  { key: 'hygiene', label: 'Hygiene %' },
                ].map(col => (
                  <th
                    key={col.key}
                    onClick={() => handleSort(col.key as SortKey)}
                    className="px-5 py-3 text-left text-[10px] font-bold text-ir-steel uppercase tracking-widest cursor-pointer hover:text-ir-mist transition-colors select-none"
                  >
                    <div className="flex items-center gap-1.5">
                      {col.label}
                      <SortIcon col={col.key as SortKey} />
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sortedStations.map((s, i) => (
                <tr key={s.id} className={cn('border-b border-white/3 hover:bg-white/3 transition-colors', i % 2 === 0 ? 'bg-transparent' : 'bg-white/[0.015]')}>
                  <td className="px-5 py-4">
                    <div>
                      <p className="font-bold text-white text-[13px]">{s.name}</p>
                      <p className="text-[9px] text-ir-steel font-bold uppercase tracking-wider">{s.zone} Zone · {s.id}</p>
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <span className={cn('px-3 py-1.5 rounded-lg text-[11px] font-bold border', getRiskColor(s.riskScore))}>
                      {s.riskScore}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <span className={cn('font-bold text-[13px]', s.activeReports > 10 ? 'text-red-400' : s.activeReports > 5 ? 'text-amber-400' : 'text-green-400')}>
                      {s.activeReports}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <span className={cn('font-bold text-[13px]', s.tasksPending > 6 ? 'text-red-400' : s.tasksPending > 3 ? 'text-amber-400' : 'text-green-400')}>
                      {s.tasksPending}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden min-w-[60px]">
                        <div className={cn('h-full rounded-full', s.slaCompliance >= 88 ? 'bg-green-500' : s.slaCompliance >= 70 ? 'bg-amber-500' : 'bg-red-500')}
                          style={{ width: `${s.slaCompliance}%` }} />
                      </div>
                      <span className={cn('text-[11px] font-bold w-8', getSLAColor(s.slaCompliance))}>{s.slaCompliance}%</span>
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <span className={cn('font-bold text-[13px]', s.incidents > 7 ? 'text-red-400' : s.incidents > 3 ? 'text-amber-400' : 'text-green-400')}>
                      {s.incidents}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <span className={cn('font-bold text-[13px]', s.hygiene >= 88 ? 'text-green-400' : s.hygiene >= 70 ? 'text-amber-400' : 'text-red-400')}>
                      {s.hygiene}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Time-Series Charts ───────────────────────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 print:grid-cols-2">
        {/* Stacked Bar: Reports by Type */}
        <div className="bg-ir-panel rounded-2xl p-5 border border-white/5">
          <h3 className="text-white font-headline font-bold mb-1">Reports by Type — Last 30 Days</h3>
          <p className="text-[9px] text-ir-steel uppercase tracking-widest mb-5">All Stations Combined</p>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={REPORTS_BY_TYPE_DATA.slice(-14)} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="date" tick={{ fontSize: 9, fill: '#6B7280' }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fontSize: 9, fill: '#6B7280' }} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ background: '#1E293B', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', fontSize: '11px' }} />
              <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '8px' }} />
              {Object.entries(TYPE_COLORS).map(([type, color]) => (
                <Bar key={type} dataKey={type} stackId="a" fill={color} opacity={0.85} radius={type === 'MEDICAL' ? [3, 3, 0, 0] : [0, 0, 0, 0]} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Multi-Line: Risk Score Trend */}
        <div className="bg-ir-panel rounded-2xl p-5 border border-white/5">
          <h3 className="text-white font-headline font-bold mb-1">Risk Score Trend — Last 7 Days</h3>
          <p className="text-[9px] text-ir-steel uppercase tracking-widest mb-5">Per Station · 0–100 Scale</p>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={RISK_TREND_DATA} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="day" tick={{ fontSize: 9, fill: '#6B7280' }} tickLine={false} axisLine={false} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 9, fill: '#6B7280' }} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ background: '#1E293B', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', fontSize: '11px' }} />
              <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '8px' }} />
              {Object.entries(STATION_LINE_COLORS).map(([station, color]) => (
                <Line key={station} type="monotone" dataKey={station} stroke={color} strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
              ))}
              {/* 70-threshold reference line rendered as area */}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Resolution Time Histogram */}
      <div className="bg-ir-panel rounded-2xl p-5 border border-white/5">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-white font-headline font-bold">Response Time Distribution — RailSentinel vs Rail Madad</h3>
            <p className="text-[9px] text-ir-steel uppercase tracking-widest mt-0.5">% of incidents resolved within each time window</p>
          </div>
          <Badge className="bg-green-950/50 text-green-400 border-green-800/30 text-[9px]">70% Faster Avg</Badge>
        </div>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={RESOLUTION_HIST_DATA} margin={{ top: 0, right: 10, left: -20, bottom: 0 }} barGap={4}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="bucket" tick={{ fontSize: 9, fill: '#6B7280' }} tickLine={false} axisLine={false} />
            <YAxis tick={{ fontSize: 9, fill: '#6B7280' }} tickLine={false} axisLine={false} />
            <Tooltip contentStyle={{ background: '#1E293B', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', fontSize: '11px' }} />
            <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '8px' }} />
            <Bar dataKey="RailSentinel" fill="#22C55E" opacity={0.9} radius={[4, 4, 0, 0]} />
            <Bar dataKey="RailMadad" fill="#EF4444" opacity={0.5} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* ── Bottom Row: Policy Insights + Rail Madad Comparison ─ */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

        {/* Gemini Policy Insights Widget */}
        <div className="bg-ir-panel rounded-2xl border border-white/5 overflow-hidden">
          <div className="p-5 border-b border-white/5 flex items-center justify-between bg-gradient-to-r from-ir-saffron/10 to-transparent">
            <div>
              <h3 className="text-white font-headline font-bold flex items-center gap-2">
                <Zap className="w-5 h-5 text-ir-saffron" />
                Gemini Policy Intelligence
              </h3>
              <p className="text-[9px] text-ir-steel uppercase tracking-widest mt-0.5">AI-generated analysis · Last 7 days</p>
            </div>
            {policyBrief && (
              <Button size="sm" variant="ghost" className="text-ir-steel border border-white/10 h-8 text-[10px] gap-2"
                onClick={() => {
                  const text = `MINISTRY OF RAILWAYS — INTELLIGENCE BRIEF\n\nEXECUTIVE SUMMARY:\n${policyBrief.executiveSummary}\n\nTOP RISK PATTERNS:\n${policyBrief.topRiskPatterns.map((p, i) => `${i + 1}. ${p}`).join('\n')}\n\nRECOMMENDED ACTIONS:\n${policyBrief.recommendedPolicyActions.map((p, i) => `${i + 1}. ${p}`).join('\n')}\n\nPREDICTED RISK:\n${policyBrief.predictedRisk}`;
                  const blob = new Blob([text], { type: 'text/plain' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a'); a.href = url; a.download = 'ministry-brief.txt'; a.click();
                  URL.revokeObjectURL(url);
                }}>
                <Download className="w-3 h-3" /> Download
              </Button>
            )}
          </div>

          <div className="p-5 space-y-4">
            {!policyBrief ? (
              <div className="flex flex-col items-center justify-center py-10 gap-5">
                <div className="w-16 h-16 bg-ir-saffron/10 rounded-full flex items-center justify-center border border-ir-saffron/20">
                  <FileText className="w-8 h-8 text-ir-saffron opacity-60" />
                </div>
                <div className="text-center space-y-1">
                  <p className="text-white/60 text-sm font-bold">Ministry-Grade Analysis</p>
                  <p className="text-ir-steel text-[11px] leading-relaxed max-w-xs mx-auto">
                    Generates a 200-word executive brief for the Railway Minister with risk patterns, policy actions, and predictions.
                  </p>
                </div>
                <Button
                  onClick={handleGenerateBrief}
                  disabled={generatingBrief}
                  className="bg-ir-saffron text-ir-navy font-bold h-12 px-8 rounded-xl gap-3 hover:bg-ir-saffron/90"
                >
                  {generatingBrief ? <><Loader2 className="w-4 h-4 animate-spin" /> Generating...</> : <><Zap className="w-4 h-4" /> Generate Weekly Intelligence Report</>}
                </Button>
              </div>
            ) : (
              <div className="space-y-5 animate-in fade-in duration-500">
                <div className="p-4 bg-ir-saffron/5 border border-ir-saffron/20 rounded-xl">
                  <p className="text-[10px] font-bold text-ir-saffron uppercase tracking-widest mb-2">Executive Summary</p>
                  <p className="text-[13px] text-ir-white leading-relaxed font-medium">{policyBrief.executiveSummary}</p>
                </div>

                <div className="space-y-2">
                  <p className="text-[10px] font-bold text-ir-steel uppercase tracking-widest">Top Risk Patterns</p>
                  {policyBrief.topRiskPatterns.map((p, i) => (
                    <div key={i} className="flex items-start gap-3 p-3 bg-red-950/20 border border-red-800/20 rounded-xl">
                      <span className="w-5 h-5 rounded-full bg-red-900/50 flex items-center justify-center text-red-400 text-[10px] font-bold shrink-0 mt-0.5">{i + 1}</span>
                      <p className="text-[12px] text-ir-white font-medium leading-snug">{p}</p>
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <p className="text-[10px] font-bold text-ir-steel uppercase tracking-widest">Recommended Policy Actions</p>
                  {policyBrief.recommendedPolicyActions.map((p, i) => (
                    <div key={i} className="flex items-start gap-3 p-3 bg-green-950/20 border border-green-800/20 rounded-xl">
                      <CheckCircle2 className="w-4 h-4 text-green-400 shrink-0 mt-0.5" />
                      <p className="text-[12px] text-ir-white font-medium leading-snug">{p}</p>
                    </div>
                  ))}
                </div>

                <div className="p-4 bg-amber-950/20 border border-amber-800/20 rounded-xl">
                  <p className="text-[10px] font-bold text-amber-400 uppercase tracking-widest mb-1.5">Predicted Risk — Next 7 Days</p>
                  <p className="text-[12px] text-ir-white font-medium leading-relaxed">{policyBrief.predictedRisk}</p>
                </div>

                <Button size="sm" onClick={handleGenerateBrief} disabled={generatingBrief} variant="ghost" className="w-full border border-white/10 text-ir-steel text-[10px] font-bold uppercase tracking-widest h-10 gap-2">
                  <RefreshCw className="w-3 h-3" /> Regenerate
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Rail Madad Comparison Panel */}
        <div className="bg-ir-panel rounded-2xl border border-white/5 overflow-hidden">
          <div className="p-5 border-b border-white/5">
            <h3 className="text-white font-headline font-bold">Rail Madad Comparison</h3>
            <p className="text-[9px] text-ir-steel uppercase tracking-widest mt-0.5">Reactive baseline vs Proactive RailSentinel</p>
          </div>
          <div className="p-5 space-y-5">
            <div className="grid grid-cols-2 gap-3">
              {/* Without RailSentinel */}
              <div className="p-4 bg-red-950/20 border border-red-800/20 rounded-2xl space-y-4">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-red-500" />
                  <p className="text-[9px] font-bold text-red-400 uppercase tracking-widest">Rail Madad Baseline</p>
                </div>
                <div className="space-y-3">
                  {[
                    { label: 'Avg Response', value: '30 min' },
                    { label: 'Critical Incidents/mo', value: '47' },
                    { label: 'Prediction Capability', value: 'None' },
                    { label: 'SLA Compliance', value: '~52%' },
                    { label: 'Hygiene Coverage', value: 'Manual' },
                  ].map(m => (
                    <div key={m.label}>
                      <p className="text-[8px] text-red-300/60 uppercase font-bold">{m.label}</p>
                      <p className="text-sm font-bold text-red-300">{m.value}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* With RailSentinel */}
              <div className="p-4 bg-green-950/20 border border-green-800/20 rounded-2xl space-y-4">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                  <p className="text-[9px] font-bold text-green-400 uppercase tracking-widest">RailSentinel Active</p>
                </div>
                <div className="space-y-3">
                  {[
                    { label: 'Avg Response', value: '4.2 min', delta: '-86%' },
                    { label: 'Critical Incidents/mo', value: '17', delta: '-64%' },
                    { label: 'Prediction Capability', value: '22 min early', delta: '∞' },
                    { label: 'SLA Compliance', value: '81%', delta: '+56%' },
                    { label: 'Hygiene Coverage', value: '100% AI', delta: 'Auto' },
                  ].map(m => (
                    <div key={m.label}>
                      <p className="text-[8px] text-green-300/60 uppercase font-bold">{m.label}</p>
                      <div className="flex items-baseline gap-2">
                        <p className="text-sm font-bold text-green-300">{m.value}</p>
                        <p className="text-[9px] font-bold text-green-500">{m.delta}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Impact Summary Bars */}
            <div className="space-y-3 pt-2">
              {[
                { label: 'Critical Incidents Reduced', from: 47, to: 17, pct: 64, color: 'bg-green-500' },
                { label: 'Response Time Improvement', from: 30, to: 4.2, pct: 70, color: 'bg-blue-500' },
                { label: 'Hygiene SLA Coverage', from: 45, to: 81, pct: 80, color: 'bg-amber-500' },
              ].map(m => (
                <div key={m.label} className="space-y-1.5">
                  <div className="flex justify-between text-[9px] font-bold text-ir-steel">
                    <span className="uppercase tracking-wider">{m.label}</span>
                    <span className="text-green-400">{m.pct}% improvement</span>
                  </div>
                  <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                    <div className={cn('h-full rounded-full transition-all duration-1000', m.color)} style={{ width: `${m.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>

            <p className="text-[9px] text-ir-steel italic leading-relaxed border-t border-white/5 pt-4">
              * Data based on pilot simulation against 2024–25 Rail Madad statistics (61L+ grievances, 7.5L safety complaints).
              Projections for real deployment across 30+ major stations.
            </p>
          </div>
        </div>
      </div>

      {/* Print-only watermark */}
      <div className="hidden print:block text-center text-xs text-gray-400 pt-8 border-t">
        RailSentinel Analytics Report — Generated {new Date().toLocaleString('en-IN')} — Ministry of Railways
      </div>

      {/* Print CSS */}
      <style>{`
        @media print {
          body { background: white !important; color: black !important; }
          .bg-ir-panel { background: #f8fafc !important; border: 1px solid #e2e8f0 !important; }
          .text-white { color: #1e293b !important; }
          .text-ir-mist, .text-ir-steel { color: #64748b !important; }
        }
      `}</style>
    </div>
  );
}
