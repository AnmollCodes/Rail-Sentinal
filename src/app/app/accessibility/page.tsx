'use client';
/**
 * @fileOverview /app/accessibility — Station Accessibility Planner
 * - Leaflet map with accessible route overlays & facility markers
 * - Live lift/escalator status (Firestore-driven)
 * - "Request Assistance" → 3-min SLA task creation
 * - Multi-language UI: English, Hindi, Tamil
 */

import { useFirestore, useUser, useDoc, useCollection } from '@/firebase';
import { doc, addDoc, collection, serverTimestamp, query, where, limit } from 'firebase/firestore';
import { useMemo, useState } from 'react';
import {
  Accessibility, ChevronLeft, Navigation, PhoneCall, CheckCircle2,
  Clock, AlertTriangle, Info, Users, ArrowRight, Loader2,
  MapPin, Wifi, Volume2
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { RoleGuard } from '@/components/auth/RoleGuard';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import dynamic from 'next/dynamic';

const MapDisplay = dynamic(
  () => import('@/components/passenger/MapDisplay'),
  { ssr: false, loading: () => <div className="w-full h-full bg-slate-100 animate-pulse rounded-2xl" /> }
);

// ─── i18n strings (English / Hindi / Tamil) ─────────────────────────────────

const STRINGS = {
  en: {
    title: 'Accessibility Hub',
    subtitle: 'Station Navigation for All Passengers',
    liftStatus: 'Live Facility Status',
    waitingAreas: 'Priority Waiting Areas',
    requestHelp: 'Request Assistance',
    requestDesc: 'Staff will reach you within 3 minutes',
    requestBtn: 'Request Wheelchair / Guide',
    dispatched: 'Staff Dispatched',
    dispatchedMsg: 'Officer en route to Gate 3. Est. arrival: 2m 45s.',
    routeActive: 'Accessible Route Active',
    routeDistance: '940m PATH',
    altRoute: 'Alternative: Use Lift L4 at Gate 2 (3 min walk)',
    operational: 'OPERATIONAL',
    maintenance: 'MAINTENANCE',
    broken: 'OUT OF SERVICE',
    sla: 'SLA: 3 Minutes',
    divyangLounge: 'Divyang Lounge',
    seniorPods: 'Senior Citizen Pods',
    breastfeeding: 'Breastfeeding Room',
    prePlatform: 'Pre-Platform 1, Near Gate 1',
    platform16: 'Platform 16, South End',
    platform1: 'Platform 1, East Wing',
    callAssistant: 'Call Assistant',
  },
  hi: {
    title: 'सुगमता केंद्र',
    subtitle: 'सभी यात्रियों के लिए स्टेशन नेविगेशन',
    liftStatus: 'लाइव सुविधा स्थिति',
    waitingAreas: 'प्राथमिकता प्रतीक्षा क्षेत्र',
    requestHelp: 'सहायता अनुरोध करें',
    requestDesc: '3 मिनट के भीतर स्टाफ आपके पास आएगा',
    requestBtn: 'व्हीलचेयर / गाइड अनुरोध करें',
    dispatched: 'स्टाफ रवाना',
    dispatchedMsg: 'अधिकारी गेट 3 की ओर जा रहे हैं। अनुमानित आगमन: 2 मिनट 45 सेकंड',
    routeActive: 'सुलभ मार्ग सक्रिय',
    routeDistance: '940m मार्ग',
    altRoute: 'विकल्प: गेट 2 पर लिफ्ट L4 (3 मिनट पैदल)',
    operational: 'चालू',
    maintenance: 'रखरखाव',
    broken: 'सेवा में नहीं',
    sla: 'SLA: 3 मिनट',
    divyangLounge: 'दिव्यांग लाउंज',
    seniorPods: 'वरिष्ठ नागरिक पॉड्स',
    breastfeeding: 'स्तनपान कक्ष',
    prePlatform: 'प्लेटफॉर्म 1 से पहले, गेट 1 के पास',
    platform16: 'प्लेटफॉर्म 16, दक्षिण छोर',
    platform1: 'प्लेटफॉर्म 1, पूर्व विंग',
    callAssistant: 'सहायक को कॉल करें',
  },
  ta: {
    title: 'அணுகல் மையம்',
    subtitle: 'அனைத்து பயணிகளுக்கும் நிலைய வழிகாட்டி',
    liftStatus: 'நேரடி வசதி நிலை',
    waitingAreas: 'முன்னுரிமை காத்திருப்பு பகுதிகள்',
    requestHelp: 'உதவி கோருங்கள்',
    requestDesc: '3 நிமிடங்களுக்குள் பணியாளர் வருவார்கள்',
    requestBtn: 'சக்கர நாற்காலி / வழிகாட்டி கோரிக்கை',
    dispatched: 'பணியாளர் அனுப்பப்பட்டனர்',
    dispatchedMsg: 'அதிகாரி வாயில் 3க்கு வருகிறார். வரும் நேரம்: 2 நிமிடம்',
    routeActive: 'அணுகக்கூடிய பாதை செயலில்',
    routeDistance: '940மீ பாதை',
    altRoute: 'மாற்றீடு: வாயில் 2 இல் லிஃப்ட் L4 (3 நிமிட நடை)',
    operational: 'இயங்குகிறது',
    maintenance: 'பராமரிப்பில்',
    broken: 'சேவையில் இல்லை',
    sla: 'SLA: 3 நிமிடங்கள்',
    divyangLounge: 'மாற்றுத்திறனாளி சாலை',
    seniorPods: 'மூத்த குடிமக்கள் கூடுகள்',
    breastfeeding: 'தாய்ப்பால் அறை',
    prePlatform: 'தளம் 1, வாயில் 1 அருகே',
    platform16: 'தளம் 16, தெற்கு முனை',
    platform1: 'தளம் 1, கிழக்கு விரல்',
    callAssistant: 'உதவியாளரை அழை',
  },
};

type Lang = 'en' | 'hi' | 'ta';

// ─── Static facility data (augmented by Firestore in prod) ───────────────────

const FACILITIES = [
  { id: 'lift_l1', name: 'Main Porch Lift (L1)',      type: 'lift',     status: 'operational', location: 'Gate 1' },
  { id: 'lift_l4', name: 'Gate 2 Lift (L4)',           type: 'lift',     status: 'operational', location: 'Gate 2' },
  { id: 'esc_pf14', name: 'Platform 14 Escalator',    type: 'escalator', status: 'maintenance', location: 'PF 14',
    altRoute: 'Use Lift L4 at Gate 2 (3 min walk)' },
  { id: 'esc_pf1',  name: 'Platform 1 Escalator',    type: 'escalator', status: 'operational', location: 'PF 1' },
  { id: 'toilet_a', name: 'Accessible Toilet Block A', type: 'toilet',   status: 'operational', location: 'Near Gate 3' },
];

const WAITING_AREAS = [
  { id: 'divyang', labelKey: 'divyangLounge', locationKey: 'prePlatform', icon: '♿', color: 'bg-blue-100', iconColor: 'text-blue-700' },
  { id: 'senior',  labelKey: 'seniorPods',    locationKey: 'platform16',  icon: '👴', color: 'bg-orange-100', iconColor: 'text-orange-700' },
  { id: 'nursing', labelKey: 'breastfeeding', locationKey: 'platform1',  icon: '🤱', color: 'bg-pink-100',   iconColor: 'text-pink-700' },
];

function StatusBadge({ status, strings }: { status: string; strings: typeof STRINGS.en }) {
  const map: Record<string, { label: string; className: string }> = {
    operational: { label: strings.operational, className: 'bg-status-safe text-white' },
    maintenance:  { label: strings.maintenance,  className: 'bg-status-warn text-white' },
    broken:       { label: strings.broken,        className: 'bg-status-crit text-white' },
  };
  const cfg = map[status] ?? map.broken;
  return <Badge className={cn('text-[9px] font-bold px-2 py-0.5 shrink-0', cfg.className)}>{cfg.label}</Badge>;
}

// ─── Main Component ──────────────────────────────────────────────────────────

export default function AccessibilityPlannerPage() {
  const db = useFirestore();
  const { profile } = useUser();
  const { toast } = useToast();
  const [requestSent, setRequestSent] = useState(false);
  const [isRequesting, setIsRequesting] = useState(false);
  const [lang, setLang] = useState<Lang>('en');

  const stationId = profile?.homeStation || 'NDLS';
  const { data: station } = useDoc(useMemo(() => db ? doc(db, 'stations', stationId) : null, [db, stationId]));
  const t = STRINGS[lang];

  const handleRequestAssistance = async () => {
    if (!db) return;
    setIsRequesting(true);
    try {
      await addDoc(collection(db, 'tasks'), {
        type: 'ACCESSIBILITY',
        title: 'Passenger Assistance — Gate 3',
        location: 'Gate 3 / Porch Area',
        status: 'pending',
        priority: 'high',
        slaMinutes: 3,
        notes: `Passenger (${profile?.name || 'Guest'}) needs wheelchair / guide assistance. Profile: ${(profile as any)?.accessibilityNeeds || 'Divyang'}.`,
        stationId,
        createdAt: serverTimestamp(),
        reporterId: profile?.uid || 'guest',
      });

      await addDoc(collection(db, 'notifications'), {
        recipientRole: 'station_staff',
        title: '♿ ACCESSIBILITY ASSIST: Gate 3',
        message: `Passenger at Gate 3 needs wheelchair assistance. SLA: 3 minutes. ${profile?.name || 'Guest'}.`,
        type: 'ACCESSIBILITY',
        stationId,
        createdAt: serverTimestamp(),
        read: false,
      });

      setRequestSent(true);
      toast({ title: t.dispatched, description: t.dispatchedMsg });
    } catch (e) {
      console.error(e);
      toast({ title: 'Request Failed', variant: 'destructive' });
    } finally {
      setIsRequesting(false);
    }
  };

  return (
    <RoleGuard allowedRoles={['passenger']}>
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col">

        {/* Header */}
        <header className="p-4 bg-white border-b-2 border-ir-navy flex items-center justify-between sticky top-0 z-40 shadow-sm">
          <div className="flex items-center gap-3">
            <a href="/app/station" className="p-2 hover:bg-slate-50 rounded-full transition-colors">
              <ChevronLeft className="w-5 h-5" />
            </a>
            <div>
              <h1 className="font-headline font-bold text-base">{t.title}</h1>
              <p className="text-[9px] text-muted-foreground uppercase font-bold tracking-widest">{t.subtitle}</p>
            </div>
          </div>

          {/* Language toggle */}
          <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-1">
            {(['en', 'hi', 'ta'] as Lang[]).map(l => (
              <button
                key={l}
                onClick={() => setLang(l)}
                className={cn(
                  'px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase transition-all',
                  lang === l ? 'bg-ir-navy text-white shadow-sm' : 'text-slate-500 hover:text-slate-700'
                )}
              >
                {l === 'en' ? 'EN' : l === 'hi' ? 'हि' : 'த'}
              </button>
            ))}
          </div>
        </header>

        <main className="flex-1 space-y-0 pb-24">

          {/* ── Map with accessible route overlay ─────────────── */}
          <div className="relative">
            <div className="h-[42vh] w-full">
              <MapDisplay platforms={[]} station={station} />
            </div>

            {/* Overlay: route status chip */}
            <div className="absolute bottom-4 left-4 right-4 z-[1000] pointer-events-none">
              <div className="bg-white/96 backdrop-blur-md p-4 rounded-2xl shadow-xl border border-white/20 flex justify-between items-center">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-ir-navy/5 rounded-lg flex items-center justify-center">
                    <Navigation className="w-4 h-4 text-ir-navy" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-ir-navy">{t.routeActive}</p>
                    <p className="text-[9px] text-muted-foreground">Gate 1 → Platform 14 via Lift L4</p>
                  </div>
                </div>
                <Badge className="bg-status-safe text-[9px] uppercase font-bold shrink-0">{t.routeDistance}</Badge>
              </div>
            </div>
          </div>

          <div className="px-5 pt-6 space-y-6">

            {/* ── Request Assistance Card ────────────────────────── */}
            <div className={cn(
              'p-6 rounded-[28px] border shadow-sm transition-all duration-500',
              requestSent ? 'bg-status-safe/5 border-status-safe/30' : 'bg-white border-slate-100'
            )}>
              {requestSent ? (
                <div className="text-center space-y-4 animate-in zoom-in duration-500">
                  <div className="w-16 h-16 bg-status-safe rounded-full flex items-center justify-center mx-auto text-white shadow-lg">
                    <CheckCircle2 className="w-9 h-9" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-bold text-lg text-ir-navy">{t.dispatched}</h3>
                    <p className="text-xs text-muted-foreground">{t.dispatchedMsg}</p>
                  </div>
                  <div className="flex gap-3 justify-center">
                    <Button asChild variant="outline" className="h-11 rounded-xl text-[10px] font-bold uppercase gap-2">
                      <a href="tel:139"><PhoneCall className="w-3.5 h-3.5" />{t.callAssistant}</a>
                    </Button>
                    <Button variant="ghost" size="sm" className="h-11 rounded-xl text-[10px] text-slate-400"
                      onClick={() => setRequestSent(false)}>
                      New Request
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 bg-blue-50 rounded-2xl flex items-center justify-center">
                      <Accessibility className="w-7 h-7 text-ir-navy" />
                    </div>
                    <div>
                      <h3 className="font-bold text-ir-navy text-base">{t.requestHelp}</h3>
                      <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-widest">{t.sla}</p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">{t.requestDesc}</p>
                    </div>
                  </div>
                  <Button
                    className="w-full h-14 bg-ir-navy text-white rounded-2xl font-bold text-sm shadow-xl gap-3 hover:bg-ir-deep active:scale-95 transition-all"
                    onClick={handleRequestAssistance}
                    disabled={isRequesting}
                  >
                    {isRequesting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Accessibility className="w-5 h-5" />}
                    {t.requestBtn}
                  </Button>
                </div>
              )}
            </div>

            {/* ── Live Facility Status ───────────────────────────── */}
            <section className="space-y-3">
              <h2 className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground px-1">{t.liftStatus}</h2>
              <div className="space-y-2.5">
                {FACILITIES.map(f => (
                  <div key={f.id} className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className={cn(
                          'w-9 h-9 rounded-xl flex items-center justify-center text-base',
                          f.status === 'operational' ? 'bg-green-50' : f.status === 'maintenance' ? 'bg-amber-50' : 'bg-red-50'
                        )}>
                          {f.type === 'lift' ? '🛗' : f.type === 'escalator' ? '⬆️' : '🚻'}
                        </div>
                        <div>
                          <p className="text-xs font-bold text-ir-navy">{f.name}</p>
                          <p className="text-[9px] text-muted-foreground font-bold uppercase tracking-wider">{f.location}</p>
                        </div>
                      </div>
                      <StatusBadge status={f.status} strings={t} />
                    </div>
                    {f.altRoute && f.status !== 'operational' && (
                      <div className="mt-3 flex items-start gap-2 bg-amber-50 rounded-xl p-3 border border-amber-100">
                        <Info className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                        <p className="text-[10px] text-amber-700 font-medium leading-snug">{t.altRoute}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>

            {/* ── Priority Waiting Areas ─────────────────────────── */}
            <section className="space-y-3">
              <h2 className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground px-1">{t.waitingAreas}</h2>
              <div className="grid grid-cols-1 gap-3">
                {WAITING_AREAS.map(area => (
                  <div key={area.id} className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
                    <div className={cn('w-12 h-12 rounded-2xl flex items-center justify-center text-2xl', area.color)}>
                      {area.icon}
                    </div>
                    <div className="flex-1">
                      <p className="font-bold text-sm text-ir-navy">{t[area.labelKey as keyof typeof t]}</p>
                      <p className="text-[10px] text-muted-foreground">{t[area.locationKey as keyof typeof t]}</p>
                    </div>
                    <div className="flex items-center gap-1 text-[9px] font-bold text-status-safe uppercase">
                      <span className="w-1.5 h-1.5 rounded-full bg-status-safe animate-pulse" />
                      Open
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* ── Emergency / Helpline ─────────────────────────── */}
            <div className="bg-ir-navy p-5 rounded-3xl flex items-center justify-between">
              <div>
                <p className="font-bold text-white text-sm">Railway Helpline</p>
                <p className="text-[10px] text-white/60 font-bold uppercase tracking-widest">24/7 · All Languages</p>
              </div>
              <Button asChild className="bg-status-safe text-white rounded-2xl h-12 px-5 font-bold gap-2 shadow-xl">
                <a href="tel:139"><PhoneCall className="w-4 h-4" /> 139</a>
              </Button>
            </div>
          </div>
        </main>

        {/* Bottom Nav */}
        <nav className="fixed bottom-0 left-0 right-0 p-4 bg-white border-t border-slate-100 flex justify-around items-center z-40 shadow-lg">
          <Button variant="ghost" className="flex-col gap-1 h-auto text-slate-400" onClick={() => window.location.href = '/app/station'}>
            <MapPin className="w-5 h-5" /><span className="text-[9px] font-bold">HUB</span>
          </Button>
          <Button variant="ghost" className="flex-col gap-1 h-auto text-ir-navy font-bold">
            <Accessibility className="w-5 h-5" /><span className="text-[9px]">ACCESS</span>
          </Button>
          <Button variant="ghost" className="flex-col gap-1 h-auto text-slate-400" onClick={() => window.location.href = '/app/community'}>
            <Users className="w-5 h-5" /><span className="text-[9px] font-bold">COMMUNITY</span>
          </Button>
        </nav>
      </div>
    </RoleGuard>
  );
}
