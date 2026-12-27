import { Link, Navigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import rprxLogo from '@/assets/rprx-logo.png';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useProfile } from '@/hooks/useProfile';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { certificationInvitePath, isInviteToken, type InviteRedeemStatus } from '@/lib/certification/invite';

function Shell({ title, description, children }: { title: string; description: string; children?: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <img src={rprxLogo} alt="RPRx" className="mx-auto mb-2 h-14 w-auto" />
          <CardTitle className="text-2xl font-bold">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        {children && <CardContent className="space-y-3">{children}</CardContent>}
      </Card>
    </div>
  );
}

function Working({ label }: { label: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background">
      <Loader2 className="h-8 w-8 animate-spin text-accent" />
      <p className="text-muted-foreground">{label}</p>
    </div>
  );
}

const ASK_FOR_NEW = 'Ask the person who invited you for a new link.';

const CertificationInvite = () => {
  const { token: rawToken } = useParams();
  const token = isInviteToken(rawToken) ? rawToken : null;
  const { user, loading, signOut } = useAuth();
  const { profile, isLoading: profileLoading } = useProfile();
  const queryClient = useQueryClient();

  // Signed-out visitors: is the link still usable?
  const status = useQuery({
    queryKey: ['certification-invite-status', token],
    enabled: !!token && !loading && !user,
    retry: false,
    queryFn: async (): Promise<string> => {
      const { data, error } = await (supabase as any).rpc('certification_invite_status', { p_token: token });
      if (error) throw error;
      return data as string;
    },
  });

  // Signed-in visitors: approve this account if the link was made for its email.
  const redeem = useQuery({
    queryKey: ['certification-invite-redeem', token, user?.id],
    enabled: !!token && !!user && !!profile,
    retry: false,
    staleTime: Infinity,
    queryFn: async (): Promise<InviteRedeemStatus> => {
      const { data, error } = await (supabase as any).rpc('redeem_certification_invite', { p_token: token });
      if (error) throw error;
      if (data === 'ok') await Promise.all([queryClient.invalidateQueries({ queryKey: ['certification-access'] }), queryClient.invalidateQueries({ queryKey: ['member-access'] })]);
      return data as InviteRedeemStatus;
    },
  });

  if (!token) {
    return <Shell title="This invitation link isn't valid" description={`The link may be incomplete. ${ASK_FOR_NEW}`} />;
  }
  if (loading) return <Working label="Opening your invitation..." />;

  const here = certificationInvitePath(token);
  const next = encodeURIComponent(here);

  if (!user) {
    if (status.isLoading) return <Working label="Opening your invitation..." />;
    if (status.error) {
      return <Shell title="We couldn't open this invitation" description="Please try the link again in a few minutes." />;
    }
    if (status.data === 'expired') {
      return <Shell title="This invitation has expired" description={ASK_FOR_NEW} />;
    }
    if (status.data !== 'valid') {
      return <Shell title="This invitation link isn't valid" description={ASK_FOR_NEW} />;
    }
    return (
      <Shell
        title="You're invited to become an RPRx Certified Advisor"
        description="Create your certification account to begin. Use the email address this invitation was sent to."
      >
        <Button asChild className="w-full bg-accent text-accent-foreground hover:bg-accent/90">
          <Link to={`/certification/login?view=signup&next=${next}`}>Create advisor account</Link>
        </Button>
        <Button asChild variant="outline" className="w-full">
          <Link to={`/certification/login?next=${next}`}>I already have an account</Link>
        </Button>
      </Shell>
    );
  }

  if (profileLoading || !profile) return <Working label="Setting up your account..." />;
  // Phone stays required for every account, then we come straight back here.
  if (!profile.phone?.trim()) return <Navigate to={`/complete-phone?next=${next}`} replace />;
  if (redeem.isLoading) return <Working label="Opening your certification..." />;

  if (redeem.data === 'ok') return <Navigate to="/certification" replace />;

  const switchAccount = (
    <Button variant="outline" className="w-full" onClick={() => signOut()}>
      Sign out and use a different email
    </Button>
  );
  const toDashboard = (
    <Button asChild variant="outline" className="w-full"><Link to="/certification">Back to certification</Link></Button>
  );

  switch (redeem.data) {
    case 'wrong_email':
      return (
        <Shell
          title="This invitation is for a different email"
          description={`You're signed in as ${user.email}. Sign in with the email address the invitation was sent to.`}
        >{switchAccount}</Shell>
      );
    case 'email_not_confirmed':
      return (
        <Shell
          title="Confirm your email first"
          description="Open the confirmation email we sent you, then come back to this invitation link."
        />
      );
    case 'expired':
      return <Shell title="This invitation has expired" description={ASK_FOR_NEW}>{toDashboard}</Shell>;
    case 'used':
      return <Shell title="This invitation has already been used" description={ASK_FOR_NEW}>{toDashboard}</Shell>;
    case 'invalid':
      return <Shell title="This invitation link isn't valid" description={ASK_FOR_NEW}>{toDashboard}</Shell>;
    default:
      return (
        <Shell title="We couldn't open this invitation" description="Please try the link again in a few minutes.">
          <Button className="w-full" onClick={() => redeem.refetch()}>Try again</Button>
        </Shell>
      );
  }
};

export default CertificationInvite;
