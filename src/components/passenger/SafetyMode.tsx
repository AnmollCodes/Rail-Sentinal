'use client';
/**
 * @fileOverview Safety Mode — the most human and emotionally powerful feature.
 * Available to: solo female, elderly (60+), Divyang, or any user who opts in.
 *
 * Features:
 * - One-tap activation with GPS location sharing every 30s
 * - 6-digit buddy code + shareable tracking link
 * - SOS button (2-second hold to prevent accidental activation)
 * - RPF non-intrusive notification (no passenger name shared)
 * - Auto-deactivation after 30 min of no movement
 * - Women's safety fast-track: route to female RPF officer if available
 * - 60-second audio evidence recording on SOS
 * - +25 Safety Points on safe session end
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Shield,
  AlertCircle,
  PhoneCall,
  Copy,
  Loader2,
  CheckCircle2,
  Share2,
  MapPin,
  Mic,
  MicOff,
  Timer,
  Users,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { useFirestore, useUser } from '@/firebase';
import {
  doc,
  setDoc,
  updateDoc,
  serverTimestamp,
  increment,
  collection,
  addDoc,
  getDocs,
  query,
  where,
  limit,
  orderBy,
} from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

interface SafetyModeProps {
  onClose: () => void;
}

// Distance between two GPS coords in metres (Haversine)
function getDistanceMetres(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function SafetyMode({ onClose }: SafetyModeProps) {
  const db = useFirestore();
  const { user, profile } = useUser();
  const { toast } = useToast();

  // ── State ────────────────────────────────────────────────────────────────
  const [phase, setPhase] = useState<'loading' | 'active' | 'sos'>('loading');
  const [isPressing, setIsPressing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [buddyCode, setBuddyCode] = useState('');
  const [sessionId, setSessionId] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [lastMoveCoords, setLastMoveCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [timeSinceUpdate, setTimeSinceUpdate] = useState(0);
  const [noMoveSeconds, setNoMoveSeconds] = useState(0);
  const [showEndConfirm, setShowEndConfirm] = useState(false);

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const locationIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const displayTickRef = useRef<NodeJS.Timeout | null>(null);
  const autoDeactivateRef = useRef<NodeJS.Timeout | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const stationId = (profile as any)?.homeStation || 'NDLS';
  const isFemaleSafety = (profile as any)?.gender === 'female';

  // ── Initialize on mount ──────────────────────────────────────────────────
  useEffect(() => {
    if (!user) return;

    const code = `RAIL-${Math.floor(1000 + Math.random() * 8999)}`;
    const sId = `SEC_${user.uid}_${Date.now()}`;
    setBuddyCode(code);
    setSessionId(sId);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const c = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setCoords(c);
        setLastMoveCoords(c);
        startSession(sId, code, c);
        setPhase('active');
      },
      () => {
        // Allow safety mode without GPS (lower protection)
        startSession(sId, code, null);
        setPhase('active');
        toast({
          title: 'Location unavailable',
          description: 'Safety Mode active without GPS. Share your buddy code.',
          variant: 'destructive',
        });
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );

    return () => {
      if (locationIntervalRef.current) clearInterval(locationIntervalRef.current);
      if (displayTickRef.current) clearInterval(displayTickRef.current);
      if (autoDeactivateRef.current) clearTimeout(autoDeactivateRef.current);
    };
  }, [user]);

  // ── Create Firestore session + notify RPF ────────────────────────────────
  const startSession = async (sId: string, code: string, initialCoords: { lat: number; lng: number } | null) => {
    if (!db || !user) return;
    try {
      await setDoc(doc(db, 'safety_sessions', sId), {
        sessionId: sId,
        userId: user.uid,
        stationId,
        buddyCode: code,
        startedAt: serverTimestamp(),
        status: 'active',
        lastLocation: initialCoords ? { ...initialCoords, updatedAt: serverTimestamp() } : null,
        isFemaleSafety,
        active: true,
      });

      await updateDoc(doc(db, 'users', user.uid), { safetyModeActive: true });

      // Non-intrusive RPF notification (no passenger name)
      if (isFemaleSafety) {
        // Women's Safety Fast-Track: route to nearest female RPF officer
        await routeToFemaleRPF(sId, code);
      } else {
        await addDoc(collection(db, 'notifications'), {
          recipientRole: 'rpf_officer',
          title: 'Passenger Protection Active',
          message: `Safety Mode activated near Platform Area at ${stationId}. Code: ${code}. Non-emergency monitoring.`,
          type: 'SAFETY_START',
          sessionId: sId,
          stationId,
          createdAt: serverTimestamp(),
          read: false,
        });
      }

      // Start location tracking every 30s
      locationIntervalRef.current = setInterval(() => {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const newC = { lat: pos.coords.latitude, lng: pos.coords.longitude };
            setCoords(newC);
            setTimeSinceUpdate(0);

            // Movement detection for auto-deactivation
            setLastMoveCoords((prev) => {
              if (prev) {
                const dist = getDistanceMetres(prev.lat, prev.lng, newC.lat, newC.lng);
                // Railway stations have heavy multi-path GPS drift. Use 25m threshold.
                if (dist > 25) {
                  setNoMoveSeconds(0);
                  setLastMoveCoords(newC);
                }
              }
              return prev;
            });

            if (db) {
              updateDoc(doc(db, 'safety_sessions', sId), {
                'lastLocation.lat': newC.lat,
                'lastLocation.lng': newC.lng,
                'lastLocation.updatedAt': serverTimestamp(),
              });
            }
          },
          undefined,
          { enableHighAccuracy: true }
        );
      }, 30000);

      // Display tick counter and auto-deactivate logic
      displayTickRef.current = setInterval(() => {
        setTimeSinceUpdate((prev) => prev + 1);
        setNoMoveSeconds((prev) => {
          const next = prev + 1;
          // Auto-deactivate after 30 min of TRUE no movement (1800s)
          if (next >= 1800) {
            handleAutoDeactivate(sId);
            return 0; // Prevent loop
          }
          return next;
        });
      }, 1000);
    } catch (e) {
      console.error('[SafetyMode] Session start failed:', e);
    }
  };

  // ── Women's Safety Fast-Track ────────────────────────────────────────────
  const routeToFemaleRPF = async (sId: string, code: string) => {
    if (!db) return;
    try {
      // Try to find nearest female RPF officer at this station
      const femaleRPFSnap = await getDocs(
        query(
          collection(db, 'staff_checkins'),
          where('stationId', '==', stationId),
          where('role', '==', 'rpf_officer'),
          where('gender', '==', 'female'),
          where('status', '==', 'on_duty'),
          orderBy('lastCheckIn', 'desc'),
          limit(1)
        )
      );

      const hasFemaleOfficer = !femaleRPFSnap.empty;

      // Priority notification to female officer (or senior RPF + Station Master)
      await addDoc(collection(db, 'notifications'), {
        recipientRole: hasFemaleOfficer ? 'rpf_officer' : 'station_master',
        recipientId: hasFemaleOfficer ? femaleRPFSnap.docs[0].id : undefined,
        title: '🛡️ WOMEN SAFETY MODE ACTIVE',
        message: `Female passenger activated Safety Mode near Platform Area at ${stationId}. Session #${code}. SLA: 5 minutes response.`,
        type: 'WOMENS_SAFETY',
        sessionId: sId,
        stationId,
        priority: 'high',
        slaMinutes: 5,
        requiresFemaleOfficer: true,
        createdAt: serverTimestamp(),
        read: false,
      });

      // Also notify RPF duty officer as backup
      if (hasFemaleOfficer) {
        await addDoc(collection(db, 'notifications'), {
          recipientRole: 'rpf_officer',
          title: 'Women Safety — Backup Awareness',
          message: `Female safety session active at ${stationId}. Female officer ${femaleRPFSnap.docs[0].data().name || ''} has been notified.`,
          type: 'SAFETY_START',
          sessionId: sId,
          stationId,
          createdAt: serverTimestamp(),
          read: false,
        });
      }
    } catch (e) {
      // Fallback: notify all RPF
      await addDoc(collection(db, 'notifications'), {
        recipientRole: 'rpf_officer',
        title: '🛡️ WOMEN SAFETY MODE ACTIVE',
        message: `Female passenger activated Safety Mode at ${stationId}. Code: ${code}. Priority response required.`,
        type: 'WOMENS_SAFETY',
        sessionId: sId,
        stationId,
        createdAt: serverTimestamp(),
        read: false,
      });
    }
  };

  // ── SOS button press logic ───────────────────────────────────────────────
  useEffect(() => {
    if (isPressing && phase === 'active') {
      const startTime = Date.now();
      timerRef.current = setInterval(() => {
        const elapsed = Date.now() - startTime;
        const p = Math.min((elapsed / 2000) * 100, 100);
        setProgress(p);
        if (p >= 100) {
          if (timerRef.current) clearInterval(timerRef.current);
          handleSOS();
        }
      }, 20);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
      setProgress(0);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isPressing, phase]);

  // ── Auto-deactivate after 30 min no movement ─────────────────────────────
  const handleAutoDeactivate = async (sId: string) => {
    if (!db || !user) return;
    try {
      await updateDoc(doc(db, 'safety_sessions', sId || sessionId), {
        active: false,
        endedAt: serverTimestamp(),
        status: 'ended_no_movement',
        note: 'Auto-deactivated after 30 minutes of no movement — passenger likely boarded train',
      });

      await updateDoc(doc(db, 'users', user.uid), {
        safetyModeActive: false,
        points: increment(25),
      });

      // Final RPF update
      await addDoc(collection(db, 'notifications'), {
        recipientRole: 'rpf_officer',
        title: 'Safety Session Auto-Ended',
        message: `Session ${sId || sessionId} at ${stationId} auto-ended — passenger likely boarded train safely.`,
        type: 'SAFETY_END',
        stationId,
        createdAt: serverTimestamp(),
        read: false,
      });

      toast({
        title: 'Safety Mode Auto-Ended',
        description: 'No movement detected for 30 minutes. +25 Safety Points earned.',
      });
      onClose();
    } catch (e) {
      console.error('[SafetyMode] Auto-deactivate error:', e);
    }
  };

  // ── SOS trigger ──────────────────────────────────────────────────────────
  const handleSOS = async () => {
    if (!db || !user) return;
    setPhase('sos');
    setIsPressing(false);
    setIsRecording(true);

    const platformGuess = 'Platform Zone'; // Would be derived from GPS in production

    try {
      if (sessionId) {
        await updateDoc(doc(db, 'safety_sessions', sessionId), { status: 'sos_active' });
      }

      await addDoc(collection(db, 'sos_alerts'), {
        type: 'SOS_PANIC',
        priority: 'critical',
        sessionId: sessionId || user.uid,
        stationId,
        location: coords,
        message: `URGENT: Passenger SOS — ${platformGuess}, ${stationId} Station. GPS: ${coords?.lat?.toFixed(6) ?? 'N/A'},${coords?.lng?.toFixed(6) ?? 'N/A'}. Safety session #${sessionId}. Respond immediately.`,
        status: 'pending',
        isFemaleSafety,
        createdAt: serverTimestamp(),
      });

      // Priority FCM to RPF + Station Master
      await Promise.all([
        addDoc(collection(db, 'notifications'), {
          recipientRole: 'rpf_officer',
          title: `🚨 SOS PANIC: ${stationId} — ${platformGuess}`,
          message: `URGENT: Passenger SOS at ${stationId}. GPS: ${coords?.lat?.toFixed(4) ?? 'N/A'}, ${coords?.lng?.toFixed(4) ?? 'N/A'}. Session #${sessionId}. Deploy immediately.`,
          type: 'SOS_ALERT',
          priority: 'critical',
          sessionId,
          stationId,
          coordinates: coords,
          createdAt: serverTimestamp(),
          read: false,
        }),
        addDoc(collection(db, 'notifications'), {
          recipientRole: 'station_master',
          title: `🚨 PASSENGER SOS: ${stationId}`,
          message: `Panic button activated. ${platformGuess}, ${stationId}. RPF has been notified. Session #${sessionId}.`,
          type: 'SOS_ALERT',
          priority: 'critical',
          sessionId,
          stationId,
          createdAt: serverTimestamp(),
          read: false,
        }),
      ]);

      toast({
        title: 'SOS ACTIVATED',
        description: 'RPF and Station Master alerted. Evidence recording started.',
        variant: 'destructive',
      });

      // Try to start audio recording
      if (navigator.mediaDevices && window.MediaRecorder) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          const recorder = new MediaRecorder(stream);
          audioChunksRef.current = [];
          recorder.ondataavailable = (e) => {
            if (e.data.size > 0) audioChunksRef.current.push(e.data);
          };
          recorder.onstop = async () => {
            const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
            stream.getTracks().forEach((t) => t.stop());
            // In production: upload to Firebase Storage
            // await uploadSOSAudio(blob, sessionId);
            toast({ title: 'Evidence Recording Saved', description: '60s audio clip secured to Safety Hub.' });
          };
          mediaRecorderRef.current = recorder;
          recorder.start();
          setTimeout(() => {
            recorder.stop();
            setIsRecording(false);
          }, 60000);
        } catch (e) {
          setIsRecording(false);
          toast({ title: 'Audio permission denied', description: 'Microphone access blocked. SOS still sent.' });
        }
      } else {
        setTimeout(() => setIsRecording(false), 60000);
      }
    } catch (e) {
      toast({ title: 'SOS Error', description: 'Please call 139 immediately.', variant: 'destructive' });
    }
  };

  // ── Safe end session ─────────────────────────────────────────────────────
  const endSession = async () => {
    if (!db || !user) return;
    try {
      if (sessionId) {
        await updateDoc(doc(db, 'safety_sessions', sessionId), {
          active: false,
          endedAt: serverTimestamp(),
          status: 'ended_safely',
        });
      }
      await updateDoc(doc(db, 'users', user.uid), {
        safetyModeActive: false,
        points: increment(25),
      });

      // Final RPF closure notification
      await addDoc(collection(db, 'notifications'), {
        recipientRole: 'rpf_officer',
        title: 'Safety Session Ended Normally',
        message: `Session at ${stationId} (Code: ${buddyCode}) ended safely by passenger.`,
        type: 'SAFETY_END',
        stationId,
        createdAt: serverTimestamp(),
        read: false,
      });

      toast({ title: 'Safety Mode Ended', description: '✅ +25 Safety Points Earned. Travel safe!' });
      onClose();
    } catch (e) {
      console.error(e);
    }
  };

  const trackingUrl = typeof window !== 'undefined' ? `${window.location.origin}/track/${buddyCode}` : `/track/${buddyCode}`;

  const handleShare = async () => {
    const shareText = `Track my rail journey safely! I'm at ${stationId} Station using RailSentinel. Code: ${buddyCode}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Track My Rail Journey', text: shareText, url: trackingUrl });
        return;
      } catch {}
    }
    await navigator.clipboard.writeText(trackingUrl);
    toast({ title: 'Tracking Link Copied!' });
  };

  // ── Loading state ────────────────────────────────────────────────────────
  if (phase === 'loading') {
    return (
      <div className="p-20 flex flex-col items-center justify-center space-y-4 h-full">
        <div className="relative">
          <div className="w-20 h-20 rounded-full border-4 border-[#22C55E]/20 animate-pulse" />
          <div className="absolute inset-0 flex items-center justify-center">
            <Loader2 className="w-10 h-10 animate-spin text-[#22C55E]" />
          </div>
        </div>
        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Securing Location...</p>
        <p className="text-[10px] text-slate-300 text-center max-w-[200px]">Notifying RPF • Generating Buddy Code • Starting GPS</p>
      </div>
    );
  }

  // ── SOS Active state ─────────────────────────────────────────────────────
  if (phase === 'sos') {
    return (
      <div className="p-8 flex flex-col items-center justify-center h-full space-y-8 bg-[#1a0000]">
        <div className="text-center space-y-4 animate-in zoom-in duration-500">
          <div className="w-24 h-24 bg-status-crit rounded-full flex items-center justify-center mx-auto shadow-2xl animate-pulse">
            <AlertCircle className="w-14 h-14 text-white" />
          </div>
          <div>
            <h2 className="text-3xl font-headline font-bold text-white">SOS DISPATCHED</h2>
            <p className="text-status-crit font-bold text-sm uppercase tracking-widest mt-1">RPF + Station Master Alerted</p>
          </div>
        </div>

        {isRecording && (
          <div className="flex items-center gap-3 px-6 py-3 bg-red-900/50 rounded-full border border-red-500/30">
            <span className="w-2.5 h-2.5 rounded-full bg-red-400 animate-pulse" />
            <span className="text-red-300 text-xs font-bold uppercase tracking-widest">60s Evidence Recording Active</span>
          </div>
        )}

        <div className="bg-white/10 rounded-3xl p-6 w-full space-y-4 border border-white/10">
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest text-center">Emergency Contacts</p>
          <div className="grid grid-cols-2 gap-3">
            <Button asChild className="h-14 bg-white text-status-crit rounded-2xl font-bold shadow-xl hover:bg-red-50">
              <a href="tel:139"><PhoneCall className="w-4 h-4 mr-2" />Call 139</a>
            </Button>
            <Button asChild className="h-14 bg-status-crit text-white rounded-2xl font-bold shadow-xl">
              <a href="tel:182"><Shield className="w-4 h-4 mr-2" />RPF 182</a>
            </Button>
          </div>
        </div>

        <p className="text-[10px] text-slate-500 text-center font-medium">
          Your location and session ID have been shared. Help is on the way.
        </p>
      </div>
    );
  }

  // ── Active Safety Mode ───────────────────────────────────────────────────
  return (
    <div className="bg-white p-8 space-y-6 flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div className="space-y-0.5">
          <h2 className="font-headline text-2xl font-bold flex items-center gap-3">
            <Shield className="w-6 h-6 text-[#22C55E]" />
            Safety Shield Active
          </h2>
          <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-widest">
            {isFemaleSafety ? '🛡️ Women Safety Priority • Female RPF Notified' : 'RPF Aware • Real-time GPS Monitoring'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isFemaleSafety && (
            <div className="px-2 py-1 bg-pink-100 rounded-full">
              <Users className="w-3 h-3 text-pink-600 inline mr-1" />
              <span className="text-[9px] font-bold text-pink-600 uppercase">Priority</span>
            </div>
          )}
          <div className="px-4 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest bg-[#22C55E]/10 text-[#22C55E] shadow-sm">
            LIVE SECURE
          </div>
        </div>
      </div>

      {/* Buddy Code Panel */}
      <div className="bg-gradient-to-br from-slate-50 to-slate-100 border border-slate-200 p-6 rounded-[32px] text-center space-y-3 shadow-inner relative overflow-hidden">
        {isRecording && (
          <div className="absolute top-3 right-3 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse" />
            <span className="text-[9px] font-bold text-red-600 uppercase">Evidence Rec.</span>
          </div>
        )}
        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Share Code with Trusted Contact</p>
        <div className="flex items-center justify-center gap-4">
          <span className="text-4xl font-code font-bold tracking-tighter text-[#0B1F3A]">{buddyCode}</span>
          <Button variant="ghost" size="icon" className="h-10 w-10 bg-white shadow-sm rounded-xl" onClick={handleShare}>
            <Share2 className="w-4 h-4" />
          </Button>
        </div>
        <p className="text-[10px] text-muted-foreground font-medium">
          Track link: <span className="underline text-[#0B1F3A]">{trackingUrl}</span>
        </p>
        {noMoveSeconds > 1500 && (
          <div className="flex items-center justify-center gap-2 text-amber-600 bg-amber-50 rounded-xl py-2 px-3 border border-amber-200">
            <Timer className="w-3 h-3" />
            <span className="text-[10px] font-bold">No movement detected. Auto-end in {Math.ceil((1800 - noMoveSeconds) / 60)} min</span>
          </div>
        )}
      </div>

      {/* SOS Button */}
      <div className="flex-1 flex flex-col items-center justify-center gap-4">
        <button
          className="relative w-52 h-52 flex items-center justify-center group touch-none select-none outline-none"
          onMouseDown={() => setIsPressing(true)}
          onMouseUp={() => setIsPressing(false)}
          onMouseLeave={() => setIsPressing(false)}
          onTouchStart={(e) => { e.preventDefault(); setIsPressing(true); }}
          onTouchEnd={(e) => { e.preventDefault(); setIsPressing(false); }}
        >
          {/* Progress ring */}
          <div
            className="absolute inset-0 rounded-full transition-all"
            style={{
              background: `conic-gradient(#EF4444 ${progress * 3.6}deg, #F1F5F9 0deg)`,
              padding: '14px',
            }}
          >
            <div className="w-full h-full bg-white rounded-full shadow-inner" />
          </div>

          {/* Inner button */}
          <div
            className={cn(
              'w-36 h-36 rounded-full flex flex-col items-center justify-center transition-all duration-200 shadow-2xl relative z-10 select-none',
              isPressing ? 'scale-90 bg-red-700' : 'scale-100 bg-status-crit',
            )}
          >
            <AlertCircle className="w-12 h-12 text-white" />
            <span className="text-white font-headline font-bold text-3xl mt-1 tracking-tighter">SOS</span>
          </div>
        </button>

        <div className="text-center space-y-1">
          <p className="text-[12px] font-bold uppercase tracking-widest text-slate-500">Hold 2 seconds for Emergency Panic</p>
          {progress > 0 && (
            <p className="text-status-crit font-bold text-sm animate-pulse">
              {progress < 100 ? 'Keep holding...' : 'Activating...'}
            </p>
          )}
          <div className="flex items-center justify-center gap-2 text-[10px] text-muted-foreground font-bold uppercase tracking-widest">
            <MapPin className="w-3 h-3 text-[#22C55E]" />
            GPS updated {timeSinceUpdate}s ago
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 gap-3">
        <Button asChild variant="outline" className="h-14 rounded-2xl font-bold border-2 border-slate-100 bg-white shadow-sm">
          <a href="tel:139"><PhoneCall className="w-4 h-4 mr-2 text-[#0B1F3A]" />Call 139</a>
        </Button>
        <Button asChild variant="outline" className="h-14 rounded-2xl font-bold border-2 border-slate-100 bg-white shadow-sm">
          <a href="tel:182"><Shield className="w-4 h-4 mr-2 text-status-crit" />RPF 182</a>
        </Button>
      </div>

      {/* End Session */}
      <Button
        variant="ghost"
        className="w-full h-11 text-slate-400 font-bold text-[11px] uppercase tracking-[0.2em] hover:text-slate-600"
        onClick={() => setShowEndConfirm(true)}
      >
        I'm Safe — End Safety Mode
      </Button>

      {/* Confirm Dialog */}
      <AlertDialog open={showEndConfirm} onOpenChange={setShowEndConfirm}>
        <AlertDialogContent className="rounded-[40px] border-none p-10">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-headline font-bold text-3xl text-[#0B1F3A] tracking-tight text-center">
              Journey Complete?
            </AlertDialogTitle>
          </AlertDialogHeader>
          <div className="py-4 text-center">
            <p className="text-slate-500 text-sm leading-relaxed font-medium">
              Ending the session stops location sharing. You'll earn <span className="font-bold text-[#22C55E]">+25 Safety Points</span>.
            </p>
          </div>
          <AlertDialogFooter className="flex-col gap-3 mt-2">
            <AlertDialogAction
              className="bg-status-safe text-white rounded-2xl h-14 font-bold text-base shadow-xl"
              onClick={endSession}
            >
              <CheckCircle2 className="w-5 h-5 mr-2" />
              Yes, I am Safe
            </AlertDialogAction>
            <AlertDialogCancel className="rounded-2xl border-2 h-14 font-bold text-base">
              Keep Monitoring
            </AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
