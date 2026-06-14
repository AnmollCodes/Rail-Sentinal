'use client';
import { useAuthContext } from '@/providers/AuthProvider';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

interface RoleGuardProps {
  children: React.ReactNode;
  allowedRoles: string[];
}

export function RoleGuard({ children, allowedRoles }: RoleGuardProps) {
  const { profile, loading } = useAuthContext();
  const router = useRouter();

  useEffect(() => {
    if (!loading && (!profile || !allowedRoles.includes(profile.role))) {
      router.replace('/');
    }
  }, [profile, loading, router, allowedRoles]);

  if (loading) {
    return (
      <div className="h-screen flex flex-col items-center justify-center gap-4 bg-white">
        <div className="w-12 h-12 border-4 border-ir-navy border-t-status-warn rounded-full animate-spin" />
        <p className="text-[10px] font-black uppercase tracking-widest text-ir-navy">Validating Security Protocol...</p>
      </div>
    );
  }

  return <>{children}</>;
}
