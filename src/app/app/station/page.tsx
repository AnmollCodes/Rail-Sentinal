'use client';

import { useState, useEffect, useMemo } from 'react';
import { useFirestore, useUser, useDoc, useCollection } from '@/firebase';
import { doc, query, collection, where, orderBy } from 'firebase/firestore';
import { 
  Shield, 
  Map as MapIcon, 
  AlertCircle, 
  Bell, 
  Menu, 
  LogOut,
  History,
  Info,
  WifiOff,
  Navigation,
  TrendingUp,
  AlertTriangle,
  ChevronRight,
  Train,
  Users,
  QrCode,
  CheckCircle2
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { 
  Accordion, 
  AccordionContent, 
  AccordionItem, 
  AccordionTrigger 
} from '@/components/ui/accordion';
import { cn } from '@/lib/utils';
import dynamic from 'next/dynamic';
import { SafetyMode } from '@/components/passenger/SafetyMode';
import { IncidentReportSheet } from '@/components/passenger/IncidentReportSheet';
import { HygieneScanner } from '@/components/passenger/HygieneScanner';
import { RoleGuard } from '@/components/auth/RoleGuard';

const MapDisplay = dynamic(() => import('@/components/passenger/MapDisplay'), { 
  ssr: false,
  loading: () => (
    <div className="w-full h-full bg-slate-100 flex flex-col items-center justify-center font-bold text-muted-foreground animate-pulse">
      <MapIcon className="w-8 h-8 mb-2 opacity-20" />
      LOADING LIVE STATION HUB...
    </div>
  )
});

export default function StationAppPage() {
  const { user, profile } = useUser();
  const db = useFirestore();

  const [isSafetyOpen, setIsSafetyOpen] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [selectedPlatform, setSelectedPlatform] = useState<any>(null);
  const [isOffline, setIsOffline] = useState(false);
  const [showPointsAnim, setShowPointsAnim] = useState(false);
  const [prevPoints, setPrevPoints] = useState(0);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (profile?.points !== undefined && profile.points > prevPoints) {
      if (prevPoints !== 0) setShowPointsAnim(true);
      setPrevPoints(profile.points);
      const timer = setTimeout(() => setShowPointsAnim(false), 3000);
      return () => clearTimeout(timer);
    }
  }, [profile?.points, prevPoints]);

  const stationId = profile?.homeStation || 'NDLS';
  const stationRef = useMemo(() => db ? doc(db, 'stations', stationId) : null, [db, stationId]);
  const riskRef = useMemo(() => db ? doc(db, 'risk_predictions', `${stationId}_CURRENT`) : null, [db, stationId]);
  const platformQuery = useMemo(() => db ? query(collection(db, 'platforms'), where('stationId', '==', stationId), orderBy('number')) : null, [db, stationId]);
  const notifQuery = useMemo(() => db && user ? query(collection(db, 'notifications'), where('recipientId', '==', user.uid), where('read', '==', false)) : null, [db, user]);

  const { data: station, loading: stationLoading } = useDoc(stationRef);
  const { data: currentRisk } = useDoc(riskRef);
  const { data: platforms } = useCollection(platformQuery);
  const { data: unreadNotifs } = useCollection(notifQuery);

  const hasHighRisk = useMemo(() => 
    platforms?.some(p => p.crowdDensity > 75 || p.riskLevel === 'critical') || (currentRisk?.score > 70)
  , [platforms, currentRisk]);

  return (
    <RoleGuard allowedRoles={['passenger', 'station_master']}>
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col relative max-w-md mx-auto shadow-2xl border-x border-border">
        
        {isOffline && (
          <div className="bg-destructive text-white py-2 px-4 flex items-center justify-center gap-2 text-[10px] font-bold uppercase tracking-widest z-50 sticky top-0">
            <WifiOff className="w-3 h-3" /> Offline Mode — data may be delayed
          </div>
        )}

        <header className="p-4 bg-white ir-header-border flex justify-between items-center sticky top-0 z-40">
          <div className="flex items-center gap-3">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="text-[#0B1F3A] h-10 w-10"><Menu /></Button>
              </SheetTrigger>
              <SheetContent side="left" className="bg-[#0B1F3A] text-white border-none p-0 w-[280px]">
                <div className="p-8 space-y-8">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-[#FF9933] rounded-xl flex items-center justify-center shadow-lg">
                      <Shield className="text-white w-6 h-6" />
                    </div>
                    <div>
                      <h1 className="font-headline font-bold text-xl">RailSentinel</h1>
                      <p className="text-[10px] uppercase text-slate-400 font-bold tracking-widest">Official Portal</p>
                    </div>
                  </div>
                  <nav className="space-y-4">
                    <a href="/app/station" className="flex items-center gap-4 p-4 bg-white/10 rounded-2xl font-bold text-white shadow-inner">
                      <Navigation className="w-5 h-5 text-[#22C55E]" /> Live Station Map
                    </a>
                    <a href="/app/my-reports" className="flex items-center gap-4 p-4 hover:bg-white/5 rounded-2xl transition-all font-medium text-slate-200">
                      <History className="w-5 h-5" /> My Safety History
                    </a>
                    <button onClick={() => setIsScannerOpen(true)} className="w-full flex items-center gap-4 p-4 hover:bg-white/5 rounded-2xl transition-all font-medium text-slate-200">
                      <QrCode className="w-5 h-5" /> Hygiene Scanner
                    </button>
                    <a href="#" className="flex items-center gap-4 p-4 hover:bg-white/5 rounded-2xl transition-all font-medium text-slate-200">
                      <Info className="w-5 h-5" /> Help & Support
                    </a>
                  </nav>
                  <div className="pt-8 border-t border-white/10">
                    <Button variant="ghost" className="w-full justify-start gap-4 text-slate-400 hover:text-white" onClick={() => window.location.href = '/'}>
                      <LogOut className="w-5 h-5" /> Logout Session
                    </Button>
                  </div>
                </div>
              </SheetContent>
            </Sheet>
            <div>
              <h1 className="font-headline font-bold text-[#0B1F3A] text-lg leading-tight">
                {stationLoading ? 'Locating...' : station?.name}
              </h1>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E] animate-pulse-live"></span>
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                  Live Hub: {station?.shortCode || "SYNC"}
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button 
              variant="ghost" 
              size="icon" 
              className={cn(
                "h-10 w-10 rounded-full border-2 transition-all",
                profile?.safetyModeActive ? "bg-status-crit text-white border-status-crit animate-pulse" : "text-status-crit border-status-crit/20"
              )}
              onClick={() => setIsSafetyOpen(true)}
            >
              <Shield className="w-5 h-5" />
            </Button>
            <Button variant="ghost" size="icon" className="text-[#0B1F3A] relative h-10 w-10">
              <Bell />
              {unreadNotifs && unreadNotifs.length > 0 && (
                <span className="absolute top-2 right-2 w-4 h-4 bg-status-crit text-white text-[8px] font-bold rounded-full flex items-center justify-center border-2 border-white shadow-sm">
                  {unreadNotifs.length}
                </span>
              )}
            </Button>
          </div>
        </header>

        <main className="flex-1 space-y-0 overflow-y-auto pb-24">
          {hasHighRisk && (
            <div className="bg-[#3B0A0A] text-[#EF4444] p-4 flex items-center justify-between border-b border-[#EF4444]/30 animate-in slide-in-from-top duration-700">
              <div className="flex items-center gap-3">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <div className="space-y-0.5">
                  <p className="text-[10px] font-bold uppercase tracking-widest">Critical Crowd Warning</p>
                  <p className="text-xs font-bold leading-tight">
                    {currentRisk?.alertMessage || "PF-14 High Density. Avoid Platform."}
                  </p>
                </div>
              </div>
              <Button 
                size="sm" 
                variant="outline" 
                className="h-8 border-[#EF4444] text-[#EF4444] bg-transparent hover:bg-[#EF4444] hover:text-white font-bold text-[10px] uppercase shadow-lg"
                onClick={() => setIsReportOpen(true)}
              >
                REPORT
              </Button>
            </div>
          )}

          <div className="h-[55vh] w-full relative z-10 border-b border-border shadow-inner">
            <MapDisplay platforms={platforms || []} station={station} onPlatformClick={setSelectedPlatform} />
          </div>

          <div className="p-4 space-y-6">
            <div className="bg-white p-5 rounded-3xl border border-border shadow-sm flex items-center justify-between relative overflow-hidden group">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center font-bold text-[#0B1F3A] border-2 border-white shadow-sm text-lg uppercase transition-transform group-hover:scale-110">
                  {profile?.name?.charAt(0) || 'P'}
                </div>
                <div className="space-y-0.5">
                  <p className="text-sm font-bold text-[#0B1F3A]">{profile?.name || "Passenger"}</p>
                  <div className="flex items-center gap-1.5">
                    <Shield className="w-3 h-3 text-[#22C55E]" />
                    <span className="text-[11px] font-bold text-[#22C55E] uppercase tracking-widest">
                      {profile?.points || 0} Safety Points
                    </span>
                  </div>
                </div>
              </div>
              <div className="text-right">
                <Badge variant="outline" className="text-[10px] font-bold uppercase py-0.5 bg-slate-50 mb-1 border-slate-200">
                  TOP REPORTER
                </Badge>
                <div className="flex items-center gap-1 text-[10px] font-bold text-[#22C55E] uppercase tracking-tighter">
                  <TrendingUp className="w-3 h-3" /> 5 DAY STREAK
                </div>
              </div>
              {showPointsAnim && (
                <div className="absolute right-8 top-2 text-[#22C55E] font-bold animate-float-up text-lg shadow-text">+10 PTS</div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {platforms?.filter(p => p.riskLevel !== 'low' || p.crowdDensity > 50).slice(0, 4).map((p) => (
                <Badge 
                  key={p.id} 
                  variant="outline" 
                  className={cn(
                    "px-4 py-1.5 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all shadow-sm",
                    p.riskLevel === 'critical' ? "bg-status-crit/10 border-status-crit text-status-crit animate-pulse-crit" : 
                    "bg-status-warn/10 border-status-warn text-status-warn"
                  )}
                >
                  PF-{p.number} {p.status}
                </Badge>
              ))}
            </div>

            <Accordion type="single" collapsible className="w-full space-y-3 pb-8">
              <AccordionItem value="lifts" className="border-none rounded-3xl px-5 bg-white shadow-sm overflow-hidden">
                <AccordionTrigger className="hover:no-underline py-5 font-bold text-[#0B1F3A]">
                  <div className="flex items-center gap-4">
                    <MapIcon className="w-5 h-5 text-slate-400" />
                    Station Guide & Facility Status
                  </div>
                </AccordionTrigger>
                <AccordionContent className="pb-6 space-y-4">
                  <div className="grid gap-3">
                    {station?.liftStatus?.map((status: string, idx: number) => (
                      <div key={idx} className="flex justify-between items-center p-4 bg-slate-50 rounded-2xl border border-slate-100 shadow-inner">
                        <span className="text-xs font-bold text-[#0B1F3A]">Platform Lift {idx + 1}</span>
                        <Badge className={cn("px-3 py-1 rounded-lg shadow-sm text-[10px]", status === 'working' ? "bg-status-safe" : "bg-status-crit")}>
                          {status === 'working' ? 'Operational' : 'Maintenance'}
                        </Badge>
                      </div>
                    ))}
                  </div>
                  <Button className="w-full bg-[#0B1F3A] text-white rounded-2xl h-14 font-bold shadow-xl hover:bg-[#0F2744] active:scale-95 transition-all">
                    Request Assistance
                  </Button>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        </main>

        <div className="fixed bottom-8 right-6 z-50 flex flex-col items-end gap-4">
          <Button 
            onClick={() => setIsReportOpen(true)}
            className="h-16 px-8 bg-[#0B1F3A] text-white rounded-full font-bold shadow-2xl flex items-center gap-4 hover:bg-[#0F2744] active:scale-95 transition-all group"
          >
            <AlertCircle className="w-6 h-6 text-[#FF9933] group-hover:rotate-12 transition-transform" />
            REPORT ISSUE
          </Button>
        </div>

        {/* Platform Bottom Sheet */}
        <Sheet open={!!selectedPlatform} onOpenChange={() => setSelectedPlatform(null)}>
          <SheetContent side="bottom" className="h-[50vh] rounded-t-[40px] p-8 space-y-6">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-3xl font-headline font-bold text-ir-navy">Platform {selectedPlatform?.number}</h2>
                <p className="text-xs text-muted-foreground font-bold uppercase tracking-widest">{station?.name}</p>
              </div>
              <Badge className={cn(
                "px-4 py-1 rounded-xl font-bold uppercase text-[10px]",
                selectedPlatform?.riskLevel === 'critical' ? "bg-status-crit" : "bg-status-safe"
              )}>
                {selectedPlatform?.status || 'NORMAL'}
              </Badge>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="p-5 bg-slate-50 rounded-3xl space-y-2">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Users className="w-4 h-4" />
                  <span className="text-[10px] font-bold uppercase">Crowd Level</span>
                </div>
                <p className="text-2xl font-headline font-bold text-ir-navy">{selectedPlatform?.crowdDensity}%</p>
                <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                  <div className="h-full bg-ir-navy" style={{ width: `${selectedPlatform?.crowdDensity}%` }}></div>
                </div>
              </div>
              <div className="p-5 bg-slate-50 rounded-3xl space-y-2">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Train className="w-4 h-4" />
                  <span className="text-[10px] font-bold uppercase">Next Train</span>
                </div>
                <p className="text-xs font-bold text-ir-navy truncate">
                  {selectedPlatform?.trainList?.[0] || 'No Data'}
                </p>
                <p className="text-[10px] text-status-warn font-bold">On Time</p>
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Risk Factors</p>
              <div className="space-y-2">
                {selectedPlatform?.riskLevel === 'critical' ? (
                  <div className="flex items-center gap-3 p-3 bg-status-crit/5 text-status-crit rounded-2xl text-xs font-bold">
                    <AlertTriangle className="w-4 h-4" />
                    Multiple Delayed Trains Expected
                  </div>
                ) : (
                  <div className="flex items-center gap-3 p-3 bg-status-safe/5 text-status-safe rounded-2xl text-xs font-bold">
                    <CheckCircle2 className="w-4 h-4" />
                    Normal Hub Operations
                  </div>
                )}
              </div>
            </div>
            
            <Button onClick={() => setIsReportOpen(true)} className="w-full h-14 bg-ir-navy text-white rounded-2xl font-bold">
              REPORT AT PF-{selectedPlatform?.number}
            </Button>
          </SheetContent>
        </Sheet>

        <Sheet open={isSafetyOpen} onOpenChange={setIsSafetyOpen}>
          <SheetContent side="bottom" className="h-[85vh] rounded-t-[40px] p-0 overflow-hidden border-none bg-white shadow-2xl">
            <div className="sheet-handle"></div>
            <SafetyMode onClose={() => setIsSafetyOpen(false)} />
          </SheetContent>
        </Sheet>

        <Sheet open={isReportOpen} onOpenChange={setIsReportOpen}>
          <SheetContent side="bottom" className="h-[85vh] rounded-t-[40px] p-0 overflow-hidden border-none bg-white shadow-2xl">
            <div className="sheet-handle"></div>
            <IncidentReportSheet onClose={() => setIsReportOpen(false)} />
          </SheetContent>
        </Sheet>

        <Sheet open={isScannerOpen} onOpenChange={setIsScannerOpen}>
          <SheetContent side="bottom" className="h-[85vh] rounded-t-[40px] p-0 overflow-hidden border-none bg-white shadow-2xl">
            <div className="sheet-handle"></div>
            <HygieneScanner onClose={() => setIsScannerOpen(false)} stationId={stationId} />
          </SheetContent>
        </Sheet>
      </div>
    </RoleGuard>
  );
}
