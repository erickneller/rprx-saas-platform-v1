import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useMemberAccess } from '@/hooks/useMemberAccess';
import { isCertificationOnlyAllowedPath } from '@/lib/certification/memberAccess';
import { Button } from '@/components/ui/button';

export function MemberAccessBoundary({ children }: { children: React.ReactNode }) {
  const { user, loading, signOut } = useAuth();
  const access = useMemberAccess();
  const { pathname } = useLocation();
  if (loading || (user && access.isPending)) return <div className="flex min-h-screen items-center justify-center">Checking account access...</div>;
  if (user && access.error && !['/auth/callback', '/reset-password'].includes(pathname)) return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-xl font-semibold">We couldn't verify your account access</h1>
      <p className="text-muted-foreground">Please try again. If this continues, ask your administrator to check the advisor account setup.</p>
      <Button onClick={() => access.refetch()}>Try again</Button>
      <Button variant="outline" onClick={() => signOut()}>Sign out</Button>
    </div>
  );
  if (user && !access.hasMemberAccess && !isCertificationOnlyAllowedPath(pathname)) return <Navigate to="/certification" replace />;
  return <>{children}</>;
}
