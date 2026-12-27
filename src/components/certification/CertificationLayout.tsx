import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { useMemberAccess } from '@/hooks/useMemberAccess';
import { useAuth } from '@/hooks/useAuth';
import { AuthenticatedLayout } from '@/components/layout/AuthenticatedLayout';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/ThemeToggle';
import rprxLogo from '@/assets/rprx-logo.png';

export function CertificationLayout({ children, title, breadcrumbs }: {
  children: React.ReactNode; title?: string; breadcrumbs?: { label: string; href?: string }[];
}) {
  const { hasMemberAccess } = useMemberAccess();
  const { signOut } = useAuth();
  if (hasMemberAccess) return <AuthenticatedLayout title={title} breadcrumbs={breadcrumbs}>{children}</AuthenticatedLayout>;
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link to="/certification" className="flex min-w-0 items-center gap-3">
            <img src={rprxLogo} alt="RPRx" className="h-10 w-10 object-contain" />
            <span className="font-semibold">Advisor Certification</span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button variant="outline" onClick={async () => {
              const { error } = await signOut();
              if (error) toast.error('We could not sign you out. Please try again.');
              else window.location.assign('/certification/login');
            }}>Sign out</Button>
          </div>
        </div>
      </header>
      <main>{children}</main>
      <footer className="mx-auto max-w-4xl px-4 py-8 text-center text-sm text-muted-foreground">
        Returning later? Bookmark <Link className="underline" to="/certification/login">Advisor Certification sign-in</Link>.
      </footer>
    </div>
  );
}
