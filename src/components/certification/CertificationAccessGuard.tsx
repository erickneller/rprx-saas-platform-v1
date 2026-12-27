import { Navigate, useLocation } from 'react-router-dom';
import { useProfile } from '@/hooks/useProfile';
import { useCertificationAccess } from '@/hooks/useCertificationAccess';
import { CertificationLayout } from '@/components/certification/CertificationLayout';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { Skeleton } from '@/components/ui/skeleton';

export function CertificationAccessGuard({ children }: { children: React.ReactNode }) {
  const { signOut } = useAuth();
  const { profile, isLoading: profileLoading } = useProfile();
  const location = useLocation();
  const { approved, isLoading, error } = useCertificationAccess();
  if (approved && !profileLoading && profile?.phone?.trim()) return <>{children}</>;
  if (approved && !profileLoading && profile) return <Navigate to={`/complete-phone?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  return (
    <CertificationLayout title="Advisor Certification">
      <div className="mx-auto max-w-2xl p-6">
        {isLoading || (approved && (profileLoading || !profile)) ? <Skeleton className="h-40" /> : (
          <div className="space-y-4 rounded-lg border p-6 text-center">
            <h1 className="text-xl font-semibold">{error ? 'Certification access is unavailable' : 'Approval required'}</h1>
            <p className="text-muted-foreground">
              {error ? 'We could not verify your approval. Please try again later.' : 'Advisor certification is invite-only. Use the personal link in your invitation email, or ask your administrator to approve your account.'}
            </p>
            <Button variant="outline" onClick={() => signOut()}>Sign out and use another account</Button>
          </div>
        )}
      </div>
    </CertificationLayout>
  );
}