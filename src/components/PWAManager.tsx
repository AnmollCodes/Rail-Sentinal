'use client';
/**
 * Registers the RailSentinel service worker and requests push notification permission.
 * Renders a friendly permission prompt explaining WHY we want notifications.
 */

import { useEffect, useState } from 'react';
import { Bell, X, Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function PWAManager() {
  const [showPrompt, setShowPrompt] = useState(false);
  const [swRegistered, setSwRegistered] = useState(false);

  // Register service worker
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((reg) => {
        setSwRegistered(true);
        console.info('[RailSentinel SW] Registered:', reg.scope);
      })
      .catch((e) => console.warn('[RailSentinel SW] Registration failed:', e));
  }, []);

  // Show push notification prompt after 5s (once per session)
  useEffect(() => {
    if (!swRegistered) return;
    if (typeof Notification === 'undefined') return;
    if (Notification.permission !== 'default') return;
    if (sessionStorage.getItem('rs_notif_prompted')) return;

    const timer = setTimeout(() => {
      setShowPrompt(true);
      sessionStorage.setItem('rs_notif_prompted', '1');
    }, 5000);
    return () => clearTimeout(timer);
  }, [swRegistered]);

  const handleAllow = async () => {
    setShowPrompt(false);
    try {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        console.info('[RailSentinel] Push notifications enabled');
      }
    } catch (e) {
      console.warn('[RailSentinel] Notification permission error:', e);
    }
  };

  if (!showPrompt) return null;

  return (
    <div className="fixed bottom-20 left-4 right-4 z-[9998] pointer-events-none flex justify-center">
      <div className="bg-ir-navy/98 backdrop-blur-xl border border-ir-saffron/30 rounded-3xl p-5 shadow-2xl w-full max-w-sm pointer-events-auto animate-in slide-in-from-bottom-4 duration-500">
        <div className="flex items-start gap-4">
          <div className="w-11 h-11 bg-ir-saffron/20 rounded-2xl flex items-center justify-center shrink-0">
            <Bell className="w-6 h-6 text-ir-saffron" />
          </div>
          <div className="flex-1 space-y-1">
            <p className="font-bold text-white text-sm">Stay Safe — Enable Alerts</p>
            <p className="text-[11px] text-white/60 leading-relaxed">
              Allow RailSentinel to alert you about <strong className="text-ir-saffron">safety risks</strong> at your station — crowd surges, delays, and emergency warnings.
            </p>
          </div>
          <button onClick={() => setShowPrompt(false)} className="text-white/30 hover:text-white/60 shrink-0 mt-0.5">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex gap-3 mt-4">
          <Button
            className="flex-1 bg-ir-saffron text-ir-navy font-bold h-11 rounded-2xl gap-2 hover:bg-ir-saffron/90"
            onClick={handleAllow}
          >
            <Shield className="w-4 h-4" /> Allow Alerts
          </Button>
          <Button
            variant="ghost"
            className="flex-1 text-white/40 font-bold h-11 rounded-2xl text-xs hover:text-white/60"
            onClick={() => setShowPrompt(false)}
          >
            Not Now
          </Button>
        </div>
      </div>
    </div>
  );
}
