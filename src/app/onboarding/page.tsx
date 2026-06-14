
'use client';

import { useState } from 'react';
import { useUser } from '@/firebase/auth/use-user';
import { useFirestore } from '@/firebase';
import { doc, updateDoc } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { User, Accessibility, Train, Check, Shield, AlertTriangle, MessageSquare, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { RoleGuard } from '@/components/auth/RoleGuard';

const NEEDS = [
  { id: 'elderly', label: 'Senior Citizen', icon: User },
  { id: 'solo_female', label: 'Solo Female Passenger', icon: Shield },
  { id: 'divyang', label: 'Divyang / Accessible Needs', icon: Accessibility }
];

export default function OnboardingPage() {
  const { t } = useTranslation();
  const { user, profile } = useUser();
  const db = useFirestore();
  const router = useRouter();

  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [selectedNeeds, setSelectedNeeds] = useState<string[]>([]);
  const [homeStation, setHomeStation] = useState('NDLS');
  const [isSaving, setIsSaving] = useState(false);

  const toggleNeed = (id: string) => {
    setSelectedNeeds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const completeOnboarding = async () => {
    if (!db || !user) return;
    setIsSaving(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        name: name || 'Passenger',
        accessibilityNeeds: selectedNeeds,
        homeStation,
        onboardingCompleted: true
      });
      router.push('/app/station');
    } catch (e) {
      console.error(e);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <RoleGuard>
      <div className="min-h-screen bg-white flex flex-col">
        {/* Progress Bar */}
        <div className="h-1 bg-slate-100 w-full">
          <div 
            className="h-full bg-ir-navy transition-all duration-500" 
            style={{ width: `${(step / 4) * 100}%` }}
          />
        </div>

        <main className="flex-1 flex flex-col p-8 max-w-md mx-auto w-full">
          {step === 1 && (
            <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-500">
              <div className="space-y-2">
                <h1 className="text-3xl font-headline font-bold text-ir-navy">What's your name?</h1>
                <p className="text-slate-500 font-medium">For identification in case of emergency.</p>
              </div>
              <Input 
                placeholder="Full Name" 
                className="h-14 rounded-2xl text-xl font-bold border-2 border-slate-100" 
                value={name}
                onChange={e => setName(e.target.value)}
              />
              <Button 
                className="w-full h-14 bg-ir-navy text-white rounded-2xl font-bold text-lg"
                onClick={() => setStep(2)}
                disabled={!name}
              >
                NEXT
              </Button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-500">
              <div className="space-y-2">
                <h1 className="text-3xl font-headline font-bold text-ir-navy">Personal Needs</h1>
                <p className="text-slate-500 font-medium">Select any that apply for priority assistance.</p>
              </div>
              <div className="space-y-3">
                {NEEDS.map(need => (
                  <button
                    key={need.id}
                    onClick={() => toggleNeed(need.id)}
                    className={cn(
                      "w-full p-5 rounded-2xl border-2 flex items-center gap-4 transition-all",
                      selectedNeeds.includes(need.id) ? "border-ir-navy bg-ir-navy/5 shadow-md" : "border-slate-100 hover:border-slate-200"
                    )}
                  >
                    <div className={cn(
                      "w-10 h-10 rounded-xl flex items-center justify-center",
                      selectedNeeds.includes(need.id) ? "bg-ir-navy text-white" : "bg-slate-100 text-slate-400"
                    )}>
                      <need.icon className="w-5 h-5" />
                    </div>
                    <span className="font-bold text-ir-navy">{need.label}</span>
                    {selectedNeeds.includes(need.id) && <Check className="ml-auto text-ir-navy" />}
                  </button>
                ))}
              </div>
              <Button 
                className="w-full h-14 bg-ir-navy text-white rounded-2xl font-bold text-lg"
                onClick={() => setStep(3)}
              >
                CONTINUE
              </Button>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-500">
              <div className="space-y-2">
                <h1 className="text-3xl font-headline font-bold text-ir-navy">Home Station</h1>
                <p className="text-slate-500 font-medium">Pre-fills your safety dashboard.</p>
              </div>
              <div className="grid grid-cols-1 gap-3">
                {['NDLS', 'CSTM', 'MAS'].map(code => (
                  <button
                    key={code}
                    onClick={() => setHomeStation(code)}
                    className={cn(
                      "p-6 rounded-2xl border-2 font-bold text-left transition-all",
                      homeStation === code ? "border-ir-navy bg-ir-navy text-white" : "border-slate-100 text-slate-400"
                    )}
                  >
                    {code === 'NDLS' ? 'New Delhi (NDLS)' : code === 'CSTM' ? 'Mumbai CST (CSTM)' : 'Chennai Central (MAS)'}
                  </button>
                ))}
              </div>
              <Button 
                className="w-full h-14 bg-ir-navy text-white rounded-2xl font-bold text-lg"
                onClick={() => setStep(4)}
              >
                NEXT
              </Button>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-500">
              <div className="space-y-2">
                <h1 className="text-3xl font-headline font-bold text-ir-navy">How it works</h1>
                <p className="text-slate-500 font-medium">A quick guide to RailSentinel.</p>
              </div>
              <div className="space-y-6">
                <div className="flex gap-4">
                  <div className="w-12 h-12 bg-status-crit/10 rounded-2xl flex items-center justify-center text-status-crit shrink-0">
                    <AlertTriangle className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-ir-navy">Report Issues</h3>
                    <p className="text-xs text-slate-500">Report overcrowding or safety incidents instantly.</p>
                  </div>
                </div>
                <div className="flex gap-4">
                  <div className="w-12 h-12 bg-status-warn/10 rounded-2xl flex items-center justify-center text-status-warn shrink-0">
                    <Shield className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-ir-navy">Predictive Alerts</h3>
                    <p className="text-xs text-slate-500">Get notified of potential risks before they happen.</p>
                  </div>
                </div>
                <div className="flex gap-4">
                  <div className="w-12 h-12 bg-status-safe/10 rounded-2xl flex items-center justify-center text-status-safe shrink-0">
                    <MessageSquare className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-ir-navy">Earn Points</h3>
                    <p className="text-xs text-slate-500">Helping keep the station safe earns you badges and rewards.</p>
                  </div>
                </div>
              </div>
              <Button 
                className="w-full h-14 bg-ir-navy text-white rounded-2xl font-bold text-lg"
                onClick={completeOnboarding}
                disabled={isSaving}
              >
                {isSaving ? <Loader2 className="w-5 h-5 animate-spin" /> : 'FINISH & START'}
              </Button>
            </div>
          )}
        </main>
      </div>
    </RoleGuard>
  );
}
