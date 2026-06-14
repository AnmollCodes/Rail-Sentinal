'use client';

import { useState, useEffect, useRef } from 'react';
import { useAuthContext } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';
import { ShieldCheck, Loader2, ArrowRight, Database, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';

export default function LandingPage() {
  const { t } = useI18n();
  const { user, profile, loading } = useAuthContext();
  const router = useRouter();
  const { toast } = useToast();

  const [phoneNumber, setPhoneNumber] = useState('');
  const [isSeeding, setIsSeeding] = useState(false);
  
  const logoTapCount = useRef(0);
  const lastTapTime = useRef(0);

  useEffect(() => {
    if (!loading && user && profile && profile.onboardingCompleted) {
      const paths: Record<string, string> = {
        passenger: '/app/station',
        station_master: '/staff/dashboard',
        rpf_officer: '/staff/incidents',
        station_staff: '/staff/tasks',
        ir_official: '/admin/analytics',
        admin: '/admin/analytics'
      };
      router.push(paths[profile.role] || '/app/station');
    }
  }, [user, profile, loading, router]);

  const handleLogoTap = () => {
    const now = Date.now();
    if (now - lastTapTime.current < 600) {
      logoTapCount.current += 1;
    } else {
      logoTapCount.current = 1;
    }
    lastTapTime.current = now;

    if (logoTapCount.current >= 3) {
      handleDemoLogin();
    }
  };

  const handleDemoLogin = async () => {
    if (!user || !db) {
      toast({ title: "Connecting...", description: "Securing session to Command Hub." });
      return;
    }
    
    toast({ title: "Demo Mode Initialized", description: "Taking Command of New Delhi Central..." });
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        role: 'station_master',
        name: 'Commanding Officer',
        homeStation: 'NDLS',
        onboardingCompleted: true
      });
      router.push('/staff/dashboard');
    } catch (e) {
      console.error(e);
      toast({ title: "Demo Failed", description: "Verify database availability.", variant: "destructive" });
    }
  };

  const handleSeed = async () => {
    setIsSeeding(true);
    try {
      const res = await fetch('/api/seed');
      if (res.ok) {
        toast({ title: "Hub Initialized", description: "Telemetry and crisis data synced." });
      }
    } catch (e) {
      console.error(e);
      toast({ title: "Seed Failed", variant: "destructive" });
    } finally {
      setIsSeeding(false);
    }
  };

  if (loading) return (
    <div className="min-h-screen bg-ir-navy flex items-center justify-center">
      <Loader2 className="w-8 h-8 animate-spin text-white" />
    </div>
  );

  return (
    <div className="min-h-screen bg-ir-navy flex flex-col relative overflow-hidden">
      <header className="p-6 flex justify-between items-center z-10 border-b-2 border-[#CC5500]">
        <div className="flex items-center gap-2 cursor-pointer select-none" onClick={handleLogoTap}>
          <div className="w-8 h-8 bg-[#FF9933] rounded flex items-center justify-center shadow-lg active:scale-90 transition-transform">
            <ShieldCheck className="text-white w-5 h-5" />
          </div>
          <span className="text-white font-headline font-bold text-xl tracking-tight">RailSentinel</span>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="text-white border-white/20 hover:bg-white/10" size="icon" onClick={handleSeed} disabled={isSeeding}>
            <Database className={`w-4 h-4 ${isSeeding ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-6 relative z-10">
        <div className="w-full max-w-md space-y-8">
          <div className="text-center space-y-2">
            <h1 className="text-3xl md:text-4xl font-headline font-bold text-white leading-tight">
              {t('tagline')}
            </h1>
            <p className="text-white/60 text-sm font-medium tracking-wide uppercase tracking-[0.2em]">
              Proactive Safety for Indian Railways
            </p>
          </div>

          <div className="bg-white rounded-[32px] p-8 shadow-2xl space-y-6">
            <div className="space-y-4">
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold">+91</span>
                <Input 
                  placeholder="Mobile Number" 
                  className="pl-14 h-14 rounded-2xl text-lg font-bold border-slate-200"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, ''))}
                  maxLength={10}
                />
              </div>
              <Button 
                className="w-full h-14 bg-[#FF9933] hover:bg-[#E68A00] text-white rounded-2xl font-bold text-lg shadow-lg"
                onClick={() => toast({ title: "Demo Mode Active", description: "Use DEMO LOGIN below for instant access." })}
              >
                GET OTP <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
            </div>

            <div className="relative py-2">
              <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-slate-100" /></div>
              <div className="relative flex justify-center text-[10px] uppercase font-bold tracking-widest text-slate-300">
                <span className="bg-white px-4">SECURE ACCESS</span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3">
              <Button 
                variant="outline" 
                className="w-full h-14 rounded-2xl border-slate-200 text-slate-600 font-bold hover:bg-slate-50 gap-2 text-lg"
                onClick={() => router.push('/onboarding')}
              >
                <ShieldCheck className="w-5 h-5 text-status-crit" />
                ENTER PASSENGER HUB
              </Button>
              <Button 
                className="w-full h-14 rounded-2xl bg-ir-navy text-white font-bold hover:bg-[#0F2744] gap-2 text-lg shadow-xl"
                onClick={handleDemoLogin}
              >
                <Zap className="w-5 h-5 text-[#FF9933] fill-[#FF9933]" />
                DEMO LOGIN
              </Button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}