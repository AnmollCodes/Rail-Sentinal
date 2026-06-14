'use client';

import { useCollection, useFirestore } from '@/firebase';
import { useUser } from '@/firebase/auth/use-user';
import { query, collection, where, orderBy } from 'firebase/firestore';
import { useMemo } from 'react';
import { ChevronLeft, History, Clock, CheckCircle2, AlertCircle, Wrench, ShieldAlert, Loader2, Info, ArrowRight } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export default function MyReportsPage() {
  const db = useFirestore();
  const { user } = useUser();
  
  const { data: reports, loading } = useCollection(useMemo(() => {
    if (!db || !user) return null;
    return query(
      collection(db, 'reports'),
      where('userId', '==', user.uid),
      orderBy('createdAt', 'desc')
    );
  }, [db, user]));

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'resolved': return <CheckCircle2 className="w-4 h-4 text-status-safe" />;
      case 'in_progress': return <Loader2 className="w-4 h-4 text-status-warn animate-spin" />;
      case 'classified': return <Info className="w-4 h-4 text-ai-purple" />;
      default: return <Clock className="w-4 h-4 text-muted-foreground" />;
    }
  };

  const getCategoryIcon = (type: string) => {
    switch (type) {
      case 'CROWD': return <History className="w-4 h-4" />;
      case 'SAFETY': return <ShieldAlert className="w-4 h-4" />;
      case 'HYGIENE': return <Info className="w-4 h-4" />;
      case 'INFRASTRUCTURE': return <Wrench className="w-4 h-4" />;
      default: return <AlertCircle className="w-4 h-4" />;
    }
  };

  return (
    <div className="min-h-screen bg-surface-base">
      <header className="p-4 bg-white border-b-2 border-primary flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-4">
          <a href="/app/station" className="p-2 hover:bg-slate-50 rounded-full"><ChevronLeft className="w-5 h-5" /></a>
          <h1 className="font-headline font-bold text-lg">My Safety History</h1>
        </div>
        <div className="w-8 h-8 rounded-full bg-ir-navy/5 flex items-center justify-center">
          <History className="w-4 h-4 text-ir-navy" />
        </div>
      </header>
      
      <main className="p-4 space-y-4 max-w-md mx-auto">
        {loading && (
          <div className="flex flex-col items-center justify-center py-20 gap-4">
            <Loader2 className="w-8 h-8 animate-spin text-ir-navy opacity-20" />
            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Retrieving history...</p>
          </div>
        )}
        
        {!loading && reports?.length === 0 && (
          <div className="text-center py-20 space-y-4">
            <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto">
              <History className="w-8 h-8 text-muted-foreground opacity-30" />
            </div>
            <div className="space-y-1">
              <p className="font-bold text-ir-navy">No Reports Yet</p>
              <p className="text-xs text-muted-foreground">Your contribution keeps the station safe.</p>
            </div>
          </div>
        )}

        {reports?.map((r) => (
          <div key={r.id} className="bg-white rounded-[32px] border border-border shadow-sm overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="p-5 space-y-4">
              <div className="flex justify-between items-start">
                <div className="flex items-center gap-3">
                  <div className={cn(
                    "w-10 h-10 rounded-2xl flex items-center justify-center text-white shadow-sm",
                    r.type === 'SAFETY' ? "bg-status-crit" : "bg-ir-navy"
                  )}>
                    {getCategoryIcon(r.type)}
                  </div>
                  <div>
                    <Badge variant="secondary" className="text-[10px] font-bold uppercase px-2 py-0.5">
                      {r.type}
                    </Badge>
                    <p className="text-[10px] text-muted-foreground font-mono mt-1 uppercase">
                      {new Date(r.createdAt?.seconds * 1000).toLocaleDateString()} • {new Date(r.createdAt?.seconds * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
                <Badge className={cn(
                  "text-[10px] font-bold uppercase px-3 py-1",
                  r.status === 'resolved' ? "bg-status-safe" : r.status === 'in_progress' ? "bg-status-warn" : r.status === 'classified' ? "bg-ai-purple" : "bg-slate-400"
                )}>
                  {r.status}
                </Badge>
              </div>

              <div className="space-y-3">
                <p className="text-sm font-bold text-ir-navy leading-snug">{r.description}</p>
                {r.aiClassification && (
                  <div className="p-4 bg-ai-purple/5 border border-ai-purple/10 rounded-2xl flex items-start gap-3">
                    <div className="w-8 h-8 bg-ai-purple text-white rounded-xl flex items-center justify-center shrink-0 shadow-sm">
                      <ShieldAlert className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-ai-purple uppercase tracking-widest">AI Safety Assessment</p>
                      <p className="text-xs text-ai-purple font-medium mt-1 leading-relaxed">{r.aiClassification.suggestedAction}</p>
                      <div className="mt-2 flex items-center gap-2">
                        <Badge variant="outline" className="text-[9px] border-ai-purple/20 text-ai-purple uppercase">
                          Est: {r.aiClassification.estimatedResolutionMinutes} mins
                        </Badge>
                        {r.aiClassification.requiresRPF && (
                          <Badge className="bg-status-crit text-white text-[9px] uppercase">RPF Escalated</Badge>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {r.photoUrl && (
                <div className="w-full aspect-video rounded-2xl overflow-hidden border border-border shadow-inner">
                  <img src={r.photoUrl} alt="Incident" className="w-full h-full object-cover" />
                </div>
              )}

              <div className="pt-4 border-t border-dashed border-border flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {getStatusIcon(r.status)}
                  <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                    {r.status === 'resolved' ? 'Case Closed' : r.aiClassification ? 'AI Monitored' : 'Agentic Triage...'}
                  </span>
                </div>
                <div className="flex items-center gap-1 text-[10px] font-bold text-ir-navy uppercase cursor-pointer hover:underline">
                  Timeline <ArrowRight className="w-3 h-3" />
                </div>
              </div>
            </div>
          </div>
        ))}
      </main>
    </div>
  );
}
