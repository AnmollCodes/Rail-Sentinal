'use client';

import { Sidebar } from "@/components/dashboard/Sidebar";
import { useUser } from "@/firebase/auth/use-user";
import { Loader2 } from "lucide-react";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile, loading } = useUser();

  if (loading) return (
    <div className="h-screen flex items-center justify-center bg-ir-navy">
      <Loader2 className="w-12 h-12 animate-spin text-white" />
    </div>
  );

  return (
    <div className="flex h-screen bg-ir-navy overflow-hidden dark">
      <Sidebar />
      <main className="flex-1 flex flex-col overflow-hidden">
        <header className="h-[64px] border-b border-ir-panel flex items-center justify-between px-8 bg-ir-deep/50 backdrop-blur-md">
          <div className="flex items-center gap-4">
            <h2 className="text-white font-headline font-bold">
              {profile?.homeStation === 'NDLS' ? 'New Delhi Central Hub' : profile?.homeStation === 'CSTM' ? 'Mumbai CST Hub' : 'Regional Command'}
            </h2>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-status-safe animate-pulse"></span>
              <span className="text-[10px] uppercase font-bold text-status-safe tracking-widest">Live Syncing</span>
            </div>
          </div>
          <div className="flex items-center gap-6">
            <div className="text-right">
              <p className="text-white text-sm font-bold leading-none">{profile?.name || 'Authorized Staff'}</p>
              <p className="text-muted-foreground text-[10px] uppercase tracking-widest">{profile?.role?.replace('_', ' ') || 'Officer'}</p>
            </div>
            <div className="w-10 h-10 rounded bg-ir-panel border border-muted-foreground/20 flex items-center justify-center text-white font-bold uppercase">
              {profile?.name?.charAt(0) || 'S'}
            </div>
          </div>
        </header>
        <div className="flex-1 overflow-y-auto p-6 scrollbar-thin">
          {children}
        </div>
      </main>
    </div>
  );
}
