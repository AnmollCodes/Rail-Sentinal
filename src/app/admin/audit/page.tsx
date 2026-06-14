'use client';

import { useMemo, useState } from 'react';
import { useFirestore, useCollection } from '@/firebase';
import { query, collection, orderBy, limit } from 'firebase/firestore';
import { RoleGuard } from '@/components/auth/RoleGuard';
import DashboardLayout from '@/app/dashboard/layout';
import { 
  History, 
  Search, 
  Download, 
  FileJson, 
  ShieldCheck, 
  ChevronRight, 
  Clock, 
  User, 
  MapPin,
  AlertTriangle
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export default function AuditLogPage() {
  const db = useFirestore();
  const [searchTerm, setSearchTerm] = useState('');

  const { data: reports, loading } = useCollection(useMemo(() => 
    db ? query(collection(db, 'reports'), orderBy('createdAt', 'desc'), limit(100)) : null
  , [db]));

  const filteredLogs = useMemo(() => {
    if (!reports) return [];
    if (!searchTerm) return reports;
    return reports.filter(r => 
      r.reportId?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.type?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.description?.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [reports, searchTerm]);

  return (
    <RoleGuard allowedRoles={['ir_official', 'admin']}>
      <DashboardLayout>
        <div className="space-y-6">
          <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <h1 className="text-3xl font-headline font-bold text-white flex items-center gap-3">
                <ShieldCheck className="w-8 h-8 text-status-safe" />
                National Audit Trail
              </h1>
              <p className="text-xs text-muted-foreground uppercase font-bold tracking-[0.3em] mt-1">Institutional Oversight Board</p>
            </div>
            <div className="flex gap-2">
              <Button className="bg-ir-panel border border-white/10 text-white font-bold text-xs uppercase h-11 px-6 rounded-xl gap-2">
                <FileJson className="w-4 h-4" /> Bulk JSON
              </Button>
              <Button className="bg-status-safe hover:bg-green-700 text-white font-bold text-xs uppercase h-11 px-6 rounded-xl gap-2">
                <Download className="w-4 h-4" /> Export PDF
              </Button>
            </div>
          </header>

          <div className="bg-ir-deep border border-white/5 rounded-3xl overflow-hidden shadow-2xl">
            <div className="p-6 border-b border-white/5 bg-white/5 flex flex-col md:flex-row justify-between items-center gap-4">
              <div className="relative w-full md:w-[400px]">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <Input 
                  placeholder="Search Audit ID or Category..." 
                  className="pl-12 h-12 bg-ir-panel border-white/5 text-white rounded-2xl"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-white/5 border-b border-white/5">
                  <tr>
                    <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Ref ID</th>
                    <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Category</th>
                    <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Timestamp</th>
                    <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Status</th>
                    <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Oversight</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLogs.map((log) => (
                    <tr key={log.id} className="border-b border-white/5 hover:bg-white/5 transition-colors group">
                      <td className="px-8 py-6">
                        <span className="text-sm font-mono font-bold text-white uppercase">{log.reportId}</span>
                      </td>
                      <td className="px-8 py-6">
                        <Badge variant="outline" className={cn(
                          "text-[10px] uppercase px-3 py-1",
                          log.severity === 'critical' ? "border-status-crit text-status-crit" : "border-ir-blue text-ir-blue"
                        )}>{log.type}</Badge>
                      </td>
                      <td className="px-8 py-6">
                        <span className="text-xs font-bold text-white">{new Date(log.createdAt?.seconds * 1000).toLocaleString()}</span>
                      </td>
                      <td className="px-8 py-6">
                        <Badge className={cn(
                          "text-[10px] font-bold uppercase px-3 py-1",
                          log.status === 'resolved' ? "bg-status-safe" : "bg-status-warn"
                        )}>{log.status}</Badge>
                      </td>
                      <td className="px-8 py-6">
                        <div className="flex items-center gap-2">
                          <User className="w-3 h-3 text-slate-400" />
                          <span className="text-xs font-medium text-slate-300">Verified by AI Hub</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </DashboardLayout>
    </RoleGuard>
  );
}
