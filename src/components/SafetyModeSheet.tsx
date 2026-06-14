'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { doc, addDoc, updateDoc, collection, serverTimestamp, increment } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuthContext } from '@/providers/AuthProvider';
import { Shield, X, MapPin, Phone, ShieldAlert, CheckCircle2 } from 'lucide-react';

export function SafetyModeSheet({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { uid, profile } = useAuthContext();
  const [buddyCode, setBuddyCode] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locationError, setLocationError] = useState(false);
  const [sosSent, setSosSent] = useState(false);
  const [sosProgress, setSosProgress] = useState(0);
  const [lastUpdated, setLastUpdated] = useState(0);
  
  const locationIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const sosTimerRef = useRef<NodeJS.Timeout | null>(null);
  const sosAnimRef = useRef<NodeJS.Timeout | null>(null);
  const sessionIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isOpen || !uid) return;
    
    const code = `RAIL-${Math.floor(1000 + Math.random() * 9000)}`;
    setBuddyCode(code);
    
    navigator.geolocation.getCurrentPosition(
      (pos) => setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => setLocationError(true),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, [isOpen, uid]);

  useEffect(() => {
    if (!isOpen || !uid || !buddyCode) return;
    if (coords === null && !locationError) return;
    
    const createSession = async () => {
      try {
        const sessionData = {
          userId: uid, stationId: profile?.homeStation || 'NDLS', buddyCode,
          startedAt: serverTimestamp(), status: 'active', active: true,
          lastLocation: coords ? { ...coords, updatedAt: serverTimestamp() } : null
        };
        const docRef = await addDoc(collection(db, 'safety_sessions'), sessionData);
        setSessionId(docRef.id);
        sessionIdRef.current = docRef.id;
        
        await addDoc(collection(db, 'notifications'), {
          recipientRole: 'rpf_officer',
          title: "Safety Shield Active",
          message: `Passenger activated Safety Mode at ${profile?.homeStation || 'Hub'}. Code: ${buddyCode}.`,
          type: 'SAFETY_START',
          createdAt: serverTimestamp(),
          read: false
        });
      } catch (err) { console.error(err); }
    };
    createSession();
  }, [isOpen, uid, buddyCode, coords, locationError]);

  useEffect(() => {
    if (!isOpen || !sessionIdRef.current || !coords) return;
    
    locationIntervalRef.current = setInterval(() => {
      navigator.geolocation.getCurrentPosition(async (pos) => {
        const fresh = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setCoords(fresh);
        setLastUpdated(Date.now());
        if (sessionIdRef.current) {
          await updateDoc(doc(db, 'safety_sessions', sessionIdRef.current), {
            lastLocation: { ...fresh, updatedAt: serverTimestamp() }
          });
        }
      });
    }, 30000);
    
    return () => { if (locationIntervalRef.current) clearInterval(locationIntervalRef.current); };
  }, [isOpen, sessionId]);

  const handleClose = useCallback(async () => {
    if (locationIntervalRef.current) clearInterval(locationIntervalRef.current);
    if (sosTimerRef.current) clearTimeout(sosTimerRef.current);
    if (sosAnimRef.current) clearInterval(sosAnimRef.current);
    
    if (sessionIdRef.current && !sosSent) {
      try {
        await updateDoc(doc(db, 'safety_sessions', sessionIdRef.current), {
          active: false, status: 'ended_normally', endedAt: serverTimestamp()
        });
        if (uid) await updateDoc(doc(db, 'users', uid), { points: increment(25) });
      } catch (err) { console.error(err); }
    }
    
    setBuddyCode(null); setSessionId(null); setCoords(null);
    setSosSent(false); setSosProgress(0);
    sessionIdRef.current = null; onClose();
  }, [uid, sosSent, onClose]);

  const handleSosDown = useCallback(() => {
    if (sosSent) return;
    setSosProgress(0);
    sosAnimRef.current = setInterval(() => {
      setSosProgress(p => Math.min(p + 5, 100));
    }, 100);
    
    sosTimerRef.current = setTimeout(async () => {
      if (sosAnimRef.current) clearInterval(sosAnimRef.current);
      setSosProgress(100); setSosSent(true);
      if (sessionIdRef.current) {
        await updateDoc(doc(db, 'safety_sessions', sessionIdRef.current), { status: 'sos_active' });
      }
      await addDoc(collection(db, 'sos_alerts'), {
        type: 'SOS_PANIC', priority: 'critical',
        sessionId: sessionIdRef.current, stationId: profile?.homeStation || 'NDLS',
        location: coords, message: `SOS TRIGGERED — Immediate response required at platform zone.`,
        status: 'pending', createdAt: serverTimestamp()
      });
    }, 2000);
  }, [sosSent, coords]);

  const handleSosUp = useCallback(() => {
    if (sosSent) return;
    if (sosTimerRef.current) clearTimeout(sosTimerRef.current);
    if (sosAnimRef.current) clearInterval(sosAnimRef.current);
    setSosProgress(0);
  }, [sosSent]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-end justify-center">
      <div className="bg-white w-full max-w-md rounded-t-[40px] p-8 shadow-2xl animate-in slide-in-from-bottom duration-300">
        <div className="flex justify-center mb-6"><div className="w-12 h-1.5 bg-slate-200 rounded-full" /></div>
        <div className="flex justify-between items-center mb-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-status-safe/10 rounded-full flex items-center justify-center">
              <Shield className="w-6 h-6 text-status-safe" />
            </div>
            <div><h2 className="font-bold text-xl text-ir-navy">Safety Mode Active</h2><p className="text-xs text-muted-foreground font-bold uppercase tracking-widest">RPF Aware • GPS Shared</p></div>
          </div>
          <button onClick={handleClose} className="p-2 hover:bg-slate-50 rounded-full transition-colors"><X className="w-6 h-6 text-slate-400" /></button>
        </div>

        {buddyCode && (
          <div className="bg-slate-50 border border-slate-100 p-6 rounded-3xl mb-8 text-center">
            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-2">Share this code with a trusted contact</p>
            <span className="text-4xl font-mono font-bold tracking-tighter text-ir-navy">{buddyCode}</span>
            <div className="mt-4 flex items-center justify-center gap-2 text-[10px] font-bold text-status-safe">
              <div className="w-1.5 h-1.5 bg-status-safe rounded-full animate-pulse" />
              {lastUpdated > 0 ? `Updated ${Math.round((Date.now()-lastUpdated)/1000)}s ago` : 'Live tracking active'}
            </div>
          </div>
        )}

        <div className="flex flex-col items-center gap-6 mb-8">
          <div className="relative w-48 h-48 flex items-center justify-center">
            <svg className="absolute inset-0 w-full h-full -rotate-90">
              <circle cx="96" cy="96" r="88" stroke="#f1f5f9" strokeWidth="8" fill="transparent" />
              <circle cx="96" cy="96" r="88" stroke="#ef4444" strokeWidth="8" fill="transparent" strokeDasharray="552" strokeDashoffset={552 - (552 * sosProgress) / 100} className="transition-all duration-100" />
            </svg>
            <button 
              onMouseDown={handleSosDown} onMouseUp={handleSosUp} onTouchStart={handleSosDown} onTouchEnd={handleSosUp}
              className={`w-36 h-36 rounded-full flex flex-col items-center justify-center shadow-xl transition-all ${sosSent ? 'bg-status-crit text-white' : 'bg-status-crit/10 text-status-crit'}`}
            >
              <ShieldAlert className="w-12 h-12 mb-1" />
              <span className="font-black text-2xl">{sosSent ? 'SENT' : 'SOS'}</span>
            </button>
          </div>
          <p className="text-sm font-bold text-slate-500 text-center px-8">{sosSent ? 'RPF notified. Response team en route.' : 'Hold for 2 seconds to trigger emergency alert'}</p>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-6">
          <a href="tel:139" className="h-14 rounded-2xl border-2 border-slate-100 flex items-center justify-center gap-2 font-bold text-ir-navy"><Phone className="w-4 h-4" /> Call 139</a>
          <button className="h-14 rounded-2xl border-2 border-slate-100 flex items-center justify-center gap-2 font-bold text-ir-navy"><Shield className="w-4 h-4" /> RPF Direct</button>
        </div>

        <button onClick={handleClose} className="w-full h-16 bg-ir-navy text-white rounded-3xl font-bold flex items-center justify-center gap-2 shadow-xl"><CheckCircle2 className="w-5 h-5" /> I am safe — End Session</button>
      </div>
    </div>
  );
}
