import { Link } from 'react-router-dom';
import { useCertificationAccess } from '@/hooks/useCertificationAccess';
import { AuthenticatedLayout } from '@/components/layout/AuthenticatedLayout';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

export function CertificationAccessGuard({ children }: { children: React.ReactNode }) {
  const { approved, isLoading, error } = useCertificationAccess();
  if (approved) return <>{children}</>;
  return (
    <AuthenticatedLayout title="Advisor Certification">
      <div className="mx-auto max-w-2xl p-6">
        {isLoading ? <Skeleton className="h-40" /> : (
          <div className="space-y-4 rounded-lg border p-6 text-center">
            <h1 className="text-xl font-semibold">{error ? 'Certification access is unavailable' : 'Approval required'}</h1>
            <p className="text-muted-foreground">
              {error ? 'We could not verify your approval. Please try again later.' : 'Your administrator must approve your account before you can access advisor certification.'}
            </p>
            <Button asChild variant="outline"><Link to="/dashboard">Back to dashboard</Link></Button>
          </div>
        )}
      </div>
    </AuthenticatedLayout>
  );
}