import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  
  // For the MVP, we use a 'userRole' cookie to manage Edge routing.
  const role = request.cookies.get('userRole')?.value;
  const isAuthenticated = !!role;

  // Allow static assets and Next.js internals
  if (pathname.startsWith('/_next') || pathname.startsWith('/favicon')) {
    return NextResponse.next();
  }

  if (pathname === '/' || pathname.startsWith('/login')) {
    if (isAuthenticated) {
      return NextResponse.redirect(new URL(getDefaultRouteForRole(role), request.url));
    }
    return NextResponse.next();
  }

  if (!isAuthenticated) {
    return NextResponse.redirect(new URL('/', request.url));
  }

  // Role-based route protection
  if (pathname.startsWith('/app') && role !== 'PASSENGER') {
    return NextResponse.redirect(new URL(getDefaultRouteForRole(role), request.url));
  }

  const isStaffRoute = pathname.startsWith('/staff');
  const isStaffRole = ['STATION_STAFF', 'RPF_OFFICER', 'STATION_MASTER', 'IR_OFFICIAL'].includes(role);
  
  if (isStaffRoute && !isStaffRole) {
    return NextResponse.redirect(new URL(getDefaultRouteForRole(role), request.url));
  }

  if (pathname.startsWith('/admin') && role !== 'IR_OFFICIAL') {
    return NextResponse.redirect(new URL(getDefaultRouteForRole(role), request.url));
  }

  return NextResponse.next();
}

function getDefaultRouteForRole(role: string): string {
  switch (role) {
    case 'PASSENGER': return '/app/station';
    case 'STATION_STAFF': return '/staff/tasks';
    case 'RPF_OFFICER': return '/staff/incidents';
    case 'STATION_MASTER': return '/staff/dashboard';
    case 'IR_OFFICIAL': return '/admin/analytics';
    default: return '/';
  }
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
};
