import Link from 'next/link';
import { LayoutDashboard, AlertTriangle, ListTodo, ShieldCheck, LogOut } from 'lucide-react';

export default function StaffLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-screen bg-ir-deep text-ir-white dark overflow-hidden staff-route">
      {/* Sidebar */}
      <aside className="w-64 bg-ir-navy border-r border-white/5 flex flex-col shrink-0">
        <div className="h-16 flex items-center px-4 border-b border-white/10 gap-3">
          <div className="w-8 h-8 bg-ir-saffron rounded flex items-center justify-center">
            <ShieldCheck className="text-white w-5 h-5" />
          </div>
          <span className="font-headline font-semibold tracking-tight text-sm">RailSentinel</span>
        </div>
        
        <nav className="flex-1 py-4 flex flex-col gap-1 px-2">
          <NavItem href="/staff/dashboard" icon={<LayoutDashboard size={20} />} label="Command Center" active />
          <NavItem href="/staff/incidents" icon={<AlertTriangle size={20} />} label="Incidents" />
          <NavItem href="/staff/tasks" icon={<ListTodo size={20} />} label="Tasks" />
        </nav>
        
        <div className="p-4 border-t border-white/10">
          <div className="bg-ir-panel rounded p-3 mb-3">
            <p className="text-[11px] uppercase tracking-wider text-ir-mist font-medium">Station</p>
            <p className="font-headline font-medium text-sm">New Delhi Central</p>
          </div>
          <Link href="/" className="flex items-center gap-2 text-sm text-ir-steel hover:text-white px-2 py-2 transition-colors">
            <LogOut size={16} /> Logout
          </Link>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto bg-ir-deep">
        {children}
      </main>
    </div>
  );
}

function NavItem({ href, icon, label, active = false }: { href: string; icon: React.ReactNode; label: string; active?: boolean }) {
  return (
    <Link 
      href={href}
      className={`flex items-center gap-3 px-3 py-2.5 rounded-md transition-colors text-[13px] font-medium ${
        active 
          ? 'bg-ir-hover border-l-4 border-ir-blue text-white' 
          : 'text-ir-steel hover:bg-white/5 hover:text-white border-l-4 border-transparent'
      }`}
    >
      {icon}
      {label}
    </Link>
  );
}
