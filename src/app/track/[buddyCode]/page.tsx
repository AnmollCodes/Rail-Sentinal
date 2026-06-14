
'use client';

import { useMemo } from 'react';
import { useCollection, useFirestore } from '@/firebase';
import { query, collection, where, limit } from 'firebase/firestore';
import { Shield, MapPin, Clock, AlertTriangle, ChevronLeft, Navigation, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useParams } from 'next/navigation';
import dynamic from 'next/dynamic';
import { cn } from '@/lib/utils';

const MapDisplay = dynamic(() => import('@/components/passenger/MapDisplay'), { 
  ssr: false,
  loading: () => <div className="w-full h-full bg-slate-100 animate-pulse flex items-center justify-center font-bold">LOADING MAP...</div>
});

export default function PublicTrackingPage() {
  const { buddyCode } = useParams();
  const db = useFirestore();

  const { data: sessions, loading } = useCollection(useMemo(() => {
    if (!db || !buddyCode) return null;
    return query(
      collection(db, 'safety_sessions'),
      where('buddyCode', '==', buddyCode),
      limit(1)
    );
  }, [db, buddyCode]));

  const session = sessions?.[0];

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center gap-4">
        <Shield className="w-12 h-12 text-[#22C55E] animate-pulse" />
        <p className="font-bold text-[#0B1F3A] animate-pulse uppercase tracking-widest">Verifying Buddy Code...</p>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-8 text-center gap-6">
        <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mx-auto">
          <AlertTriangle className="w-10 h-10 text-slate-400" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-headline font-bold text-[#0B1F3A]">Invalid Buddy Code</h1>
          <p className="text-slate-500 max-w-xs mx-auto">This tracking link may have expired or the session has ended safely.</p>
        </div>
        <Button asChild className="bg-[#0B1F3A] text-white rounded-xl h-12 px-8 font-bold">
          <a href="/">Go to Homepage</a>
        </Button>
      </div>
    );
  }

  const lastUpdate = session.lastLocation?.updatedAt?.seconds 
    ? new Date(session.lastLocation.updatedAt.seconds * 1000) 
    : new Date();

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col max-w-md mx-auto shadow-2xl border-x border-border">
      <header className="p-6 bg-white border-b-2 border-status-safe flex items-center gap-4 sticky top-0 z-40">
        <div className="w-10 h-10 bg-[#22C55E]/10 rounded-xl flex items-center justify-center">
          <Shield className="w-6 h-6 text-[#22C55E]" />
        </div>
        <div>
          <h1 className="font-headline font-bold text-[#0B1F3A] text-lg leading-tight">Live Buddy Tracking</h1>
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E] animate-pulse"></span>
            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Active Protection Hub</p>
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col">
        <div className="h-[50vh] relative border-b border-border shadow-inner">
          <MapDisplay 
            platforms={[]} 
            station={{ coordinates: session.lastLocation }} 
          />
          <div className="absolute top-4 left-4 right-4 z-[1000]">
            <div className="bg-white/95 backdrop-blur-md p-4 rounded-2xl shadow-xl border border-white/20 flex justify-between items-center">
              <div className="space-y-0.5">
                <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest">Passenger Status</p>
                <p className={cn(
                  "text-sm font-bold",
                  session.status === 'sos_active' ? "text-status-crit animate-pulse" : "text-status-safe"
                )}>
                  {session.status === 'sos_active' ? '⚠ SOS ACTIVE — RPF DISPATCHED' : 'Safe — Moving through Hub'}
                </p>
              </div>
              <Badge className={cn(
                "px-3 py-1 font-bold text-[10px] uppercase",
                session.status === 'sos_active' ? "bg-status-crit" : "bg-status-safe"
              )}>
                {session.status === 'sos_active' ? 'EMERGENCY' : 'PROTECTED'}
              </Badge>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-6">
          <div className="bg-white p-6 rounded-3xl border border-border shadow-sm space-y-5">
            <div className="flex items-center gap-4 pb-4 border-b border-slate-50">
              <div className="w-12 h-12 bg-slate-50 rounded-2xl flex items-center justify-center">
                <MapPin className="w-6 h-6 text-[#0B1F3A]" />
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest">Current Location</p>
                <p className="text-sm font-bold text-[#0B1F3A]">{session.stationId} Station Zone</p>
                <p className="text-[10px] font-bold text-[#22C55E] uppercase mt-1">
                  Last Updated {Math.floor((Date.now() - lastUpdate.getTime()) / 1000)}s ago
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 bg-slate-50 rounded-2xl space-y-1">
                <div className="flex items-center gap-2 text-slate-400">
                  <Navigation className="w-3 h-3" />
                  <span className="text-[9px] font-bold uppercase tracking-widest">Movement</span>
                </div>
                <p className="text-xs font-bold text-[#0B1F3A]">Hub Transition</p>
              </div>
              <div className="p-4 bg-slate-50 rounded-2xl space-y-1">
                <div className="flex items-center gap-2 text-slate-400">
                  <Clock className="w-3 h-3" />
                  <span className="text-[9px] font-bold uppercase tracking-widest">Start Time</span>
                </div>
                <p className="text-xs font-bold text-[#0B1F3A]">
                  {new Date(session.startedAt?.seconds * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
            </div>

            <div className="p-4 bg-[#22C55E]/5 border border-[#22C55E]/20 rounded-2xl flex items-center gap-4">
              <ShieldCheck className="w-6 h-6 text-[#22C55E]" />
              <p className="text-[11px] font-medium text-slate-600 leading-snug">
                RPF Command Center is actively monitoring this session. 182 Direct Line is available for all officers.
              </p>
            </div>
          </div>
          
          <p className="text-center text-[10px] font-bold text-slate-400 uppercase tracking-widest pb-8">
            Institutional Safety Portal • Indian Railways
          </p>
        </div>
      </main>
    </div>
  );
}
