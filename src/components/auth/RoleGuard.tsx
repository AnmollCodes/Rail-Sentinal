
'use client';

import { useUser } from '@/firebase/auth/use-user';
import { useRouter, usePathname } from 'next/navigation';
import { useEffect, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

interface RoleGuardProps {
  children: ReactNode;
  allowedRoles?: string[];
}

export function RoleGuard({ children, allowedRoles }: RoleGuardProps) {
  const { user, profile, loading } = useUser();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (loading) return;

    if (!user) {
      if (pathname !== '/') router.push('/');
      return;
    }

    if (profile) {
      // Check onboarding
      if (!profile.onboardingCompleted && pathname !== '/onboarding') {
        router.push('/onboarding');
        return;
      }

      // Role based routing logic
      if (profile.onboardingCompleted) {
        const rolePaths: Record<string, string> = {
          passenger: '/app/station',
          station_staff: '/staff/tasks',
          rpf_officer: '/staff/incidents',
          station_master: '/staff/dashboard',
          admin: '/admin/analytics'
        };

        const targetPath = rolePaths[profile.role];

        // If user is on landing or onboarding, redirect to their role dashboard
        if (pathname === '/' || pathname === '/onboarding') {
          router.push(targetPath);
          return;
        }

        // If user is on a restricted path, check permissions
        if (allowedRoles && !allowedRoles.includes(profile.role)) {
          router.push(targetPath);
          return;
        }
      }
    }
  }, [user, profile, loading, pathname, router, allowedRoles]);

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-ir-navy">
        <div className="text-center space-y-4">
          <Loader2 className="w-12 h-12 animate-spin text-white mx-auto" />
          <p className="text-white font-headline font-bold">Verifying RailSentinel Access...</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
