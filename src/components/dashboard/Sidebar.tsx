
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { 
  LayoutDashboard, 
  Map as MapIcon, 
  AlertCircle, 
  CheckSquare, 
  TrendingUp, 
  ShieldAlert,
  Zap,
  Shield,
  LogOut,
  Signal,
  Users,
  ShieldCheck
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useUser } from "@/firebase/auth/use-user";

const menuItems = [
  { name: "Live Overview", icon: LayoutDashboard, href: "/staff/dashboard", roles: ['station_master', 'rpf_officer', 'station_staff'] },
  { name: "Incident Feed", icon: ShieldAlert, href: "/staff/incidents", roles: ['rpf_officer', 'station_master'] },
  { name: "Operation Tasks", icon: CheckSquare, href: "/staff/tasks", roles: ['station_staff', 'station_master'] },
  { name: "Station Analytics", icon: TrendingUp, href: "/admin/analytics", roles: ['admin', 'ir_official', 'station_master'] },
  { name: "Audit Trail", icon: ShieldCheck, href: "/admin/audit", roles: ['admin', 'ir_official'] },
];

export function Sidebar() {
  const pathname = usePathname();
  const { profile } = useUser();

  const filteredItems = menuItems.filter(item => 
    !item.roles || (profile && item.roles.includes(profile.role))
  );

  return (
    <div className="w-[260px] h-screen bg-ir-navy flex flex-col text-white border-r border-ir-panel shrink-0 z-50">
      <div className="p-8 flex items-center gap-4 border-b border-ir-panel relative overflow-hidden group">
        <div className="absolute top-0 left-0 w-1 h-full bg-status-warn transition-all duration-500 group-hover:h-0"></div>
        <div className="w-12 h-12 bg-status-warn rounded-2xl flex items-center justify-center shadow-xl shadow-status-warn/20 rotate-3 transition-transform group-hover:rotate-0">
          <Shield className="text-white w-7 h-7" />
        </div>
        <div>
          <h1 className="font-headline text-xl font-bold leading-none tracking-tight">RailSentinel</h1>
          <span className="text-[10px] uppercase font-bold tracking-[0.3em] text-muted-foreground mt-1 block">Staff Hub</span>
        </div>
      </div>

      <nav className="flex-1 px-4 py-8 space-y-2">
        <p className="px-4 text-[9px] font-bold text-muted-foreground uppercase tracking-[0.2em] mb-4">Command Center</p>
        {filteredItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex items-center gap-4 px-5 py-4 rounded-2xl transition-all text-sm group relative overflow-hidden",
              pathname === item.href 
                ? "bg-ir-blue text-white shadow-lg shadow-ir-blue/10" 
                : "text-muted-foreground hover:bg-white/5 hover:text-white"
            )}
          >
            {pathname === item.href && (
              <div className="absolute left-0 top-0 w-1 h-full bg-white"></div>
            )}
            <item.icon className={cn(
              "w-5 h-5 transition-transform group-hover:scale-110",
              pathname === item.href ? "text-white" : "text-muted-foreground group-hover:text-white"
            )} />
            <span className="font-bold tracking-tight uppercase text-[11px]">{item.name}</span>
          </Link>
        ))}

        <div className="pt-8 space-y-2">
          <p className="px-4 text-[9px] font-bold text-muted-foreground uppercase tracking-[0.2em] mb-4">Diagnostics</p>
          <button className="flex items-center gap-4 px-5 py-4 w-full text-muted-foreground hover:bg-white/5 hover:text-white rounded-2xl transition-all text-[11px] font-bold uppercase tracking-tight">
            <Signal className="w-5 h-5" />
            System Health
          </button>
          <button className="flex items-center gap-4 px-5 py-4 w-full text-muted-foreground hover:bg-white/5 hover:text-white rounded-2xl transition-all text-[11px] font-bold uppercase tracking-tight">
            <Users className="w-5 h-5" />
            Staff Roster
          </button>
        </div>
      </nav>

      <div className="p-6 border-t border-ir-panel space-y-4">
        <div className="bg-white/5 p-4 rounded-2xl border border-white/5 space-y-1">
          <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest">Active Zone</p>
          <p className="text-sm font-bold text-white uppercase tracking-tight">{profile?.homeStation || 'NEW DELHI (NDLS)'}</p>
          <div className="flex items-center gap-2 mt-2">
            <span className="w-2 h-2 rounded-full bg-status-safe animate-pulse"></span>
            <span className="text-[9px] font-bold text-status-safe uppercase tracking-tighter">Live Link Established</span>
          </div>
        </div>
        <button 
          className="flex items-center gap-3 px-5 py-3 w-full text-status-crit hover:bg-status-crit/10 rounded-xl transition-all text-[11px] font-bold uppercase tracking-widest border border-transparent hover:border-status-crit/20" 
          onClick={() => window.location.href = '/'}
        >
          <LogOut className="w-4 h-4" />
          <span>Exit Portal</span>
        </button>
      </div>
    </div>
  );
}
